import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../src/lib/server/entity-service.ts";
import { enforcePortalRateLimit } from "../src/lib/server/portal-rate-limit.ts";

process.env.AUTH_SECRET ||= "test-only-filerframe-auth-secret";

test("portal rate limit uses a keyed address hash and rejects over-limit attempts", async () => {
  const attempts = new Map();
  const observedKeys = [];
  const consume = async (key, now, policy) => {
    observedKeys.push(key);
    const next = (attempts.get(key) || 0) + 1;
    attempts.set(key, next);
    return {
      attempts: next,
      blockedUntil: next > policy.limit ? new Date(now.getTime() + policy.windowMs) : null,
    };
  };
  const request = new Request("http://localhost/api/portal", {
    headers: { "x-forwarded-for": "192.0.2.1, 10.0.0.2" },
  });
  for (let index = 0; index < 120; index += 1) await enforcePortalRateLimit(request, "portal", consume);
  await assert.rejects(
    enforcePortalRateLimit(request, "portal", consume),
    (error) => error instanceof ApiError && error.status === 429,
  );
  assert.equal(observedKeys[0], observedKeys[1]);
  assert.notEqual(observedKeys[0], "10.0.0.2");
  assert.match(observedKeys[0], /^[a-f0-9]{64}$/);
});

test("portal rate limit distinguishes client addresses", async () => {
  const keys = [];
  const consume = async (key) => {
    keys.push(key);
    return { attempts: 1, blockedUntil: null };
  };
  await enforcePortalRateLimit(
    new Request("http://localhost/api/portal", { headers: { "x-real-ip": "192.0.2.1" } }),
    "portal",
    consume,
  );
  await enforcePortalRateLimit(
    new Request("http://localhost/api/portal", { headers: { "x-real-ip": "192.0.2.2" } }),
    "portal",
    consume,
  );
  assert.notEqual(keys[0], keys[1]);
});
