"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { BorderBeam } from "@/components/ui/border-beam";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { fireConfettiBurst } from "@/lib/utils/confetti";

export interface CustomPricingSectionProps {
  currency: "INR" | "USD";
  usdRate: number;
}

interface EnterprisePreset {
  id: string;
  name: string;
  badge: string;
  links: number;
  apiCalls: number;
  price: number;
  summary: string;
}

interface UserProposalRecord {
  id: string;
  email?: string;
  companyName?: string | null;
  linksNeeded?: number;
  apiQuotaNeeded?: number;
  proposedPriceINR?: number;
  curatedPriceINR?: number | null;
  status?: "pending" | "curated" | "rejected" | string;
  createdAt?: number;
  adminNotes?: string | null;
}

const ENTERPRISE_PRESETS: EnterprisePreset[] = [
  {
    id: "scale",
    name: "Scale-Up",
    badge: "Popular",
    links: 50_000,
    apiCalls: 2_000_000,
    price: 1_499,
    summary: "50K · 2M API",
  },
  {
    id: "growth",
    name: "Hyper-Growth",
    badge: "Best value",
    links: 200_000,
    apiCalls: 10_000_000,
    price: 3_999,
    summary: "200K · 10M API",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    badge: "Custom SLA",
    links: 1_000_000,
    apiCalls: 50_000_000,
    price: 9_999,
    summary: "1M · 50M API",
  },
];

const CUSTOM_CARD_FEATURES = [
  "50K+ permanent banked links",
  "High-concurrency developer API",
  "Rendered directly onto your account",
  "Propose your budget in INR (₹)",
];

function formatApproxUsd(inr: number, usdRate: number): string {
  if (!inr || inr <= 0 || !usdRate || usdRate <= 0) return "$0";
  const usd = inr * usdRate;
  return usd < 10 ? `$${usd.toFixed(2)}` : `$${Math.round(usd).toLocaleString("en-US")}`;
}

export function CustomPricingSection({
  currency,
  usdRate,
}: CustomPricingSectionProps) {
  const { user, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const formSectionRef = React.useRef<HTMLDivElement>(null);

  // Pointer-tracking spotlight for Custom Plan card
  const cardMouseX = useMotionValue(-320);
  const cardMouseY = useMotionValue(-320);
  const cardSpotlight = useMotionTemplate`radial-gradient(420px circle at ${cardMouseX}px ${cardMouseY}px, rgba(196, 220, 82, 0.16), transparent 72%)`;

  // Pointer-tracking spotlight for Proposal form card
  const formMouseX = useMotionValue(-360);
  const formMouseY = useMotionValue(-360);
  const formSpotlight = useMotionTemplate`radial-gradient(460px circle at ${formMouseX}px ${formMouseY}px, color-mix(in srgb, var(--ovs-accent) 10%, transparent), transparent 74%)`;

  const [email, setEmail] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [links, setLinks] = React.useState<string>("50000");
  const [apiCalls, setApiCalls] = React.useState<string>("2000000");
  const [proposedPrice, setProposedPrice] = React.useState<string>("1499");
  const [notes, setNotes] = React.useState("");
  const [activePreset, setActivePreset] = React.useState<string | null>("scale");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [lastSubmitted, setLastSubmitted] = React.useState<{
    email: string;
    links: number;
    price: number;
  } | null>(null);
  const [recentProposals, setRecentProposals] = React.useState<UserProposalRecord[]>([]);
  const [loadingProposals, setLoadingProposals] = React.useState(false);

  // Auto-fill signed-in email
  React.useEffect(() => {
    if (!user?.email) return;
    const nextEmail = user.email;
    queueMicrotask(() => {
      setEmail((prev) => prev || nextEmail);
    });
  }, [user?.email]);

  // Restore recent local submitted state (production parity)
  React.useEffect(() => {
    const profileKey = (user?.email || "").toLowerCase().trim();
    if (!profileKey || typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const dismissed = sessionStorage.getItem(`xurl_proposal_dismissed_${profileKey}`);
        if (dismissed === "true") return;
        const saved = localStorage.getItem(`xurl_active_proposal_${profileKey}`);
        if (saved) {
          const parsed = JSON.parse(saved) as {
            email?: string;
            links?: number;
            price?: number;
            submittedAt?: number;
          };
          if (parsed?.submittedAt && Date.now() - parsed.submittedAt < 24 * 60 * 60 * 1000) {
            setLastSubmitted({
              email: parsed.email || profileKey,
              links: Number(parsed.links) || 50_000,
              price: Number(parsed.price) || 1_499,
            });
          }
        }
      } catch {
        // Ignore storage errors
      }
    });
  }, [user?.email]);

  // Fetch signed-in user's custom pricing requests from backend
  const fetchUserProposals = React.useCallback(async () => {
    if (!user) {
      setRecentProposals([]);
      return;
    }
    setLoadingProposals(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/custom-pricing-request", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.requests)) {
        setRecentProposals(data.requests);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingProposals(false);
    }
  }, [user, getIdToken]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchUserProposals();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchUserProposals]);

  const applyPreset = (preset: EnterprisePreset) => {
    setActivePreset(preset.id);
    setLinks(String(preset.links));
    setApiCalls(String(preset.apiCalls));
    setProposedPrice(String(preset.price));
  };

  const numericLinks = Math.max(0, parseInt(links, 10) || 0);
  const numericApiCalls = Math.max(0, parseInt(apiCalls, 10) || 0);
  const numericPrice = Math.max(0, parseInt(proposedPrice, 10) || 0);

  const costPer1k =
    numericLinks > 0 && numericPrice > 0
      ? ((numericPrice / numericLinks) * 1000).toFixed(1)
      : null;
  const benchmarkMonthly =
    numericLinks > 0 ? Math.max(9_999, Math.round((numericLinks / 1000) * 150)) : 9_999;
  const savingsPercent =
    numericPrice > 0 && benchmarkMonthly > numericPrice
      ? Math.min(
          95,
          Math.max(40, Math.round(((benchmarkMonthly - numericPrice) / benchmarkMonthly) * 100))
        )
      : 80;

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToUse = (email.trim() || user?.email || "").toLowerCase();
    if (!emailToUse || !emailToUse.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (numericLinks < 1) {
      toast.error("Please specify how many permanent links you need.");
      return;
    }
    if (numericPrice < 1) {
      toast.error("Please enter a proposed monthly budget in INR (₹).");
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (user) {
        const token = await getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetchWithTimeout("/api/custom-pricing-request", {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: emailToUse,
          companyName: company.trim() || null,
          linksNeeded: numericLinks,
          apiQuotaNeeded: numericApiCalls || 10_000,
          proposedPriceINR: numericPrice,
          notes: notes.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.message || "Could not submit your proposal. Please try again.");
        return;
      }

      setLastSubmitted({
        email: emailToUse,
        links: numericLinks,
        price: numericPrice,
      });
      setSubmitted(true);
      toast.success("Custom pricing proposal submitted!", {
        description:
          "Our team will review your proposal and render your curated plan directly onto your account.",
      });
      fireConfettiBurst({ count: 56, durationMs: 1450 });

      try {
        localStorage.setItem(
          `xurl_active_proposal_${emailToUse}`,
          JSON.stringify({
            links: numericLinks,
            price: numericPrice,
            email: emailToUse,
            company: company.trim() || null,
            notes: notes.trim() || null,
            submittedAt: Date.now(),
          })
        );
        sessionStorage.removeItem(`xurl_proposal_dismissed_${emailToUse}`);
      } catch {
        // Ignore storage errors
      }

      void fetchUserProposals();
    } catch {
      toast.error("Network error while submitting proposal. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetSubmission = () => {
    const profileKey = (user?.email || email || "").toLowerCase().trim();
    if (typeof window !== "undefined" && profileKey) {
      try {
        localStorage.removeItem(`xurl_active_proposal_${profileKey}`);
        sessionStorage.setItem(`xurl_proposal_dismissed_${profileKey}`, "true");
      } catch {
        // Ignore storage errors
      }
    }
    setSubmitted(false);
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 space-y-8 sm:space-y-12 overflow-x-clip">
      {/* 1. Custom Plan Highlight Card (matches XURL botanical forest aesthetic) */}
      <motion.article
        initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onMouseMove={(e) => {
          if (prefersReducedMotion) return;
          const rect = e.currentTarget.getBoundingClientRect();
          cardMouseX.set(e.clientX - rect.left);
          cardMouseY.set(e.clientY - rect.top);
        }}
        onMouseLeave={() => {
          cardMouseX.set(-320);
          cardMouseY.set(-320);
        }}
        className="relative rounded-3xl bg-[var(--ovs-forest)] text-[#edf1e6] border border-[var(--ovs-soft)]/35 shadow-[0_24px_64px_-28px_rgba(8,18,6,0.6)] overflow-hidden"
      >
        <BorderBeam durationSec={12} />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: cardSpotlight }}
        />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Identity & flexible price */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[#edf1e6]">
                Custom Plan
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--ovs-soft)]/45 bg-[var(--ovs-soft)]/12 text-[var(--ovs-soft)] text-[11px] font-semibold">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Tailored
              </span>
            </div>
            <p className="text-[13.5px] sm:text-sm text-[#a5b09d] leading-relaxed max-w-sm">
              High-volume links, dedicated API quota, or a custom monthly budget proposed directly in INR.
            </p>
            <div className="pt-1 flex items-baseline gap-2 flex-wrap">
              <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ovs-soft)]">
                Flexible
              </span>
              <span className="text-xs sm:text-sm text-[#a5b09d]">
                / ₹ proposed
                {currency === "USD" ? ` (≈ ${formatApproxUsd(numericPrice, usdRate)}/mo)` : ""}
              </span>
            </div>
          </div>

          {/* Middle: Quota pill & included features */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--ovs-soft)]/30 bg-white/6 text-[12.5px] sm:text-[13px] font-medium text-[#edf1e6]">
              <Zap className="w-3.5 h-3.5 text-[var(--ovs-soft)] fill-[var(--ovs-soft)]" aria-hidden="true" />
              <span>2M+ dedicated API calls</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[13px] text-[#dce3d2]">
              {CUSTOM_CARD_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check
                    className="w-4 h-4 text-[var(--ovs-soft)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Action */}
          <div className="lg:col-span-3 flex flex-col items-stretch lg:items-end gap-2">
            <button
              type="button"
              onClick={scrollToForm}
              className="group h-12 px-6 rounded-full bg-[var(--ovs-soft)] text-[#10150d] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              <span>Propose Custom Plan</span>
              <ArrowDownRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
            <p className="text-[11.5px] text-[#a5b09d] text-center lg:text-right">
              Reviewed in under 2 hours
            </p>
          </div>
        </div>
      </motion.article>

      {/* 2. Inline Custom Pricing Proposal Form Section */}
      <section
        id="custom-pricing"
        ref={formSectionRef}
        className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
      >
        {/* Left Info Column + Recent Proposals List */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--ovs-accent)]">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
              <span>Custom enterprise packages</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] leading-[1.12] text-[var(--ovs-ink)]">
              Want custom scale or tailored pricing?
            </h2>
            <p className="text-[14px] sm:text-[15px] leading-relaxed text-[var(--ovs-ink2)]">
              Need higher link limits, massive API throughput, or a tailored monthly budget in Rupees (₹)? Propose your numbers below and we&apos;ll curate a plan rendered directly onto your account for 1-click Razorpay checkout.
            </p>
          </div>

          <ul className="space-y-2.5 text-[13.5px] text-[var(--ovs-ink)] py-4 border-y border-[var(--ovs-line)]">
            {[
              "Lifetime banked permanent links",
              "Dedicated high-concurrency API quota",
              "Rendered directly on your account",
              "Transparent one-time monthly INR (₹) billing",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Signed-in user's recent proposals from GET /api/custom-pricing-request */}
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-[var(--ovs-ink)]">
                  Your recent proposals
                </h3>
                {loadingProposals ? (
                  <BrandLoader size="xs" decorative className="text-[var(--ovs-accent)]" />
                ) : (
                  <span className="text-[11.5px] text-[var(--ovs-ink2)]">
                    {recentProposals.length} logged
                  </span>
                )}
              </div>

              {recentProposals.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ovs-ink2)] rounded-2xl border border-dashed border-[var(--ovs-line)] px-4 py-3">
                  No proposals submitted yet for <span className="font-medium text-[var(--ovs-ink)]">{user.email}</span>.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {recentProposals.slice(0, 5).map((req) => {
                    const status = String(req.status || "pending").toLowerCase();
                    const statusClasses =
                      status === "curated"
                        ? "bg-[var(--ovs-accent)]/14 text-[var(--ovs-accent)] border-[var(--ovs-accent)]/30"
                        : status === "rejected"
                          ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25"
                          : "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25";
                    const statusLabel =
                      status === "curated"
                        ? "Approved"
                        : status === "rejected"
                          ? "Rejected"
                          : "Pending";
                    return (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/85 px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                              {(req.linksNeeded || 0).toLocaleString()} links
                            </span>
                            <span className="text-[12px] text-[var(--ovs-ink2)] tabular-nums">
                              · ₹{(req.curatedPriceINR ?? req.proposedPriceINR ?? 0).toLocaleString("en-IN")}/mo
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[var(--ovs-ink2)] truncate">
                            {(req.apiQuotaNeeded || 0).toLocaleString()} API calls
                            {req.companyName ? ` · ${req.companyName}` : ""}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${statusClasses}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right Form Card */}
        <motion.div
          onMouseMove={(e) => {
            if (prefersReducedMotion) return;
            const rect = e.currentTarget.getBoundingClientRect();
            formMouseX.set(e.clientX - rect.left);
            formMouseY.set(e.clientY - rect.top);
          }}
          onMouseLeave={() => {
            formMouseX.set(-360);
            formMouseY.set(-360);
          }}
          className="relative lg:col-span-7 rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/92 backdrop-blur-xl shadow-[0_20px_54px_-28px_rgba(10,20,8,0.24)] dark:shadow-[0_24px_64px_-28px_rgba(0,0,0,0.62)] overflow-hidden"
        >
          <BorderBeam durationSec={14} />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{ background: formSpotlight }}
          />

          <div className="relative z-10 p-5 sm:p-7">
            <AnimatePresence mode="wait">
              {submitted && lastSubmitted ? (
                <motion.div
                  key="submitted"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="py-4 sm:py-6 text-center space-y-6"
                >
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--ovs-accent)]/14 border border-[var(--ovs-accent)]/30 flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7 text-[var(--ovs-accent)]" aria-hidden="true" />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-[var(--ovs-accent)]">
                      Proposal received & logged
                    </p>
                    <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ovs-ink)]">
                      Proposal submitted
                    </h3>
                    <p className="text-[13.5px] sm:text-sm text-[var(--ovs-ink2)] max-w-md mx-auto leading-relaxed">
                      We received your request for{" "}
                      <strong className="text-[var(--ovs-ink)]">
                        {lastSubmitted.links.toLocaleString()} links
                      </strong>{" "}
                      at{" "}
                      <strong className="text-[var(--ovs-accent)]">
                        ₹{lastSubmitted.price.toLocaleString("en-IN")}/mo
                      </strong>
                      {currency === "USD" ? ` (≈ ${formatApproxUsd(lastSubmitted.price, usdRate)}/mo)` : ""}
                      .
                    </p>
                  </div>

                  {/* 3-Step Lifecycle */}
                  <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 p-4 sm:p-5 text-left space-y-3.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ovs-ink2)]">
                      <Clock className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                      <span>What happens next</span>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          1
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-[var(--ovs-ink)] flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                            Email approval notification
                          </p>
                          <p className="text-[12px] text-[var(--ovs-ink2)]">
                            Confirmation will be sent to{" "}
                            <span className="font-mono text-[var(--ovs-ink)]">{lastSubmitted.email}</span>.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          2
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-[var(--ovs-ink)] flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                            Curated plan rendered on your account
                          </p>
                          <p className="text-[12px] text-[var(--ovs-ink2)]">
                            Your approved tier appears directly on the pricing page and dashboard with an Approved tag.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          3
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-[var(--ovs-ink)] flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                            1-click Razorpay checkout
                          </p>
                          <p className="text-[12px] text-[var(--ovs-ink2)]">
                            Complete payment securely via Razorpay to unlock permanent links and API credentials immediately.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={resetSubmission}
                      className="w-full sm:w-auto h-11 px-6 rounded-full border border-[var(--ovs-line)] text-[13.5px] font-medium text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
                    >
                      Submit another proposal
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  onSubmit={handleSubmit}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4 sm:space-y-5"
                >
                  {/* Quick Enterprise Presets */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ovs-ink)]">
                        <Zap className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                        Quick enterprise presets
                      </span>
                      <span className="text-[11.5px] text-[var(--ovs-ink2)]">Tap to auto-fill</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {ENTERPRISE_PRESETS.map((preset) => {
                        const active = activePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className={`relative text-left rounded-2xl p-3.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
                              active
                                ? "border-[var(--ovs-accent)] bg-[var(--ovs-accent)]/8"
                                : "border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 hover:bg-[var(--ovs-paper)]"
                            }`}
                          >
                            {active ? (
                              <motion.span
                                layoutId="custom-preset-active-ring"
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : { type: "spring", stiffness: 400, damping: 32 }
                                }
                                className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-[var(--ovs-accent)]"
                              />
                            ) : null}
                            <span
                              className={`inline-block text-[10.5px] font-semibold px-2 py-0.5 rounded-full mb-1.5 ${
                                active
                                  ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                                  : "bg-[var(--ovs-ink)]/8 text-[var(--ovs-ink2)]"
                              }`}
                            >
                              {preset.badge}
                            </span>
                            <p className="text-[13.5px] font-semibold text-[var(--ovs-ink)]">
                              {preset.name}
                            </p>
                            <p className="text-[11.5px] text-[var(--ovs-ink2)]">
                              {preset.summary}
                            </p>
                            <p className="text-[13px] font-semibold tabular-nums text-[var(--ovs-accent)] mt-1">
                              ₹{preset.price.toLocaleString("en-IN")}/mo
                              {currency === "USD" ? (
                                <span className="text-[11px] font-normal text-[var(--ovs-ink2)] ml-1">
                                  ≈ {formatApproxUsd(preset.price, usdRate)}
                                </span>
                              ) : null}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Email & Company */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="custom-pricing-email"
                        className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                      >
                        Email address
                      </label>
                      <input
                        id="custom-pricing-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full h-10 px-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[13.5px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="custom-pricing-company"
                        className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                      >
                        Company / project <span className="text-[var(--ovs-ink2)] font-normal">(optional)</span>
                      </label>
                      <input
                        id="custom-pricing-company"
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Acme Corp"
                        className="w-full h-10 px-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[13.5px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Permanent Links & Monthly API Calls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="custom-pricing-links"
                        className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                      >
                        Permanent links
                      </label>
                      <input
                        id="custom-pricing-links"
                        type="number"
                        min={1}
                        required
                        value={links}
                        onChange={(e) => {
                          setLinks(e.target.value);
                          setActivePreset(null);
                        }}
                        className="w-full h-10 px-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[13.5px] tabular-nums text-[var(--ovs-ink)] outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="custom-pricing-api"
                        className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                      >
                        Monthly API calls
                      </label>
                      <input
                        id="custom-pricing-api"
                        type="number"
                        min={0}
                        value={apiCalls}
                        onChange={(e) => {
                          setApiCalls(e.target.value);
                          setActivePreset(null);
                        }}
                        className="w-full h-10 px-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[13.5px] tabular-nums text-[var(--ovs-ink)] outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Proposed Budget (INR/mo) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="custom-pricing-budget"
                        className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                      >
                        Proposed budget
                      </label>
                      <span className="text-[11.5px] font-medium text-[var(--ovs-accent)]">
                        INR (₹/mo)
                        {currency === "USD" && numericPrice > 0
                          ? ` · ≈ ${formatApproxUsd(numericPrice, usdRate)}/mo`
                          : ""}
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-[14px] font-semibold text-[var(--ovs-ink2)] pointer-events-none">
                        ₹
                      </span>
                      <input
                        id="custom-pricing-budget"
                        type="number"
                        min={1}
                        required
                        value={proposedPrice}
                        onChange={(e) => {
                          setProposedPrice(e.target.value);
                          setActivePreset(null);
                        }}
                        className="w-full h-10 pl-8 pr-3.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[14px] font-semibold tabular-nums text-[var(--ovs-accent)] outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Live Rate & Savings Strip */}
                  <div className="rounded-2xl border border-[var(--ovs-accent)]/25 bg-[var(--ovs-accent)]/8 px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[12px]">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[var(--ovs-ink)] flex items-center gap-1.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                        <span>
                          Rate: {costPer1k ? `~₹${costPer1k}/1K links` : "Enter links & budget"}
                        </span>
                      </p>
                      <p className="text-[11.5px] text-[var(--ovs-ink2)]">
                        Fast-track review (under 2h)
                      </p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <p className="font-semibold text-[var(--ovs-accent)]">
                        Save ~{savingsPercent}%
                      </p>
                      <p className="text-[11.5px] text-[var(--ovs-ink2)]">
                        High-concurrency SLA
                      </p>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="custom-pricing-notes"
                      className="block text-[12px] font-medium text-[var(--ovs-ink)]"
                    >
                      Notes / requirements <span className="text-[var(--ovs-ink2)] font-normal">(optional)</span>
                    </label>
                    <textarea
                      id="custom-pricing-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Traffic details, SLA, or integration notes..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 text-[13.5px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20 transition-colors resize-none"
                    />
                  </div>

                  {/* Submit CTA */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group w-full h-12 px-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-card)]"
                  >
                    {submitting ? (
                      <>
                        <BrandLoader size="xs" decorative />
                        <span>Submitting proposal…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>
                          Submit Proposal
                          {numericPrice > 0
                            ? ` · Lock In ₹${numericPrice.toLocaleString("en-IN")}/mo`
                            : ""}
                        </span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
