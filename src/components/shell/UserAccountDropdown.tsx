"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  ChevronDown,
  CreditCard,
  Crown,
  Download,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Receipt,
  Shield,
  User,
} from "lucide-react";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export interface UserAccountDropdownProps {
  isAdmin: boolean;
}

export function UserAccountDropdown({ isAdmin }: UserAccountDropdownProps) {
  const { user, signingOut, signOut, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [planName, setPlanName] = React.useState<string>("free");
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    const loadProfile = async () => {
      try {
        const token = await getIdToken();
        if (!token || !active) return;
        const res = await fetchWithTimeout("/api/user/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { plan?: string };
        if (active && data?.plan) setPlanName(data.plan);
      } catch {
        // Non-fatal
      }
    };
    void loadProfile();
    const onRefresh = () => {
      void loadProfile();
    };
    window.addEventListener("userProfileUpdated", onRefresh);
    return () => {
      active = false;
      window.removeEventListener("userProfileUpdated", onRefresh);
    };
  }, [user, getIdToken]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const initial = (user.displayName || user.email || "U").charAt(0).toUpperCase();
  const planLabel = planName.toUpperCase();

  const menuItems: Array<{
    href: string;
    label: string;
    subtitle?: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { href: "/app", label: "Shorten", icon: Link2 },
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/profile", label: "Profile & Plan", icon: User },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/dashboard/api", label: "API Keys", icon: KeyRound },
    { href: "/dashboard/purchase-history", label: "Purchase History", icon: Receipt },
    { href: "/#pricing", label: "Pricing", icon: CreditCard },
    {
      href: "/data-export",
      label: "Download My Data",
      subtitle: "GDPR / CCPA / DPDP data export",
      icon: Download,
    },
    ...(isAdmin ? [{ href: "/admin", label: "Admin Dashboard", icon: Shield }] : []),
  ];

  return (
    <div ref={containerRef} className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="h-9 pl-1 pr-2.5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)]/70 hover:bg-[var(--ovs-ink)]/5 inline-flex items-center gap-2 transition-colors cursor-pointer"
      >
        <span className="w-7 h-7 rounded-full bg-[var(--ovs-forest)] text-[var(--ovs-soft)] text-[11.5px] font-semibold flex items-center justify-center shrink-0">
          {initial}
        </span>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] uppercase tracking-wide hidden md:inline-flex items-center gap-1">
          {planName !== "free" ? <Crown className="w-2.5 h-2.5" aria-hidden="true" /> : null}
          {planLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--ovs-ink2)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            aria-label="User account navigation"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 mt-2 w-[272px] rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/96 backdrop-blur-xl shadow-[0_24px_60px_-20px_rgba(10,20,8,0.38)] overflow-hidden z-[80]"
          >
            <div className="px-4 py-3.5 border-b border-[var(--ovs-line)] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[var(--ovs-ink)] truncate">
                  {user.displayName || "Account"}
                </p>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] uppercase shrink-0">
                  {planLabel}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--ovs-ink2)] truncate">{user.email}</p>
            </div>

            <div className="p-1.5 space-y-0.5">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-[13px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors"
                  >
                    <Icon className="w-4 h-4 opacity-80 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block leading-tight">{item.label}</span>
                      {item.subtitle ? (
                        <span className="block text-[10.5px] font-normal text-[var(--ovs-ink2)] leading-tight mt-0.5">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="p-1.5 border-t border-[var(--ovs-line)]">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                disabled={signingOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-[13px] font-medium text-red-600 dark:text-red-400 hover:bg-red-500/8 transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingOut ? (
                  <BrandLoader size="xs" decorative />
                ) : (
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{signingOut ? "Signing out…" : "Sign out"}</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
