import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Redis } from "@upstash/redis";

const require = createRequire(import.meta.url);
const { Firestore: GoogleCloudFirestore } = require("@google-cloud/firestore");
const { GoogleAuth, JWT } = require("google-auth-library");

const APPLY = process.argv.includes("--apply");

// Minimal .env.local loader (never logs values)
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));

// Collections we MUST KEEP intact (schema/config/seed/user accounts)
const PRESERVED_COLLECTIONS = new Set([
  "users",
  "system",
  "policies",
  "promo_codes",
  "partial_offers",
  "dev_flags",
]);

// Collections containing ephemeral/test/activity/sample data to wipe on --apply
const WIPEABLE_COLLECTIONS = new Set([
  "links",
  "analytics",
  "guest_sessions",
  "guest_usage",
  "banned_guests",
  "transactions",
  "orders",
  "promo_redemptions",
  "promo_activity",
  "api_logs",
  "activity_events",
  "admin_activity",
  "admin_logs",
  "custom_pricing_requests",
  "logs",
  "deletion_requests",
  "notifications",
]);

// Upstash Redis prefixes to wipe on --apply (ephemeral/test/cache/rate-limit keys)
const WIPE_REDIS_PREFIXES = [
  "slug:",
  "clicks:",
  "rate:ip:",
  "ratelimit:",
  "rate_limit:",
  "burst:ip:",
  "abuse:",
  "tokens:user:",
  "guest:device:",
  "usage:",
  "xurl:config:dynamic",
];

function getPrefix(key) {
  if (key === "xurl:config:dynamic") return "xurl:config:dynamic";
  const parts = key.split(":");
  if (parts.length >= 3 && (parts[0] === "ratelimit" || parts[0] === "rate_limit" || parts[0] === "abuse" || parts[0] === "rate" || parts[0] === "burst" || parts[0] === "tokens" || parts[0] === "guest")) {
    return `${parts[0]}:${parts[1]}:`;
  }
  return `${parts[0]}:`;
}

function shouldWipeRedisKey(key) {
  return WIPE_REDIS_PREFIXES.some((prefix) =>
    prefix === key || key.startsWith(prefix)
  );
}

async function createFirestore() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    console.log("Firestore: SKIPPED (missing Firebase Admin env vars)");
    return null;
  }

  privateKey = privateKey.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const authClient = new JWT({
    email: clientEmail,
    key: privateKey,
    scopes: [
      "https://www.googleapis.com/auth/cloud-platform",
      "https://www.googleapis.com/auth/datastore",
    ],
  });
  const auth = new GoogleAuth({ authClient });
  return new GoogleCloudFirestore({ projectId, auth, ignoreUndefinedProperties: true });
}

function createRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.REDIS_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    console.log("Redis: SKIPPED (missing Upstash Redis env vars)");
    return null;
  }
  return new Redis({ url, token });
}

async function countCollection(db, colRef) {
  const snap = await colRef.count().get();
  return snap.data().count;
}

async function deleteCollectionRecursively(db, colRef, batchSize = 200) {
  let deleted = 0;
  // Special handling for `notifications/{userId}/items/{id}` subcollections
  if (colRef.id === "notifications") {
    const parentRefs = await colRef.listDocuments();
    for (const parentRef of parentRefs) {
      const subCols = await parentRef.listCollections();
      for (const subCol of subCols) {
        deleted += await deleteCollectionRecursively(db, subCol, batchSize);
      }
      // delete parent doc if it exists
      const snap = await parentRef.get();
      if (snap.exists) {
        await parentRef.delete();
        deleted++;
      }
    }
    return deleted;
  }

  while (true) {
    const snap = await colRef.limit(batchSize).get();
    if (snap.empty) break;
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += snap.size;
    if (snap.size < batchSize) break;
  }
  return deleted;
}

async function scanAllRedisKeys(redis) {
  const keys = new Set();
  let cursor = "0";
  let iterations = 0;
  const MAX_ITERATIONS = 500;
  do {
    const res = await redis.scan(cursor, { count: 200 });
    const [nextCursor, found] = res;
    if (Array.isArray(found)) {
      for (const k of found) keys.add(k);
    }
    cursor = String(nextCursor);
    iterations++;
  } while (cursor !== "0" && iterations < MAX_ITERATIONS);
  return Array.from(keys);
}

function summarizeRedisKeys(keys) {
  const map = new Map();
  for (const k of keys) {
    const p = getPrefix(k);
    map.set(p, (map.get(p) || 0) + 1);
  }
  return Object.fromEntries(Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])));
}

async function main() {
  console.log(`=== XURL DB & Redis Cleanup (${APPLY ? "APPLY MODE" : "DRY RUN"}) ===\n`);

  const db = await createFirestore();
  if (db) {
    console.log("--- Firestore Collections (BEFORE) ---");
    const collections = await db.listCollections();
    const colMap = new Map();
    for (const col of collections.sort((a, b) => a.id.localeCompare(b.id))) {
      let count = 0;
      if (col.id === "notifications") {
        const parentRefs = await col.listDocuments();
        for (const pRef of parentRefs) {
          const itemsSnap = await pRef.collection("items").count().get();
          count += itemsSnap.data().count;
        }
        console.log(`  ${col.id}: ${count} item docs (${parentRefs.length} user buckets) [${WIPEABLE_COLLECTIONS.has(col.id) ? "WIPE" : "KEEP"}]`);
      } else {
        count = await countCollection(db, col);
        const tag = PRESERVED_COLLECTIONS.has(col.id)
          ? "KEEP"
          : WIPEABLE_COLLECTIONS.has(col.id)
            ? "WIPE"
            : "REVIEW (kept by default)";
        console.log(`  ${col.id}: ${count} docs [${tag}]`);
      }
      colMap.set(col.id, { col, count });
    }

    if (APPLY) {
      console.log("\n--- Firestore Wipe Results ---");
      for (const [id, { col }] of colMap.entries()) {
        if (!WIPEABLE_COLLECTIONS.has(id)) continue;
        const deleted = await deleteCollectionRecursively(db, col);
        console.log(`  deleted ${deleted} docs from ${id}`);
      }

      console.log("\n--- Firestore Collections (AFTER) ---");
      const afterCols = await db.listCollections();
      const afterIds = new Set(afterCols.map((c) => c.id));
      for (const id of colMap.keys()) {
        if (id === "notifications") {
          const nCol = db.collection("notifications");
          const parentRefs = await nCol.listDocuments();
          let count = 0;
          for (const pRef of parentRefs) {
            const itemsSnap = await pRef.collection("items").count().get();
            count += itemsSnap.data().count;
          }
          console.log(`  ${id}: ${count} item docs`);
        } else if (afterIds.has(id)) {
          const count = await countCollection(db, db.collection(id));
          console.log(`  ${id}: ${count} docs`);
        } else {
          console.log(`  ${id}: 0 docs (collection empty/removed)`);
        }
      }
    }
    console.log("");
  }

  const redis = createRedis();
  if (redis) {
    console.log("--- Upstash Redis Keys (BEFORE) ---");
    const keysBefore = await scanAllRedisKeys(redis);
    console.log(`  Total keys: ${keysBefore.length}`);
    console.log("  By prefix:", JSON.stringify(summarizeRedisKeys(keysBefore), null, 2));

    const toDelete = keysBefore.filter(shouldWipeRedisKey);
    const toKeep = keysBefore.filter((k) => !shouldWipeRedisKey(k));
    console.log(`  Matched for wipe: ${toDelete.length} | Preserved: ${toKeep.length}`);
    if (toKeep.length > 0) {
      console.log("  Preserved prefixes:", JSON.stringify(summarizeRedisKeys(toKeep), null, 2));
    }

    if (APPLY && toDelete.length > 0) {
      let deletedTotal = 0;
      const CHUNK = 100;
      for (let i = 0; i < toDelete.length; i += CHUNK) {
        const batch = toDelete.slice(i, i + CHUNK);
        const delCount = await redis.del(...batch);
        deletedTotal += Number(delCount) || 0;
      }
      console.log(`\n  Deleted Redis keys: ${deletedTotal}`);

      const keysAfter = await scanAllRedisKeys(redis);
      console.log("\n--- Upstash Redis Keys (AFTER) ---");
      console.log(`  Total keys: ${keysAfter.length}`);
      console.log("  By prefix:", JSON.stringify(summarizeRedisKeys(keysAfter), null, 2));
    }
    console.log("");
  }

  console.log("=== Done ===");
}

main().catch((err) => {
  console.error("Cleanup script failed:", err?.message || err);
  process.exit(1);
});
