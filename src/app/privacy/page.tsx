import type { Metadata } from "next";
import { PoliciesView } from "@/components/policies/PoliciesView";
import { defaultPolicies } from "@/lib/constants/defaultPolicies";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/privacy`;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How XURL handles hashed telemetry, cookies, data exports, deletion rights, and account safety.",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title: "Privacy Policy — XURL",
    description:
      "How XURL handles hashed telemetry, cookies, data exports, deletion rights, and account safety.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Privacy Policy" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Privacy Policy — XURL",
    description:
      "How XURL protects your data, hashes telemetry, and honors export and deletion rights.",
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
        { "@type": "ListItem", position: 2, name: "Privacy Policy", item: PAGE_URL },
      ],
    },
  ],
};

export default function PrivacyPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <PoliciesView
        policies={[defaultPolicies.privacy]}
        initialActiveId="privacy"
        pageTitle="Privacy Policy"
        pageSubtitle="How XURL protects your data, hashes telemetry, and honors GDPR/CCPA export and deletion rights."
      />
    </>
  );
}
