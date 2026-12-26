"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { toast } from "sonner";
import { auth } from "@/lib/firebase/config";
import { SignOutOverlay } from "@/components/providers/SignOutOverlay";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { getDeviceFingerprint } from "@/lib/utils/fingerprint";

const MIN_SIGNOUT_MS = 820;
const ADMIN_REDIRECT_SETTLE_MS = 120;

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signingOut: boolean;
  configured: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function isFirebaseConfigured(): boolean {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  return Boolean(apiKey && !apiKey.startsWith("unconfigured") && !apiKey.startsWith("dummy"));
}

function withCenteredPopup<T>(run: () => Promise<T>, width = 500, height = 640): Promise<T> {
  if (typeof window === "undefined") return run();
  const originalOpen = window.open.bind(window);
  let restored = false;

  const restore = () => {
    if (restored) return;
    restored = true;
    window.open = originalOpen;
  };

  window.open = (url?: string | URL, target?: string, features?: string) => {
    const dualLeft = window.screenLeft ?? window.screenX ?? 0;
    const dualTop = window.screenTop ?? window.screenY ?? 0;
    const viewportW =
      window.innerWidth || document.documentElement.clientWidth || screen.width;
    const viewportH =
      window.innerHeight || document.documentElement.clientHeight || screen.height;

    const w = Math.min(width, Math.max(360, viewportW - 40));
    const h = Math.min(height, Math.max(500, viewportH - 60));
    const left = Math.round(dualLeft + (viewportW - w) / 2);
    const top = Math.round(dualTop + (viewportH - h) / 2);

    const cleaned = (features || "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part && !/^(width|height|left|top|screenx|screeny)=/i.test(part));

    cleaned.push(
      `width=${w}`,
      `height=${h}`,
      `left=${Math.max(0, left)}`,
      `top=${Math.max(0, top)}`
    );

    const popup = originalOpen(url, target, cleaned.join(","));
    restore();
    return popup;
  };

  const safetyTimer = window.setTimeout(restore, 1500);
  return run().finally(() => {
    window.clearTimeout(safetyTimer);
    restore();
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const configured = isFirebaseConfigured();
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(configured);
  const [signingOut, setSigningOut] = React.useState(false);
  const signingOutRef = React.useRef(false);

  React.useEffect(() => {
    if (!configured) return;
    try {
      const unsub = onAuthStateChanged(auth, (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      });
      return () => unsub();
    } catch {
      queueMicrotask(() => setLoading(false));
    }
  }, [configured]);

  const signInWithGoogle = React.useCallback(async () => {
    if (!configured) {
      throw new Error("Firebase Authentication is not configured in this environment.");
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await withCenteredPopup(() => signInWithPopup(auth, provider));
    try {
      const [idToken, fingerprint] = await Promise.all([
        cred.user.getIdToken(),
        getDeviceFingerprint(),
      ]);
      const syncHeaders: Record<string, string> = {
        Authorization: `Bearer ${idToken}`,
      };
      if (fingerprint) syncHeaders["x-device-fingerprint"] = fingerprint;
      await fetchWithTimeout("/api/user/sync", {
        method: "POST",
        headers: syncHeaders,
      });
    } catch {
      // Non-fatal sync error; user is still authenticated
    }
    return cred.user;
  }, [configured]);

  const signOut = React.useCallback(async () => {
    if (!configured || signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);

    const isAdminRoute =
      typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
    const currentUid = auth.currentUser?.uid ?? user?.uid;

    try {
      const waitMin = new Promise<void>((resolve) => {
        window.setTimeout(resolve, MIN_SIGNOUT_MS);
      });

      await Promise.all([firebaseSignOut(auth), waitMin]);

      if (currentUid) {
        try {
          sessionStorage.removeItem(`xurl_is_admin:${currentUid}`);
        } catch {
          // Ignore sessionStorage errors
        }
      }

      if (isAdminRoute) {
        router.replace("/");
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, ADMIN_REDIRECT_SETTLE_MS);
        });
      }

      toast.success("Signed out");
    } catch {
      toast.error("Couldn't sign out. Please try again.");
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }, [configured, router, user?.uid]);

  const getIdToken = React.useCallback(async () => {
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }, [user]);

  const value = React.useMemo<AuthContextValue>(
    () => ({ user, loading, signingOut, configured, signInWithGoogle, signOut, getIdToken }),
    [user, loading, signingOut, configured, signInWithGoogle, signOut, getIdToken]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <SignOutOverlay visible={signingOut} />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    return {
      user: null,
      loading: false,
      signingOut: false,
      configured: false,
      signInWithGoogle: async () => null,
      signOut: async () => {},
      getIdToken: async () => null,
    };
  }
  return ctx;
}
