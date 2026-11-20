import test from "node:test";
import assert from "node:assert/strict";
import { store } from "../src/lib/server/store.ts";
import { emailVerificationCodeTable, userTable } from "../src/lib/server/schema.ts";
import { POST as requestReset } from "../src/app/api/auth/forgot-password/route.ts";
import { POST as setNewPassword } from "../src/app/api/auth/reset-password/route.ts";
import { POST as verifyEmail } from "../src/app/api/auth/verify-email/route.ts";
import { hashVerificationCode, normalizeSmtpPassword } from "../src/lib/server/auth-email.ts";
import { buildBrandedEmail } from "../src/lib/server/email-template.ts";

async function withMock(key, value, callback) {
  const original = store[key];
  store[key] = value;
  try {
    await callback();
  } finally {
    store[key] = original;
  }
}

async function withEnvironment(values, callback) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  try {
    await callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("password reset requests return a generic response for unknown emails", async () => {
  await withEnvironment(
    {
      SMTP_USER: "sender@example.invalid",
      SMTP_PASS: "test-password",
      AUTH_EMAIL_FROM: "FilerFrame <test@example.invalid>",
      NEXTAUTH_URL: "https://filerframe.example.invalid",
    },
    async () =>
      withMock(
        "selectOne",
        async () => null,
        async () => {
          const response = await requestReset(
            new Request("https://filerframe.example.invalid/api/auth/forgot-password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: "missing@example.invalid" }),
            }),
          );
          assert.equal(response.status, 200);
          assert.match((await response.json()).message, /If an account exists/);
        },
      ),
  );
});

test("Gmail App Password spaces are removed and account emails have a safe branded layout", () => {
  assert.equal(normalizeSmtpPassword("abcd efgh ijkl mnop"), "abcdefghijklmnop");
  const email = buildBrandedEmail({
    title: "Verify your email",
    message: "Use <this> code & continue.",
    code: "123456",
    note: "Expires in 10 minutes.",
  });
  assert.match(email.html, /FilerFrame/);
  assert.match(email.html, /Use &lt;this&gt; code &amp; continue\./);
  assert.match(email.text, /Your code: 123456/);
});

test("email verification consumes a valid short-lived code and verifies the account", async () => {
  const code = "123456";
  const now = new Date();
  let userVerified = false;
  await withEnvironment({ AUTH_SECRET: "test-secret" }, async () => {
    await withMock(
      "selectOne",
      async (table) => {
        if (table === userTable) return { id: "user-a", email_verified: null };
        if (table === emailVerificationCodeTable)
          return {
            id: "code-a",
            code_hash: hashVerificationCode("user-a", code),
            expires_at: new Date(now.getTime() + 60_000),
            attempts: 0,
          };
        return null;
      },
      async () => {
        await withMock(
          "transaction",
          async (callback) =>
            callback({
              updateRows: async (table, where, values) => {
                if (table === userTable && where.id === "user-a" && values.email_verified)
                  userVerified = true;
                return { count: 1 };
              },
            }),
          async () => {
            const response = await verifyEmail(
              new Request("https://filerframe.example.invalid/api/auth/verify-email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: "owner@example.invalid", code }),
              }),
            );
            assert.equal(response.status, 200);
          },
        );
      },
    );
  });
  assert.equal(userVerified, true);
});

test("password reset consumes its token and increments the session version", async () => {
  const token = "c".repeat(64);
  let consumed = false;
  let userUpdate;
  const transaction = {
    selectOne: async () => ({
      id: "reset-a",
      user_id: "user-a",
      used_at: consumed ? new Date() : null,
      expires_at: new Date(Date.now() + 60_000),
    }),
    updateRows: async (table, where, values) => {
      if (where.id === "reset-a") {
        if (consumed) return { count: 0 };
        consumed = true;
      }
      if (table === userTable) userUpdate = { where, data: values };
      return { count: 1 };
    },
  };
  await withMock(
    "transaction",
    async (callback) => callback(transaction),
    async () => {
      const call = () =>
        setNewPassword(
          new Request("https://filerframe.example.invalid/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, password: "correct-horse-battery-staple" }),
          }),
        );
      assert.equal((await call()).status, 200);
      assert.equal((await call()).status, 400);
    },
  );
  assert.equal(userUpdate.where.id, "user-a");
  assert.equal(userUpdate.data.session_version.increment, 1);
  assert.match(userUpdate.data.password_hash, /^\$2[aby]\$/);
});
