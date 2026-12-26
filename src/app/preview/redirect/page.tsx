import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectExperience } from "@/components/redirect/RedirectExperience";
import { BrandLoader } from "@/components/ui/BrandLoader";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Redirect Preview",
  description: "Interactive preview of the dynamic XURL redirect interstitial.",
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Temporary interactive preview route so you can inspect and replay the
 * redirect handoff animation without leaving localhost.
 * Example: /preview/redirect?dest=https://hdhub4u.eat/&slug=demo
 */
export default function RedirectPreviewPage() {
  return (
    <Suspense
      fallback={
        <div className="xurl-loader-screen bg-[var(--ovs-paper)] text-[var(--ovs-ink)]">
          <BrandLoader size="md" label="Loading preview…" />
        </div>
      }
    >
      <RedirectExperience preview slug="demo" durationMs={3200} />
    </Suspense>
  );
}
