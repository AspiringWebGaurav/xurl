"use client";

import * as React from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { ShieldAlert, LogOut } from "lucide-react";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { getOrCreateGuestSessionId } from "@/lib/utils/fingerprint";

function isEffectivelyBanned(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const now = Date.now();
  const unbanScheduledAt =
    typeof data.unbanScheduledAt === "number" ? data.unbanScheduledAt : null;
  const banScheduledAt =
    typeof data.banScheduledAt === "number" ? data.banScheduledAt : null;

  let banned = false;
  if (data.banStatus === "banned") {
    banned = true;
    if (unbanScheduledAt && now >= unbanScheduledAt) {
      banned = false;
    }
  }

  if (banScheduledAt && now >= banScheduledAt) {
    banned = true;
    if (unbanScheduledAt && unbanScheduledAt > banScheduledAt && now >= unbanScheduledAt) {
      banned = false;
    }
  }

  return banned;
}

export function BanGuard({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, signingOut, configured, getIdToken, signOut } = useAuth();
  const [isBanned, setIsBanned] = React.useState(false);
  const [banReason, setBanReason] = React.useState("");

  React.useEffect(() => {
    if (authLoading || !configured) return;

    let active = true;
    let unsubscribeSnapshot: (() => void) | null = null;

    if (user) {
      (async () => {
        try {
          const token = await getIdToken();
          if (!token || !active) return;
          const res = await fetchWithTimeout("/api/user/profile", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (active && res.ok) {
            const data = (await res.json()) as Record<string, unknown>;
            if (isEffectivelyBanned(data)) {
              setIsBanned(true);
              setBanReason(
                typeof data.banReason === "string"
                  ? data.banReason
                  : "Violated terms of service."
              );
              document.cookie = "xurl_known_banned=true; path=/; max-age=31536000";
            } else {
              setIsBanned(false);
              document.cookie =
                "xurl_known_banned=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT";
            }
          }
        } catch {
          // Best-effort check; server routes still enforce ban checks
        }
      })();

      try {
        unsubscribeSnapshot = onSnapshot(
          doc(db, "users", user.uid),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              const data = snap.data() as Record<string, unknown>;
              if (isEffectivelyBanned(data)) {
                setIsBanned(true);
                if (typeof data.banReason === "string") setBanReason(data.banReason);
                document.cookie = "xurl_known_banned=true; path=/; max-age=31536000";
              } else {
                setIsBanned(false);
                document.cookie =
                  "xurl_known_banned=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT";
              }
            }
          },
          () => {
            // Listener permission errors are expected on sign-out
          }
        );
      } catch {
        // Ignore if Firestore is unconfigured in local dev
      }
    } else {
      queueMicrotask(() => {
        if (active) setIsBanned(false);
      });
      (async () => {
        try {
          const guestSessionId = await getOrCreateGuestSessionId();
          if (!active || !guestSessionId || guestSessionId === "server-side") return;
          unsubscribeSnapshot = onSnapshot(
            doc(db, "banned_guests", guestSessionId),
            (snap) => {
              if (!active) return;
              if (snap.exists()) {
                setIsBanned(true);
                setBanReason(
                  "Your device has been flagged for violating our terms of service."
                );
                document.cookie = "xurl_known_banned=true; path=/; max-age=31536000";
              } else {
                setIsBanned(false);
                document.cookie =
                  "xurl_known_banned=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT";
              }
            },
            () => {
              // Ignore listener errors for guests
            }
          );
        } catch {
          // Non-fatal
        }
      })();
    }

    return () => {
      active = false;
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [user, authLoading, configured, getIdToken]);

  if (isBanned) {
    return (
      <main className="min-h-screen w-full flex items-center justify-center bg-[var(--ovs-paper)] text-[var(--ovs-ink)] px-6 py-12">
        <div className="max-w-md w-full rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Account Suspended</h1>
          <p className="text-sm text-[var(--ovs-ink2)] leading-relaxed">
            {banReason || "Your access has been suspended for violating our terms of service."}
          </p>
          <p className="text-xs text-[var(--ovs-ink2)]">
            If you believe this is a mistake, contact{" "}
            <a
              href="mailto:hello@gauravpatil.site"
              className="underline text-[var(--ovs-ink)] font-medium"
            >
              hello@gauravpatil.site
            </a>
          </p>
          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              aria-busy={signingOut}
              className="inline-flex h-10 px-5 items-center gap-2 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-xs font-semibold cursor-pointer hover:bg-[var(--ovs-ink)]/5 transition-all disabled:opacity-65 disabled:cursor-wait"
            >
              {signingOut ? (
                <BrandLoader size="xs" decorative className="text-[var(--ovs-accent)]" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          ) : null}
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
