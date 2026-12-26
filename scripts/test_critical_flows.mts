import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { encryptApiKey, decryptApiKey } from "../src/lib/api/crypto.ts";
import { razorpayService } from "../src/services/payments/razorpay.ts";
import { logger } from "../src/lib/utils/logger.ts";
import { handleAdminError } from "../src/lib/admin/api-error.ts";
import { z } from "zod";

// ─── 1. API Key Crypto (fail-closed in production) ──────────────────────────

test("encryptApiKey and decryptApiKey round-trip with valid secret", () => {
  const prevSecret = process.env.API_KEY_ENCRYPTION_SECRET;
  const prevEnv = process.env.NODE_ENV;
  process.env.API_KEY_ENCRYPTION_SECRET = "test-secret-key-minimum-32-chars-long";
  try {
    const encrypted = encryptApiKey("xurl_live_test_12345");
    assert.ok(encrypted.split(".").length === 3, "expected iv.tag.cipher format");
    assert.equal(decryptApiKey(encrypted), "xurl_live_test_12345");
  } finally {
    if (prevSecret === undefined) delete process.env.API_KEY_ENCRYPTION_SECRET;
    else process.env.API_KEY_ENCRYPTION_SECRET = prevSecret;
    Object.assign(process.env, { NODE_ENV: prevEnv });
  }
});

test("decryptApiKey fails closed loudly in production when secret is missing", () => {
  const prevSecret = process.env.API_KEY_ENCRYPTION_SECRET;
  const prevEnv = process.env.NODE_ENV;
  delete process.env.API_KEY_ENCRYPTION_SECRET;
  Object.assign(process.env, { NODE_ENV: "production" });
  try {
    assert.throws(
      () => decryptApiKey("deadbeef.deadbeef.deadbeef"),
      /API_KEY_ENCRYPTION_SECRET/i
    );
  } finally {
    if (prevSecret === undefined) delete process.env.API_KEY_ENCRYPTION_SECRET;
    else process.env.API_KEY_ENCRYPTION_SECRET = prevSecret;
    Object.assign(process.env, { NODE_ENV: prevEnv });
  }
});

// ─── 2. Razorpay Webhook HMAC Verification ───────────────────────────────────

test("verifyWebhookSignature validates genuine HMAC and rejects tampered/malformed signatures", () => {
  const secret = "whsec_test_123456";
  const body = JSON.stringify({ event: "payment.captured", id: "evt_1" });
  const validSig = crypto.createHmac("sha256", secret).update(body).digest("hex");

  assert.equal(razorpayService.verifyWebhookSignature(body, validSig, secret), true);
  assert.equal(razorpayService.verifyWebhookSignature(body + " ", validSig, secret), false);
  assert.equal(razorpayService.verifyWebhookSignature(body, "not-hex!", secret), false);
  assert.equal(razorpayService.verifyWebhookSignature(body, "abcd", secret), false);
  assert.equal(razorpayService.verifyWebhookSignature(body, validSig, "wrong_secret"), false);
});

// ─── 3. Structured API Latency & Error Metric Logging ────────────────────────

test("logger.apiMetric emits structured JSON with durationMs and isError", () => {
  const logs: string[] = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (msg: string) => logs.push(msg);
  console.error = (msg: string) => logs.push(msg);
  try {
    logger.apiMetric("/api/links", "POST", 201, 42);
    logger.apiMetric("/api/links", "POST", 500, 120);
  } finally {
    console.log = origLog;
    console.error = origErr;
  }

  assert.equal(logs.length, 2);
  const ok = JSON.parse(logs[0]);
  const fail = JSON.parse(logs[1]);
  assert.equal(ok.event, "api_metric");
  assert.equal(ok.data.durationMs, 42);
  assert.equal(ok.data.isError, false);
  assert.equal(fail.level, "error");
  assert.equal(fail.data.isError, true);
});

// ─── 4. Standardized Admin Error Handler ───────────────────────────────────────

test("handleAdminError maps ZodError to 400 and unexpected errors to 500 with uniform shape", async () => {
  const schema = z.object({ planId: z.string().min(1) });
  let zodErr: unknown;
  try {
    schema.parse({ planId: "" });
  } catch (err) {
    zodErr = err;
  }

  const zodRes = handleAdminError(zodErr, "Fallback", { route: "/api/admin/test" });
  assert.equal(zodRes.status, 400);
  const zodBody = (await zodRes.json()) as { success: boolean; code: string; message: string; error: string };
  assert.equal(zodBody.success, false);
  assert.equal(zodBody.code, "VALIDATION_ERROR");
  assert.equal(zodBody.message, zodBody.error);

  const notFoundRes = handleAdminError(new Error("User not found"), "Fallback", { route: "/api/admin/test" });
  assert.equal(notFoundRes.status, 404);

  const errRes = handleAdminError(new Error("Sensitive DB stack"), "Safe fallback", { route: "/api/admin/test" });
  assert.equal(errRes.status, 500);
  const errBody = (await errRes.json()) as { code: string; message: string };
  assert.equal(errBody.code, "INTERNAL_ERROR");
  assert.equal(errBody.message, "Safe fallback");
});
