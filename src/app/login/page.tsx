"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SignInPage } from "@/components/ui/sign-in-page";
import { useAuth } from "@/components/providers/AuthProvider";
import { sanitizeNextPath } from "@/lib/utils/redirect";

export default function LoginPage() {
  const router = useRouter();
  const { user, configured, signInWithGoogle } = useAuth();
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      const next = sanitizeNextPath(
        new URLSearchParams(window.location.search).get("next"),
        "/app"
      );
      router.replace(next);
    }
  }, [user, router]);

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      toast.success("Signed in!");
      const next = sanitizeNextPath(
        new URLSearchParams(window.location.search).get("next"),
        "/app"
      );
      router.push(next);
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
