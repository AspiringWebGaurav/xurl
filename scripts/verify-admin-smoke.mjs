#!/usr/bin/env node
/**
 * Lightweight Admin Panel smoke & contract test script.
 * Uses Node built-ins only (zero external dev dependencies).
 *
 * Usage:
 *   npm run test:admin
 *   BASE_URL=http://127.0.0.1:3000 npm run test:admin
 *   node scripts/verify-admin-smoke.mjs --static-only
 *   node scripts/verify-admin-smoke.mjs --no-spawn
 */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const args = new Set(process.argv.slice(2));
const STATIC_ONLY = args.has("--static-only");
const NO_SPAWN = args.has("--no-spawn");
const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3102").replace(/\/+$/, "");

const EXPECTED_ADMIN_ROUTE_COUNT = 33;
const EXPECTED_ADMIN_PAGE_COUNT = 12;

let passed = 0;
let failed = 0;
const failures = [];

function pass(label) {
  passed += 1;
  console.log(`  [PASS] ${label}`);
}

function fail(label, detail = "") {
  failed += 1;
  const msg = detail ? `${label} — ${detail}` : label;
  failures.push(msg);
  console.error(`  [FAIL] ${msg}`);
}

function assert(condition, label, detail = "") {
  if (condition) pass(label);
  else fail(label, detail);
}

function walkFiles(dir, matchFn, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, matchFn, acc);
    } else if (matchFn(full)) {
      acc.push(full);
    }
  }
  return acc.sort();
}

function toPosixRel(fullPath) {
  return path.relative(ROOT, fullPath).replace(/\\/g, "/");
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function extractHandlers(source) {
  const re = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*\(/g;
  const handlers = [];
  let m;
  while ((m = re.exec(source)) !== null) {
    const method = m[1];
    if (handlers.some((h) => h.method === method)) continue;

    // Locate the opening brace of the function body (skipping parameter default braces / TS object types)
    let parenDepth = 1;
    let i = m.index + m[0].length;
    while (i < source.length && parenDepth > 0) {
      if (source[i] === "(") parenDepth += 1;
      else if (source[i] === ")") parenDepth -= 1;
      i += 1;
    }

    const bodyStart = source.indexOf("{", i);
    let body = "";
    if (bodyStart !== -1) {
      let braceDepth = 0;
      let j = bodyStart;
      while (j < source.length) {
        if (source[j] === "{") braceDepth += 1;
        else if (source[j] === "}") {
          braceDepth -= 1;
          if (braceDepth === 0) {
            body = source.slice(bodyStart, j + 1);
            break;
          }
        }
        j += 1;
      }
    }

    handlers.push({
      method,
      callsVerifyAdmin: /\bverifyAdminRequest\s*\(/.test(body),
    });
  }
  return handlers;
}

function routeFileToUrlPath(relPath) {
  // src/app/api/admin/foo/[id]/route.ts -> /api/admin/foo/smoke-test-id
  return relPath
    .replace(/^src\/app/, "")
    .replace(/\/route\.ts$/, "")
    .replace(/\[[^\]]+\]/g, "smoke-test-id");
}

function pageFileToUrlPath(relPath) {
  // src/app/admin/page.tsx -> /admin
  // src/app/admin/links/page.tsx -> /admin/links
  const p = relPath.replace(/^src\/app/, "").replace(/\/page\.tsx$/, "");
  return p || "/";
}

function runStaticChecks() {
  console.log("\n=== 1. Static Contract Checks ===");

  const apiDir = path.join(ROOT, "src", "app", "api", "admin");
  const routeFiles = walkFiles(apiDir, (f) => f.endsWith("route.ts"));
  assert(
    routeFiles.length === EXPECTED_ADMIN_ROUTE_COUNT,
    `Admin API route count is ${EXPECTED_ADMIN_ROUTE_COUNT}`,
    `Found ${routeFiles.length}`
  );

  const routeSpecs = [];
  for (const fullPath of routeFiles) {
    const relPath = toPosixRel(fullPath);
    const source = fs.readFileSync(fullPath, "utf8");
    const handlers = extractHandlers(source);
    const methods = handlers.map((h) => h.method);
    const unguarded = handlers.filter((h) => !h.callsVerifyAdmin).map((h) => h.method);

    assert(methods.length > 0, `${relPath} exports HTTP method(s)`, `Found: ${methods.join(", ") || "none"}`);
    assert(
      unguarded.length === 0,
      `${relPath} calls verifyAdminRequest() inside every handler (${methods.join(", ")})`,
      `Missing verifyAdminRequest() in: ${unguarded.join(", ")}`
    );

    routeSpecs.push({
      relPath,
      urlPath: routeFileToUrlPath(relPath),
      methods,
    });
  }

  // Ensure previously flagged unused secured routes are intact
  const relSet = new Set(routeSpecs.map((r) => r.relPath));
  assert(
    relSet.has("src/app/api/admin/links/[slug]/route.ts"),
    "Unused secured route /api/admin/links/[slug] is present"
  );
  assert(
    relSet.has("src/app/api/admin/users/list/route.ts"),
    "Unused secured route /api/admin/users/list is present"
  );

  const adminPagesDir = path.join(ROOT, "src", "app", "admin");
  const pageFiles = walkFiles(adminPagesDir, (f) => f.endsWith("page.tsx"));
  assert(
    pageFiles.length === EXPECTED_ADMIN_PAGE_COUNT,
    `Admin page count is ${EXPECTED_ADMIN_PAGE_COUNT}`,
    `Found ${pageFiles.length}`
  );
  const pagePaths = pageFiles.map((f) => pageFileToUrlPath(toPosixRel(f)));

  // Contract checks for fixed admin pages & shells
  const linksSrc = readUtf8("src/app/admin/links/page.tsx");
  assert(linksSrc.includes("totalClicks"), "admin/links uses totalClicks field");
  assert(linksSrc.includes("lift_guest_lock"), "admin/links wires lift_guest_lock action");
  assert(linksSrc.includes("extend_expiry"), "admin/links wires extend_expiry action");

  const promoSrc = readUtf8("src/app/admin/promo-codes/page.tsx");
  assert(promoSrc.includes('"fixed"'), 'admin/promo-codes uses discountType "fixed"');
  assert(promoSrc.includes('"free_plan"'), 'admin/promo-codes uses discountType "free_plan"');
  assert(!promoSrc.includes('"flat"'), 'admin/promo-codes does NOT use deprecated "flat"');

  const grantSrc = readUtf8("src/app/admin/grant-plan/page.tsx");
  assert(
    /import\s*\{[^}]*ManageGiftsModal[^}]*\}/.test(grantSrc) && /<ManageGiftsModal\b/.test(grantSrc),
    "admin/grant-plan imports and renders ManageGiftsModal"
  );

  const appShellSrc = readUtf8("src/components/shell/AppShell.tsx");
  assert(
    appShellSrc.includes('fetch("/api/admin/session"') && appShellSrc.includes("res.ok"),
    "AppShell.tsx gates Admin icon via fetch(\"/api/admin/session\") and checks res.ok"
  );

  const adminShellSrc = readUtf8("src/components/admin/AdminShell.tsx");
  assert(
    adminShellSrc.includes("isolate") &&
      adminShellSrc.includes("z-0") &&
      adminShellSrc.includes("z-10"),
    "AdminShell.tsx enforces active pill stacking context (isolate + z-0/z-10)"
  );

  return { routeSpecs, pagePaths };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function isServerUp(baseUrl) {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/public/kill-switch`, {}, 2000);
    return res.status > 0;
  } catch {
    return false;
  }
}

async function startTempServer(baseUrl) {
  const parsed = new URL(baseUrl);
  const host = parsed.hostname || "127.0.0.1";
  const port = parsed.port || "3102";
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");

  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    throw new Error("No production build found (.next/BUILD_ID missing). Run `npm run build` first.");
  }

  console.log(`\nStarting temporary Next.js server on ${host}:${port} ...`);
  const child = spawn(process.execPath, [nextBin, "start", "-H", host, "-p", port], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NODE_ENV: "production" },
  });

  let stderrBuf = "";
  child.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString();
  });

  const maxWaitMs = 30000;
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (child.exitCode !== null) {
      throw new Error(`Server exited early with code ${child.exitCode}: ${stderrBuf.trim()}`);
    }
    if (await isServerUp(baseUrl)) {
      console.log(`Server is ready at ${baseUrl}`);
      return child;
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  await stopTempServer(child);
  throw new Error(`Timed out waiting for server at ${baseUrl} (${stderrBuf.trim()})`);
}

async function stopTempServer(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === "win32") {
      await new Promise((resolve) => {
        const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
        killer.on("close", resolve);
        killer.on("error", resolve);
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch {
    try {
      child.kill();
    } catch {
      // ignore
    }
  }
}

async function runLiveChecks(routeSpecs, pagePaths) {
  console.log(`\n=== 2. Live HTTP Checks (${BASE_URL}) ===`);

  let spawnedChild = null;
  try {
    const alreadyUp = await isServerUp(BASE_URL);
    if (!alreadyUp) {
      if (NO_SPAWN) {
        fail(`Server unreachable at ${BASE_URL}`, "passed --no-spawn");
        return;
      }
      spawnedChild = await startTempServer(BASE_URL);
    } else {
      console.log(`Using already-running server at ${BASE_URL}`);
    }

    // Public endpoints & home page
    const homeRes = await fetchWithTimeout(`${BASE_URL}/`);
    assert(homeRes.status === 200, "GET / returns 200", `Got ${homeRes.status}`);

    const ksRes = await fetchWithTimeout(`${BASE_URL}/api/public/kill-switch`);
    let ksJson = null;
    try {
      ksJson = await ksRes.json();
    } catch {
      // checked below
    }
    assert(
      ksRes.status === 200 && ksJson && typeof ksJson.active === "boolean",
      "GET /api/public/kill-switch returns 200 with boolean active",
      `status=${ksRes.status}, body=${JSON.stringify(ksJson)}`
    );

    const cfgRes = await fetchWithTimeout(`${BASE_URL}/api/config/public`);
    let cfgJson = null;
    try {
      cfgJson = await cfgRes.json();
    } catch {
      // checked below
    }
    assert(
      cfgRes.status === 200 && cfgJson && typeof cfgJson === "object" && "config" in cfgJson,
      "GET /api/config/public returns 200 with config JSON",
      `status=${cfgRes.status}`
    );

    // All 12 /admin/* pages
    for (const pagePath of pagePaths) {
      const res = await fetchWithTimeout(`${BASE_URL}${pagePath}`, { redirect: "manual" });
      assert(res.status === 200, `GET ${pagePath} returns 200`, `Got ${res.status}`);
    }

    // All 33 /api/admin/* routes, every exported HTTP method -> MUST return 401 unauthenticated
    let methodChecks = 0;
    for (const spec of routeSpecs) {
      for (const method of spec.methods) {
        methodChecks += 1;
        const headers = {};
        let body;
        if (method === "POST" || method === "PATCH" || method === "PUT") {
          headers["Content-Type"] = "application/json";
          body = "{}";
        }
        const res = await fetchWithTimeout(`${BASE_URL}${spec.urlPath}`, {
          method,
          headers,
          body,
        });
        assert(
          res.status === 401,
          `${method} ${spec.urlPath} returns 401 unauthenticated`,
          `Got ${res.status}`
        );
      }
    }
    console.log(`  Checked ${methodChecks} unauthenticated HTTP method(s) across ${routeSpecs.length} admin API route files.`);

    // Session endpoint contract & invalid/malformed auth header checks
    const sessionUnauth = await fetchWithTimeout(`${BASE_URL}/api/admin/session`);
    let sessionUnauthJson = null;
    try {
      sessionUnauthJson = await sessionUnauth.json();
    } catch {
      // checked below
    }
    assert(
      sessionUnauth.status === 401 && sessionUnauthJson?.isAdmin === false,
      "GET /api/admin/session unauthenticated returns 401 with isAdmin=false",
      `status=${sessionUnauth.status}, body=${JSON.stringify(sessionUnauthJson)}`
    );

    const invalidAuthCases = [
      { label: "malformed Bearer token", header: "Bearer invalid.token.smoke" },
      { label: "empty Bearer token", header: "Bearer " },
      { label: "non-Bearer Basic scheme", header: "Basic dGVzdDp0ZXN0" },
    ];
    for (const tc of invalidAuthCases) {
      const res = await fetchWithTimeout(`${BASE_URL}/api/admin/session`, {
        headers: { Authorization: tc.header },
      });
      let json = null;
      try {
        json = await res.json();
      } catch {
        // checked below
      }
      assert(
        res.status === 401 && json?.isAdmin === false,
        `GET /api/admin/session rejects ${tc.label} with 401 & isAdmin=false`,
        `status=${res.status}, body=${JSON.stringify(json)}`
      );
    }

    const forgedTokenTargets = [
      { method: "PATCH", path: "/api/admin/links/smoke-test-id", body: "{}" },
      { method: "DELETE", path: "/api/admin/links/smoke-test-id" },
      { method: "PATCH", path: "/api/admin/links/batch", body: "{}" },
      { method: "GET", path: "/api/admin/users/list" },
      { method: "POST", path: "/api/admin/promo-codes", body: "{}" },
      { method: "POST", path: "/api/admin/grant-plan", body: "{}" },
    ];
    for (const target of forgedTokenTargets) {
      const headers = { Authorization: "Bearer invalid.token.smoke" };
      if (target.body !== undefined) headers["Content-Type"] = "application/json";
      const res = await fetchWithTimeout(`${BASE_URL}${target.path}`, {
        method: target.method,
        headers,
        body: target.body,
      });
      assert(
        res.status === 401,
        `${target.method} ${target.path} rejects malformed Bearer token with 401`,
        `Got ${res.status}`
      );
    }
  } finally {
    if (spawnedChild) {
      console.log("Stopping temporary Next.js server...");
      await stopTempServer(spawnedChild);
    }
  }
}

async function main() {
  try {
    const { routeSpecs, pagePaths } = runStaticChecks();
    if (!STATIC_ONLY) {
      await runLiveChecks(routeSpecs, pagePaths);
    }
  } catch (err) {
    fail("Unexpected test runner error", err instanceof Error ? err.message : String(err));
  }

  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    console.error("\nFailures:");
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
}

main();
