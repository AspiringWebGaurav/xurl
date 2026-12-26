import type { Metadata } from "next";
import { PoliciesView } from "@/components/policies/PoliciesView";
import { defaultPolicies } from "@/lib/constants/defaultPolicies";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/policies`;

export const metadata: Metadata = {
  title: "Policies & Legal Center",
  description:
    "XURL Privacy Policy, Terms of Service, Guest Usage Policy, Acceptable Use Policy, Code of Conduct, Refund Policy, and Emergency Protocol.",
  alternates: {
    canonical: "/policies",
  },
  openGraph: {
    title: "Policies & Legal Center — XURL",
    description:
      "XURL Privacy Policy, Terms of Service, Guest Usage Policy, Acceptable Use Policy, Code of Conduct, Refund Policy, and Emergency Protocol.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Policies & Legal Center" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Policies & Legal Center — XURL",
    description:
      "Transparent legal, privacy, guest usage, and platform policies governing XURL.",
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
        { "@type": "ListItem", position: 2, name: "Policies & Legal Center", item: PAGE_URL },
      ],
    },
  ],
};

export default function PoliciesPage() {
  const orderedIds = [
    "privacy",
    "terms",
    "guest-policy",
    "acceptable-use",
    "code-of-conduct",
    "refund",
    "emergency-policy",
    "open-source",
  ];
  const policies = orderedIds
    .map((id) => defaultPolicies[id])
    .filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <PoliciesView policies={policies} />
    </>
  );
}
