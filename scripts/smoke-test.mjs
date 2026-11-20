// Read-only HTTP checks; no authenticated calls or live Base44 writes.
import assert from "node:assert/strict";
const origin = process.env.SMOKE_TEST_URL || "http://localhost:3000";
const pages = [
  "/",
  "/clients",
  "/clients/fictional-client",
  "/cases",
  "/cases/fictional-case",
  "/requests",
  "/requests/fictional-request",
  "/preview/fictional-request",
  "/documents",
  "/ai-reader",
  "/wealth",
  "/tax-history",
  "/notices",
  "/tasks",
  "/calendar",
  "/reminders",
  "/communication",
  "/reports",
  "/settings",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  `/client/${"a".repeat(64)}`,
];
for (const page of pages) {
  const response = await fetch(new URL(page, origin));
  assert.equal(response.status, 200, `Unexpected status at ${page}`);
  const html = await response.text();
  assert.ok(html.includes("FilerFrame"), `Missing document metadata at ${page}`);
  if (page.startsWith("/client/")) {
    assert.ok(response.headers.get("cache-control").includes("no-store"));
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.ok(html.includes("Checking your link"));
  }
}
const clock = await fetch(new URL("/api/time", origin));
assert.equal(clock.status, 200);
assert.ok(!Number.isNaN(Date.parse((await clock.json()).now)));
assert.equal((await fetch(new URL("/missing-page-for-smoke-test", origin))).status, 404);
console.log(`Passed: ${pages.length} page responses, the time endpoint, and the 404 response.`);
