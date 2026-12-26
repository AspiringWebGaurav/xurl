import type { Metadata } from "next";
import Link from "next/link";
import { ApiDocsClient } from "@/components/docs/ApiDocsClient";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "URL Shortener API Documentation",
  description:
    "Developer documentation for the XURL REST API v1 — automate link shortening, custom aliases, pagination, expiry formats, click analytics, and error handling.",
  keywords: [
    "url shortener api",
    "link shortener api",
    "xurl rest api",
    "shorten url api",
    "link analytics api",
  ],
  alternates: {
    canonical: "/api-docs",
  },
  openGraph: {
    title: "URL Shortener API Documentation — XURL",
    description:
      "Developer documentation for the XURL REST API v1 — quickstart, endpoints, expiry formats, analytics, and error reference.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: `${seo.url}/api-docs`,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL REST API v1 Documentation" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "URL Shortener API Documentation — XURL",
    description:
      "Automate link shortening, custom aliases, and click analytics with the XURL REST API v1.",
    images: [seo.ogImage],
  },
};

const API_DOCS_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": `${seo.url}/api-docs#article`,
      headline: "XURL REST API v1 Documentation",
      description:
        "Complete developer reference for automating URL shortening, custom aliases, cursor pagination, link deletion, expiry formats, and 30-day click analytics.",
      url: `${seo.url}/api-docs`,
      inLanguage: "en",
      author: { "@id": `${seo.url}/#organization` },
      publisher: { "@id": `${seo.url}/#organization` },
      mainEntityOfPage: `${seo.url}/api-docs`,
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${seo.url}/api-docs#source`,
      name: "XURL REST API v1",
      programmingLanguage: ["HTTP", "JSON", "JavaScript", "cURL"],
      runtimePlatform: "REST / HTTPS",
      url: `${seo.url}/api-docs`,
      targetProduct: { "@id": `${seo.url}/#webapp` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${seo.url}/api-docs#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "XURL",
          item: seo.url,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "API Documentation",
          item: `${seo.url}/api-docs`,
        },
      ],
    },
  ],
};

export default function ApiDocsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(API_DOCS_STRUCTURED_DATA) }}
      />
      <ApiDocsClient />
      <footer
        aria-label="XURL REST API v1 Quick Reference"
        className="relative z-10 lg:pl-[240px] border-t border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink)]"
      >
        <div className="max-w-[1152px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">
              REST API v1 Quick Reference
            </h2>
            <p className="text-sm text-[var(--ovs-ink2)] max-w-3xl">
              Base URL: <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--ovs-card)] border border-[var(--ovs-line)]">https://xurl.eu.cc</code>. Authenticate protected endpoints with{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--ovs-card)] border border-[var(--ovs-line)]">Authorization: Bearer &lt;XURL_API_KEY&gt;</code>.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">POST /api/v1/links</h3>
              <p className="text-[var(--ovs-ink2)]">
                Create a short link. Required JSON body field: <code>url</code>. Optional: <code>customSlug</code>, <code>expiresIn</code>.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">GET /api/v1/links</h3>
              <p className="text-[var(--ovs-ink2)]">
                List owned links using cursor pagination (<code>limit</code> 1–100 and <code>cursor</code>).
              </p>
            </div>
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">DELETE /api/v1/links/{"{id}"}</h3>
              <p className="text-[var(--ovs-ink2)]">
                Delete an owned short link and invalidate its Redis edge cache entry immediately.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">GET /api/v1/links/{"{id}"}/analytics</h3>
              <p className="text-[var(--ovs-ink2)]">
                Retrieve aggregated click rollups, top countries, and daily timeline data for any owned link.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">GET /api/check-slug?slug=&lt;name&gt;</h3>
              <p className="text-[var(--ovs-ink2)]">
                Public availability check for custom aliases (2–30 alphanumeric characters or hyphens). No API key required.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 space-y-1.5">
              <h3 className="font-semibold font-mono text-xs">HTTP Errors & Rate Limits</h3>
              <p className="text-[var(--ovs-ink2)]">
                Standard status codes: <code>400</code> invalid input, <code>401</code> missing/invalid API key, <code>403</code> quota exceeded, <code>404</code> not found, <code>409</code> alias taken, <code>429</code> rate limited.
              </p>
            </div>
          </div>
          <nav aria-label="Related XURL resources" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--ovs-ink2)] pt-2">
            <Link href="/" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
              Return to XURL Home
            </Link>
            <Link href="/app" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
              Open Shortener Workbench
            </Link>
            <Link href="/custom-url-shortener" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
              Custom Alias Guide
            </Link>
            <Link href="/qr-code-generator" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
              QR Code Guide
            </Link>
            <Link href="/link-analytics" className="hover:text-[var(--ovs-ink)] underline underline-offset-4">
              Click Analytics Guide
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
