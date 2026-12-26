"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface KillSwitchState {
  active: boolean;
  reason?: string | null;
  activatedAt?: number | null;
  updatedAt?: number;
}

const KNOWN_APP_ROUTES = new Set([
  "/app",
  "/dashboard",
  "/analytics",
  "/api-docs",
  "/expired",
  "/pricing",
  "/custom-url-shortener",
  "/link-analytics",
  "/qr-code-generator",
  "/terms",
  "/privacy",
  "/policies",
]);

function isShortSlugRoute(pathname: string | null): boolean {
  if (!pathname || pathname === "/") return false;
  if (KNOWN_APP_ROUTES.has(pathname)) return false;
  const segments = pathname.split("/").filter(Boolean);
  return segments.length === 1 && /^[a-zA-Z0-9-]{1,30}$/.test(segments[0]);
}

export function KillSwitchGuard({
  children,
  initialKillSwitchActive = false,
}: {
  children: React.ReactNode;
  initialKillSwitchActive?: boolean;
}) {
  const pathname = usePathname();
  const [killSwitch, setKillSwitch] = React.useState<KillSwitchState>({
    active: initialKillSwitchActive,
  });

  const isAdminRoute = pathname?.startsWith("/admin");
  const isLoginRoute = pathname?.startsWith("/login");
  const isRedirectRoute = isShortSlugRoute(pathname) || pathname?.startsWith("/r/");

  React.useEffect(() => {
    if (isRedirectRoute) return;
    let active = true;

    const checkKillSwitch = async () => {
      try {
        const res = await fetchWithTimeout("/api/public/kill-switch");
        if (active && res.ok) {
          const data = await res.json();
          setKillSwitch({
            active: Boolean(data?.active),
            reason: data?.reason ?? null,
            activatedAt: data?.activatedAt ?? null,
            updatedAt: data?.updatedAt,
          });
        }
      } catch {
        // Keep current state on transient network failure
      }
    };

    void checkKillSwitch();

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<KillSwitchState>;
      if (custom?.detail && typeof custom.detail.active === "boolean") {
        setKillSwitch(custom.detail);
      } else {
        void checkKillSwitch();
      }
    };

    window.addEventListener("systemKillSwitchUpdated", handleUpdate);
    return () => {
      active = false;
      window.removeEventListener("systemKillSwitchUpdated", handleUpdate);
    };
  }, [isRedirectRoute]);

  if (isAdminRoute) {
    return (
      <>
        {killSwitch.active ? (
          <div className="fixed top-0 left-0 right-0 z-[10000] bg-red-600 text-white px-4 py-2 text-center shadow-lg font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Emergency Kill Switch Active — Public app is paused</span>
          </div>
        ) : null}
        {children}
      </>
    );
  }

  if (isLoginRoute || isRedirectRoute) {
    return <>{children}</>;
  }

  if (killSwitch.active) {
    return (
      <main className="min-h-screen w-full flex items-center justify-center bg-[var(--ovs-paper)] text-[var(--ovs-ink)] px-6 py-12">
        <div className="max-w-md w-full rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            Maintenance Mode Active
          </h1>
          <p className="text-sm text-[var(--ovs-ink2)] leading-relaxed">
            {killSwitch.reason ||
              "XURL is temporarily paused while we resolve an incident. Please check back shortly."}
          </p>
          <p className="text-xs text-[var(--ovs-ink2)]">
            Need help? Contact{" "}
            <a
              href="mailto:hello@gauravpatil.site"
              className="underline text-[var(--ovs-ink)] font-medium"
            >
              hello@gauravpatil.site
            </a>
          </p>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
