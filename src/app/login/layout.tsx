import type { Metadata } from "next";
import { seo } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to XURL with Google to unlock custom short link aliases, link history, QR code exports, analytics, and REST API keys.",
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: "/login",
  },
  openGraph: {
    title: "Sign In — XURL",
    description:
      "Sign in to manage your short links, custom aliases, QR codes, analytics, and API keys.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: `${seo.url}/login`,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "Sign in to XURL" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Sign In — XURL",
    description:
      "Sign in to manage your short links, custom aliases, QR codes, and analytics.",
    images: [seo.ogImage],
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
