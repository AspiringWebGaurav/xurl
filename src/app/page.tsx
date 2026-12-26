import type { Metadata } from "next";
import XurlLandingClient from "@/components/home/XurlLandingClient";
import { HomeSeoGuide } from "@/components/home/HomeSeoGuide";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: {
    absolute: seo.title,
  },
  description: seo.description,
  keywords: seo.keywords,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: seo.openGraph.title,
    description: seo.openGraph.description,
    type: seo.openGraph.type,
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: seo.url,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: seo.openGraph.title }],
  },
  twitter: {
    card: seo.twitter.card,
    title: seo.twitter.title,
    description: seo.twitter.description,
    images: [seo.ogImage],
  },
};

const HOME_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${seo.url}/#webapp`,
      name: "XURL — Free URL Shortener & Link Shortener",
      url: seo.url,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript and a modern web browser",
      description: seo.description,
      featureList: [
        "Instant free URL shortening without an account",
        "Custom short link aliases with live availability check",
        "Permanent links by default across all tiers",
        "Client-side SVG and high-resolution PNG QR code generator",
        "Real-time click analytics with referrer, device, and country breakdowns",
        "Developer REST API v1 with Bearer API key authentication",
      ],
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice: "0",
        highPrice: "699",
        offerCount: "6",
      },
      publisher: { "@id": `${seo.url}/#organization` },
    },
    {
      "@type": "WebAPI",
      name: "XURL REST API v1",
      url: `${seo.url}/api-docs`,
      documentation: `${seo.url}/api-docs`,
      description:
        "Programmatic URL shortening, pagination, deletion, slug checks, and 30-day click analytics.",
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_STRUCTURED_DATA) }}
      />
      <XurlLandingClient seoSlot={<HomeSeoGuide />} />
    </>
  );
}
