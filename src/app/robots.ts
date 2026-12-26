import type { MetadataRoute } from "next";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const SITE_URL = seo.url;

export default function robots(): MetadataRoute.Robots {
  const disallowed = [
    "/admin",
    "/api/admin/",
    "/api/user/",
    "/api/payments/",
    "/api/dev/",
    "/api/cleanup/",
  ];

  const publicAllow = [
    "/",
    "/app",
    "/custom-url-shortener",
    "/qr-code-generator",
    "/link-analytics",
    "/api-docs",
    "/policies",
    "/privacy",
    "/terms",
    "/login",
    "/manifest.webmanifest",
    "/llms.txt",
    "/llms-full.txt",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: publicAllow,
        disallow: disallowed,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Anthropic-AI",
          "PerplexityBot",
          "Google-Extended",
          "Googlebot",
          "Bingbot",
          "Applebot",
        ],
        allow: publicAllow,
        disallow: disallowed,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
