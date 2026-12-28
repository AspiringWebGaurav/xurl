"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CreditCard,
  Home,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  X,
  Code2,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { StudioFooter } from "@/components/shell/StudioFooter";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserAccountDropdown } from "@/components/shell/UserAccountDropdown";
import { HistorySidebar } from "@/components/shell/HistorySidebar";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { checkIsAdminCached } from "@/lib/auth/admin-session-cache";
import { useScrollNavbar } from "@/components/motion/useScrollNavbar";
import { requestProgrammaticScroll } from "@/lib/scroll-choreography";

const NAV_ITEMS = [
  { href: "/app", label: "Shorten", icon: Link2 },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/#pricing", label: "Pricing", icon: CreditCard },
  { href: "/api-docs", label: "API Docs", icon: Code2 },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/app", label: "Shorten", icon: Link2 },
  { href: "/dashboard", label: "Links", icon: LayoutDashboard },
  { href: "/analytics", label: "Stats", icon: BarChart3 },
  { href: "/#pricing", label: "Plans", icon: CreditCard },
];

export function AppShell({
  children,
  title,
  subtitle,
  action,
  maxWidth = "max-w-6xl",
  fitViewport = false,
  footerLinksNewTab = true,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  maxWidth?: string;
  fitViewport?: boolean;
  footerLinksNewTab?: boolean;
}) {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, signingOut, signOut, getIdToken } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const {
    activeProgress: scrollProgress,
    prefersReducedMotion: scrollReduced,
    isScrolled: navScrolled,
    isAutoHidden: navAutoHidden,
    activeSectionLabel: navSectionLabel,
    showTopHint: navShowTopHint,
    setPctEl: setNavPctEl,
    interactionHandlers: navInteractionHandlers,
  } = useScrollNavbar({
    defaultLabel: title || (pathname === "/" ? "Home" : pathname.replace(/^\//, "").split("/")[0] || "Page"),
    isMenuOpen: drawerOpen,
    disableAutoHide: fitViewport,
    disableTopHint: fitViewport,
  });

  React.useEffect(() => {
    let active = true;
    (async () => {
      if (!user) {
        if (active) setIsAdmin(false);
        return;
      }
      try {
        const ok = await checkIsAdminCached(user.uid, getIdToken);
        if (active) setIsAdmin(ok);
      } catch {
        if (active) setIsAdmin(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, getIdToken]);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div
      className={`${
        fitViewport
          ? "h-svh supports-[height:100dvh]:h-dvh overflow-hidden"
          : "min-h-svh"
      } flex flex-col bg-[var(--ovs-paper)] text-[var(--ovs-ink)]`}
    >
      {/* Top sticky glassfrost pill navbar matching proto choreography */}
      <header
        data-xurl-nav=""
        style={{
          marginTop: "var(--xurl-offer-bar-h, 0px)",
          top: fitViewport ? "0px" : "var(--xurl-offer-bar-h, 0px)",
        }}
        className={`sticky z-50 px-3 sm:px-6 pointer-events-none shrink-0 transition-[margin-top,top,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          fitViewport
            ? "pt-2 sm:pt-3 pb-1 sm:pb-2"
            : "pt-2.5 sm:pt-3 pb-1.5 sm:pb-2"
        } ${
          navAutoHidden
            ? "-translate-y-[calc(100%+20px)] opacity-0"
            : "translate-y-0 opacity-100"
        }`}
        {...navInteractionHandlers}
      >
        <div
          className={`relative pointer-events-auto w-full px-2.5 sm:px-6 lg:px-8 rounded-full border flex items-center justify-between gap-1.5 sm:gap-3 transition-[height,background-color,border-color,box-shadow] duration-300 ${
            navScrolled && !fitViewport
              ? "h-12 sm:h-[52px] border-[var(--ovs-line)] bg-[var(--ovs-paper)]/86 backdrop-blur-xl saturate-125 shadow-[0_0_0_1px_color-mix(in_srgb,var(--ovs-ink)_6%,transparent),0_12px_32px_-12px_rgba(10,20,8,0.32)]"
              : "h-13 sm:h-[58px] border-[var(--ovs-line)] bg-[var(--ovs-paper)]/80 backdrop-blur-xl shadow-[0_10px_36px_-20px_rgba(10,20,8,0.35)]"
          }`}
        >
          {!fitViewport ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
            >
              <motion.div
                className="xurl-nav-fill"
                style={{ scaleX: scrollProgress }}
              />
              <motion.div
                className="xurl-nav-rail"
                style={{ scaleX: scrollProgress }}
              />
            </div>
          ) : null}

          <Link
            href="/"
            onClick={(e) => {
              if (!fitViewport && navShowTopHint) {
                e.preventDefault();
                requestProgrammaticScroll({
                  mode: "ascend",
                  targetTop: 0,
                  label: "TOP",
                });
              }
            }}
            aria-label={navShowTopHint ? "Back to top" : "XURL Home"}
            className="relative z-10 inline-flex items-center gap-1.5 sm:gap-2 font-semibold tracking-tight text-[15.5px] sm:text-[17px] text-[var(--ovs-ink)] shrink-0 pl-1 sm:pl-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              {navShowTopHint && !fitViewport ? (
                <motion.span
                  key="as-top-arrow"
                  className="xurl-nav-mark-hint"
                  aria-hidden="true"
                  initial={scrollReduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={scrollReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <svg viewBox="0 0 20 20">
                    <path d="M4 13 10 7l6 6" />
                  </svg>
                </motion.span>
              ) : (
                <motion.span
                  key="as-brand-mark"
                  className="inline-flex items-center"
                  initial={scrollReduced ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={scrollReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <BrandMark className="w-6 h-6 text-[var(--ovs-accent)]" />
                </motion.span>
              )}
            </AnimatePresence>
            <span className="inline-flex items-center overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {navShowTopHint && !fitViewport ? (
                  <motion.span
                    key="as-top-hint"
                    className="xurl-nav-top-hint text-[15px]"
                    initial={scrollReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={scrollReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    Back to top
                  </motion.span>
                ) : (
                  <motion.span
                    key="as-brand-name"
                    initial={scrollReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={scrollReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    XURL
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="relative z-10 hidden lg:flex items-center gap-1" aria-label="Primary">
            {[
              ...NAV_ITEMS,
              ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: Shield }] : []),
            ].map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative whitespace-nowrap px-3.5 py-1.5 rounded-full text-[13.5px] font-medium transition-colors ${
                    active
                      ? "text-[var(--ovs-paper)]"
                      : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="appshell-nav-active-pill"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-[var(--ovs-ink)] shadow-sm"
                      transition={
                        scrollReduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="relative z-10 flex items-center gap-1 sm:gap-2 shrink-0">
            <AnimatePresence>
              {navScrolled && !fitViewport ? (
                <motion.div
                  key="as-progress-chip"
                  initial={scrollReduced ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={scrollReduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="xurl-nav-progress-chip hidden sm:inline-flex"
                  aria-hidden="true"
                >
                  <span className="xurl-nav-progress-dot" />
                  <span className="xurl-nav-progress-section capitalize">{navSectionLabel}</span>
                  <span className="xurl-nav-progress-pct" ref={setNavPctEl}>
                    0%
                  </span>
                </motion.div>
              ) : null}
            </AnimatePresence>
            <HistorySidebar />
            <NotificationBell />
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={resolvedTheme === "dark" ? "Switch to daylight" : "Switch to dusk"}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer shrink-0"
            >
              <span key={resolvedTheme} className="xurl-theme-icon">
                {resolvedTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </span>
            </button>

            {user ? (
              <UserAccountDropdown isAdmin={isAdmin} />
            ) : (
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center h-9 px-4 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13px] font-medium hover:opacity-90 transition-opacity"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              aria-expanded={drawerOpen}
              aria-controls="appshell-mobile-drawer"
              className="lg:hidden w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] cursor-pointer hover:bg-[var(--ovs-ink)]/5 transition-colors shrink-0"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              id="appshell-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="fixed right-0 top-0 bottom-0 z-50 w-[290px] max-w-[88vw] bg-[var(--ovs-card)] border-l border-[var(--ovs-line)] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between lg:hidden shadow-2xl overflow-y-auto overscroll-contain"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-lg">
                    <BrandMark className="w-6 h-6 text-[var(--ovs-accent)]" />
                    <span>XURL</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="w-10 h-10 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] cursor-pointer hover:bg-[var(--ovs-ink)]/5 transition-colors"
                    aria-label="Close drawer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav className="flex flex-col gap-1.5" aria-label="Mobile menu">
                  {[
                    { href: "/", label: "Home", icon: Home },
                    ...NAV_ITEMS,
                    ...(isAdmin ? [{ href: "/admin", label: "Admin Dashboard", icon: Shield }] : []),
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-medium transition-colors ${
                          active
                            ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                            : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-[var(--ovs-line)] space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--ovs-ink2)]">
                  <Link
                    href="/profile"
                    onClick={() => setDrawerOpen(false)}
                    className="hover:text-[var(--ovs-ink)] py-1"
                  >
                    Profile
                  </Link>
                  <Link
                    href="/data-export"
                    onClick={() => setDrawerOpen(false)}
                    className="hover:text-[var(--ovs-ink)] py-1"
                  >
                    Data Export
                  </Link>
                  <Link
                    href="/terms"
                    target={footerLinksNewTab ? "_blank" : undefined}
                    rel={footerLinksNewTab ? "noopener noreferrer" : undefined}
                    onClick={() => setDrawerOpen(false)}
                    className="hover:text-[var(--ovs-ink)] py-1"
                  >
                    Terms
                  </Link>
                  <Link
                    href="/privacy"
                    target={footerLinksNewTab ? "_blank" : undefined}
                    rel={footerLinksNewTab ? "noopener noreferrer" : undefined}
                    onClick={() => setDrawerOpen(false)}
                    className="hover:text-[var(--ovs-ink)] py-1"
                  >
                    Privacy
                  </Link>
                </div>
                {user ? (
                  <>
                    <p className="text-xs text-[var(--ovs-ink2)] truncate">{user.email}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        void signOut();
                      }}
                      disabled={signingOut}
                      aria-busy={signingOut}
                      className="w-full h-11 rounded-full border border-[var(--ovs-line)] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-all hover:bg-[var(--ovs-ink)]/5 disabled:opacity-65 disabled:cursor-wait"
                    >
                      {signingOut ? (
                        <BrandLoader size="xs" decorative className="text-[var(--ovs-accent)]" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                      {signingOut ? "Signing out…" : "Sign out"}
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    className="w-full h-11 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-medium inline-flex items-center justify-center"
                  >
                    Sign in with Google
                  </Link>
                )}
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main content */}
      <main
        className={`flex-1 w-full ${maxWidth} mx-auto px-3.5 sm:px-6 ${
          fitViewport
            ? "min-h-0 flex flex-col items-center justify-center py-2 pb-[calc(env(safe-area-inset-bottom)+4.85rem)] md:py-3 md:pb-4 overflow-y-auto overflow-x-clip lg:overflow-hidden no-scrollbar"
            : "pt-[max(0.75rem,calc(1.25rem-var(--xurl-offer-bar-h,0px)*0.25))] sm:pt-[max(1rem,calc(2.25rem-var(--xurl-offer-bar-h,0px)*0.6))] pb-[max(6.25rem,calc(env(safe-area-inset-bottom)+5.25rem))] md:pb-[max(1.5rem,calc(4rem-var(--xurl-offer-bar-h,0px)))]"
        }`}
      >
        {title || subtitle || action ? (
          <div
            className={`w-full flex flex-col sm:flex-row sm:items-end justify-between ${
              fitViewport ? "gap-2 sm:gap-3 mb-2.5 sm:mb-5 shrink-0" : "gap-4 mb-6 sm:mb-8"
            }`}
          >
            <div className={fitViewport ? "space-y-0.5 sm:space-y-1 min-w-0" : "space-y-1.5 min-w-0"}>
              {title ? (
                <h1
                  className={
                    fitViewport
                      ? "text-[22px] sm:text-3xl font-semibold tracking-tight leading-tight"
                      : "text-2xl sm:text-4xl font-semibold tracking-tight leading-tight"
                  }
                >
                  {title}
                </h1>
              ) : null}
              {subtitle ? (
                <p
                  className={
                    fitViewport
                      ? "text-[12.5px] sm:text-[14px] text-[var(--ovs-ink2)] max-w-2xl line-clamp-2 sm:line-clamp-none leading-snug sm:leading-normal"
                      : "text-[14px] sm:text-[15px] text-[var(--ovs-ink2)] max-w-2xl"
                  }
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
        ) : null}
        {children}
      </main>

      {/* Desktop expandable footer frame */}
      <StudioFooter
        fitViewport={fitViewport}
        footerLinksNewTab={footerLinksNewTab}
      />

      {/* Mobile bottom nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-md h-16 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)]/90 backdrop-blur-xl shadow-[0_12px_36px_-12px_rgba(0,0,0,0.35)] grid grid-cols-5 items-center px-1">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] sm:text-[10.5px] font-medium transition-colors ${
                  active ? "text-[var(--ovs-accent)]" : "text-[var(--ovs-ink2)]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.4 : 1.8} />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
