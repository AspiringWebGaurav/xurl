import type { Metadata } from "next";
import { seo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Free URL Shortener Workbench",
  description:
    "Shorten any link for free in seconds. Pick a custom alias, check slug availability live, generate SVG/PNG QR codes, and manage recent short URLs.",
  keywords: [
    "free url shortener",
    "link shortener app",
    "custom slug shortener",
    "qr code link shortener",
    "xurl workbench",
  ],
  alternates: {
    canonical: "/app",
  },
  openGraph: {
    title: "Free URL Shortener Workbench — XURL",
    description:
      "Create permanent short links with custom aliases and instant QR codes in one fast workbench.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: `${seo.url}/app`,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Shorten Workbench" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Free URL Shortener Workbench — XURL",
    description:
      "Create permanent short links with custom aliases and instant QR codes.",
    images: [seo.ogImage],
  },
};

const APP_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${seo.url}/app#workbench`,
      name: "XURL Free URL Shortener Workbench",
      url: `${seo.url}/app`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      description:
        "Single-view URL shortener workbench with custom alias availability checks, QR code generation, and recent links management.",
      publisher: { "@id": `${seo.url}/#organization` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${seo.url}/app#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "XURL", item: seo.url },
        { "@type": "ListItem", position: 2, name: "Shorten Workbench", item: `${seo.url}/app` },
      ],
    },
  ],
};

export default function AppWorkbenchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_STRUCTURED_DATA) }}
      />
      {children}
    </>
  );
}
