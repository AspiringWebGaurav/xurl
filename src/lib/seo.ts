/**
 * Centralized SEO configuration for XURL.
 *
 * All metadata values, Open Graph defaults, and structured data
 * live here as a single source of truth.
 */

/** Strict canonical production origin for all SEO tags, sitemap, robots, and JSON-LD. */
const SITE_URL = "https://xurl.eu.cc";

export const seo = {
    siteName: "XURL",
    title: "XURL — Free URL Shortener & Custom Link Shortener",
    description:
        "Free, fast URL shortener on xurl.eu.cc. Create permanent short links, custom aliases, QR codes, click analytics, and REST API v1 integrations.",
    keywords: [
        "url shortener",
        "link shortener",
        "free url shortener",
        "free link shortener",
        "custom url shortener",
        "fast url shortener",
        "short links",
        "custom short links",
        "link analytics",
        "qr code generator",
        "link management",
        "xurl",
    ] as string[],
    author: "XURL",
    url: SITE_URL,

    /** Dynamically generated brand icon route. */
    logo: `${SITE_URL}/icon`,

    /** Dynamically generated Open Graph social preview image. */
    ogImage: `${SITE_URL}/opengraph-image`,

    twitter: {
        card: "summary_large_image" as const,
        title: "XURL — Free URL Shortener & Custom Link Shortener",
        description:
            "Shorten URLs instantly for free with custom aliases, permanent links, QR codes, and real-time click analytics.",
    },

    openGraph: {
        title: "XURL — Free URL Shortener & Custom Link Shortener",
        description:
            "Shorten URLs instantly for free with custom aliases, permanent links, QR codes, and real-time click analytics.",
        type: "website" as const,
        siteName: "XURL",
        locale: "en_US",
    },
} as const;

export type SeoConfig = typeof seo;
