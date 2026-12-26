"use client";

import * as React from "react";
import Link from "next/link";
import { Home, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[XURL AppError]", error);
  }, [error]);

  return (
    <AppShell fitViewport maxWidth="max-w-6xl" footerLinksNewTab>
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-hidden py-8">
        <div
          aria-hidden="true"
          style={{ contain: "layout style paint" }}
          className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
        >
          <BrandMark className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] lg:w-[620px] lg:h-[620px]" />
        </div>

        <section className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-10 lg:gap-16">
          <div className="shrink-0 select-none flex flex-col items-start">
            <div className="inline-flex items-center gap-2 text-[13px] font-medium mb-2">
              <span
                className="inline-block w-2 h-2 rounded-full bg-rose-600 dark:bg-rose-400"
                aria-hidden="true"
              />
              <span className="text-[var(--ovs-ink2)]">Unexpected error</span>
            </div>

            <div
              aria-label="HTTP 500"
              className="font-semibold tracking-[-0.065em] leading-[0.86] pr-[0.08em] pb-[0.04em] text-[clamp(88px,26vw,136px)] sm:text-[clamp(124px,22vw,176px)] lg:text-[clamp(168px,18vw,248px)]"
              style={{
                background:
                  "linear-gradient(180deg, var(--ovs-ink) 0%, color-mix(in srgb, #b4484c 78%, var(--ovs-ink)) 62%, color-mix(in srgb, var(--ovs-paper) 55%, #b4484c) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              500
            </div>
          </div>

          <div className="w-full max-w-[500px] space-y-5 text-left">
            <div className="space-y-2.5">
              <h1 className="text-[26px] sm:text-[38px] lg:text-[44px] font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--ovs-ink)]">
                Something went wrong
              </h1>
              <p className="text-[14px] sm:text-[16px] leading-relaxed text-[var(--ovs-ink2)] max-w-[44ch]">
                We ran into an unexpected hiccup while rendering this view. Try
                reloading the section, or return home in a new tab.
              </p>
            </div>

            {error?.digest ? (
              <div className="flex items-center gap-2 py-2.5 border-y border-[var(--ovs-line)] font-mono text-[12px] sm:text-[13px] min-w-0">
                <span className="text-[var(--ovs-ink2)] opacity-75 shrink-0">
                  Reference
                </span>
                <span className="text-[var(--ovs-ink)] font-medium truncate">
                  {error.digest}
                </span>
              </div>
            ) : (
              <div className="h-px w-full bg-[var(--ovs-line)]" aria-hidden="true" />
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-0.5">
              <button
                type="button"
                onClick={reset}
                className="h-11 sm:h-12 px-6 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 sm:h-12 px-6 sm:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
              >
                <Home className="w-4 h-4 opacity-75" aria-hidden="true" />
                <span>Back Home</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
