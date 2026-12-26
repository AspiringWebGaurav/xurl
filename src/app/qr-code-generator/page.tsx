import type { Metadata } from "next";
import Link from "next/link";
import { SpokeShell } from "@/components/seo/SpokeShell";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/qr-code-generator`;

export const metadata: Metadata = {
  title: "Free QR Code Generator for Short URLs (SVG & PNG)",
  description:
    "Generate watermark-free SVG and high-resolution PNG QR codes for every shortened URL directly in your browser with XURL. Fast, free, and permanent.",
  keywords: [
    "qr code generator",
    "url qr code generator",
    "short link qr code",
    "free qr code generator",
    "png qr code",
    "svg qr code",
  ],
  alternates: {
    canonical: "/qr-code-generator",
  },
  openGraph: {
    title: "Free QR Code Generator for Short URLs — XURL",
    description:
      "Create watermark-free vector SVG and high-resolution PNG QR codes for every shortened xurl.eu.cc link directly in your browser.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL QR Code Generator" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Free QR Code Generator for Short URLs — XURL",
    description:
      "Instant client-side SVG and PNG QR codes paired with permanent short URLs and click analytics.",
    images: [seo.ogImage],
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": `${PAGE_URL}#article`,
      headline: "Free QR Code Generator for Short URLs (SVG & PNG)",
      description:
        "How to generate watermark-free vector SVG and PNG QR codes for permanent shortened links inside XURL.",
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
        { "@type": "ListItem", position: 2, name: "QR Code Generator", item: PAGE_URL },
      ],
    },
  ],
};

const FAQS = [
  {
    q: "Are XURL QR codes watermark-free?",
    a: "Yes. Every QR code rendered in XURL is completely clean with no platform logos, watermarks, or forced branding banners.",
  },
  {
    q: "Will my printed QR codes stop working after a trial expires?",
    a: "No. XURL short links are permanent by default across every tier, including Guest and Free. Your printed flyers, menus, and packaging keep scanning reliably.",
  },
  {
    q: "Why should I encode a short URL instead of a long URL in a QR code?",
    a: "Shorter URLs produce less dense QR matrices with larger, simpler squares. That makes the code noticeably easier for phone cameras to scan at smaller sizes, in low light, or from a distance.",
  },
  {
    q: "Can I track how many people scanned my QR code?",
    a: "Yes. Because the QR code resolves through your xurl.eu.cc short link, every scan is counted in your aggregated analytics alongside device, OS, browser, country, and referrer breakdowns.",
  },
];

export default function QrCodeGeneratorPage() {
  return (
    <SpokeShell breadcrumbLabel="QR Code Generator">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <article className="space-y-12">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ovs-accent)]">
            Vector SVG &amp; PNG
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]">
            QR code generator built directly into your short links
          </h1>
          <p className="text-base sm:text-lg leading-[1.7] text-[var(--ovs-ink2)]">
            Every time you shorten a URL with XURL, you also get a fast, watermark-free QR code
            generated client-side inside your browser. Pair a clean <code>xurl.eu.cc</code> slug
            with a crisp PNG export so posters, menus, event badges, and product packaging scan
            reliably on the first try.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/app"
              className="inline-flex h-11 items-center rounded-full bg-[var(--ovs-ink)] px-6 text-sm font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity"
            >
              Create Link &amp; QR Code
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-full border border-[var(--ovs-line)] px-6 text-sm font-medium hover:bg-[var(--ovs-card)] transition-colors"
            >
              Back to XURL Hub
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Why short URLs make dramatically better QR codes
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            QR code density scales directly with the length of the encoded text. Encoding a
            180-character marketing URL with nested query parameters packs hundreds of tiny modules
            into the square. When printed on a business card, wristband, or coffee cup, cheap
            printers smear those tiny dots together and cameras struggle to lock focus.
          </p>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            By shortening the destination first on our{" "}
            <Link href="/" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              fast URL shortening service
            </Link>
            , your QR code encodes fewer than 30 characters. The resulting pattern has larger
            squares, higher contrast tolerance, and faster camera recognition—even on older
            smartphones in dim venues.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Client-side rendering with zero watermarks
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            XURL generates QR codes directly inside your browser without shipping your design to a
            third-party image API. You get crisp vector previews on screen and instant
            high-resolution PNG downloads ready for Figma, Canva, Adobe Illustrator, Google Slides,
            or print-shop proofs.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Print &amp; packaging</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                Place QR codes on product inserts, manuals, receipts, and store windows. Always
                leave a clean quiet-zone margin around the edges so cameras detect the finder
                squares effortlessly.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Events &amp; presentations</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                Drop a short slug beside the QR code on conference slides so audience members in
                the back row can either scan or type the{" "}
                <Link href="/custom-url-shortener" className="text-[var(--ovs-accent)] hover:underline underline-offset-4">
                  custom short alias
                </Link>{" "}
                manually.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Measure offline scans with real-time link analytics
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            Static printed materials are usually impossible to measure. When your QR code points to
            a dedicated short link, every scan logs cleanly into your{" "}
            <Link href="/link-analytics" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              link analytics dashboard
            </Link>
            —revealing scan volume by day, city/country, mobile OS, and device category. Need to
            generate thousands of campaign links and QR workflows programmatically? Explore the{" "}
            <Link href="/api-docs" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              XURL developer API reference
            </Link>
            .
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Frequently asked questions about QR codes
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
