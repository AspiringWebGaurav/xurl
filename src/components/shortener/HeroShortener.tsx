"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  ImageOff,
  Infinity as InfinityIcon,
  Link2,
  QrCode,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { QrModal } from "./QrModal";
import { UrlPasteButton } from "./UrlPasteButton";
import { useUrlPaste } from "./useUrlPaste";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { getDeviceFingerprint, getOrCreateGuestSessionId } from "@/lib/utils/fingerprint";

interface ShortResult {
  slug: string;
  shortUrl: string;
  originalUrl: string;
}

export function HeroShortener() {
  const { user, getIdToken } = useAuth();
  const [url, setUrl] = React.useState("");
  const [customSlug, setCustomSlug] = React.useState("");
  const [showAlias, setShowAlias] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<ShortResult | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  const urlInputRef = React.useRef<HTMLInputElement>(null);

  const {
    pasteError,
    pasted,
    shakeKey,
    clearError,
    handlePasteEvent,
    handleDropEvent,
    handlePasteButtonClick,
  } = useUrlPaste({
    onValue: setUrl,
  });

  const isImageError = pasteError?.kind === "image";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      toast.warning("Paste a destination URL first.");
      return;
    }

    let normalized = trimmed;
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = `https://${normalized}`;
    }

    setLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-device-type": typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop",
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
          originalUrl: normalized,
          customSlug: showAlias && customSlug.trim() ? customSlug.trim() : undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data?.message || data?.error || "Could not shorten link.";
        toast.error(msg);
        return;
      }

      const shortUrl =
        data.shortUrl ||
        `${window.location.origin}/${data.slug}`;
      setResult({ slug: data.slug, shortUrl, originalUrl: data.originalUrl || normalized });
      setUrl("");
      setCustomSlug("");
      toast.success("Short link ready");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div
      className="w-full max-w-2xl mx-auto mt-5 sm:mt-8 pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl p-2 sm:p-2.5 bg-[rgba(246,248,240,0.78)] dark:bg-[rgba(12,19,15,0.76)] border border-black/10 dark:border-white/15 backdrop-blur-xl shadow-[0_20px_60px_-24px_rgba(8,18,4,0.45)] transition-colors"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropEvent}
            className={`sm:flex-1 shrink-0 flex items-center gap-2 pl-3.5 pr-2 sm:pr-1.5 h-12 sm:h-[50px] min-h-12 rounded-2xl bg-white/80 dark:bg-black/30 border transition-all overflow-hidden ${
              pasteError
                ? "border-[#b4484c]/75 dark:border-[#e2787c]/75 ring-2 ring-[#b4484c]/15 dark:ring-[#e2787c]/20"
                : "border-black/8 dark:border-white/10 focus-within:border-[#3d6a12]/60 dark:focus-within:border-[#c4dc52]/60 focus-within:ring-2 focus-within:ring-[#3d6a12]/20 dark:focus-within:ring-[#c4dc52]/20"
            }`}
          >
            {isImageError ? (
              <ImageOff className="w-4 h-4 shrink-0 text-[#b4484c] dark:text-[#e2787c]" aria-hidden="true" />
            ) : (
              <Link2 className="w-4 h-4 shrink-0 text-[#3d6a12] dark:text-[#c4dc52]" aria-hidden="true" />
            )}
            <input
              ref={urlInputRef}
              id="hero-url-input"
              name="url"
              type="text"
              inputMode="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (pasteError) clearError();
              }}
              onPaste={handlePasteEvent}
              placeholder="Paste a long URL…"
              aria-label="Long URL"
              aria-invalid={pasteError ? true : undefined}
              aria-describedby={pasteError ? "hero-url-paste-error" : undefined}
              className="flex-1 h-full min-w-0 bg-transparent border-0 outline-none text-base sm:text-[15px] pr-1 text-ellipsis placeholder:truncate text-[#10150d] dark:text-[#edf1e6] placeholder:text-[#4b5546]/70 dark:placeholder:text-[#a5b09d]/70"
            />
            {url ? (
              <button
                type="button"
                onClick={() => {
                  setUrl("");
                  clearError();
                  urlInputRef.current?.focus();
                }}
                aria-label="Clear URL"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center shrink-0 text-[#4b5546] dark:text-[#a5b09d] hover:bg-black/6 dark:hover:bg-white/10 hover:text-[#10150d] dark:hover:text-[#edf1e6] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
            <span className="hidden sm:inline-flex shrink-0">
              <UrlPasteButton
                onClick={handlePasteButtonClick}
                pasted={pasted}
                hasError={Boolean(pasteError)}
                variant="hero"
              />
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="sm:hidden shrink-0">
              <UrlPasteButton
                onClick={handlePasteButtonClick}
                pasted={pasted}
                hasError={Boolean(pasteError)}
                variant="hero"
                size="action"
              />
            </span>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-initial h-12 sm:h-[50px] px-7 sm:px-8 rounded-2xl bg-[#0e1a10] dark:bg-[#c4dc52] text-[#edf1e6] dark:text-[#10150d] border border-black/15 dark:border-[#d8ec75]/60 shadow-[0_8px_20px_-10px_rgba(14,26,16,0.55)] dark:shadow-[0_8px_24px_-10px_rgba(196,220,82,0.45)] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-92 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <BrandLoader size="sm" decorative />
                  Shortening
                </>
              ) : (
                <>
                  Shorten
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {pasteError ? (
          <div
            key={shakeKey}
            id="hero-url-paste-error"
            role="alert"
            aria-live="assertive"
            className={`mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12px] sm:text-[12.5px] font-medium border xurl-input-shake ${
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

        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pt-2 pb-0.5 text-[12px] text-[#4b5546] dark:text-[#a5b09d]">
          <button
            type="button"
            onClick={() => setShowAlias((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium hover:text-[#10150d] dark:hover:text-[#edf1e6] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3d6a12] dark:text-[#c4dc52]" />
            {showAlias ? "Hide custom alias" : "Add custom alias"}
          </button>
          <Link
            href="/app"
            className="inline-flex items-center gap-1 font-medium hover:text-[#10150d] dark:hover:text-[#edf1e6]"
          >
            Open workbench <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {showAlias ? (
          <div className="px-2 pt-2 pb-1">
            <div className="flex items-center gap-1 px-3 h-11 sm:h-10 rounded-xl bg-white/75 dark:bg-black/30 border border-black/8 dark:border-white/10 focus-within:border-[#3d6a12]/60 dark:focus-within:border-[#c4dc52]/60 focus-within:ring-2 focus-within:ring-[#3d6a12]/20 dark:focus-within:ring-[#c4dc52]/20 transition-all text-base sm:text-[13px]">
              <span className="font-mono text-[#4b5546] dark:text-[#a5b09d] shrink-0">xurl.eu.cc/</span>
              <input
                type="text"
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 30))}
                placeholder="my-link"
                aria-label="Custom alias"
                className="flex-1 h-full min-w-0 bg-transparent border-0 outline-none font-mono text-[#10150d] dark:text-[#edf1e6] placeholder:text-[#4b5546]/60"
              />
            </div>
            {!user ? (
              <p className="text-[11px] mt-1 px-1 text-[#4b5546] dark:text-[#a5b09d]">
                Custom aliases require a free account — <Link href="/login" className="underline font-medium">sign in</Link>.
              </p>
            ) : null}
          </div>
        ) : null}
      </form>

      {result ? (
        <div className="mt-3 rounded-2xl p-3 sm:px-4 bg-[rgba(246,248,240,0.9)] dark:bg-[rgba(12,19,15,0.88)] border border-black/10 dark:border-white/15 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-lg text-left">
          <div className="min-w-0">
            <p className="font-mono text-[14px] font-semibold text-[#3d6a12] dark:text-[#c4dc52] truncate">
              {result.shortUrl}
            </p>
            <p className="text-[11.5px] text-[#4b5546] dark:text-[#a5b09d] truncate">
              → {result.originalUrl}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="h-9 px-3.5 rounded-full bg-[#0e1a10] dark:bg-[#c4dc52] text-[#edf1e6] dark:text-[#10150d] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              aria-label="Show QR code"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-black/12 dark:border-white/15 inline-flex items-center justify-center text-[#10150d] dark:text-[#edf1e6] cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <a
              href={result.shortUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Open short link"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-black/12 dark:border-white/15 inline-flex items-center justify-center text-[#10150d] dark:text-[#edf1e6]"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      ) : null}

      {result ? (
        <QrModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          url={result.shortUrl}
          slug={result.slug}
        />
      ) : null}

      {/* Mobile-only symmetric capability strip to balance vertical hero rhythm */}
      <div
        aria-label="Key features"
        className="md:hidden mt-4 grid grid-cols-3 gap-2"
      >
        <div className="flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 px-2 bg-[rgba(246,248,240,0.68)] dark:bg-[rgba(12,19,15,0.62)] border border-black/[0.07] dark:border-white/[0.1] backdrop-blur-md text-center">
          <Zap className="w-3.5 h-3.5 text-[#3d6a12] dark:text-[#c4dc52]" aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[-0.015em] text-[#10150d] dark:text-[#edf1e6] leading-tight">
            Instant
          </span>
          <span className="text-[10.5px] text-[#4b5546] dark:text-[#a5b09d] leading-tight">
            Edge redirects
          </span>
        </div>
        <div className="flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 px-2 bg-[rgba(246,248,240,0.68)] dark:bg-[rgba(12,19,15,0.62)] border border-black/[0.07] dark:border-white/[0.1] backdrop-blur-md text-center">
          <InfinityIcon className="w-3.5 h-3.5 text-[#3d6a12] dark:text-[#c4dc52]" aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[-0.015em] text-[#10150d] dark:text-[#edf1e6] leading-tight">
            Permanent
          </span>
          <span className="text-[10.5px] text-[#4b5546] dark:text-[#a5b09d] leading-tight">
            Never expires
          </span>
        </div>
        <div className="flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 px-2 bg-[rgba(246,248,240,0.68)] dark:bg-[rgba(12,19,15,0.62)] border border-black/[0.07] dark:border-white/[0.1] backdrop-blur-md text-center">
          <QrCode className="w-3.5 h-3.5 text-[#3d6a12] dark:text-[#c4dc52]" aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[-0.015em] text-[#10150d] dark:text-[#edf1e6] leading-tight">
            Free QR
          </span>
          <span className="text-[10.5px] text-[#4b5546] dark:text-[#a5b09d] leading-tight">
            SVG &amp; PNG
          </span>
        </div>
      </div>
    </div>
  );
}
