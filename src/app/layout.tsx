import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { GlobalLoader } from "@/components/providers/GlobalLoader";
import { CelebrationLayer } from "@/components/providers/CelebrationLayer";
import { SpecialOfferAnnouncementBar } from "@/components/offers/SpecialOfferAnnouncementBar";
import { ScrollChoreography } from "@/components/motion/ScrollChoreography";
import { AscendProgressPill } from "@/components/motion/AscendProgressPill";
import { KillSwitchGuard } from "@/components/layout/KillSwitchGuard";
import { BanGuard } from "@/components/layout/BanGuard";
import { seo } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

const gscVerification = process.env.NEXT_PUBLIC_GSC_VERIFICATION?.trim();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0b110e" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(seo.url),
  title: {
    default: seo.title,
    template: "%s — XURL",
  },
  description: seo.description,
  keywords: seo.keywords,
  authors: [{ name: seo.author }],
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icon", type: "image/png", sizes: "32x32" },
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [{ url: "/apple-icon", type: "image/png", sizes: "180x180" }],
  },
  ...(gscVerification ? { verification: { google: gscVerification } } : {}),
  alternates: {
    types: {
      "text/markdown": [
        { url: "/llms.txt", title: "XURL LLM Summary" },
        { url: "/llms-full.txt", title: "XURL Complete AI & API Reference" },
      ],
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: seo.openGraph.title,
    description: seo.openGraph.description,
    type: seo.openGraph.type,
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: seo.openGraph.title }],
  },
  twitter: {
    card: seo.twitter.card,
    title: seo.twitter.title,
    description: seo.twitter.description,
    images: [seo.ogImage],
  },
};

const SITE_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${seo.url}/#organization`,
      name: seo.siteName,
      url: seo.url,
      logo: seo.logo,
      email: "hello@gauravpatil.site",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "hello@gauravpatil.site",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${seo.url}/#website`,
      name: seo.siteName,
      url: seo.url,
      inLanguage: "en",
      description: seo.description,
      publisher: { "@id": `${seo.url}/#organization` },
    },
  ],
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var saved = localStorage.getItem('xurl-theme');
    var resolved = saved === 'dark' ? 'dark' : 'light';
    var root = document.documentElement;
    if (resolved === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-scheme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-scheme', 'light');
      root.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_STRUCTURED_DATA) }}
        />
      </head>
      <body suppressHydrationWarning className="bg-[var(--ovs-paper)] text-[var(--ovs-ink)] antialiased">
        <ThemeProvider>
          <AuthProvider>
            <ScrollChoreography />
            <GlobalLoader />
            <SpecialOfferAnnouncementBar />
            <CelebrationLayer />
            <AscendProgressPill />
            <KillSwitchGuard>
              <BanGuard>{children}</BanGuard>
            </KillSwitchGuard>
            <Toaster
              position="top-right"
              offset={{ top: 104, right: 24 }}
              mobileOffset={{ top: 78, right: 14, left: 14 }}
              duration={3600}
              gap={10}
              closeButton
              toastOptions={{
                className: "xurl-toast",
                classNames: {
                  toast: "xurl-toast",
                  title: "xurl-toast-title",
                  description: "xurl-toast-desc",
                  error: "xurl-toast-error",
                  success: "xurl-toast-success",
                  warning: "xurl-toast-warning",
                  info: "xurl-toast-info",
                  closeButton: "xurl-toast-close",
                },
              }}
            />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
