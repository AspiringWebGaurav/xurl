"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SignInPage } from "@/components/ui/sign-in-page";
import { useAuth } from "@/components/providers/AuthProvider";
import { checkIsAdminCached, clearAdminSessionCache } from "@/lib/auth/admin-session-cache";
import { sanitizeNextPath } from "@/lib/utils/redirect";

export default function LoginPage() {
  const router = useRouter();
  const { user, configured, signInWithGoogle, getIdToken } = useAuth();
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    const rawNext = new URLSearchParams(window.location.search).get("next");
    if (rawNext) {
      router.replace(sanitizeNextPath(rawNext, "/app"));
      return;
    }
    void (async () => {
      const isAdmin = await checkIsAdminCached(user.uid, getIdToken).catch(() => false);
      if (!active) return;
      router.replace(isAdmin ? "/admin" : "/app");
    })();
    return () => {
      active = false;
    };
  }, [user, router, getIdToken]);

  const handleGoogle = async () => {
    setBusy(true);
    try {
      const signedInUser = await signInWithGoogle();
      clearAdminSessionCache(signedInUser.uid);
      const rawNext = new URLSearchParams(window.location.search).get("next");
      if (rawNext) {
        toast.success("Signed in!");
        router.push(sanitizeNextPath(rawNext, "/app"));
        return;
      }
      const isAdmin = await checkIsAdminCached(
        signedInUser.uid,
        () => signedInUser.getIdToken(),
        { force: true }
      ).catch(() => false);
      if (isAdmin) {
        toast.success("Welcome back, Admin");
        router.push("/admin");
      } else {
        toast.success("Signed in!");
        router.push("/app");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SignInPage
      onGoogleSignIn={handleGoogle}
      busy={busy}
      configured={configured}
      backHref="/"
      guestHref="/app"
    />
  );
}
