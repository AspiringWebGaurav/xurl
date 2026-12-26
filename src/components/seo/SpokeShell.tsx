import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

interface SpokeShellProps {
  breadcrumbLabel: string;
  children: ReactNode;
}

export function SpokeShell({ breadcrumbLabel, children }: SpokeShellProps) {
  return (
    <div className="min-h-screen bg-[var(--ovs-paper)] text-[var(--ovs-ink)] flex flex-col">
      <header
        style={{ top: "var(--xurl-offer-bar-h, 0px)" }}
        className="sticky z-30 border-b border-[var(--ovs-line)] bg-[var(--ovs-paper)]/90 backdrop-blur-md transition-[top] duration-200"
      >
        <div className="mx-auto max-w-[1120px] px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-base font-semibold tracking-[-0.03em] text-[var(--ovs-ink)] hover:opacity-80 transition-opacity"
          >
            XURL
          </Link>
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm text-[var(--ovs-ink2)]">
            <Link href="/custom-url-shortener" className="hover:text-[var(--ovs-ink)] transition-colors">
              Custom Aliases
            </Link>
            <Link href="/qr-code-generator" className="hover:text-[var(--ovs-ink)] transition-colors">
              QR Codes
            </Link>
            <Link href="/link-analytics" className="hover:text-[var(--ovs-ink)] transition-colors">
              Analytics
            </Link>
            <Link href="/api-docs" className="hover:text-[var(--ovs-ink)] transition-colors">
              API Docs
            </Link>
          </nav>
          <Link
            href="/app"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--ovs-ink)] px-4 text-xs sm:text-sm font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity"
          >
            Open App
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[920px] px-5 sm:px-8 py-10 sm:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 text-xs sm:text-sm text-[var(--ovs-ink2)]">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
                XURL Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-[var(--ovs-ink)] font-medium" aria-current="page">
              {breadcrumbLabel}
            </li>
          </ol>
        </nav>
        {children}
      </main>

      <footer className="border-t border-[var(--ovs-line)] bg-[var(--ovs-paper)]">
        <div className="mx-auto max-w-[1120px] px-5 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-sm text-[var(--ovs-ink2)]">
          <p>XURL · Fast, permanent short links on xurl.eu.cc</p>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/" className="hover:text-[var(--ovs-ink)]">
              Shorten Links
            </Link>
            <Link href="/app" className="hover:text-[var(--ovs-ink)]">
              Workbench
            </Link>
            <Link href="/custom-url-shortener" className="hover:text-[var(--ovs-ink)]">
              Custom URLs
            </Link>
            <Link href="/qr-code-generator" className="hover:text-[var(--ovs-ink)]">
              QR Generator
            </Link>
            <Link href="/link-analytics" className="hover:text-[var(--ovs-ink)]">
              Click Analytics
            </Link>
            <Link href="/api-docs" className="hover:text-[var(--ovs-ink)]">
              API Reference
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
