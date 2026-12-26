import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import crypto from "crypto";
import { adminDb } from "@/lib/firebase/admin";
import {
  getRedirectCache,
  setRedirectCache,
  setNegCacheRedis,
  setExpiredCacheRedis,
} from "@/lib/redis/redirect-cache";
import { evaluateRequest } from "@/lib/redis/protection";
import { getKillSwitchState } from "@/lib/services/kill-switch";
import { getAllComputedPlanConfigs } from "@/lib/services/dynamic-config";
import { recordClick } from "@/services/analytics";
import { maybeRunDailyCleanup } from "@/lib/redis/cleanup-lock";

export const dynamic = "force-dynamic";

// Bounded in-memory L1 hot-slug cache (absorbs viral link bursts without hitting Redis/Firestore)
const L1_TTL_MS = 15_000;
const L1_MAX_ENTRIES = 500;
const l1SlugCache = new Map<
  string,
  { kind: "missing" | "expired" | "found"; url?: string; exp: number }
>();

function getL1(slug: string) {
  const entry = l1SlugCache.get(slug);
  if (!entry) return null;
  if (entry.exp <= Date.now()) {
    l1SlugCache.delete(slug);
    return null;
  }
  return entry;
}

function setL1(slug: string, kind: "missing" | "expired" | "found", url?: string) {
  if (l1SlugCache.size >= L1_MAX_ENTRIES) {
    const oldestKey = l1SlugCache.keys().next().value;
    if (oldestKey) l1SlugCache.delete(oldestKey);
  }
  l1SlugCache.set(slug, { kind, url, exp: Date.now() + L1_TTL_MS });
}

async function resolveSlugTarget(slug: string): Promise<
  | { kind: "missing" }
  | { kind: "expired" }
  | { kind: "found"; url: string }
> {
  const hot = getL1(slug);
  if (hot) {
    if (hot.kind === "found" && hot.url) return { kind: "found", url: hot.url };
    if (hot.kind === "expired") return { kind: "expired" };
    return { kind: "missing" };
  }

  const cached = await getRedirectCache(slug);
  if (cached.status === "EXPIRED") {
    setL1(slug, "expired");
    return { kind: "expired" };
  }
  if (cached.status === "NEG") {
    setL1(slug, "missing");
    return { kind: "missing" };
  }
  if (cached.status === "FOUND") {
    setL1(slug, "found", cached.url);
    return { kind: "found", url: cached.url };
  }

  const docSnap = await adminDb.collection("links").doc(slug).get();
  if (!docSnap.exists) {
    setL1(slug, "missing");
    setNegCacheRedis(slug, 120).catch(() => {});
    return { kind: "missing" };
  }

  const data = docSnap.data()!;
  const isActive = data.isActive !== false;
  let expiresAt: number | null =
    typeof data.expiresAt === "number" ? data.expiresAt : null;

  // Dynamic TTL read-time evaluation for legacy documents without explicit expiresAt
  if (expiresAt === null && data.expiresAt === undefined && data.createdUnderPlan) {
    const computedConfigs = await getAllComputedPlanConfigs();
    const planConfig =
      computedConfigs[data.createdUnderPlan as keyof typeof computedConfigs];
    if (planConfig && planConfig.ttlMs && typeof data.createdAt === "number") {
      expiresAt = data.createdAt + planConfig.ttlMs;
    }
  }

  const now = Date.now();
  const isExpired = expiresAt !== null && expiresAt < now;

  if (!isActive || isExpired) {
    setL1(slug, "expired");
    setExpiredCacheRedis(slug, 120).catch(() => {});
    return { kind: "expired" };
  }

  const ttlSec =
    expiresAt !== null ? Math.max(1, Math.floor((expiresAt - now) / 1000)) : 3600;
  setL1(slug, "found", data.originalUrl);
  setRedirectCache(slug, data.originalUrl, ttlSec).catch(() => {});
  return { kind: "found", url: data.originalUrl };
}

export default async function SlugRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!slug || !/^[a-zA-Z0-9-]{1,30}$/.test(slug)) {
    notFound();
  }

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const userAgent = hdrs.get("user-agent") || "";
  const behaviorHash = crypto
    .createHash("sha256")
    .update(`redirect:${ip}:${userAgent || "unknown"}`)
    .digest("hex");

  // 1 & 2. Run Emergency Kill Switch + Request Protection in parallel (cuts latency under load)
  const [killSwitch, protection] = await Promise.all([
    getKillSwitchState(),
    evaluateRequest(ip, "redirect_anon", -1, undefined, behaviorHash),
  ]);

  if (killSwitch.active) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[var(--ovs-paper)] text-[var(--ovs-ink)] px-6">
        <div className="max-w-md w-full rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold">Service Temporarily Paused</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            {killSwitch.reason || "Redirects are temporarily paused for maintenance. Please try again shortly."}
          </p>
        </div>
      </main>
    );
  }

  const { state } = protection;
  if (state === "BLOCK") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[var(--ovs-paper)] text-[var(--ovs-ink)] px-6">
        <div className="max-w-md w-full rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold">Too Many Requests</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Please wait a moment and try opening this link again.
          </p>
        </div>
      </main>
    );
  }
  if (state === "SLOW") {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // 3. L1 -> Redis -> Firestore resolution (let real infra errors propagate instead of swallowing as 404)
  const resolved = await resolveSlugTarget(slug);
  if (resolved.kind === "missing") {
    notFound();
  }
  if (resolved.kind === "expired") {
    redirect("/expired");
  }
  const originalUrl = resolved.url;

  // 4. Non-blocking post-response click analytics via Next.js after() (skipped for uptime/health probes)
  if (!/vercel|uptime|pingdom|healthcheck|kube-probe/i.test(userAgent)) {
    const referrer = hdrs.get("referer") || undefined;
    const country = hdrs.get("x-vercel-ip-country") || undefined;
    const uaTrimmed = userAgent.slice(0, 500) || undefined;
    after(() => {
      void recordClick(slug, {
        referrer,
        country,
        userAgent: uaTrimmed,
      }).catch(() => {});
      void maybeRunDailyCleanup().catch(() => {});
    });
  }

  redirect(originalUrl);
}
