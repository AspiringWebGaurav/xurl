import type { Metadata } from "next";
import { PoliciesView } from "@/components/policies/PoliciesView";
import { defaultPolicies } from "@/lib/constants/defaultPolicies";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/terms`;

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service governing use of XURL URL shortening, APIs, and accounts.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    title: "Terms of Service — XURL",
    description: "Terms of Service governing use of XURL URL shortening, APIs, and accounts.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Terms of Service" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Terms of Service — XURL",
    description: "Binding terms governing XURL link shortening, accounts, APIs, and service holds.",
    images: [seo.ogImage],
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "XURL", item: seo.url },
        { "@type": "ListItem", position: 2, name: "Terms of Service", item: PAGE_URL },
      ],
    },
  ],
};

export default function TermsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <PoliciesView
        policies={[defaultPolicies.terms]}
        initialActiveId="terms"
        pageTitle="Terms of Service"
        pageSubtitle="Binding terms governing XURL link shortening, accounts, APIs, and service holds."
      />
    </>
  );
}
