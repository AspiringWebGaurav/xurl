import type { Metadata } from "next";
import Link from "next/link";
import { SpokeShell } from "@/components/seo/SpokeShell";
import { seo } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_URL = `${seo.url}/custom-url-shortener`;

export const metadata: Metadata = {
  title: "Custom URL Shortener & Branded Link Aliases",
  description:
    "Create memorable custom short URLs on xurl.eu.cc with live slug availability checks, atomic collision protection, permanent links, and zero ad clutter.",
  keywords: [
    "custom url shortener",
    "custom link shortener",
    "custom short alias",
    "vanity url shortener",
    "branded short links",
    "free custom url",
  ],
  alternates: {
    canonical: "/custom-url-shortener",
  },
  openGraph: {
    title: "Custom URL Shortener & Branded Link Aliases — XURL",
    description:
      "Claim clean, readable slugs with live availability checking, permanent link storage, and fast Redis-cached redirects.",
    type: "website",
    siteName: seo.openGraph.siteName,
    locale: seo.openGraph.locale,
    url: PAGE_URL,
    images: [{ url: seo.ogImage, width: 1200, height: 630, alt: "XURL Custom URL Shortener" }],
  },
  twitter: {
    card: seo.twitter.card,
    title: "Custom URL Shortener & Branded Link Aliases — XURL",
    description:
      "Claim clean, readable slugs on xurl.eu.cc with live availability checking and permanent links.",
    images: [seo.ogImage],
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": `${PAGE_URL}#article`,
      headline: "Custom URL Shortener & Branded Link Aliases",
      description:
        "How to pick, verify, and manage permanent custom short link aliases on xurl.eu.cc with live availability checking.",
      url: PAGE_URL,
      inLanguage: "en",
      author: { "@id": `${seo.url}/#organization` },
      publisher: { "@id": `${seo.url}/#organization` },
      mainEntityOfPage: PAGE_URL,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "XURL", item: seo.url },
        { "@type": "ListItem", position: 2, name: "Custom URL Shortener", item: PAGE_URL },
      ],
    },
  ],
};

const FAQS = [
  {
    q: "What characters are allowed in a custom XURL alias?",
    a: "Custom slugs can be 2 to 30 characters long and contain letters (A–Z, a–z), numbers (0–9), and hyphens (-). Reserved system paths like api, admin, login, and docs are automatically protected.",
  },
  {
    q: "Do I need a paid plan to create custom short URLs?",
    a: "No. Signed-in Free accounts can create custom aliases right away alongside 5 permanent links and 50 REST API requests. Upgrade with a one-time payment only when you need higher link limits or longer analytics retention.",
  },
  {
    q: "Can two users accidentally claim the same slug?",
    a: "No. Every custom alias creation executes inside an atomic Firestore transaction. If another link already uses that slug, XURL rejects the conflict cleanly so existing links are never overwritten.",
  },
  {
    q: "Can I check slug availability programmatically?",
    a: "Yes. Send a GET request to /api/check-slug?slug=<name> without an API key to verify whether an alias is available before creating the link via POST /api/v1/links.",
  },
];

export default function CustomUrlShortenerPage() {
  return (
    <SpokeShell breadcrumbLabel="Custom URL Shortener">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <article className="space-y-12">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ovs-accent)]">
            Custom Aliases
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]">
            Custom URL shortener built for readable, permanent slugs
          </h1>
          <p className="text-base sm:text-lg leading-[1.7] text-[var(--ovs-ink2)]">
            Random strings like <code>/a8X9k2</code> do the job mechanically, yet they rarely tell
            your audience what lies behind the click. A custom alias turns an opaque redirect into
            a clear promise—such as <code>xurl.eu.cc/roadmap</code>, <code>xurl.eu.cc/resume</code>,
            or <code>xurl.eu.cc/spring-drop</code>—making links easier to trust, remember, and type
            on any device.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/app"
              className="inline-flex h-11 items-center rounded-full bg-[var(--ovs-ink)] px-6 text-sm font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity"
            >
              Claim a Custom Alias
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-full border border-[var(--ovs-line)] px-6 text-sm font-medium hover:bg-[var(--ovs-card)] transition-colors"
            >
              Explore Core Shortener
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Why custom aliases outperform random short codes
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            When people encounter a link in an email, slide deck, podcast show note, or social bio,
            they decide in a split second whether it feels safe and relevant. Readable slugs reduce
            hesitation because the destination intent is visible directly inside the URL. They also
            improve recall when spoken aloud during webinars, conferences, and customer onboarding
            calls where audiences have to type the address manually.
          </p>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            Unlike generic platforms that lock custom slugs behind high monthly subscriptions, XURL
            makes alias customization available on every signed-in tier—including Free. Pairs with
            the main{" "}
            <Link href="/" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              XURL link shortening platform
            </Link>
            , every custom slug inherits permanent default storage and ad-free edge redirects.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            How to choose strong custom short link slugs
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Keep it short and scannable</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                Aim for one to three concise words separated by hyphens. Slugs like{" "}
                <code>product-demo</code> or <code>q4-deck</code> fit neatly inside SMS messages,
                QR code captions, and print flyers without wrapping.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Match the campaign channel</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                Create distinct aliases for newsletters, social posts, and physical banners
                pointing to the same landing page so you can compare performance cleanly inside{" "}
                <Link href="/link-analytics" className="text-[var(--ovs-accent)] hover:underline underline-offset-4">
                  click analytics
                </Link>
                .
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Avoid ambiguous characters</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                If your link will be printed or read aloud, skip confusing pairs like lowercase L
                and the digit 1, or letter O and zero. Hyphens are easier to dictate than mixed
                numbers and symbols.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-2">
              <h3 className="font-semibold">Plan for permanence</h3>
              <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
                Because XURL links do not expire by default, evergreen aliases like{" "}
                <code>docs</code>, <code>portfolio</code>, or <code>booking</code> stay valid long
                after launch day without maintenance headaches.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Live slug verification and atomic collision protection
          </h2>
          <p className="text-[15.5px] leading-[1.72] text-[var(--ovs-ink2)]">
            Inside the <Link href="/app" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">XURL workbench</Link>,
            typing a custom alias checks availability in real time against both the Upstash Redis
            lookup cache and Firestore. When you submit your link, XURL validates the destination
            URL format, blocks reserved system paths, and executes an atomic Firestore transaction
            to guarantee uniqueness. Developers automating custom slugs at scale can pair the public
            check endpoint with the{" "}
            <Link href="/api-docs" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              REST API v1 documentation
            </Link>{" "}
            or generate printable companion codes using our{" "}
            <Link href="/qr-code-generator" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              browser-based QR code workflow
            </Link>
            .
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            Frequently asked questions about custom aliases
          </h2>
          <div className="divide-y divide-[var(--ovs-line)] rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]">
            {FAQS.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="shrink-0 text-lg font-normal text-[var(--ovs-ink2)] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-[1.7] text-[var(--ovs-ink2)]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </article>
    </SpokeShell>
  );
}
