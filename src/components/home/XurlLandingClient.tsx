"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import OverstoryStudioLanding from "@/components/ui/studio-landing";
import { HeroShortener } from "@/components/shortener/HeroShortener";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { useAuth } from "@/components/providers/AuthProvider";
import { checkIsAdminCached } from "@/lib/auth/admin-session-cache";
import { APP_VERSION_TAG } from "@/lib/app-version";

const XurlPricingSection = dynamic(
  () => import("@/components/ui/pricing").then((m) => m.XurlPricingSection),
  { ssr: true }
);

export default function XurlLandingClient({
  seoSlot,
}: {
  seoSlot?: React.ReactNode;
}) {
  const router = useRouter();
  const { user, getIdToken } = useAuth();
  const [verifiedAdminUid, setVerifiedAdminUid] = React.useState<string | null>(null);
  const isAdmin = Boolean(user && verifiedAdminUid === user.uid);

  React.useEffect(() => {
    let active = true;
    if (!user) return;
    void (async () => {
      try {
        const ok = await checkIsAdminCached(user.uid, getIdToken);
        if (!active) return;
        setVerifiedAdminUid(ok ? user.uid : null);
      } catch {
        if (active) setVerifiedAdminUid(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, getIdToken]);

  const navLinks = React.useMemo(
    () => [
      { label: "Shorten", href: "/app" },
      isAdmin
        ? { label: "Admin Dashboard", href: "/admin" }
        : { label: "Dashboard", href: "/dashboard" },
      { label: "Analytics", href: "/analytics" },
      { label: "Pricing", href: "#pricing" },
      { label: "API Docs", href: "/api-docs" },
    ],
    [isAdmin]
  );

  return (
    <OverstoryStudioLanding
      brand="XURL"
      ctaLabel="Open App"
      ctaHref="/app"
      currency="₹"
      email="hello@gauravpatil.site"
      links={navLinks}
      hero={{
        lead: "The free URL shortener built for",
        words: ["speed", "clarity", "scale", "control"],
        tail: "on the edge.",
        trusted: "Trusted for fast redirects, custom short links, QR codes, and real-time analytics",
        cue: "Scroll to explore XURL",
      }}
      heroSlot={<HeroShortener />}
      heroBackdrop={<HeroBackdrop />}
      logos={[]}
      manifesto={{
        kicker: "Above the noise",
        text: "A free link shortener built for under a second. [team] Claim custom aliases, generate crisp QR codes, and measure every real click [chart] with clean analytics and zero bloat.",
      }}
      stats={[
        { value: 10, suffix: "K+", label: "active links per enterprise plan" },
        { value: 99.9, decimals: 1, suffix: "%", label: "edge redirect target uptime" },
        { value: 365, suffix: "d", label: "analytics retention on top tiers" },
        { value: 1, suffix: "ms", label: "Redis-cached lookup path" },
      ]}
      services={{
        kicker: "Platform",
        title: "Everything a fast URL shortener needs, nothing it does not.",
        text: "Built for mobile and desktop in one unified responsive experience.",
        items: [
          {
            title: "Instant Shortening & Custom Aliases",
            art: "site",
            time: "Instant",
            text: "Create memorable xurl.eu.cc slugs with live availability checks, idempotency protection, and atomic Firestore transactions.",
            tags: ["Base62 slugs", "Custom aliases", "Permanent links", "Guest mode"],
          },
          {
            title: "Real-Time Aggregated Analytics",
            art: "product",
            time: "Hobby-safe",
            text: "Track clicks, unique visitors, referrers, countries, devices, browsers, OS, and bot vs human traffic without per-click bloat.",
            tags: ["Daily rollups", "UTM campaigns", "Bot detection", "CSV export"],
          },
          {
            title: "Branded QR Codes",
            art: "brand",
            time: "Client-side",
            text: "Generate sharp vector QR codes for every shortened URL and export high-resolution PNGs directly from the browser.",
            tags: ["SVG + PNG", "Mobile ready", "Instant preview"],
          },
          {
            title: "Developer REST API v1",
            art: "code",
            time: "API keys",
            text: "Automate link creation, listing, analytics, and expiration programmatically with encrypted API keys and quota tracking.",
            tags: ["POST /api/v1/links", "Bearer auth", "Rate limited", "Open docs"],
          },
          {
            title: "Security & Abuse Protection",
            art: "system",
            time: "Always on",
            text: "Redis sliding-window rate limits, behavior hashing, emergency kill-switch, ban appeals, and zero production bypasses.",
            tags: ["Upstash Redis", "Kill switch", "URL validation", "Audit logs"],
          },
        ],
      }}
      work={null}
      process={{
        kicker: "How it works",
        title: "From long URL to live insight in four steps.",
        steps: [
          {
            name: "Paste",
            when: "Step 01",
            title: "Drop any URL",
            text: "Paste straight into the hero widget or open the full workbench at /app on desktop or mobile.",
          },
          {
            name: "Alias",
            when: "Step 02",
            title: "Pick a clean slug",
            text: "Use an auto-generated short code or claim a custom alias with real-time availability checking.",
          },
          {
            name: "Share",
            when: "Step 03",
            title: "Link or QR code",
            text: "Copy your xurl.eu.cc URL or download a crisp PNG QR code to share across print and social.",
          },
          {
            name: "Measure",
            when: "Step 04",
            title: "Track what works",
            text: "Watch clicks, devices, referrers, and geographies roll up cleanly inside your analytics dashboard.",
          },
        ],
      }}
      quotes={[
        {
          quote: "Finally a URL shortener that feels calm, loads fast on mobile, and does not bury links under ad clutter.",
          name: "XURL",
          role: "Fast Link Management",
          mark: "leaf",
        },
        {
          quote: "Permanent links by default, honest pricing, and an API that takes two minutes to integrate.",
          name: "Developer Experience",
          role: "REST API v1",
          mark: "slash",
        },
      ]}
      pricing={null}
      pricingSlot={<XurlPricingSection />}
      seoSlot={seoSlot}
      faq={{
        kicker: "FAQ",
        title: "Quick answers before you shorten.",
        text: "Need higher limits or custom pricing? Explore plans or check the API documentation.",
        items: [
          {
            q: "Do my shortened links expire?",
            a: "By default, links across all tiers are permanent (never expire). Admins can override TTL dynamically via Firestore system config if temporary links are ever needed.",
          },
          {
            q: "Can I shorten links without creating an account?",
            a: "Yes. Guest users can create a quick link right from the hero widget. Sign in with Google to unlock custom aliases, link management, QR history, and analytics.",
          },
          {
            q: "Can I pick a custom alias for my short URL?",
            a: "Yes. Signed-in accounts on every tier—including Free—can claim available 2–30 character alphanumeric or hyphenated slugs with real-time availability checks.",
          },
          {
            q: "Does XURL generate QR codes for shortened links?",
            a: "Yes. Every shortened link can generate a watermark-free vector SVG preview and high-resolution PNG QR code download directly inside your browser.",
          },
          {
            q: "What analytics do I get for each link?",
            a: "XURL provides aggregated daily click rollups including referrers, countries, devices, browsers, operating systems, plus UTM tracking and bot detection on Business and Enterprise plans.",
          },
          {
            q: "Does XURL work well on mobile?",
            a: "Yes. XURL uses a unified responsive design across every page with mobile-friendly navigation, quick link shortening, QR downloads, and card-based link tables.",
          },
          {
            q: "Is there a developer API?",
            a: "Yes. Every authenticated account can generate an API key under /dashboard/api and integrate with the documented /api/v1/links endpoints.",
          },
        ],
      }}
      cta={{
        title: "Ready to shorten something worth sharing?",
        text: "Open the full XURL workbench, manage your links, or explore plans and API docs.",
        button: "Open Workbench",
      }}
      footer={{
        columns: [
          {
            title: "Product",
            links: [
              { label: "Shorten (/app)", href: "/app" },
              { label: "Custom Aliases", href: "/custom-url-shortener" },
              { label: "QR Code Generator", href: "/qr-code-generator" },
              { label: "Link Analytics", href: "/link-analytics" },
              { label: "Pricing", href: "#pricing" },
            ],
          },
          {
            title: "Developers",
            links: [
              { label: "API Docs", href: "/api-docs" },
              { label: "API Keys", href: "/dashboard/api" },
              { label: "Dashboard", href: "/dashboard" },
              { label: "Analytics Workspace", href: "/analytics" },
            ],
          },
          {
            title: "Account",
            links: [
              { label: "Sign In", href: "/login" },
              { label: "Profile & Plan", href: "/profile" },
              { label: "Purchase History", href: "/dashboard/purchase-history" },
              { label: "Download My Data", href: "/data-export" },
            ],
          },
        ],
        city: "Edge",
        timeZone: "UTC",
        note: `XURL ${APP_VERSION_TAG} · GDPR, CCPA & DPDP compliant · Built for speed.`,
      }}
      onBook={(from) => {
        if (from.startsWith("plan:")) {
          const plan = from.slice(5) || null;
          const el = document.querySelector<HTMLElement>('[data-sec="pricing"]') || document.getElementById("pricing");
          if (el) {
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
            window.dispatchEvent(new CustomEvent("xurl:section-arrival", { detail: { section: "pricing", plan } }));
          } else {
            router.push("/#pricing");
          }
        } else {
          router.push("/app");
        }
      }}
    />
  );
}
