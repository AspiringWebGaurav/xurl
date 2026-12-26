import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeNextPath } from "../src/lib/utils/redirect.ts";
import { fetchWithTimeout } from "../src/lib/utils/fetchWithTimeout.ts";

// ─── 1. sanitizeNextPath ─────────────────────────────────────────────────────

test("sanitizeNextPath rejects open-redirect and dangerous schemes", () => {
  assert.equal(sanitizeNextPath("https://evil.com"), "/app");
  assert.equal(sanitizeNextPath("http://evil.com/phish"), "/app");
  assert.equal(sanitizeNextPath("//evil.com"), "/app");
  assert.equal(sanitizeNextPath("//evil.com/path"), "/app");
  assert.equal(sanitizeNextPath("/\\evil.com"), "/app");
  assert.equal(sanitizeNextPath("javascript:alert(1)"), "/app");
  assert.equal(sanitizeNextPath("data:text/html,<script>alert(1)</script>"), "/app");
  assert.equal(sanitizeNextPath("/app\r\nSet-Cookie: evil=1"), "/app");
  assert.equal(sanitizeNextPath(""), "/app");
  assert.equal(sanitizeNextPath(null), "/app");
  assert.equal(sanitizeNextPath(undefined), "/app");
});

test("sanitizeNextPath accepts safe relative same-origin paths", () => {
  assert.equal(sanitizeNextPath("/app"), "/app");
  assert.equal(sanitizeNextPath("/#pricing?plan=pro"), "/#pricing?plan=pro");
  assert.equal(sanitizeNextPath("/dashboard/api?tab=keys#top"), "/dashboard/api?tab=keys#top");
  assert.equal(sanitizeNextPath("/admin", "/dashboard"), "/admin");
});

// ─── 2. fetchWithTimeout ─────────────────────────────────────────────────────

test("fetchWithTimeout resolves and clears timeout timer", async () => {
  const originalFetch = globalThis.fetch;
  const originalClearTimeout = globalThis.clearTimeout;
  let cleared = 0;

  globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
    cleared++;
    return originalClearTimeout(id);
  }) as typeof clearTimeout;

  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ ok: true }), { status: 200 })) as typeof fetch;

  try {
    const res = await fetchWithTimeout("https://example.com/ok", { timeoutMs: 5000 });
    assert.equal(res.status, 200);
    assert.ok(cleared >= 1, "expected clearTimeout to be called on early resolution");
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.clearTimeout = originalClearTimeout;
  }
});

test("fetchWithTimeout aborts hanging requests", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(init.signal?.reason ?? new Error("Aborted"));
      });
    })) as typeof fetch;

  try {
    await assert.rejects(
      () => fetchWithTimeout("https://example.com/hang", { timeoutMs: 40 }),
      /timed out/i
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ─── 3. safeRedis timeout cleanup + CLOSED/OPEN/HALF_OPEN breaker ───────────

test("safeRedis clears timeout on early resolve and enforces CLOSED -> OPEN -> HALF_OPEN -> CLOSED/OPEN", async () => {
  const { redisInstance, safeRedis } = await import("../src/lib/redis/client.ts");

  const fakeClient = {
    eval: async () => "ALLOW",
    set: async () => "OK",
    del: async () => 1,
    get: async () => null,
  };

  // Inject fake client and reset internal state
  const inst = redisInstance as unknown as {
    client: typeof fakeClient | null;
    breakerState: string;
    openUntil: number;
    halfOpenProbeInFlight: boolean;
    consecutiveErrors: number;
    reportSuccess: () => void;
    reportError: (err: Error) => void;
    getClient: () => typeof fakeClient | null;
    getBreakerState: () => string;
  };

  inst.client = fakeClient;
  inst.reportSuccess();
  assert.equal(inst.getBreakerState(), "CLOSED");

  // Verify timeout handle is cleared on early resolve
  const origClear = globalThis.clearTimeout;
  let clearedCount = 0;
  globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
    clearedCount++;
    return origClear(id);
  }) as typeof clearTimeout;

  try {
    const val = await safeRedis(async () => "pong", 5000);
    assert.equal(val, "pong");
    assert.ok(clearedCount >= 1, "safeRedis must clearTimeout when operation resolves early");
  } finally {
    globalThis.clearTimeout = origClear;
  }

  // Verify timeout returns null and counts as an error
  const timedOut = await safeRedis(
    () => new Promise<string>((resolve) => setTimeout(() => resolve("late"), 200)),
    25
  );
  assert.equal(timedOut, null);
  assert.equal(inst.consecutiveErrors, 1);

  // Two more errors open the breaker (threshold = 3)
  inst.reportError(new Error("boom 2"));
  inst.reportError(new Error("boom 3"));
  assert.equal(inst.getBreakerState(), "OPEN");
  assert.equal(inst.getClient(), null, "OPEN breaker must block client access");

  // Advance past cooldown -> HALF_OPEN allows exactly ONE single probe
  inst.openUntil = Date.now() - 1;
  assert.equal(inst.getBreakerState(), "HALF_OPEN");
  const probe1 = inst.getClient();
  assert.ok(probe1 !== null, "first HALF_OPEN request must be allowed as probe");
  const probe2 = inst.getClient();
  assert.equal(probe2, null, "second concurrent HALF_OPEN request must be blocked");

  // Probe failure immediately re-opens breaker
  inst.reportError(new Error("probe failed"));
  assert.equal(inst.getBreakerState(), "OPEN");

  // Advance past cooldown again -> single probe succeeds -> CLOSED
  inst.openUntil = Date.now() - 1;
  assert.ok(inst.getClient() !== null, "probe allowed after second cooldown");
  inst.reportSuccess();
  assert.equal(inst.getBreakerState(), "CLOSED");
  assert.equal(inst.consecutiveErrors, 0);
});

// ─── 4. Fail-open protection paths fall back to in-memory limiter ────────────

test("evaluateRequest falls back to in-memory limiter when safeRedis returns null", async () => {
  const { redisInstance } = await import("../src/lib/redis/client.ts");
  const { evaluateRequest } = await import("../src/lib/redis/protection.ts");

  const inst = redisInstance as unknown as {
    client: { eval: () => Promise<string | null> } | null;
    reportSuccess: () => void;
  };
  inst.client = { eval: async () => null };
  inst.reportSuccess();

  const testIp = `test-null-${Date.now()}`;
  const r1 = await evaluateRequest(testIp, "anonymous", 1);
  const r2 = await evaluateRequest(testIp, "anonymous", 1);
  const r3 = await evaluateRequest(testIp, "anonymous", 1);
  const r4 = await evaluateRequest(testIp, "anonymous", 1);

  assert.equal(r1.state, "ALLOW");
  assert.equal(r2.state, "ALLOW");
  assert.equal(r3.state, "ALLOW");
  assert.equal(r4.state, "BLOCK", "must block on 4th request via in-memory fallback when safeRedis returns null");
});

test("evaluateApiProtection falls back to in-memory limiter when Redis returns null or throws", async () => {
  const { redisInstance } = await import("../src/lib/redis/client.ts");
  const { evaluateApiProtection } = await import("../src/lib/api/protection.ts");

  const inst = redisInstance as unknown as {
    client: { eval: () => Promise<string | null> } | null;
    reportSuccess: () => void;
  };

  // Case A: Redis eval returns null (guest minuteLimit = 10)
  inst.client = { eval: async () => null };
  inst.reportSuccess();

  const keyNull = `api-null-${Date.now()}`;
  let blockedNull = false;
  for (let i = 0; i < 12; i++) {
    const res = await evaluateApiProtection({
      ip: "10.0.0.1",
      apiKeyHash: keyNull,
      userId: "u1",
      plan: "guest",
    });
    if (!res.allowed && res.status === 429) {
      blockedNull = true;
      break;
    }
  }
  assert.equal(blockedNull, true, "must fall back to in-memory limiter when Redis returns null");

  // Case B: Redis eval throws
  inst.client = {
    eval: async () => {
      throw new Error("socket hang up");
    },
  };
  inst.reportSuccess();

  const keyThrow = `api-throw-${Date.now()}`;
  let blockedThrow = false;
  for (let i = 0; i < 12; i++) {
    const res = await evaluateApiProtection({
      ip: "10.0.0.2",
      apiKeyHash: keyThrow,
      userId: "u2",
      plan: "guest",
    });
    if (!res.allowed && res.status === 429) {
      blockedThrow = true;
      break;
    }
  }
  assert.equal(blockedThrow, true, "must fall back to in-memory limiter when Redis throws");
});

// ─── 5. Expired vs Missing redirect cache ────────────────────────────────────

test("redirect-cache separates slug:expired:{slug} from slug:missing:{slug}", async () => {
  const { redisInstance } = await import("../src/lib/redis/client.ts");
  const {
    getRedirectCache,
    setNegCacheRedis,
    setExpiredCacheRedis,
  } = await import("../src/lib/redis/redirect-cache.ts");

  const store = new Map<string, string>();
  const inst = redisInstance as unknown as {
    client: {
      set: (k: string, v: string) => Promise<string>;
      del: (k: string) => Promise<number>;
      eval: (_script: string, keys: string[]) => Promise<string>;
    } | null;
    reportSuccess: () => void;
  };

  inst.client = {
    set: async (k, v) => {
      store.set(k, v);
      return "OK";
    },
    del: async (k) => (store.delete(k) ? 1 : 0),
    eval: async (_script, keys) => {
      const [cacheKey, negKey, , expiredKey] = keys;
      if (store.has(expiredKey)) return "EXPIRED";
      if (store.has(negKey)) return "NEG";
      if (store.has(cacheKey)) return `FOUND:${store.get(cacheKey)}`;
      return "MISS";
    },
  };
  inst.reportSuccess();

  await setNegCacheRedis("missing-slug", 120);
  assert.equal(store.has("slug:missing:missing-slug"), true);
  assert.equal(store.has("slug:expired:missing-slug"), false);
  assert.deepEqual(await getRedirectCache("missing-slug"), { status: "NEG" });

  await setExpiredCacheRedis("old-slug", 120);
  assert.equal(store.has("slug:expired:old-slug"), true);
  assert.equal(store.has("slug:missing:old-slug"), false);
  assert.deepEqual(await getRedirectCache("old-slug"), { status: "EXPIRED" });

  store.set("slug:live-slug", "https://example.com");
  assert.deepEqual(await getRedirectCache("live-slug"), {
    status: "FOUND",
    url: "https://example.com",
  });
});

// ─── 6. End-to-end HALF_OPEN single-probe recovery via real callers ──────────

test("HALF_OPEN single probe recovers through evaluateRequest, evaluateApiProtection, and getRedirectCache without deadlock", async () => {
  const { redisInstance } = await import("../src/lib/redis/client.ts");
  const { evaluateRequest } = await import("../src/lib/redis/protection.ts");
  const { evaluateApiProtection } = await import("../src/lib/api/protection.ts");
  const { getRedirectCache } = await import("../src/lib/redis/redirect-cache.ts");

  const inst = redisInstance as unknown as {
    client: { eval: () => Promise<string> } | null;
    openUntil: number;
    halfOpenProbeInFlight: boolean;
    reportError: (err: Error) => void;
    getBreakerState: () => string;
    getClient: () => unknown;
  };

  // Unconfigured client must never wedge halfOpenProbeInFlight
  inst.client = null;
  inst.reportError(new Error("e1"));
  inst.reportError(new Error("e2"));
  inst.reportError(new Error("e3"));
  inst.openUntil = Date.now() - 1;
  assert.equal(inst.getClient(), null);
  assert.equal(inst.halfOpenProbeInFlight, false);

  // Restore working client and verify each real caller closes the breaker from HALF_OPEN
  inst.client = { eval: async () => "ALLOW" };
  inst.openUntil = Date.now() - 1;
  assert.equal(inst.getBreakerState(), "HALF_OPEN");
  const reqRes = await evaluateRequest(`probe-req-${Date.now()}`, "anonymous", 1);
  assert.equal(reqRes.state, "ALLOW");
  assert.equal(inst.getBreakerState(), "CLOSED", "evaluateRequest must close HALF_OPEN breaker on probe success");

  // Re-open and recover through evaluateApiProtection
  inst.reportError(new Error("a1"));
  inst.reportError(new Error("a2"));
  inst.reportError(new Error("a3"));
  assert.equal(inst.getBreakerState(), "OPEN");
  inst.openUntil = Date.now() - 1;
  const apiRes = await evaluateApiProtection({
    ip: "10.0.0.9",
    apiKeyHash: `probe-api-${Date.now()}`,
    userId: "u-probe",
    plan: "guest",
  });
  assert.equal(apiRes.allowed, true);
  assert.equal(inst.getBreakerState(), "CLOSED", "evaluateApiProtection must close HALF_OPEN breaker on probe success");

  // Re-open and recover through getRedirectCache
  inst.client = { eval: async () => "MISS" };
  inst.reportError(new Error("r1"));
  inst.reportError(new Error("r2"));
  inst.reportError(new Error("r3"));
  assert.equal(inst.getBreakerState(), "OPEN");
  inst.openUntil = Date.now() - 1;
  const cacheRes = await getRedirectCache("probe-slug");
  assert.deepEqual(cacheRes, { status: "MISS" });
  assert.equal(inst.getBreakerState(), "CLOSED", "getRedirectCache must close HALF_OPEN breaker on probe success");
});
