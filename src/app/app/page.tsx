"use client";

import * as React from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  ImageOff,
  Link2,
  Lock,
  QrCode,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BorderBeam } from "@/components/ui/border-beam";
import { BrandLoader, BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { QrModal } from "@/components/shortener/QrModal";
import { UrlPasteButton } from "@/components/shortener/UrlPasteButton";
import { useUrlPaste } from "@/components/shortener/useUrlPaste";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { getDeviceFingerprint, getOrCreateGuestSessionId } from "@/lib/utils/fingerprint";
import { PLAN_CONFIGS, formatPlanTtl } from "@/lib/plans";

interface LinkItem {
  slug: string;
  originalUrl: string;
  shortUrl?: string;
  title?: string;
  totalClicks?: number;
  createdAt?: number;
  expiresAt?: number | null;
}

interface QuotaInfo {
  plan: string;
  used: number;
  limit: number;
  activeLinks: number;
  giftedLinksAvailable: number;
  cooldownRemainingMs: number;
  canCreateFreeLink: boolean;
  isCurated: boolean;
}

function formatCooldownShort(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  if (mins > 0) return `${mins}m`;
  return `${totalSec}s`;
}

export default function AppWorkbenchPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [originalUrl, setOriginalUrl] = React.useState("");
  const [customSlug, setCustomSlug] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [slugStatus, setSlugStatus] = React.useState<"idle" | "checking" | "available" | "taken">("idle");
  const [submitting, setSubmitting] = React.useState(false);
  const [links, setLinks] = React.useState<LinkItem[]>([]);
  const [loadingLinks, setLoadingLinks] = React.useState(false);
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);
  const [qrItem, setQrItem] = React.useState<{ url: string; slug: string } | null>(null);
  const [quotaInfo, setQuotaInfo] = React.useState<QuotaInfo | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [latestLink, setLatestLink] = React.useState<LinkItem | null>(null);
  const [guestUsedLink, setGuestUsedLink] = React.useState<LinkItem | null>(null);
  const [guestTtlMs, setGuestTtlMs] = React.useState<number>(PLAN_CONFIGS.guest.ttlMs);
  const destUrlInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (user) return;
    let active = true;
    fetchWithTimeout("/api/config/public")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const ttl = data?.computedPlans?.guest?.ttlMs;
        if (active && typeof ttl === "number") {
          setGuestTtlMs(ttl);
        }
      })
      .catch(() => {
        // Keep PLAN_CONFIGS.guest default
      });
    return () => {
      active = false;
    };
  }, [user]);

  const {
    pasteError,
    pasted,
    shakeKey,
    clearError,
    handlePasteEvent,
    handleDropEvent,
    handlePasteButtonClick,
  } = useUrlPaste({
    onValue: setOriginalUrl,
  });

  const isImageError = pasteError?.kind === "image";

  const mouseX = useMotionValue(240);
  const mouseY = useMotionValue(120);
  const spotlight = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, rgba(196, 220, 82, 0.14), transparent 72%)`;

  const handleCardPointerMove = (e: React.PointerEvent<HTMLFormElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const loadLinks = React.useCallback(async () => {
    if (!user) return;
    setLoadingLinks(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/links?pageSize=30", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLinks(Array.isArray(data.links) ? data.links : []);
      if (data.plan || data.limit !== undefined || data.freeUsageCount !== undefined) {
        const planName = String(data.plan || "free");
        const isFree = planName === "free";
        const gifted = Math.max(0, Number(data.giftedLinksAvailable ?? 0));
        const used = isFree
          ? Math.max(0, Number(data.freeUsageCount ?? data.totalLinksEver ?? 0))
          : Math.max(0, Number(data.totalLinksEver ?? data.paidLinksCreated ?? data.activeLinks ?? 0));
        const limit = isFree
          ? Math.max(0, Number(data.freeMaxUses ?? data.limit ?? PLAN_CONFIGS.free.maxUses ?? 5))
          : Math.max(0, Number(data.limit ?? 0));
        const cooldownMs = isFree ? Math.max(0, Number(data.cooldownRemainingMs ?? 0)) : 0;
        const canCreateFree =
          data.canCreateFreeLink !== undefined
            ? Boolean(data.canCreateFreeLink)
            : used < limit && cooldownMs === 0;
        setQuotaInfo({
          plan: planName,
          used,
          limit,
          activeLinks: Math.max(0, Number(data.activeLinks ?? (data.links?.length || 0))),
          giftedLinksAvailable: gifted,
          cooldownRemainingMs: cooldownMs,
          canCreateFreeLink: canCreateFree,
          isCurated: Boolean(data.isCurated),
        });
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingLinks(false);
    }
  }, [user, getIdToken]);

  const checkGuestStatus = React.useCallback(async (signal?: { active: boolean }) => {
    try {
      const fingerprint = await getDeviceFingerprint();
      const headers: Record<string, string> = {};
      if (fingerprint) headers["x-device-fingerprint"] = fingerprint;
      const res = await fetchWithTimeout("/api/guest-status", {
        headers,
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        active?: boolean;
        slug?: string;
        originalUrl?: string;
        createdAt?: number;
      };
      if (signal && !signal.active) return;
      if (data.active && data.slug) {
        const usedItem: LinkItem = {
          slug: data.slug,
          originalUrl: data.originalUrl || "",
          shortUrl: `${window.location.origin}/${data.slug}`,
          createdAt: data.createdAt,
        };
        setGuestUsedLink(usedItem);
        setLinks([usedItem]);
      } else {
        setGuestUsedLink(null);
      }
    } catch {
      // Non-fatal; fail quietly
    }
  }, []);

  React.useEffect(() => {
    if (authLoading) return;
    if (user) {
      queueMicrotask(() => {
        setGuestUsedLink(null);
        void loadLinks();
      });
      return;
    }
    const signal = { active: true };
    queueMicrotask(() => {
      setLinks([]);
      setQuotaInfo(null);
      setLatestLink(null);
      setCustomSlug("");
      setSlugStatus("idle");
      setDrawerOpen(false);
      setLoadingLinks(false);
      void checkGuestStatus(signal);
    });
    return () => {
      signal.active = false;
    };
  }, [authLoading, user, loadLinks, checkGuestStatus]);

  // Debounced custom slug check
  React.useEffect(() => {
    const clean = customSlug.trim();
    if (!clean || clean.length < 2) {
      queueMicrotask(() => setSlugStatus("idle"));
      return;
    }
    const timer = setTimeout(async () => {
      setSlugStatus("checking");
      try {
        const res = await fetchWithTimeout(`/api/check-slug?slug=${encodeURIComponent(clean)}`);
        if (!res.ok) {
          setSlugStatus("idle");
          return;
        }
        const data = await res.json();
        setSlugStatus(data.available ? "available" : "taken");
      } catch {
        setSlugStatus("idle");
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [customSlug]);

  const handleShorten = async (e: React.FormEvent) => {
    e.preventDefault();
    let url = originalUrl.trim();
    if (!url) {
      toast.warning("Please enter a URL to shorten.");
      return;
    }
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-device-type": window.innerWidth < 768 ? "mobile" : "desktop",
      };
      const [fingerprint, guestSessionId] = await Promise.all([
        getDeviceFingerprint(),
        !user ? getOrCreateGuestSessionId() : Promise.resolve(null),
      ]);
      if (fingerprint) headers["x-device-fingerprint"] = fingerprint;
      if (guestSessionId) headers["x-guest-session-id"] = guestSessionId;
      if (user) {
        const token = await getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetchWithTimeout("/api/links", {
        method: "POST",
        headers,
        body: JSON.stringify({
          originalUrl: url,
          customSlug: customSlug.trim() || undefined,
          title: title.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (!user && data?.code === "GUEST_LIMIT") {
          void checkGuestStatus();
        } else if (user && (res.status === 403 || res.status === 429 || data?.code === "LIMIT_REACHED" || data?.code === "COOLDOWN_ACTIVE")) {
          void loadLinks();
        }
        const msg = data?.message || data?.error || "Failed to create short link.";
        toast.error(msg);
        return;
      }

      const shortUrl = data.shortUrl || `${window.location.origin}/${data.slug}`;
      const newItem: LinkItem = {
        slug: data.slug,
        originalUrl: data.originalUrl || url,
        shortUrl,
        title: title.trim() || undefined,
        totalClicks: 0,
        createdAt: data.createdAt || Date.now(),
        expiresAt: data.expiresAt ?? null,
      };
      setLinks((prev) => [newItem, ...prev.filter((l) => l.slug !== newItem.slug)]);
      setLatestLink(newItem);
      if (!user) {
        setGuestUsedLink(newItem);
      } else {
        void loadLinks();
      }
      setOriginalUrl("");
      setCustomSlug("");
      setTitle("");
      setSlugStatus("idle");
      toast.success("Short link created!");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!user) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/links", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slug }),
      });
      if (!res.ok) {
        toast.error("Could not delete link");
        return;
      }
      setLinks((prev) => prev.filter((l) => l.slug !== slug));
      setLatestLink((prev) => (prev?.slug === slug ? null : prev));
      toast.success(`Deleted /${slug}`);
      void loadLinks();
    } catch {
      toast.error("Network error");
    }
  };

  const handleCopy = async (item: LinkItem) => {
    const url = item.shortUrl || `${window.location.origin}/${item.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(item.slug);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedSlug(null), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const resolveShortUrl = (item: LinkItem) =>
    item.shortUrl ||
    `${typeof window !== "undefined" ? window.location.origin : "https://xurl.eu.cc"}/${item.slug}`;

  const guestTtlLabel =
    guestTtlMs > 0 ? formatPlanTtl(guestTtlMs).toLowerCase() : "permanent";

  const isFreeCooldown = Boolean(
    user &&
      quotaInfo?.plan === "free" &&
      quotaInfo.cooldownRemainingMs > 0 &&
      quotaInfo.giftedLinksAvailable <= 0,
  );
  const isSignedInLimitReached = Boolean(
    user &&
      quotaInfo &&
      quotaInfo.limit > 0 &&
      quotaInfo.used >= quotaInfo.limit &&
      quotaInfo.giftedLinksAvailable <= 0,
  );

  return (
    <AppShell
      fitViewport
      footerLinksNewTab
      maxWidth="max-w-3xl"
      title="Shorten Workbench"
      subtitle="Permanent short links with custom aliases and instant QR codes."
      action={
        <div className="flex items-center gap-2 flex-wrap">
          {user && quotaInfo?.plan ? (
            <span className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-[11px] font-medium border border-[var(--ovs-line)] bg-[var(--ovs-card)] uppercase tracking-wider tabular-nums">
              {quotaInfo.plan}
              {quotaInfo.limit > 0 ? ` · ${quotaInfo.used}/${quotaInfo.limit}` : ""}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-controls="recent-links-drawer"
            className="h-9 px-3.5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--ovs-accent)]" />
            <span>Recent</span>
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[11px] font-mono inline-flex items-center justify-center tabular-nums">
              {links.length}
            </span>
          </button>
          <Link
            href="/dashboard"
            className="h-9 px-3.5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 transition-colors"
          >
            <span>All links</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      }
    >
      {/* Single-view centered workbench card */}
      <motion.form
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        onSubmit={handleShorten}
        onPointerMove={handleCardPointerMove}
        className="relative w-full shrink-0 overflow-hidden rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5 sm:p-6 shadow-[0_18px_50px_-30px_rgba(16,21,13,0.28)]"
      >
        {!prefersReducedMotion ? (
          <>
            <BorderBeam durationSec={11} className="m-0" />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-0"
              style={{ background: spotlight }}
            />
          </>
        ) : null}

        <div className="relative z-10 space-y-3 sm:space-y-4">
        <AnimatePresence mode="wait" initial={false}>
        {!authLoading && !user && guestUsedLink ? (
          <motion.div
            key="guest-used"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <h2 className="text-[16px] font-semibold tracking-tight text-[var(--ovs-ink)]">
                    Free guest link used
                  </h2>
                  <p className="text-[13px] leading-relaxed text-[var(--ovs-ink2)]">
                    You&apos;ve used your 1 {guestTtlLabel} guest link. Sign in free to create more links and custom aliases.
                  </p>
                </div>
              </div>
              <Link
                href="/login?next=/app"
                className="h-10 px-5 rounded-xl bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Sign in free</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="font-mono text-[14px] font-semibold text-[var(--ovs-accent)] truncate">
                  {resolveShortUrl(guestUsedLink)}
                </p>
                {guestUsedLink.originalUrl ? (
                  <p className="text-[12px] text-[var(--ovs-ink2)] truncate">
                    → {guestUsedLink.originalUrl}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(guestUsedLink)}
                  className="h-9 px-3 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSlug === guestUsedLink.slug ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSlug === guestUsedLink.slug ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQrItem({ url: resolveShortUrl(guestUsedLink), slug: guestUsedLink.slug })}
                  aria-label="Show QR code"
                  className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
                <a
                  href={resolveShortUrl(guestUsedLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open short link in new tab"
                  className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.div>
        ) : isFreeCooldown || isSignedInLimitReached ? (
          <motion.div
            key={isFreeCooldown ? "free-cooldown" : "plan-limit"}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center shrink-0">
                  {isFreeCooldown ? (
                    <Clock className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <h2 className="text-[16px] font-semibold tracking-tight text-[var(--ovs-ink)] capitalize">
                    {isFreeCooldown
                      ? `Cooldown active · ${formatCooldownShort(quotaInfo!.cooldownRemainingMs)}`
                      : `${quotaInfo!.plan} plan limit reached`}
                  </h2>
                  <p className="text-[13px] leading-relaxed text-[var(--ovs-ink2)]">
                    {isFreeCooldown
                      ? "Your free plan enforces a cooldown between link creations. Upgrade for instant access."
                      : `You've used all ${quotaInfo!.limit} lifetime links on your ${quotaInfo!.plan} plan. Deleting links does not reset lifetime usage.`}
                  </p>
                </div>
              </div>
              <Link
                href="/pricing"
                className="h-10 px-5 rounded-xl bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Upgrade plan</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {latestLink ? (
              <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono text-[14px] font-semibold text-[var(--ovs-accent)] truncate">
                    {resolveShortUrl(latestLink)}
                  </p>
                  <p className="text-[12px] text-[var(--ovs-ink2)] truncate">
                    → {latestLink.originalUrl}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(latestLink)}
                    className="h-9 px-3 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSlug === latestLink.slug ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSlug === latestLink.slug ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrItem({ url: resolveShortUrl(latestLink), slug: latestLink.slug })}
                    aria-label="Show QR code"
                    className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : null}
          </motion.div>
        ) : (
        <motion.div
          key="workbench-form"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className="space-y-3 sm:space-y-4"
        >
        <div className="space-y-1.5 sm:space-y-2">
          <label
            htmlFor="dest-url"
            className="block text-[13px] font-medium text-[var(--ovs-ink)]"
          >
            Destination URL
          </label>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropEvent}
              className={`sm:flex-1 shrink-0 flex items-center gap-2 h-11 min-h-11 sm:h-12 sm:min-h-12 pl-3.5 pr-2 sm:pr-1.5 rounded-2xl border bg-[var(--ovs-paper)] transition-all overflow-hidden ${
                pasteError
                  ? "border-[#b4484c]/75 dark:border-[#e2787c]/75 ring-2 ring-[#b4484c]/15 dark:ring-[#e2787c]/20"
                  : "border-[var(--ovs-line)] focus-within:border-[var(--ovs-accent)] focus-within:ring-2 focus-within:ring-[var(--ovs-accent)]/20"
              }`}
            >
              {isImageError ? (
                <ImageOff className="w-4 h-4 shrink-0 text-[#b4484c] dark:text-[#e2787c]" aria-hidden="true" />
              ) : (
                <Link2 className="w-4 h-4 shrink-0 text-[var(--ovs-accent)]" aria-hidden="true" />
              )}
              <input
                ref={destUrlInputRef}
                id="dest-url"
                type="text"
                inputMode="url"
                value={originalUrl}
                onChange={(e) => {
                  setOriginalUrl(e.target.value);
                  if (pasteError) clearError();
                }}
                onPaste={handlePasteEvent}
                placeholder="https://example.com/long-url"
                aria-invalid={pasteError ? true : undefined}
                aria-describedby={pasteError ? "dest-url-paste-error" : undefined}
                className="flex-1 h-full min-w-0 bg-transparent outline-none text-[14px] sm:text-[15px] pr-1 text-ellipsis placeholder:truncate"
              />
              {originalUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setOriginalUrl("");
                    clearError();
                    destUrlInputRef.current?.focus();
                  }}
                  aria-label="Clear URL"
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 text-[var(--ovs-ink2)] hover:bg-black/6 dark:hover:bg-white/10 hover:text-[var(--ovs-ink)] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
              <span className="hidden sm:inline-flex shrink-0">
                <UrlPasteButton
                  onClick={handlePasteButtonClick}
                  pasted={pasted}
                  hasError={Boolean(pasteError)}
                  variant="workbench"
                />
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="sm:hidden shrink-0">
                <UrlPasteButton
                  onClick={handlePasteButtonClick}
                  pasted={pasted}
                  hasError={Boolean(pasteError)}
                  variant="workbench"
                  size="action"
                />
              </span>
              <button
                type="submit"
                disabled={submitting || slugStatus === "taken"}
                className="flex-1 sm:flex-initial h-11 sm:h-12 px-6 rounded-2xl bg-[var(--ovs-ink)] text-[var(--ovs-paper)] font-semibold text-[14.5px] inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <BrandLoader size="sm" decorative />
                    Creating…
                  </>
                ) : (
                  <>
                    Shorten link
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
          {pasteError ? (
            <div
              key={shakeKey}
              id="dest-url-paste-error"
              role="alert"
              aria-live="assertive"
              className={`mt-1.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12px] sm:text-[12.5px] font-medium border xurl-input-shake ${
                isImageError
                  ? "bg-[#b4484c]/10 dark:bg-[#e2787c]/12 border-[#b4484c]/30 dark:border-[#e2787c]/30 text-[#922d31] dark:text-[#f2a6a9]"
                  : "bg-amber-500/10 dark:bg-amber-400/12 border-amber-600/25 dark:border-amber-400/25 text-amber-800 dark:text-amber-200"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {isImageError ? (
                  <ImageOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="leading-snug">{pasteError.message}</span>
              </span>
              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss notice"
                className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
          <div className="space-y-1 sm:space-y-1.5">
            <label
              htmlFor="custom-slug"
              className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--ovs-ink)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
              <span>Custom alias</span>
              <span className="text-[12px] font-normal text-[var(--ovs-ink2)]">optional</span>
            </label>
            {!authLoading && !user ? (
              <div className="flex items-center justify-between gap-2 h-10 sm:h-11 pl-3 pr-1.5 rounded-xl border border-dashed border-[var(--ovs-line)] bg-[var(--ovs-paper)]/65">
                <span className="font-mono text-xs text-[var(--ovs-ink2)] truncate">
                  xurl.eu.cc/<span className="opacity-55">your-slug</span>
                </span>
                <Link
                  href="/login?next=/app"
                  className="h-7 sm:h-8 px-3 rounded-lg border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[12px] font-medium text-[var(--ovs-ink)] inline-flex items-center gap-1.5 shrink-0 hover:border-[var(--ovs-accent)]/50 hover:text-[var(--ovs-accent)] transition-colors"
                >
                  <Lock className="w-3 h-3 opacity-75" aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center h-10 sm:h-11 px-3 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] focus-within:border-[var(--ovs-accent)] focus-within:ring-2 focus-within:ring-[var(--ovs-accent)]/20 transition-all">
                <span className="font-mono text-xs text-[var(--ovs-ink2)] shrink-0">xurl.eu.cc/</span>
                <input
                  id="custom-slug"
                  type="text"
                  value={customSlug}
                  onChange={(e) => setCustomSlug(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 30))}
                  placeholder="launch-2026"
                  disabled={!user}
                  className="flex-1 h-full min-w-0 bg-transparent outline-none font-mono text-base sm:text-sm disabled:opacity-50"
                />
                {slugStatus === "checking" ? <BrandLoader size="xs" decorative className="text-[var(--ovs-ink2)]" /> : null}
                {slugStatus === "available" ? <span className="text-[11px] font-medium text-[var(--ovs-accent)]">Free</span> : null}
                {slugStatus === "taken" ? <span className="text-[11px] font-medium text-red-500">Taken</span> : null}
              </div>
            )}
          </div>

          <div className="space-y-1 sm:space-y-1.5">
            <label
              htmlFor="link-title"
              className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--ovs-ink)]"
            >
              <span>Label</span>
              <span className="text-[12px] font-normal text-[var(--ovs-ink2)]">optional</span>
            </label>
            <input
              id="link-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 80))}
              placeholder="Product launch post"
              className="w-full h-10 sm:h-11 px-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] outline-none focus:border-[var(--ovs-accent)] focus:ring-2 focus:ring-[var(--ovs-accent)]/20 transition-all text-base sm:text-sm"
            />
          </div>
        </div>

        {/* Bounded inline result strip (never overflows viewport height) */}
        <AnimatePresence initial={false}>
          {latestLink ? (
            <motion.div
              key={latestLink.slug}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="relative z-10 rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-paper)]/85 px-3.5 py-2.5 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <p className="font-mono text-[13.5px] font-semibold text-[var(--ovs-accent)] truncate">
                  {resolveShortUrl(latestLink)}
                </p>
                <p className="text-[11px] text-[var(--ovs-ink2)] truncate">
                  → {latestLink.originalUrl}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(latestLink)}
                  className="h-9 px-3 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSlug === latestLink.slug ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSlug === latestLink.slug ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQrItem({ url: resolveShortUrl(latestLink), slug: latestLink.slug })}
                  aria-label="Show QR code"
                  className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        </motion.div>
        )}
        </AnimatePresence>

        {/* Integrated status & legal footer bar */}
        <div className="relative z-10 pt-2.5 sm:pt-3.5 border-t border-[var(--ovs-line)]/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 text-[11.5px] sm:text-[12px] text-[var(--ovs-ink2)]">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-h-[20px]">
            {authLoading ? (
              <span className="inline-block h-3.5 w-44 rounded-full bg-[var(--ovs-ink)]/6 animate-pulse" />
            ) : !user ? (
              <>
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                    guestUsedLink ? "bg-[var(--ovs-ink2)]/60" : "bg-[var(--ovs-accent)]"
                  }`}
                  aria-hidden="true"
                />
                <span>
                  Guest mode:{" "}
                  <strong className="font-medium text-[var(--ovs-ink)]">
                    {guestUsedLink ? "1/1 used" : `1 ${guestTtlLabel} link`}
                  </strong>
                </span>
                <Link
                  href="/policies#guest-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 decoration-[var(--ovs-line)] hover:text-[var(--ovs-ink)] hover:decoration-[var(--ovs-accent)] transition-colors"
                >
                  Policy
                </Link>
              </>
            ) : (
              <>
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                    isFreeCooldown || isSignedInLimitReached
                      ? "bg-[var(--ovs-ink2)]/60"
                      : "bg-[var(--ovs-accent)]"
                  }`}
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-medium text-[var(--ovs-ink)] capitalize">
                    {quotaInfo?.plan ? quotaInfo.plan : "Signed in"}
                  </strong>
                  {quotaInfo && quotaInfo.limit > 0
                    ? ` (${quotaInfo.used} of ${quotaInfo.limit} lifetime links used)`
                    : " — custom aliases unlocked"}
                  {quotaInfo && quotaInfo.giftedLinksAvailable > 0
                    ? ` · +${quotaInfo.giftedLinksAvailable} gift`
                    : ""}
                </span>
              </>
            )}
          </div>

          <nav
            aria-label="Legal policies"
            className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11.5px]"
          >
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ovs-ink)] underline underline-offset-2 decoration-transparent hover:decoration-[var(--ovs-line)] transition-colors"
            >
              Terms
            </Link>
            <Link
              href="/policies#acceptable-use"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ovs-ink)] underline underline-offset-2 decoration-transparent hover:decoration-[var(--ovs-line)] transition-colors"
            >
              Acceptable use
            </Link>
            <Link
              href="/policies#code-of-conduct"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ovs-ink)] underline underline-offset-2 decoration-transparent hover:decoration-[var(--ovs-line)] transition-colors"
            >
              Code of conduct
            </Link>
          </nav>
        </div>
        </div>
      </motion.form>

      {/* Slide-over Recent Links Drawer (keeps /app zero-scroll across all viewports) */}
      <AnimatePresence>
        {drawerOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
            />
            <motion.aside
              id="recent-links-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Recent links"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 280 }}
              className="fixed right-0 top-0 bottom-0 z-[60] w-[400px] max-w-[92vw] bg-[var(--ovs-card)] border-l border-[var(--ovs-line)] shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--ovs-line)] shrink-0">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--ovs-accent)]" />
                  <h2 className="text-base font-semibold tracking-tight">Recent Links</h2>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--ovs-ink)]/6 text-[11px] font-mono text-[var(--ovs-ink2)]">
                    {links.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close recent links"
                  className="w-10 h-10 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 overscroll-contain">
                {loadingLinks ? (
                  <BrandLoaderCard label="Loading your links…" className="p-6" />
                ) : links.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--ovs-line)] bg-[var(--ovs-paper)]/50 p-8 text-center space-y-1.5">
                    <p className="font-medium text-sm">No links yet</p>
                    <p className="text-xs text-[var(--ovs-ink2)]">
                      Shorten a URL on the workbench to see it listed here with copy and QR actions.
                    </p>
                  </div>
                ) : (
                  links.map((item) => {
                    const shortUrl = resolveShortUrl(item);
                    return (
                      <div
                        key={item.slug}
                        className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 p-3.5 space-y-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[14px] font-semibold text-[var(--ovs-accent)]">
                              /{item.slug}
                            </span>
                            {item.title ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--ovs-ink)]/6 text-[var(--ovs-ink2)]">
                                {item.title}
                              </span>
                            ) : null}
                            {typeof item.totalClicks === "number" ? (
                              <span className="text-[11px] font-mono text-[var(--ovs-ink2)] ml-auto">
                                {item.totalClicks} clicks
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11.5px] text-[var(--ovs-ink2)] truncate">{item.originalUrl}</p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopy(item)}
                            className="h-9 px-3 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                          >
                            {copiedSlug === item.slug ? <Check className="w-3.5 h-3.5 text-[var(--ovs-accent)]" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedSlug === item.slug ? "Copied" : "Copy"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrItem({ url: shortUrl, slug: item.slug })}
                            aria-label={`QR code for ${item.slug}`}
                            className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={shortUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${item.slug}`}
                            className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {user ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(item.slug)}
                              aria-label={`Delete ${item.slug}`}
                              className="w-9 h-9 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center text-red-500 hover:bg-red-500/10 cursor-pointer ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-[var(--ovs-line)] shrink-0">
                <Link
                  href="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full h-11 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <span>Open full dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      <QrModal
        open={Boolean(qrItem)}
        onClose={() => setQrItem(null)}
        url={qrItem?.url || ""}
        slug={qrItem?.slug || ""}
      />
    </AppShell>
  );
}
