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
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { BorderBeam } from "@/components/ui/border-beam";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import { fireConfettiBurst } from "@/lib/utils/confetti";

type ProposalFieldErrors = Partial<{
  email: string;
  company: string;
  links: string;
  apiCalls: string;
  proposedPrice: string;
  notes: string;
}>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  const [fieldErrors, setFieldErrors] = React.useState<ProposalFieldErrors>({});
  const [shakeCount, setShakeCount] = React.useState(0);
  const [showTurnstile, setShowTurnstile] = React.useState(false);
  const [turnstileResetSignal, setTurnstileResetSignal] = React.useState(0);
  const [turnstileError, setTurnstileError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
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

  // Restore session lock immediately on mount (survives reload for this browser session)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const locked = sessionStorage.getItem("xurl_proposal_session_locked") === "true";
        if (!locked) return;
        const rawPayload = sessionStorage.getItem("xurl_proposal_session_payload");
        if (rawPayload) {
          const parsed = JSON.parse(rawPayload) as {
            email?: string;
            links?: number;
            price?: number;
          };
          setLastSubmitted({
            email: parsed.email || user?.email || "",
            links: Number(parsed.links) || 50_000,
            price: Number(parsed.price) || 1_499,
          });
          setSubmitted(true);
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
    setFieldErrors((prev) => ({
      ...prev,
      links: undefined,
      apiCalls: undefined,
      proposedPrice: undefined,
    }));
    setSubmitError(null);
  };

  const clearFieldError = (field: keyof ProposalFieldErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    if (submitError) setSubmitError(null);
  };

  const numericLinks = Math.max(0, parseInt(links, 10) || 0);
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

  const validateForm = React.useCallback((): {
    valid: boolean;
    errors: ProposalFieldErrors;
    emailToUse: string;
    parsedLinks: number;
    parsedApi: number;
    parsedPrice: number;
  } => {
    const errors: ProposalFieldErrors = {};
    const emailToUse = (email.trim() || user?.email || "").toLowerCase();
    const parsedLinks = Math.round(Number(links));
    const parsedApi = apiCalls.trim() === "" ? 0 : Math.round(Number(apiCalls));
    const parsedPrice = Math.round(Number(proposedPrice));

    if (!emailToUse) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(emailToUse) || emailToUse.length > 254) {
      errors.email = "Enter a valid email address (e.g. you@company.com).";
    }

    if (company.trim().length > 100) {
      errors.company = "Keep company name under 100 characters.";
    }

    if (!Number.isFinite(parsedLinks) || parsedLinks < 1) {
      errors.links = "Enter at least 1 permanent link.";
    } else if (parsedLinks > 500_000_000) {
      errors.links = "Maximum is 500,000,000 links.";
    }

    if (!Number.isFinite(parsedApi) || parsedApi < 0) {
      errors.apiCalls = "API calls cannot be negative.";
    } else if (parsedApi > 1_000_000_000) {
      errors.apiCalls = "Maximum is 1,000,000,000 API calls.";
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      errors.proposedPrice = "Enter a budget of at least ₹1/mo.";
    } else if (parsedPrice > 100_000_000) {
      errors.proposedPrice = "Maximum budget is ₹10,00,00,000/mo.";
    }

    if (notes.trim().length > 1500) {
      errors.notes = "Keep notes under 1,500 characters.";
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      emailToUse,
      parsedLinks,
      parsedApi,
      parsedPrice,
    };
  }, [email, user?.email, company, links, apiCalls, proposedPrice, notes]);

  const sendProposalPayload = React.useCallback(
    async (turnstileToken: string) => {
      const check = validateForm();
      if (!check.valid) {
        setFieldErrors(check.errors);
        setShowTurnstile(false);
        setShakeCount((c) => c + 1);
        return;
      }

      setSubmitting(true);
      setSubmitError(null);
      setTurnstileError(null);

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
            email: check.emailToUse,
            companyName: company.trim() || null,
            linksNeeded: check.parsedLinks,
            apiQuotaNeeded: check.parsedApi || 10_000,
            proposedPriceINR: check.parsedPrice,
            notes: notes.trim(),
            turnstileToken,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const message =
            data?.message ||
            (res.status === 429
              ? "Rate limit reached. Please wait before submitting again."
              : "Could not submit your proposal. Please retry.");
          setSubmitError(message);
          setTurnstileError(message);
          setTurnstileResetSignal((s) => s + 1);
          toast.error(message);
          return;
        }

        const payload = {
          email: check.emailToUse,
          links: check.parsedLinks,
          price: check.parsedPrice,
        };
        setLastSubmitted(payload);
        setSubmitted(true);
        setShowTurnstile(false);
        setFieldErrors({});
        setSubmitError(null);
        setTurnstileError(null);
        toast.success("Custom pricing proposal submitted!", {
          description:
            "Locked for this session while our team reviews your request.",
        });
        fireConfettiBurst({ count: 56, durationMs: 1450 });

        try {
          sessionStorage.setItem("xurl_proposal_session_locked", "true");
          sessionStorage.setItem(
            "xurl_proposal_session_payload",
            JSON.stringify({
              ...payload,
              company: company.trim() || null,
              notes: notes.trim() || null,
              submittedAt: Date.now(),
            })
          );
        } catch {
          // Ignore storage errors
        }

        void fetchUserProposals();
      } catch {
        const msg =
          "Network error while sending proposal. Your inputs are saved — please retry.";
        setSubmitError(msg);
        setTurnstileError(msg);
        setTurnstileResetSignal((s) => s + 1);
        toast.error(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [validateForm, user, getIdToken, company, notes, fetchUserProposals]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || submitting) {
      toast.info("Proposal already submitted for this session.");
      return;
    }

    const check = validateForm();
    if (!check.valid) {
      setFieldErrors(check.errors);
      setShakeCount((c) => c + 1);
      const firstKey = Object.keys(check.errors)[0] as keyof ProposalFieldErrors;
      const firstMsg = check.errors[firstKey];
      if (firstMsg) toast.error(firstMsg);
      const focusMap: Record<keyof ProposalFieldErrors, string> = {
        email: "custom-pricing-email",
        company: "custom-pricing-company",
        links: "custom-pricing-links",
        apiCalls: "custom-pricing-api",
        proposedPrice: "custom-pricing-budget",
        notes: "custom-pricing-notes",
      };
      document.getElementById(focusMap[firstKey])?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setTurnstileError(null);

    if (showTurnstile) {
      setTurnstileResetSignal((s) => s + 1);
    } else {
      setShowTurnstile(true);
    }
  };

  const handleRetryVerification = () => {
    setSubmitError(null);
    setTurnstileError(null);
    setShowTurnstile(true);
    setTurnstileResetSignal((s) => s + 1);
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

        <div className="relative z-10 p-5 sm:p-7 lg:p-8 grid grid-cols-1 lg:grid-cols-[1.08fr_1.18fr_auto] gap-5 sm:gap-6 lg:gap-6 xl:gap-8 items-center">
          {/* Left: Identity & flexible price */}
          <div className="min-w-0 space-y-2.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-xl sm:text-2xl lg:text-[26px] font-semibold tracking-tight text-[#edf1e6] leading-none">
                Custom Plan
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--ovs-soft)]/45 bg-[var(--ovs-soft)]/12 text-[var(--ovs-soft)] text-[11px] font-semibold">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Tailored
              </span>
            </div>
            <p className="text-[13px] sm:text-[13.5px] text-[#a5b09d] leading-relaxed max-w-sm">
              High-volume links, dedicated API quota, or a custom monthly budget proposed directly in INR.
            </p>
            <div className="pt-0.5 flex items-baseline gap-2 flex-wrap">
              <span className="text-3xl sm:text-[34px] font-semibold tracking-tight text-[var(--ovs-soft)] leading-none">
                Flexible
              </span>
              <span className="text-xs sm:text-[13px] text-[#a5b09d]">
                / ₹ proposed
                {currency === "USD" ? ` (≈ ${formatApproxUsd(numericPrice, usdRate)}/mo)` : ""}
              </span>
            </div>
          </div>

          {/* Middle: Quota pill & symmetric 2×2 features */}
          <div className="min-w-0 space-y-3 border-t border-white/10 pt-5 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-6 xl:pl-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--ovs-soft)]/30 bg-white/6 text-[12px] sm:text-[12.5px] font-medium text-[#edf1e6]">
              <Zap className="w-3.5 h-3.5 text-[var(--ovs-soft)] fill-[var(--ovs-soft)]" aria-hidden="true" />
              <span>2M+ dedicated API calls</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 xl:gap-x-5 gap-y-2 text-[12.5px] leading-snug text-[#dce3d2]">
              {CUSTOM_CARD_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2 min-w-0">
                  <Check
                    className="w-3.5 h-3.5 text-[var(--ovs-soft)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Centered action & caption */}
          <div className="flex flex-col items-stretch sm:items-center justify-center border-t border-white/10 pt-5 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-6 xl:pl-8 gap-2">
            <button
              type="button"
              onClick={scrollToForm}
              className="group w-full sm:w-auto min-h-[44px] h-11 px-6 rounded-full bg-[var(--ovs-soft)] text-[#10150d] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 hover:brightness-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              <span>Propose Custom Plan</span>
              <ArrowDownRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
            <p className="text-[11.5px] text-[#a5b09d] text-center whitespace-nowrap">
              Reviewed in under 2 hours
            </p>
          </div>
        </div>
      </motion.article>

      {/* 2. Inline Custom Pricing Proposal Form Section */}
      <section
        id="custom-pricing"
        ref={formSectionRef}
        className="scroll-mt-28 sm:scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 lg:gap-8 xl:gap-10 items-stretch"
      >
        {/* Left Info Column + Recent Proposals List (aligned top & bottom with form card) */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--ovs-accent)]">
                <span className="inline-block w-2 h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                <span>Custom enterprise packages</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] leading-[1.12] text-[var(--ovs-ink)]">
                Want custom scale or tailored pricing?
              </h2>
              <p className="text-[14px] leading-relaxed text-[var(--ovs-ink2)]">
                Need higher link limits, massive API throughput, or a tailored monthly budget in Rupees (₹)? Propose your numbers below and we&apos;ll curate a plan rendered directly onto your account for 1-click Razorpay checkout.
              </p>
            </div>

            <ul className="space-y-2 text-[13.5px] text-[var(--ovs-ink)] py-3.5 border-y border-[var(--ovs-line)]">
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
          </div>

          {/* Signed-in user's recent proposals anchored cleanly to bottom edge */}
          {user ? (
            <div className="space-y-2.5">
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
                <div className="space-y-2 max-h-[168px] overflow-y-auto pr-1">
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
                        className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/85 px-4 py-2.5 flex items-center justify-between gap-3"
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
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--ovs-line)] px-4 py-3 text-[12.5px] text-[var(--ovs-ink2)]">
              Fast-track review in under <span className="font-semibold text-[var(--ovs-ink)]">2 hours</span> · Approved plans appear directly on your account.
            </div>
          )}
        </div>

        {/* Right Form Card (compact natural height, balanced to left column) */}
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
          className="relative lg:col-span-7 flex flex-col justify-center rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/92 backdrop-blur-xl shadow-[0_20px_54px_-28px_rgba(10,20,8,0.24)] dark:shadow-[0_24px_64px_-28px_rgba(0,0,0,0.62)] overflow-hidden"
        >
          <BorderBeam durationSec={14} />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{ background: formSpotlight }}
          />

          <div className="relative z-10 p-5 sm:p-6">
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

                  <div className="flex flex-col items-center gap-1.5 pt-1">
                    <span className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[12px] font-semibold text-[var(--ovs-accent)]">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Submitted for this session · 1 proposal limit</span>
                    </span>
                    <p className="text-[11.5px] text-[var(--ovs-ink2)]">
                      To prevent duplicates, additional proposals are locked until your next session.
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  noValidate
                  onSubmit={handleSubmit}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-3.5"
                  data-shake={shakeCount || undefined}
                >
                  {/* Quick Enterprise Presets (compact) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ovs-ink)]">
                        <Zap className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                        Quick enterprise presets
                      </span>
                      <span className="text-[11px] text-[var(--ovs-ink2)]">Tap to auto-fill</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {ENTERPRISE_PRESETS.map((preset) => {
                        const active = activePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className={`relative text-left rounded-xl px-3 py-2.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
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
                                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-[var(--ovs-accent)]"
                              />
                            ) : null}
                            <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
                              <p className="text-[13px] font-semibold text-[var(--ovs-ink)] truncate">
                                {preset.name}
                              </p>
                              <span
                                className={`inline-block text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                                  active
                                    ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                                    : "bg-[var(--ovs-ink)]/8 text-[var(--ovs-ink2)]"
                                }`}
                              >
                                {preset.badge}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-0.5 mt-1">
                              <span className="text-[11px] text-[var(--ovs-ink2)] truncate">
                                {preset.summary}
                              </span>
                              <span className="text-[12px] font-semibold tabular-nums text-[var(--ovs-accent)] shrink-0">
                                ₹{preset.price.toLocaleString("en-IN")}/mo
                              </span>
                            </div>
                            {currency === "USD" ? (
                              <p className="text-[10px] text-[var(--ovs-ink2)] text-right">
                                ≈ {formatApproxUsd(preset.price, usdRate)}
                              </p>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Email & Company */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="custom-pricing-email"
                        className="block text-[11.5px] font-medium text-[var(--ovs-ink)]"
                      >
                        Email address
                      </label>
                      <input
                        id="custom-pricing-email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        required
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? "custom-pricing-email-err" : undefined}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("email");
                        }}
                        placeholder="you@company.com"
                        className={`w-full h-11 sm:h-9 px-3 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:ring-2 transition-colors ${
                          fieldErrors.email
                            ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                            : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                        }`}
                      />
                      {fieldErrors.email ? (
                        <p id="custom-pricing-email-err" className="text-[11px] text-red-600 dark:text-red-400">
                          {fieldErrors.email}
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="custom-pricing-company"
                        className="block text-[11.5px] font-medium text-[var(--ovs-ink)]"
                      >
                        Company / project <span className="text-[var(--ovs-ink2)] font-normal">(optional)</span>
                      </label>
                      <input
                        id="custom-pricing-company"
                        type="text"
                        autoComplete="organization"
                        maxLength={100}
                        aria-invalid={Boolean(fieldErrors.company)}
                        aria-describedby={fieldErrors.company ? "custom-pricing-company-err" : undefined}
                        value={company}
                        onChange={(e) => {
                          setCompany(e.target.value);
                          clearFieldError("company");
                        }}
                        placeholder="Acme Corp"
                        className={`w-full h-11 sm:h-9 px-3 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:ring-2 transition-colors ${
                          fieldErrors.company
                            ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                            : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                        }`}
                      />
                      {fieldErrors.company ? (
                        <p id="custom-pricing-company-err" className="text-[11px] text-red-600 dark:text-red-400">
                          {fieldErrors.company}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Permanent Links, Monthly API Calls & Proposed Budget (single 3-col row on sm+) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="min-w-0 space-y-1">
                      <label
                        htmlFor="custom-pricing-links"
                        className="block text-[11.5px] font-medium text-[var(--ovs-ink)]"
                      >
                        Permanent links
                      </label>
                      <input
                        id="custom-pricing-links"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        aria-invalid={Boolean(fieldErrors.links)}
                        aria-describedby={fieldErrors.links ? "custom-pricing-links-err" : undefined}
                        value={links}
                        onChange={(e) => {
                          setLinks(e.target.value);
                          setActivePreset(null);
                          clearFieldError("links");
                        }}
                        className={`w-full h-11 sm:h-9 px-3 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] tabular-nums text-[var(--ovs-ink)] outline-none focus-visible:ring-2 transition-colors ${
                          fieldErrors.links
                            ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                            : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                        }`}
                      />
                      {fieldErrors.links ? (
                        <p id="custom-pricing-links-err" className="text-[11px] text-red-600 dark:text-red-400">
                          {fieldErrors.links}
                        </p>
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <label
                        htmlFor="custom-pricing-api"
                        className="block text-[11.5px] font-medium text-[var(--ovs-ink)]"
                      >
                        Monthly API calls
                      </label>
                      <input
                        id="custom-pricing-api"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        aria-invalid={Boolean(fieldErrors.apiCalls)}
                        aria-describedby={fieldErrors.apiCalls ? "custom-pricing-api-err" : undefined}
                        value={apiCalls}
                        onChange={(e) => {
                          setApiCalls(e.target.value);
                          setActivePreset(null);
                          clearFieldError("apiCalls");
                        }}
                        className={`w-full h-11 sm:h-9 px-3 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] tabular-nums text-[var(--ovs-ink)] outline-none focus-visible:ring-2 transition-colors ${
                          fieldErrors.apiCalls
                            ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                            : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                        }`}
                      />
                      {fieldErrors.apiCalls ? (
                        <p id="custom-pricing-api-err" className="text-[11px] text-red-600 dark:text-red-400">
                          {fieldErrors.apiCalls}
                        </p>
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <label
                        htmlFor="custom-pricing-budget"
                        className="flex items-center justify-between gap-1 text-[11.5px] font-medium text-[var(--ovs-ink)]"
                      >
                        <span>Budget</span>
                        <span className="text-[10.5px] font-medium text-[var(--ovs-accent)]">
                          INR/mo
                          {currency === "USD" && numericPrice > 0
                            ? ` · ≈ ${formatApproxUsd(numericPrice, usdRate)}`
                            : ""}
                        </span>
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-[13px] font-semibold text-[var(--ovs-ink2)] pointer-events-none">
                          ₹
                        </span>
                        <input
                          id="custom-pricing-budget"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          required
                          aria-invalid={Boolean(fieldErrors.proposedPrice)}
                          aria-describedby={fieldErrors.proposedPrice ? "custom-pricing-budget-err" : undefined}
                          value={proposedPrice}
                          onChange={(e) => {
                            setProposedPrice(e.target.value);
                            setActivePreset(null);
                            clearFieldError("proposedPrice");
                          }}
                          className={`w-full h-11 sm:h-9 pl-7 pr-3 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] font-semibold tabular-nums text-[var(--ovs-accent)] outline-none focus-visible:ring-2 transition-colors ${
                            fieldErrors.proposedPrice
                              ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                              : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                          }`}
                        />
                      </div>
                      {fieldErrors.proposedPrice ? (
                        <p id="custom-pricing-budget-err" className="text-[11px] text-red-600 dark:text-red-400">
                          {fieldErrors.proposedPrice}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Compact Live Rate & Savings Strip */}
                  <div className="rounded-xl border border-[var(--ovs-accent)]/25 bg-[var(--ovs-accent)]/8 px-3.5 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px]">
                    <p className="font-semibold text-[var(--ovs-ink)] flex items-center gap-1.5">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                      <span>
                        Rate: {costPer1k ? `~₹${costPer1k}/1K links` : "Enter links & budget"}
                      </span>
                      <span className="font-normal text-[var(--ovs-ink2)]">· Review under 2h</span>
                    </p>
                    <p className="font-semibold text-[var(--ovs-accent)]">
                      Save ~{savingsPercent}%
                      <span className="font-normal text-[var(--ovs-ink2)]"> · High-concurrency SLA</span>
                    </p>
                  </div>

                  {/* Compact Notes */}
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-pricing-notes"
                      className="block text-[11.5px] font-medium text-[var(--ovs-ink)]"
                    >
                      Notes / requirements <span className="text-[var(--ovs-ink2)] font-normal">(optional)</span>
                    </label>
                    <textarea
                      id="custom-pricing-notes"
                      rows={2}
                      maxLength={1500}
                      aria-invalid={Boolean(fieldErrors.notes)}
                      aria-describedby={fieldErrors.notes ? "custom-pricing-notes-err" : undefined}
                      value={notes}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        clearFieldError("notes");
                      }}
                      placeholder="Traffic details, SLA, or integration notes..."
                      className={`w-full min-h-[68px] sm:h-[58px] px-3 py-2 rounded-lg border bg-[var(--ovs-paper)]/75 text-base sm:text-[13px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:ring-2 transition-colors resize-none ${
                        fieldErrors.notes
                          ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 xurl-input-shake"
                          : "border-[var(--ovs-line)] focus-visible:border-[var(--ovs-accent)] focus-visible:ring-[var(--ovs-accent)]/20"
                      }`}
                    />
                    {fieldErrors.notes ? (
                      <p id="custom-pricing-notes-err" className="text-[11px] text-red-600 dark:text-red-400">
                        {fieldErrors.notes}
                      </p>
                    ) : null}
                  </div>

                  {/* Dynamic zero-CLS Cloudflare Turnstile drawer (mounts only after valid submit click) */}
                  <AnimatePresence initial={false}>
                    {showTurnstile ? (
                      <motion.div
                        key="turnstile-drawer"
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="pt-1 space-y-2">
                          <TurnstileWidget
                            action="custom_pricing_submit"
                            resetSignal={turnstileResetSignal}
                            onVerify={(token) => {
                              void sendProposalPayload(token);
                            }}
                            onError={(msg) => {
                              setTurnstileError(msg);
                            }}
                            onExpire={() => {
                              setTurnstileError("Security check expired. Please verify again.");
                            }}
                          />
                          {submitError || turnstileError ? (
                            <div
                              role="alert"
                              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-red-700 dark:text-red-300"
                            >
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="leading-snug">{submitError || turnstileError}</span>
                              </span>
                              <button
                                type="button"
                                onClick={handleRetryVerification}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                <span>Retry check</span>
                              </button>
                            </div>
                          ) : null}
                          <div className="flex items-center justify-between text-[11px] text-[var(--ovs-ink2)] px-0.5">
                            <span>Protected by Cloudflare Turnstile · Your entries are held safely.</span>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => {
                                setShowTurnstile(false);
                                setTurnstileError(null);
                                setSubmitError(null);
                              }}
                              className="inline-flex items-center gap-1 hover:text-[var(--ovs-ink)] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  {/* Submit CTA */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group w-full min-h-[46px] sm:min-h-[44px] py-2.5 px-4 sm:px-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13px] sm:text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 text-center leading-tight hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-card)]"
                  >
                    {submitting ? (
                      <>
                        <BrandLoader size="xs" decorative />
                        <span>Submitting proposal…</span>
                      </>
                    ) : showTurnstile && (submitError || turnstileError) ? (
                      <>
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>Retry Verification & Submit</span>
                      </>
                    ) : showTurnstile ? (
                      <>
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Waiting for Security Check…</span>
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
