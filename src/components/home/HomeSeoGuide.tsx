import Link from "next/link";

const COMPARISON_ROWS = [
  {
    feature: "Link lifespan",
    xurl: "Permanent by default across every tier",
    generic: "Often expires or deletes inactive links after 30–90 days",
  },
  {
    feature: "Redirect experience",
    xurl: "Direct, ad-free Redis-cached HTTP redirect",
    generic: "Interstitial ads, countdown timers, or tracking popups",
  },
  {
    feature: "Custom aliases",
    xurl: "Live availability check on every signed-in plan (including Free)",
    generic: "Locked behind monthly $29+ subscriptions",
  },
  {
    feature: "QR code exports",
    xurl: "Instant client-side vector SVG and high-DPI PNG",
    generic: "Watermarked, low-res, or paid add-on",
  },
  {
    feature: "Pricing model",
    xurl: "Free tier + transparent one-time upgrade plans",
    generic: "Recurring subscriptions with strict monthly renewal lock-in",
  },
  {
    feature: "Developer REST API",
    xurl: "REST API v1 included with Bearer key auth and clear quotas",
    generic: "Restricted to enterprise-only contracts",
  },
];

const EXTRA_FAQS = [
  {
    q: "What makes XURL different from a typical free link shortener?",
    a: "Most free shorteners monetize your traffic with interstitial ads, expire links silently, or gate basic features behind expensive recurring plans. XURL keeps redirects clean and direct, stores links permanently by default, runs a Redis-cached lookup layer for speed, and includes custom aliases, QR codes, analytics, and REST API v1 access on transparent one-time tiers.",
  },
  {
    q: "How fast are XURL short link redirects?",
    a: "When someone opens a shortened xurl.eu.cc URL, the lookup checks an Upstash Redis cache before falling back to Firestore. Cached redirects resolve in milliseconds with zero ad scripts, zero third-party consent walls, and no client-side JavaScript hops.",
  },
  {
    q: "Are shortened links safe from spam and phishing?",
    a: "Yes. Every submitted destination URL passes server-side validation that blocks invalid protocols, private IP ranges, and reserved system paths. Upstash Redis sliding-window rate limits, behavior hashing, and automated abuse controls keep the redirect network clean.",
  },
  {
    q: "Can I create a custom short URL for my brand or campaign?",
    a: "Yes. Sign in with Google and enter any available 2–30 character alphanumeric or hyphenated slug. XURL checks availability live via the public /api/check-slug endpoint and reserves your alias atomically so it can never be overwritten.",
  },
  {
    q: "How do I use XURL QR codes for print or events?",
    a: "Every shortened link generates a sharp vector QR code directly in your browser. Export crisp PNG images for flyers, menus, posters, presentations, and packaging — and pair them with click analytics to measure real-world scans.",
  },
];

export function HomeSeoGuide() {
  return (
    <section
      aria-labelledby="xurl-guide-heading"
      className="relative z-10 border-t border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink)]"
    >
      <article className="mx-auto max-w-[1160px] px-4 sm:px-8 lg:px-10 py-14 sm:py-20 lg:py-24 space-y-12 sm:space-y-16">
        {/* Intro */}
        <header className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ovs-accent)]">
            Link Shortening Guide
          </p>
          <h2
            id="xurl-guide-heading"
            className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.15]"
          >
            Why modern teams choose a fast, permanent URL shortener
          </h2>
          <p className="text-base sm:text-[17px] leading-[1.7] text-[var(--ovs-ink2)]">
            Long destination URLs filled with query strings, UTM parameters, and nested paths are
            hard to read, easy to break in chat or email, and impossible to fit neatly on print
            materials. A reliable <strong>URL shortener</strong> transforms any web address into a
            clean, shareable short link that loads instantly across mobile and desktop while giving
            you full visibility into how audiences engage.
          </p>
          <p className="text-base sm:text-[17px] leading-[1.7] text-[var(--ovs-ink2)]">
            XURL on <code>xurl.eu.cc</code> is engineered for speed, permanence, and simplicity.
            Whether you are sharing a single portfolio link as a guest, launching a multi-channel
            marketing campaign with branded slugs, or automating thousands of redirects through our{" "}
            <Link href="/api-docs" className="text-[var(--ovs-ink)] underline underline-offset-4 hover:text-[var(--ovs-accent)]">
              REST API v1
            </Link>
            , every redirect skips ad clutter and resolves directly to your destination.
          </p>
        </header>

        {/* Three Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 space-y-3">
            <h3 className="text-lg font-semibold tracking-tight">
              Custom short link aliases
            </h3>
            <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
              Memorable slugs outperform random character strings in social posts, newsletters, and
              spoken presentations. Reserve clean, readable paths like{" "}
              <code>xurl.eu.cc/launch</code> or <code>xurl.eu.cc/menu</code> with instant slug
              availability verification and atomic protection against collisions.
            </p>
            <Link
              href="/custom-url-shortener"
              className="inline-flex items-center text-sm font-medium text-[var(--ovs-accent)] hover:underline underline-offset-4"
            >
              Explore custom alias best practices →
            </Link>
          </div>

          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 space-y-3">
            <h3 className="text-lg font-semibold tracking-tight">
              Vector SVG &amp; PNG QR codes
            </h3>
            <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
              Bridge offline and online audiences without extra software. Every link created in
              XURL can be rendered as a crisp QR code right inside your browser with zero server
              round-trips, no watermarks, and instant high-resolution PNG downloads suitable for
              posters, packaging, event badges, and pitch decks.
            </p>
            <Link
              href="/qr-code-generator"
              className="inline-flex items-center text-sm font-medium text-[var(--ovs-accent)] hover:underline underline-offset-4"
            >
              Read the QR code workflow guide →
            </Link>
          </div>

          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 space-y-3">
            <h3 className="text-lg font-semibold tracking-tight">
              Privacy-conscious click analytics
            </h3>
            <p className="text-sm leading-[1.68] text-[var(--ovs-ink2)]">
              Understand which channels actually drive visits without deploying heavy third-party
              tracking scripts. XURL aggregates daily click rollups covering referrers, countries,
              devices, browsers, operating systems, UTM tags, and automated bot filtering so your
              numbers stay honest and actionable.
            </p>
            <Link
              href="/link-analytics"
              className="inline-flex items-center text-sm font-medium text-[var(--ovs-accent)] hover:underline underline-offset-4"
            >
              See how link analytics work →
            </Link>
          </div>
        </div>

        {/* Technical Architecture prose */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div className="space-y-4">
            <h2 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">
              Built for sub-second edge redirects and zero link rot
            </h2>
            <p className="text-[15px] leading-[1.72] text-[var(--ovs-ink2)]">
              A link shortener is only as dependable as the infrastructure behind every click. XURL
              pairs an atomic Firestore database with an Upstash Redis cache layer. Once a slug is
              created, subsequent lookups hit Redis directly so visitors reach your target page
              without unnecessary database latency. Deleting a link immediately invalidates its
              cached entry so stale redirects never linger.
            </p>
            <p className="text-[15px] leading-[1.72] text-[var(--ovs-ink2)]">
              Just as important, links on XURL are permanent by default across Guest, Free, and
              paid tiers. You never have to worry about a resume link, product QR code, or
              published documentation URL mysteriously expiring after a trial period ends.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">
              Practical ways to use short links every day
            </h2>
            <dl className="space-y-3 text-[15px] leading-[1.65]">
              <div>
                <dt className="font-semibold text-[var(--ovs-ink)]">Social media &amp; bio links</dt>
                <dd className="text-[var(--ovs-ink2)]">
                  Keep character counts tight on X, LinkedIn, Instagram, and YouTube descriptions
                  while attributing clicks cleanly back to each platform.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ovs-ink)]">Email newsletters &amp; SMS</dt>
                <dd className="text-[var(--ovs-ink2)]">
                  Prevent long tracking URLs from wrapping awkwardly or triggering spam filters in
                  SMS campaigns and plain-text email updates.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ovs-ink)]">Print, packaging &amp; events</dt>
                <dd className="text-[var(--ovs-ink2)]">
                  Pair short, typeable slugs with exported PNG QR codes so attendees can either scan
                  quickly or enter the address manually in seconds.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ovs-ink)]">Product engineering &amp; CI/CD</dt>
                <dd className="text-[var(--ovs-ink2)]">
                  Generate short share links automatically from backend services, bots, and webhooks
                  using Bearer-authenticated REST API v1 requests.
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="space-y-4">
          <h2 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">
            XURL compared to ad-heavy URL shorteners
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--ovs-line)]">
                  <th className="px-5 py-3.5 font-semibold text-[var(--ovs-ink)]">Capability</th>
                  <th className="px-5 py-3.5 font-semibold text-[var(--ovs-accent)]">XURL (xurl.eu.cc)</th>
                  <th className="px-5 py-3.5 font-semibold text-[var(--ovs-ink2)]">Typical ad-supported shorteners</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ovs-line)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-5 py-3.5 font-medium text-[var(--ovs-ink)]">{row.feature}</td>
                    <td className="px-5 py-3.5 text-[var(--ovs-ink)]">{row.xurl}</td>
                    <td className="px-5 py-3.5 text-[var(--ovs-ink2)]">{row.generic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Semantic HTML FAQ (no FAQPage JSON-LD per AGENTS.md §3.2) */}
        <div className="space-y-5">
          <h2 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">
            More questions about link shortening
          </h2>
          <div className="divide-y divide-[var(--ovs-line)] rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]">
            {EXTRA_FAQS.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[var(--ovs-ink)]">
                  <span>{item.q}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-lg font-normal text-[var(--ovs-ink2)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-[1.7] text-[var(--ovs-ink2)]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>

        {/* Quick Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-6 py-5">
          <p className="text-sm text-[var(--ovs-ink2)]">
            Ready to test the full workbench with live slug checks and QR downloads?
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/app"
              className="inline-flex h-10 items-center rounded-full bg-[var(--ovs-ink)] px-5 text-sm font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity"
            >
              Launch Shortener Workbench
            </Link>
            <Link
              href="/api-docs"
              className="inline-flex h-10 items-center rounded-full border border-[var(--ovs-line)] px-5 text-sm font-medium text-[var(--ovs-ink)] hover:bg-[var(--ovs-paper)] transition-colors"
            >
              View API Docs
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}
