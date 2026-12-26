import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectExperience } from "@/components/redirect/RedirectExperience";
import { BrandLoader } from "@/components/ui/BrandLoader";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Opening Link…",
  description: "Redirecting securely via XURL.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="xurl-loader-screen bg-[var(--ovs-paper)] text-[var(--ovs-ink)]">
          <BrandLoader size="md" label="Opening link…" />
        </div>
      }
    >
      <RedirectExperience />
    </Suspense>
  );
}
