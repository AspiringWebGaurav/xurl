"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  Sparkles,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  FOCUSED_PROMPTS,
  STACK_OPTIONS,
  buildMasterPrompt,
  type AiTargetStack,
} from "./ai-prompts";

function PromptCopyButton({
  text,
  label = "Copy prompt",
  variant = "solid",
}: {
  text: string;
  label?: string;
  variant?: "solid" | "subtle";
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Prompt copied — paste into any AI or agent");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy failed");
    }
  };

  const cls =
    variant === "solid"
      ? "h-9 px-3.5 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[13px] font-medium hover:opacity-90"
      : "h-8 px-3 rounded-[8px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#1a1a1a] text-[#111827] dark:text-[#f3f4f6] text-[12.5px] font-medium hover:bg-[#f3f3f3] dark:hover:bg-white/10";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${cls} inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0`}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      <span>{copied ? "Copied!" : label}</span>
    </button>
  );
}

export function AiPromptsTab() {
  const [stack, setStack] = React.useState<AiTargetStack>("universal");
  const [baseUrl, setBaseUrl] = React.useState("https://xurl.eu.cc");
  const [envVar, setEnvVar] = React.useState("XURL_API_KEY");
  const [viewMode, setViewMode] = React.useState<"whole" | "focused">("whole");

  const config = React.useMemo(
    () => ({ baseUrl, envVar, stack }),
    [baseUrl, envVar, stack]
  );

  const masterPrompt = React.useMemo(() => buildMasterPrompt(config), [config]);

  const handleDownloadMd = () => {
    const blob = new Blob([masterPrompt], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `xurl-api-prompt-${stack}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded Markdown prompt");
  };

  const handleReset = () => {
    setBaseUrl("https://xurl.eu.cc");
    setEnvVar("XURL_API_KEY");
    setStack("universal");
  };

  return (
    <div className="space-y-8 max-w-4xl pb-12">
      {/* Header */}
      <div className="space-y-2">
        <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-emerald-700 dark:text-emerald-400">
          <Sparkles className="w-3.5 h-3.5" />
          Global AI & Agentic Ready
        </p>
        <h2 className="text-[26px] sm:text-[32px] leading-[1.22] sm:leading-[1.25] font-semibold tracking-[-0.02em] text-[#0d0d0d] dark:text-white">
          AI Prompts
        </h2>
        <p className="text-[15.5px] leading-[1.65] text-[#4b5563] dark:text-[#b4bcc8] max-w-2xl">
          Copy one complete integration prompt or pick a focused single-task prompt. Customize your stack, Base URL, or env variable and every prompt updates live.
        </p>
      </div>

      {/* Live Dynamic Config Panel */}
      <section className="rounded-[14px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-[#f9f9f9] dark:bg-[#171717] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#111827] dark:text-white">
            <Wrench className="w-4 h-4 text-[#5d5d5d] dark:text-[#a3a3a3]" />
            <span>Dynamic prompt builder</span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="text-[12px] text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset defaults
          </button>
        </div>

        {/* Stack selector pills */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Target stack">
          {STACK_OPTIONS.map((opt) => {
            const active = opt.id === stack;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStack(opt.id)}
                title={opt.hint}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#181818] text-white dark:bg-white dark:text-[#0d0d0d]"
                    : "bg-white dark:bg-[#1f1f1f] text-[#374151] dark:text-[#d1d5db] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] hover:border-[#0d0d0d]/25 dark:hover:border-white/25"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Base URL & Env Var inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-[12px] font-medium text-[#4b5563] dark:text-[#a3a3a3]">
            <span>Base URL</span>
            <input
              id="ai-prompt-base-url"
              name="aiPromptBaseUrl"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://xurl.eu.cc"
              style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
              className="w-full h-10 px-3 rounded-[9px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#121212] text-[16px] sm:text-[13px] text-[#0d0d0d] dark:text-white outline-none focus:border-[#181818] dark:focus:border-white/40"
            />
          </label>
          <label className="space-y-1 text-[12px] font-medium text-[#4b5563] dark:text-[#a3a3a3]">
            <span>API Key Env Variable</span>
            <input
              id="ai-prompt-env-var"
              name="aiPromptEnvVar"
              type="text"
              value={envVar}
              onChange={(e) => setEnvVar(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
              placeholder="XURL_API_KEY"
              style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
              className="w-full h-10 px-3 rounded-[9px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#121212] text-[16px] sm:text-[13px] text-[#0d0d0d] dark:text-white outline-none focus:border-[#181818] dark:focus:border-white/40"
            />
          </label>
        </div>
      </section>

      {/* View Switcher: Whole Prompt vs Specific Point Prompts */}
      <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex p-1 rounded-full border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-[#f3f3f3] dark:bg-[#171717]">
        <button
          type="button"
          onClick={() => setViewMode("whole")}
          aria-pressed={viewMode === "whole"}
          className={`px-2.5 sm:px-4 h-9 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
            viewMode === "whole"
              ? "bg-white dark:bg-white text-[#0d0d0d] shadow-xs"
              : "text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white"
          }`}
        >
          <span className="sm:hidden">Full Prompt</span>
          <span className="hidden sm:inline">Full Integration Prompt</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode("focused")}
          aria-pressed={viewMode === "focused"}
          className={`px-2.5 sm:px-4 h-9 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
            viewMode === "focused"
              ? "bg-white dark:bg-white text-[#0d0d0d] shadow-xs"
              : "text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white"
          }`}
        >
          <span className="sm:hidden">Focused ({FOCUSED_PROMPTS.length})</span>
          <span className="hidden sm:inline">Focused Task Prompts ({FOCUSED_PROMPTS.length})</span>
        </button>
      </div>

      {viewMode === "whole" ? (
        <section className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h2 className="text-[19px] sm:text-[20px] font-semibold text-[#0d0d0d] dark:text-white">
                Complete XURL API Prompt
              </h2>
              <p className="text-[13.5px] text-[#4b5563] dark:text-[#b4bcc8]">
                Paste into ChatGPT, Claude, Gemini, Cursor, Antigravity, Copilot, or any agentic workflow.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadMd}
                className="h-9 px-3.5 rounded-full border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#1a1a1a] text-[13px] font-medium text-[#111827] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#f3f3f3] dark:hover:bg-white/10 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .md</span>
              </button>
              <PromptCopyButton text={masterPrompt} label="Copy whole prompt" />
            </div>
          </div>

          <div className="min-w-0 rounded-[12px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] overflow-hidden">
            <pre
              style={{ fontFamily: "var(--font-docs-mono), ui-monospace, SFMono-Regular, monospace" }}
              className="p-3.5 sm:p-5 text-[12px] sm:text-[13px] leading-[1.68] text-[#1f2937] dark:text-[#e5e5e5] overflow-x-auto max-h-[540px] overflow-y-auto whitespace-pre-wrap break-words m-0"
            >
              <code>{masterPrompt}</code>
            </pre>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4">
          {FOCUSED_PROMPTS.map((item) => {
            const promptText = item.build(config);
            return (
              <article
                key={item.id}
                id={item.id}
                className="rounded-[12px] border border-[#0d0d0d]/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#141414] overflow-hidden"
              >
                <div className="p-4 sm:px-5 border-b border-[#0d0d0d]/[0.06] dark:border-white/[0.08] bg-[#fafafa] dark:bg-[#191919] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15.5px] font-semibold text-[#0d0d0d] dark:text-white">
                        {item.title}
                      </h3>
                      <span
                        style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
                        className="text-[11px] px-2 py-0.5 rounded-[6px] bg-[#ededed] dark:bg-white/10 text-[#374151] dark:text-[#d1d5db]"
                      >
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-[13.5px] text-[#4b5563] dark:text-[#b4bcc8] leading-[1.5]">
                      {item.whenToUse}
                    </p>
                  </div>
                  <PromptCopyButton text={promptText} label="Copy" variant="subtle" />
                </div>
                <pre
                  style={{ fontFamily: "var(--font-docs-mono), ui-monospace, SFMono-Regular, monospace" }}
                  className="p-4 sm:px-5 text-[12.5px] leading-[1.65] text-[#1f2937] dark:text-[#e5e5e5] overflow-x-auto whitespace-pre-wrap m-0"
                >
                  <code>{promptText}</code>
                </pre>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
