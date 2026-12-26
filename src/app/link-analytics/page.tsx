import type { Metadata } from "next";
import Link from "next/link";
import { SpokeShell } from "@/components/seo/SpokeShell";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/link-analytics`;

export const metadata: Metadata = {
  title: "Link Analytics & Click Tracking for Short URLs",
  description:
    "Track clicks, unique visitors, referrers, countries, devices, browsers, OS, UTM campaigns, and bot vs human traffic across every XURL short link.",
  keywords: [
    "link analytics",
    "url click tracker",
    "short link analytics",
    "click tracking",
    "utm link tracking",
    "bot filtered analytics",
  ],
  alternates: {
    canonical: "/link-analytics",
  },
  openGraph: {
    title: "Link Analytics & Click Tracking — XURL",
    description:
      "Clean, aggregated daily click rollups with referrer, country, device, UTM, and bot filtering for every shortened URL.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Link Analytics" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Link Analytics & Click Tracking — XURL",
    description:
      "Measure every real click across devices, countries, referrers, and UTM campaigns.",
    images: [seo.ogImage],
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": `${PAGE_URL}#article`,
      headline: "Link Analytics & Click Tracking for Short URLs",
      description:
        "How XURL aggregates daily click rollups, referrer attribution, device breakdowns, UTM campaigns, and bot detection for short URLs.",
      url: PAGE_URL,
      inLanguage: "en",
      author: { "@id": `${seo.url}/#organization` },
      publisher: { "@id": `${seo.url}/#organization` },
      mainEntityOfPage: PAGE_URL,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "XURL", item: seo.url },
        { "@type": "ListItem", position: 2, name: "Link Analytics", item: PAGE_URL },
      ],
    },
  ],
};

const FAQS = [
  {
    q: "How long does XURL retain click analytics history?",
    a: "Retention scales transparently with your plan: 7 days on Free, 30 days on Starter, 90 days on Pro, 180 days on Business, and 365 days on Enterprise and Big Enterprise.",
  },
  {
    q: "Does XURL filter out automated bots and link preview crawlers?",
    a: "Yes. Business, Enterprise, and Big Enterprise tiers include dedicated bot vs human traffic detection so chat preview fetchers and scrapers do not inflate your campaign click totals.",
  },
  {
    q: "Can I export my link analytics data?",
    a: "Yes. Pro, Business, Enterprise, and Big Enterprise plans include one-click CSV export from the dashboard, and every authenticated account can query analytics programmatically via GET /api/v1/links/{id}/analytics.",
  },
  {
    q: "Do I need to install a tracking script on the destination website?",
    a: "No. Click telemetry is captured cleanly at the redirect layer in aggregated daily rollups—making it useful even when sharing third-party destinations you do not own.",
  },
];

export default function LinkAnalyticsPage() {
  return (
    <SpokeShell breadcrumbLabel="Link Analytics">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <article className="space-y-12">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ovs-accent)]">
            Aggregated Rollups
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]">
            Link analytics that measure every real click cleanly
          </h1>
          <p className="text-base sm:text-lg leading-[1.7] text-[var(--ovs-ink2)]">
            Knowing whether a campaign resonated should not require invasive tracking pixels or
            bloated dashboards. XURL records lightweight daily click rollups at the redirect layer—
            giving you clear visibility into referrers, geography, devices, browsers, operating
            systems, and bot-filtered totals for every shortened URL.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/app"
              className="inline-flex h-11 items-center rounded-full bg-[var(--ovs-ink)] px-6 text-sm font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity"
            >
              Start Tracking Links
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-full border border-[var(--ovs-line)] px-6 text-sm font-medium hover:bg-[var(--ovs-card)] transition-colors"
            >
              Return to XURL Platform
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            What metrics XURL tracks out of the box
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                title: "Daily click timelines",
                text: "Spot launch spikes, newsletter waves, and evergreen decay with clean daily rollup charts.",
              },
              {
                title: "Top referrers",
                text: "See which social platforms, communities, newsletters, and partner sites send real visitors.",
              },
              {
                title: "Countries & regions",
                text: "Identify where your audience is clicking from so you can localize timing and messaging.",
              },
              {
                title: "Devices, OS & browsers",
                text: "Compare mobile vs desktop traffic alongside iOS, Android, Chrome, Safari, and Firefox share.",
              },
              {
                title: "UTM campaign tags",
                text: "Available on Business and Enterprise tiers for structured multi-channel attribution.",
              },
              {
                title: "Bot vs human filtering",
                text: "Separate automated link-preview bots and crawlers from genuine human clicks.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2"
              >
                <h3 className="font-semibold">{item.title}</h3>
                <p className="text-sm leading-[1.66] text-[var(--ovs-ink2)]">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Built for fast redirects without per-click bloat
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            Storing raw unbounded event logs slows dashboards down and drives up infrastructure
            costs. XURL aggregates telemetry into efficient daily rollups so your redirect speed
            stays fast and your analytics view loads crisply even during traffic surges. Combined
            with the core{" "}
            <Link href="/" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              free URL shortening experience
            </Link>
            , you get dependable tracking whether you manage five links or ten thousand.
          </p>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            Want cleaner campaign attribution? Pair unique{" "}
            <Link href="/custom-url-shortener" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              custom aliases
            </Link>{" "}
            with distinct{" "}
            <Link href="/qr-code-generator" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              printable QR codes
            </Link>{" "}
            and query your rollup data directly from your own dashboards via the{" "}
            <Link href="/api-docs" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              REST API v1 analytics endpoint
            </Link>
            .
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Frequently asked questions about click analytics
          </h2>
          <div className="divide-y divide-[var(--ovs-line)] rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]">
            {FAQS.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="shrink-0 text-lg font-normal text-[var(--ovs-ink2)] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-[1.7] text-[var(--ovs-ink2)]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </article>
    </SpokeShell>
  );
}
