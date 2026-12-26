"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  Clock,
  Copy,
  KeyRound,
  Lightbulb,
  Link2,
  Lock,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/ui/BrandMark";
import { useTheme } from "@/components/providers/ThemeProvider";
import {
  BASE_URL,
  DOCS_TABS,
  ENDPOINTS,
  ERROR_CODES,
  EXPIRY_FORMATS,
  OVERVIEW_CAPABILITIES,
  QUICKSTART_SNIPPETS,
  type CodeLang,
  type DocsTabId,
  type EndpointDoc,
  type ParamRow,
} from "./docs-data";
import { AiPromptsTab } from "./AiPromptsTab";
import { ApiKeyWidget, useApiKeyController } from "./ApiKeyWidget";

const LANG_LABELS: Record<CodeLang, string> = {
  curl: "cURL",
  javascript: "JavaScript",
  python: "Python",
};

const START_BUILDING_ITEMS = [
  {
    icon: Link2,
    title: "Create short links",
    desc: "Turn long URLs into clean links with custom names.",
    tab: "reference" as DocsTabId,
    id: "post-links",
  },
  {
    icon: Clock,
    title: "Pick how long they last",
    desc: "Use simple expiry text like 1h or 7d, or keep forever.",
    tab: "guides" as DocsTabId,
    id: "guide-expiration",
  },
  {
    icon: BarChart3,
    title: "Track 30-day clicks",
    desc: "See daily totals, unique visitors, and top countries.",
    tab: "reference" as DocsTabId,
    id: "get-link-analytics",
  },
  {
    icon: Shield,
    title: "Understand errors & limits",
    desc: "Plain-English fixes for every HTTP status code.",
    tab: "errors" as DocsTabId,
    id: "errors-rate-limits",
  },
];

/**
 * Lightweight, zero-dependency syntax tokenizer for cURL, JS, Python, and JSON.
 * Renders soft, readable colors in both light and dark mode.
 */
function renderHighlightedLine(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#") || trimmed.startsWith("//")) {
    return (
      <span className="text-[#6b7280] dark:text-[#7c8594] italic">{line}</span>
    );
  }

  const pattern =
    /("(?:\\.|[^"\\])*"(?:\s*:)?|`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|\b(?:curl|const|let|await|fetch|do|while|if|import|print|from|new|return|true|false|null|POST|GET|DELETE|PUT|PATCH|JSON|URL|String|os|requests|console|process|env)\b|\s-[A-Za-z]\b|\b\d+(?:\.\d+)?\b)/g;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }

    const token = match[0];
    let cls = "";

    if (token.startsWith('"') && token.endsWith(":")) {
      // JSON object key
      const colonIdx = token.lastIndexOf(":");
      parts.push(
        <span key={key++} className="text-[#0f4c81] dark:text-[#7cc4fa]">
          {token.slice(0, colonIdx)}
        </span>
      );
      parts.push(token.slice(colonIdx));
      lastIndex = pattern.lastIndex;
      continue;
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith("`")
    ) {
      cls = "text-[#166534] dark:text-[#86efac]";
    } else if (/^\s-[A-Za-z]$/.test(token)) {
      cls = "text-[#9a3412] dark:text-[#fdba74]";
    } else if (/^(POST|GET|DELETE|PUT|PATCH)$/.test(token)) {
      cls = "text-[#7c2d12] dark:text-[#fca5a5] font-medium";
    } else if (/^(true|false|null)$/.test(token)) {
      cls = "text-[#6d28d9] dark:text-[#c4b5fd]";
    } else if (/^\d/.test(token)) {
      cls = "text-[#b45309] dark:text-[#fcd34d]";
    } else {
      cls = "text-[#6d28d9] dark:text-[#d8b4fe] font-medium";
    }

    parts.push(
      <span key={key++} className={cls}>
        {token}
      </span>
    );
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : " ";
}

function MethodBadge({ method }: { method: "POST" | "GET" | "DELETE" }) {
  const styles =
    method === "DELETE"
      ? "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20"
      : method === "GET"
        ? "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 border-emerald-600/20"
        : "bg-[#181818]/8 text-[#181818] dark:bg-white/12 dark:text-white border-[#0d0d0d]/15 dark:border-white/20";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-[11px] font-[family-name:var(--font-docs-mono)] font-medium border tracking-wide shrink-0 ${styles}`}
    >
      {method}
    </span>
  );
}

function TipCallout({ text }: { text: string }) {
  return (
    <div className="rounded-[10px] border border-emerald-700/15 dark:border-emerald-400/20 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex items-start gap-2.5 text-[14px] leading-[1.6] text-[#1f3b28] dark:text-[#c8f0d5]">
      <Lightbulb className="w-4 h-4 mt-1 shrink-0 text-emerald-700 dark:text-emerald-400" />
      <p>
        <span className="font-semibold">Good to know: </span>
        {text}
      </p>
    </div>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Copied" : label}
      className="h-8 min-w-[32px] px-2.5 rounded-[6px] text-[12px] font-medium text-[#282828] dark:text-[#e5e5e5] hover:bg-[#0d0d0d]/[0.06] dark:hover:bg-white/10 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      <span className="sr-only sm:not-sr-only">{copied ? "Copied" : label}</span>
    </button>
  );
}

function CodeBlock({
  title,
  code,
  lang,
  onLangChange,
  showLangTabs = false,
  showLineNumbers = true,
}: {
  title?: string;
  code: string;
  lang?: CodeLang;
  onLangChange?: (l: CodeLang) => void;
  showLangTabs?: boolean;
  showLineNumbers?: boolean;
}) {
  const lines = React.useMemo(() => code.split("\n"), [code]);

  return (
    <div className="min-w-0 max-w-full rounded-[10px] overflow-hidden border border-[#0d0d0d]/[0.08] dark:border-white/[0.1] bg-[#ffffff] dark:bg-[#141414]">
      <div className="h-[42px] sm:h-[39px] flex items-center justify-between gap-2 pl-2.5 sm:pl-3.5 pr-1.5 sm:pr-2 border-b border-[#0d0d0d]/[0.06] dark:border-white/[0.08] bg-[#fafafa] dark:bg-[#1a1a1a]">
        {showLangTabs && lang && onLangChange ? (
          <div
            className="flex items-center gap-0.5 sm:gap-1 min-w-0 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Code language"
          >
            {(["curl", "javascript", "python"] as CodeLang[]).map((l) => {
              const active = l === lang;
              return (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onLangChange(l)}
                  className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#ededed] dark:bg-white/15 text-[#0d0d0d] dark:text-white"
                      : "text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white"
                  }`}
                >
                  {LANG_LABELS[l]}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="min-w-0 text-[12px] font-[family-name:var(--font-docs-mono)] text-[#5d5d5d] dark:text-[#a3a3a3] truncate">
            {title || "Example"}
          </span>
        )}
        <CopyButton text={code} />
      </div>

      <pre
        style={{ fontFamily: "var(--font-docs-mono), ui-monospace, SFMono-Regular, monospace" }}
        className="w-full py-3.5 px-3 sm:px-4 text-[12.5px] sm:text-[13.5px] leading-[1.65] text-[#282828] dark:text-[#e5e5e5] overflow-x-auto m-0"
      >
        <code style={{ fontFamily: "inherit" }} className="block min-w-max">
          {lines.map((line, i) => (
            <div key={i} className="flex">
              {showLineNumbers ? (
                <span
                  aria-hidden="true"
                  className="select-none shrink-0 w-6 sm:w-7 pr-3 sm:pr-3.5 text-right text-[#9ca3af] dark:text-[#5c6370]"
                >
                  {i + 1}
                </span>
              ) : null}
              <span className="whitespace-pre">{renderHighlightedLine(line)}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

function ParamTable({ title, rows }: { title: string; rows: ParamRow[] }) {
  return (
    <div className="space-y-2.5">
      <h4 className="text-[13.5px] font-semibold text-[#111827] dark:text-white">
        {title}
      </h4>
      <div className="rounded-[10px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] divide-y divide-[#0d0d0d]/[0.06] dark:divide-white/[0.08] overflow-hidden">
        {rows.map((row) => (
          <div key={row.name} className="p-4 flex flex-col gap-1.5">
            <div className="flex items-center flex-wrap gap-2">
              <code className="font-[family-name:var(--font-docs-mono)] font-medium text-[13px] text-[#0d0d0d] dark:text-white">
                {row.name}
              </code>
              <span className="text-[12px] font-[family-name:var(--font-docs-mono)] text-[#6b7280] dark:text-[#9ca3af]">
                {row.type}
              </span>
              {row.required ? (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#0d0d0d]/[0.06] dark:bg-white/10 text-[#181818] dark:text-white">
                  Required
                </span>
              ) : (
                <span className="text-[11.5px] text-[#6b7280] dark:text-[#8f96a3]">
                  Optional
                </span>
              )}
            </div>
            <p className="text-[14px] text-[#4b5563] dark:text-[#b4bcc8] leading-[1.6]">
              {row.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ApiDocsClient() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = React.useState<DocsTabId>("overview");
  const [lang, setLang] = React.useState<CodeLang>("curl");
  const [search, setSearch] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [activeEndpointId, setActiveEndpointId] = React.useState<string>("post-links");
  const [injectKey, setInjectKey] = React.useState(false);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const keyController = useApiKeyController();
  const isLocked = !keyController.authLoading && !keyController.user;
  const liveApiKey = keyController.access?.apiKey || null;
  const applyLiveKey = React.useCallback(
    (code: string) => {
      if (injectKey && liveApiKey) {
        return code.replaceAll("xurl_live_your_api_key", liveApiKey);
      }
      return code;
    },
    [injectKey, liveApiKey]
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileNavOpen(false);
        setSearchOpen(false);
      } else if (
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredEndpoints = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ENDPOINTS;
    return ENDPOINTS.filter(
      (ep) =>
        ep.title.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q)
    );
  }, [search]);

  const navigateTo = (tab: DocsTabId, targetId?: string) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    setSearchOpen(false);
    if (targetId) {
      if (tab === "reference") setActiveEndpointId(targetId);
      requestAnimationFrame(() => {
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "start",
          });
        }, 40);
      });
    } else {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    }
  };

  const sidebarContent = (
    <div className="space-y-1 text-[14px] leading-[1.45]">
      <h3 className="px-3 mb-2 mt-1 text-[13px] font-semibold text-[#111827] dark:text-white">
        Get started
      </h3>
      <ul className="space-y-0.5">
        {[
          { label: "Home", tab: "overview" as DocsTabId, indent: false },
          { label: "Quickstart", tab: "quickstart" as DocsTabId, indent: true },
          { label: "Authentication", tab: "quickstart" as DocsTabId, id: "auth-section", indent: true },
        ].map((item) => {
          const active =
            activeTab === item.tab &&
            !item.id &&
            (item.label === "Home" || item.label === "Quickstart");
          return (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => navigateTo(item.tab, item.id)}
                className={`w-full h-8.5 text-left rounded-[8px] flex items-center transition-colors cursor-pointer ${
                  item.indent ? "pl-5 pr-3" : "px-3"
                } ${
                  active
                    ? "bg-[#0d0d0d]/[0.07] dark:bg-white/[0.12] text-[#0d0d0d] dark:text-white font-medium"
                    : "text-[#374151] dark:text-[#d1d5db] hover:bg-[#0d0d0d]/[0.04] dark:hover:bg-white/[0.06]"
                }`}
              >
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className="px-3 mb-2 mt-6 text-[13px] font-semibold text-[#111827] dark:text-white">
        Core endpoints
      </h3>
      <ul className="space-y-0.5">
        {ENDPOINTS.map((ep) => {
          const active = activeTab === "reference" && activeEndpointId === ep.id;
          return (
            <li key={ep.id}>
              <button
                type="button"
                onClick={() => navigateTo("reference", ep.id)}
                className={`w-full h-8.5 pl-5 pr-2 text-left rounded-[8px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0d0d0d]/[0.07] dark:bg-white/[0.12] text-[#0d0d0d] dark:text-white font-medium"
                    : "text-[#374151] dark:text-[#d1d5db] hover:bg-[#0d0d0d]/[0.04] dark:hover:bg-white/[0.06]"
                }`}
              >
                <span className="truncate">{ep.title}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className="px-3 mb-2 mt-6 text-[13px] font-semibold text-[#111827] dark:text-white">
        Guides
      </h3>
      <ul className="space-y-0.5">
        {[
          { label: "Expiration formats", tab: "guides" as DocsTabId, id: "guide-expiration" },
          { label: "Cursor pagination", tab: "guides" as DocsTabId, id: "guide-pagination" },
          { label: "Rate limits & errors", tab: "errors" as DocsTabId, id: "errors-rate-limits" },
          { label: "AI Prompts", tab: "ai" as DocsTabId },
          { label: "API Keys", tab: "keys" as DocsTabId },
        ].map((item) => {
          const active =
            (activeTab === "errors" && item.tab === "errors") ||
            (activeTab === "ai" && item.tab === "ai") ||
            (activeTab === "keys" && item.tab === "keys");
          return (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => navigateTo(item.tab, item.id)}
                className={`w-full h-8.5 pl-5 pr-3 text-left rounded-[8px] flex items-center transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0d0d0d]/[0.07] dark:bg-white/[0.12] text-[#0d0d0d] dark:text-white font-medium"
                    : "text-[#374151] dark:text-[#d1d5db] hover:bg-[#0d0d0d]/[0.04] dark:hover:bg-white/[0.06]"
                }`}
              >
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="min-h-svh flex flex-col font-[family-name:var(--font-docs-sans)] bg-[#ffffff] dark:bg-[#0d0d0d] text-[#282828] dark:text-[#e5e5e5] antialiased">
      {/* Row 1: Fixed 64px Header */}
      <header
        style={{ top: "var(--xurl-offer-bar-h, 0px)" }}
        className="fixed inset-x-0 z-50 h-16 bg-[#ffffff] dark:bg-[#0d0d0d] border-b border-transparent pt-[env(safe-area-inset-top)] transition-[top] duration-200"
      >
        <div className="h-full pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:px-6 lg:px-8 flex items-center justify-between gap-3 md:gap-4 lg:gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 h-11 min-w-0 shrink-0 font-semibold text-[15px] sm:text-[15.5px] tracking-[-0.015em] text-[#0d0d0d] dark:text-white"
          >
            <BrandMark className="w-5 h-5 shrink-0 text-[#181818] dark:text-white" />
            <span className="truncate">XURL Developers</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0">
            {[
              { label: "Home", href: "/", active: false },
              { label: "Shorten", href: "/app", active: false },
              { label: "API", href: "/api-docs", active: true },
              { label: "Dashboard", href: "/dashboard", active: false },
              { label: "Analytics", href: "/analytics", active: false },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`px-2.5 lg:px-3 py-1.5 rounded-[8px] text-[13.5px] lg:text-[14px] transition-colors whitespace-nowrap ${
                  item.active
                    ? "bg-[#ededed] dark:bg-white/[0.12] text-[#0d0d0d] dark:text-white font-medium"
                    : "text-[#374151] dark:text-[#d1d5db] hover:bg-[#0d0d0d]/[0.05] dark:hover:bg-white/[0.06]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <Link
              href="/dashboard/api"
              className="hidden lg:inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[13.5px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <span>API Dashboard</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                requestAnimationFrame(() => searchInputRef.current?.focus());
              }}
              aria-label="Search the API docs"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center text-[#5d5d5d] dark:text-[#a3a3a3] hover:bg-[#0d0d0d]/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer lg:ml-1"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center text-[#5d5d5d] dark:text-[#a3a3a3] hover:bg-[#0d0d0d]/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <span key={resolvedTheme} className="xurl-theme-icon">
                {resolvedTheme === "dark" ? (
                  <Sun className="w-[18px] h-[18px]" />
                ) : (
                  <Moon className="w-[18px] h-[18px]" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Toggle menu"
              className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center text-[#5d5d5d] dark:text-[#a3a3a3] hover:bg-[#0d0d0d]/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Row 2: Fixed Sub-nav Bar (scrollable on mobile & desktop) */}
      <div className="fixed top-[calc(4rem+env(safe-area-inset-top))] inset-x-0 z-40 h-11 md:h-12 bg-[#f3f3f3] dark:bg-[#171717] border-b border-[#0d0d0d]/[0.05] dark:border-white/[0.08]">
        <nav
          aria-label="API sections"
          className="h-full pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-4 md:px-6 lg:px-8 flex items-center gap-0 sm:gap-0.5 md:gap-1 overflow-x-auto no-scrollbar"
        >
          {DOCS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                className={`relative h-[43px] md:h-[47px] inline-flex items-center text-[12.5px] sm:text-[13.5px] md:text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? "text-[#111827] dark:text-white"
                    : "text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white"
                }`}
              >
                <span className="px-1.5 sm:px-2 md:px-2.5 py-1">{tab.label}</span>
                {active ? (
                  <motion.span
                    layoutId="openai-docs-tab-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    className="absolute inset-x-1.5 sm:inset-x-2 md:inset-x-2.5 bottom-0 h-[2px] rounded-t-[4px] bg-[#181818] dark:bg-white"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none lg:hidden absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-[#f3f3f3] dark:from-[#171717] to-transparent"
        />
      </div>

      {/* Left Fixed Sidebar (218px, borderless) */}
      <aside className="hidden lg:block fixed top-[112px] bottom-0 left-0 z-30 w-[218px] bg-[#ffffff] dark:bg-[#0d0d0d] px-3 pt-2 pb-6 overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Search Command Overlay */}
      <AnimatePresence>
        {searchOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchOpen(false)}
              className="fixed inset-0 z-[70] bg-black/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              role="dialog"
              aria-modal="true"
              aria-label="Search API docs"
              className="fixed top-4 sm:top-20 left-1/2 -translate-x-1/2 z-[80] w-[min(560px,calc(100vw-24px))] rounded-2xl border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#171717] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.3)] overflow-hidden"
            >
              <div className="flex items-center gap-2.5 h-12 px-4 border-b border-[#0d0d0d]/[0.07] dark:border-white/[0.08]">
                <Search className="w-4 h-4 text-[#5d5d5d] dark:text-[#a3a3a3] shrink-0" />
                <input
                  ref={searchInputRef}
                  id="docs-search-modal"
                  name="docsSearchModal"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search endpoints, parameters, or guides…"
                  className="flex-1 min-w-0 bg-transparent outline-none text-[16px] sm:text-[14px] text-[#0d0d0d] dark:text-white placeholder:text-[#8f8f8f]"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-[11px] font-[family-name:var(--font-docs-mono)] px-1.5 py-0.5 rounded border border-[#0d0d0d]/12 dark:border-white/15 text-[#5d5d5d] dark:text-[#a3a3a3] cursor-pointer"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-[min(60dvh,20rem)] overflow-y-auto p-2 space-y-0.5">
                {filteredEndpoints.map((ep) => (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => navigateTo("reference", ep.id)}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#0d0d0d]/[0.05] dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[#0d0d0d] dark:text-white truncate">
                        {ep.title}
                      </p>
                      <p className="text-[12px] font-[family-name:var(--font-docs-mono)] text-[#5d5d5d] dark:text-[#a3a3a3] truncate">
                        {ep.path}
                      </p>
                    </div>
                    <MethodBadge method={ep.method} />
                  </button>
                ))}
                {filteredEndpoints.length === 0 ? (
                  <p className="px-3 py-6 text-center text-[13.5px] text-[#5d5d5d] dark:text-[#a3a3a3]">
                    No endpoints matching &ldquo;{search}&rdquo;.
                  </p>
                ) : null}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      {/* Mobile / Tablet Slide-Over Menu Drawer */}
      <AnimatePresence>
        {mobileNavOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Documentation menu"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 280 }}
              className="fixed left-0 top-0 bottom-0 z-[70] w-[290px] max-w-[85vw] bg-white dark:bg-[#141414] border-r border-[#0d0d0d]/[0.08] dark:border-white/[0.1] pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] px-5 flex flex-col gap-5 overflow-y-auto lg:hidden shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[15px] inline-flex items-center gap-2 text-[#0d0d0d] dark:text-white">
                  <BrandMark className="w-4 h-4" />
                  XURL Docs
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close docs menu"
                  className="w-10 h-10 rounded-full border border-[#0d0d0d]/10 dark:border-white/12 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DOCS_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navigateTo(tab.id)}
                    className={`px-3 py-1.5 rounded-full text-[13px] font-medium cursor-pointer ${
                      activeTab === tab.id
                        ? "bg-[#181818] text-white dark:bg-white dark:text-[#0d0d0d]"
                        : "bg-[#f3f3f3] text-[#5d5d5d] dark:bg-white/10 dark:text-[#d4d4d4]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="border-t border-[#0d0d0d]/[0.08] dark:border-white/[0.08] pt-4">
                {sidebarContent}
              </div>

              <div className="mt-auto pt-4 border-t border-[#0d0d0d]/[0.08] dark:border-white/[0.08]">
                <Link
                  href="/dashboard/api"
                  className="w-full h-10 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <span>API Dashboard</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 w-full min-w-0 pt-[calc(6.75rem+env(safe-area-inset-top))] md:pt-[calc(7rem+env(safe-area-inset-top))] lg:pl-[240px] pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-[1152px] min-w-0 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-7 sm:gap-8">
          {activeTab === "overview" ? (
            <>
              <div className="space-y-2 min-w-0">
                <h1 className="text-[26px] sm:text-[32px] leading-[1.22] sm:leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
                  API Platform
                </h1>
                <p className="text-[15px] sm:text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8] max-w-2xl">
                  Shorten links, set custom aliases, and check click stats from any app or script — with simple JSON responses.
                </p>
              </div>

              {/* Hero Quickstart Card */}
              <section className="min-w-0 rounded-[16px] bg-[#f9f9f9] dark:bg-[#171717] p-4 sm:px-8 sm:py-6 grid grid-cols-1 xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)] gap-5 sm:gap-6 items-center">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h2 className="text-[19px] leading-[1.4] font-semibold text-[#0d0d0d] dark:text-white">
                      Developer quickstart
                    </h2>
                    <p className="text-[14.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                      Send your first <code className="font-[family-name:var(--font-docs-mono)] text-[13px] px-1 py-0.5 rounded bg-[#0d0d0d]/[0.05] dark:bg-white/10 text-[#111827] dark:text-white">POST /api/v1/links</code> call and get a live short URL back in seconds.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigateTo("quickstart")}
                      className="h-9 px-4 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[14px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Get started
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("keys")}
                      className="h-9 px-4 rounded-full border border-[#0d0d0d]/[0.14] dark:border-white/[0.16] bg-white dark:bg-[#202020] text-[#0d0d0d] dark:text-white text-[14px] font-medium inline-flex items-center gap-1.5 hover:bg-[#ededed] dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {isLocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <KeyRound className="w-3.5 h-3.5" />
                      )}
                      <span>Get API key</span>
                    </button>
                  </div>
                </div>

                <div className="min-w-0">
                  <CodeBlock
                    code={applyLiveKey(QUICKSTART_SNIPPETS[lang])}
                    lang={lang}
                    onLangChange={setLang}
                    showLangTabs
                  />
                </div>
              </section>

              {/* Build Paths 2-up Cards */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => navigateTo("reference", "post-links")}
                  className="group text-left min-h-[146px] rounded-[10px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#141414] p-5 flex flex-col justify-between hover:border-[#0d0d0d]/[0.22] dark:hover:border-white/[0.22] transition-colors cursor-pointer"
                >
                  <div>
                    <h3 className="text-[16px] leading-[1.45] font-semibold text-[#111827] dark:text-white">
                      Shorten Links API
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4b5563] dark:text-[#b4bcc8]">
                      Create, list, and delete short links — with optional custom names and expiration times.
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-[#0d0d0d] dark:text-white">
                    Start with Links API
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo("reference", "get-link-analytics")}
                  className="group text-left min-h-[146px] rounded-[10px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#141414] p-5 flex flex-col justify-between hover:border-[#0d0d0d]/[0.22] dark:hover:border-white/[0.22] transition-colors cursor-pointer"
                >
                  <div>
                    <h3 className="text-[16px] leading-[1.45] font-semibold text-[#111827] dark:text-white">
                      Analytics Rollups
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4b5563] dark:text-[#b4bcc8]">
                      Check how many people clicked your links over the past 30 days, broken down by day and country.
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-[#0d0d0d] dark:text-white">
                    Start with Analytics
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </button>
              </section>

              {/* Capabilities 4-up Showcase Grid */}
              <section className="space-y-4 pt-2">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="text-[26px] leading-[1.3] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
                      Capabilities
                    </h2>
                    <p className="text-[14.5px] leading-[1.6] text-[#4b5563] dark:text-[#b4bcc8]">
                      Everything included in the XURL v1 API.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo("reference")}
                    className="h-8 px-3 rounded-[8px] text-[14px] text-[#5d5d5d] dark:text-[#a3a3a3] hover:bg-[#0d0d0d]/[0.04] dark:hover:bg-white/[0.06] hover:text-[#0d0d0d] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-8 gap-y-6">
                  {OVERVIEW_CAPABILITIES.map((cap) => (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => navigateTo(cap.targetTab, cap.targetId)}
                      className="group text-left flex flex-col cursor-pointer"
                    >
                      <div
                        className={`relative h-[180px] w-full rounded-[10px] bg-gradient-to-br ${cap.accent} flex items-center justify-center overflow-hidden`}
                      >
                        <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
                        <div className="absolute -left-8 -bottom-10 w-32 h-32 rounded-full bg-white/10 blur-2xl" />
                        <span className="relative z-10 text-white text-[40px] sm:text-[52px] leading-none font-semibold tracking-[-0.03em] transition-transform duration-300 group-hover:scale-[1.03]">
                          {cap.bannerLabel}
                        </span>
                      </div>
                      <div className="mt-4 flex flex-col gap-1.5">
                        <h3 className="text-[16px] leading-[1.4] font-semibold text-[#0d0d0d] dark:text-white">
                          {cap.title}
                        </h3>
                        <p className="text-[14px] leading-[1.6] text-[#4b5563] dark:text-[#b4bcc8]">
                          {cap.subtitle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Start Building 2-column Icon Row List */}
              <section className="space-y-4 pt-3 pb-6">
                <h2 className="text-[26px] leading-[1.3] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
                  Start building
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                  {START_BUILDING_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => navigateTo(item.tab, item.id)}
                        className="group min-h-[62px] px-2 -mx-2 rounded-[8px] hover:bg-[#f9f9f9] dark:hover:bg-white/[0.04] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                      >
                        <span className="w-10 h-10 rounded-[10px] border border-[#0d0d0d]/[0.08] dark:border-white/[0.1] bg-[#f9f9f9] dark:bg-[#171717] inline-flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-[#0d0d0d] dark:text-white" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#111827] dark:text-white leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[13.5px] text-[#4b5563] dark:text-[#b4bcc8] leading-[1.5]">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          ) : activeTab === "quickstart" ? (
            <div className="space-y-10 max-w-[760px] pb-12">
              <div className="space-y-2">
                <h2 className="text-[32px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
                  Developer quickstart
                </h2>
                <p className="text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                  Create your first shortened link in three easy steps.
                </p>
              </div>

              <section id="auth-section" className="scroll-mt-32 space-y-4">
                <h2 className="text-[20px] font-semibold text-[#111827] dark:text-white">
                  1. Create your API key
                </h2>
                <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8]">
                  Sign in below to unlock and generate your personal key right inside the docs — or manage it anytime at{" "}
                  <Link href="/dashboard/api" className="underline text-[#0d0d0d] dark:text-white font-medium">
                    /dashboard/api
                  </Link>
                  .
                </p>
                <ApiKeyWidget
                  controller={keyController}
                  injectKey={injectKey}
                  onInjectKeyChange={setInjectKey}
                />
                <CodeBlock
                  title="Authorization header"
                  code={applyLiveKey(`Authorization: Bearer xurl_live_your_api_key`)}
                  showLineNumbers={false}
                />
              </section>

              <section className="space-y-3.5">
                <h2 className="text-[20px] font-semibold text-[#111827] dark:text-white">
                  2. Send your first request
                </h2>
                <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8]">
                  Pick your preferred language below and run this request to create your first short link.
                </p>
                <TipCallout text={'Use the field name "url" (not "originalUrl") when calling /api/v1/links.'} />
                <CodeBlock
                  code={applyLiveKey(QUICKSTART_SNIPPETS[lang])}
                  lang={lang}
                  onLangChange={setLang}
                  showLangTabs
                />
              </section>

              <section className="space-y-3.5">
                <h2 className="text-[20px] font-semibold text-[#111827] dark:text-white">
                  3. Use your new short link
                </h2>
                <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8]">
                  You&apos;ll get back a clean JSON response with your live <code className="font-[family-name:var(--font-docs-mono)] text-[13px] px-1 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10">shortUrl</code> ready to share.
                </p>
                <CodeBlock
                  title="201 Created"
                  code={ENDPOINTS[0].responseSample}
                />
              </section>
            </div>
          ) : activeTab === "reference" ? (
            <div className="space-y-6 pb-12">
              <div className="space-y-2">
                <h2 className="text-[32px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
                  API reference
                </h2>
                <p className="text-[15px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                  Every endpoint starts with{" "}
                  <code className="font-[family-name:var(--font-docs-mono)] text-[13.5px] px-1.5 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10 text-[#0d0d0d] dark:text-white">
                    {BASE_URL}
                  </code>
                  .
                </p>
                <div className="mt-3 rounded-[10px] border border-[#0d0d0d]/[0.08] dark:border-white/[0.1] bg-[#f9f9f9] dark:bg-[#171717] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5 text-[13.5px] text-[#374151] dark:text-[#d1d5db]">
                    {isLocked ? (
                      <>
                        <Lock className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                        <span>Need a key to test these endpoints? Sign in to create yours.</span>
                      </>
                    ) : (
                      <>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                        <span>
                          API key ready{injectKey ? " — inserted in snippets below." : "."}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo("keys")}
                    className="text-[13px] font-medium text-[#0d0d0d] dark:text-white inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                  >
                    <span>{isLocked ? "Get API key" : "Manage API key"}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#0d0d0d]/[0.08] dark:divide-white/[0.08]">
                {filteredEndpoints.map((ep: EndpointDoc) => (
                  <section
                    key={ep.id}
                    id={ep.id}
                    className="scroll-mt-32 py-11 first:pt-4 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)] gap-9 items-start"
                  >
                    <div className="space-y-5 min-w-0">
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <MethodBadge method={ep.method} />
                          <code className="font-[family-name:var(--font-docs-mono)] text-[14px] font-medium text-[#0d0d0d] dark:text-white break-all">
                            {ep.path}
                          </code>
                          <span className="text-[12px] px-2.5 py-0.5 rounded-full bg-[#f3f3f3] dark:bg-white/10 text-[#4b5563] dark:text-[#b4bcc8]">
                            {ep.auth}
                          </span>
                        </div>
                        <h2 className="text-[20px] sm:text-[23px] font-semibold tracking-[-0.015em] text-[#0d0d0d] dark:text-white">
                          {ep.title}
                        </h2>
                        <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8] max-w-2xl">
                          {ep.summary}
                        </p>
                      </div>

                      {ep.tip ? <TipCallout text={ep.tip} /> : null}
                      {ep.headers ? <ParamTable title="Headers" rows={ep.headers} /> : null}
                      {ep.pathParams ? <ParamTable title="Path parameters" rows={ep.pathParams} /> : null}
                      {ep.queryParams ? <ParamTable title="Query parameters" rows={ep.queryParams} /> : null}
                      {ep.bodyParams ? <ParamTable title="Request body" rows={ep.bodyParams} /> : null}

                      <div className="space-y-2.5">
                        <h4 className="text-[13.5px] font-semibold text-[#111827] dark:text-white">
                          What responses mean
                        </h4>
                        <div className="rounded-[10px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] divide-y divide-[#0d0d0d]/[0.06] dark:divide-white/[0.08] overflow-hidden">
                          {ep.statusCodes.map((s) => (
                            <div key={s.code} className="px-4 py-3 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-[13.5px] leading-[1.55]">
                              <div className="flex items-baseline gap-2.5 shrink-0">
                                <span
                                  className={`font-[family-name:var(--font-docs-mono)] font-medium shrink-0 ${
                                    s.code < 300
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : s.code === 429
                                        ? "text-amber-700 dark:text-amber-300"
                                        : "text-red-700 dark:text-red-400"
                                  }`}
                                >
                                  {s.code}
                                </span>
                                <span className="font-medium text-[#111827] dark:text-white shrink-0">
                                  {s.label}
                                </span>
                              </div>
                              <span className="text-[#4b5563] dark:text-[#b4bcc8] min-w-0">
                                {s.description}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 xl:sticky xl:top-32 min-w-0">
                      <CodeBlock
                        code={applyLiveKey(ep.snippets[lang])}
                        lang={lang}
                        onLangChange={setLang}
                        showLangTabs
                      />
                      <CodeBlock
                        title={`Response · ${ep.responseStatus}`}
                        code={ep.responseSample}
                      />
                    </div>
                  </section>
                ))}
              </div>
            </div>
          ) : activeTab === "guides" ? (
            <div className="space-y-10 max-w-[760px] pb-12">
              <div className="space-y-2">
                <h2 className="text-[32px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white flex items-center gap-2.5">
                  <BookOpen className="w-6 h-6" />
                  Guides
                </h2>
                <p className="text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                  Simple recipes for link expiration and loading multiple pages of links.
                </p>
              </div>

              <section id="guide-expiration" className="scroll-mt-32 space-y-3.5">
                <h2 className="text-[22px] font-semibold text-[#111827] dark:text-white">
                  Expiration formats
                </h2>
                <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8]">
                  Choose whichever format feels easiest — you only need to send one expiration field per request.
                </p>
                <ParamTable title="Supported expiration fields" rows={EXPIRY_FORMATS} />
              </section>

              <section id="guide-pagination" className="scroll-mt-32 space-y-3.5">
                <h2 className="text-[22px] font-semibold text-[#111827] dark:text-white">
                  Loading more links (pagination)
                </h2>
                <p className="text-[15px] leading-[1.68] text-[#4b5563] dark:text-[#b4bcc8]">
                  If you have more than 20 links, keep passing <code className="font-[family-name:var(--font-docs-mono)] text-[13px] px-1 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10">pagination.nextCursor</code> on your next call until <code className="font-[family-name:var(--font-docs-mono)] text-[13px] px-1 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10">hasMore</code> is <code className="font-[family-name:var(--font-docs-mono)] text-[13px]">false</code>.
                </p>
                <CodeBlock
                  title="Pagination loop (JavaScript)"
                  code={`let cursor = null;
const allLinks = [];

do {
  const url = new URL("${BASE_URL}/api/v1/links");
  url.searchParams.set("limit", "50");
  if (cursor) url.searchParams.set("cursor", String(cursor));

  const res = await fetch(url, {
    headers: { Authorization: \`Bearer \${process.env.XURL_API_KEY}\` },
  });
  const { data, pagination } = await res.json();
  allLinks.push(...data);
  cursor = pagination.hasMore ? pagination.nextCursor : null;
} while (cursor);`}
                />
              </section>
            </div>
          ) : activeTab === "ai" ? (
            <AiPromptsTab />
          ) : activeTab === "keys" ? (
            <div className="space-y-8 max-w-4xl pb-12">
              <div className="space-y-2">
                <h2 className="text-[32px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
                  API Keys
                </h2>
                <p className="text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8] max-w-2xl">
                  Create, view, copy, or rotate your XURL REST API v1 key right here inside the docs. Optionally insert it into every code snippet while you test.
                </p>
              </div>

              <ApiKeyWidget
                controller={keyController}
                injectKey={injectKey}
                onInjectKeyChange={setInjectKey}
              />

              <section className="space-y-3">
                <h2 className="text-[19px] font-semibold text-[#111827] dark:text-white">
                  How to authenticate
                </h2>
                <p className="text-[14.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                  Include your key in the <code className="font-[family-name:var(--font-docs-mono)] text-[13px] px-1 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10">Authorization</code> header on every <code className="font-[family-name:var(--font-docs-mono)] text-[13px]">/api/v1/*</code> request.
                </p>
                <CodeBlock
                  title="Authorization header"
                  code={applyLiveKey(`Authorization: Bearer xurl_live_your_api_key`)}
                  showLineNumbers={false}
                />
              </section>

              <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-[12px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] p-4 space-y-1.5">
                  <h3 className="text-[14.5px] font-semibold text-[#0d0d0d] dark:text-white">
                    Keep keys secret
                  </h3>
                  <p className="text-[13.5px] leading-[1.58] text-[#4b5563] dark:text-[#b4bcc8]">
                    Store your key in an environment variable like <code className="font-[family-name:var(--font-docs-mono)] text-[12px]">XURL_API_KEY</code>. Never commit it to Git or client code.
                  </p>
                </div>
                <div className="rounded-[12px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] p-4 space-y-1.5">
                  <h3 className="text-[14.5px] font-semibold text-[#0d0d0d] dark:text-white">
                    Key rotation
                  </h3>
                  <p className="text-[13.5px] leading-[1.58] text-[#4b5563] dark:text-[#b4bcc8]">
                    Clicking Rotate Key replaces your old key immediately. Update your deployed servers right after rotating.
                  </p>
                </div>
                <div className="rounded-[12px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] p-4 space-y-1.5">
                  <h3 className="text-[14.5px] font-semibold text-[#0d0d0d] dark:text-white">
                    Quotas & logs
                  </h3>
                  <p className="text-[13.5px] leading-[1.58] text-[#4b5563] dark:text-[#b4bcc8]">
                    Need full request logs or higher limits? Visit{" "}
                    <Link href="/dashboard/api" className="underline font-medium text-[#0d0d0d] dark:text-white">
                      API Dashboard
                    </Link>{" "}
                    or{" "}
                    <Link href="/#pricing" className="underline font-medium text-[#0d0d0d] dark:text-white">
                      view plans
                    </Link>
                    .
                  </p>
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-7 max-w-[820px] pb-12">
              <div className="space-y-2">
                <h2 className="text-[32px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
                  Rate limits & errors
                </h2>
                <p className="text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8]">
                  When something goes wrong, XURL sends back a clear HTTP code and a short <code className="font-[family-name:var(--font-docs-mono)] text-[13.5px] px-1 py-0.5 rounded bg-[#f3f3f3] dark:bg-white/10">{"{ error }"}</code> message telling you why.
                </p>
              </div>

              <section
                id="errors-rate-limits"
                className="scroll-mt-32 rounded-[10px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] divide-y divide-[#0d0d0d]/[0.06] dark:divide-white/[0.08] overflow-hidden"
              >
                {ERROR_CODES.map((err) => (
                  <div
                    key={err.code}
                    className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-2 sm:gap-4"
                  >
                    <div className="flex items-center sm:flex-col sm:items-start gap-2 sm:gap-0.5">
                      <span className="font-[family-name:var(--font-docs-mono)] text-[15px] font-semibold text-[#0d0d0d] dark:text-white">
                        {err.code}
                      </span>
                      <span className="text-[12.5px] text-[#6b7280] dark:text-[#9ca3af]">
                        {err.name}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[14px] leading-[1.6]">
                      <p className="text-[#1f2937] dark:text-[#f3f4f6]">{err.meaning}</p>
                      <p className="text-[#4b5563] dark:text-[#b4bcc8]">
                        <span className="font-medium text-[#111827] dark:text-white">Fix: </span>
                        {err.fix}
                      </p>
                    </div>
                  </div>
                ))}
              </section>

              <CodeBlock
                title="Sample error response"
                code={`{
  "error": "Invalid expiresIn format \\"abc\\". Examples: \\"30s\\", \\"2m\\", \\"1h\\", \\"7d\\"."
}`}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
