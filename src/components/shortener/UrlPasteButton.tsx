"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import { Check, ClipboardPaste } from "lucide-react";

export interface UrlPasteButtonProps {
  onClick: () => void;
  pasted: boolean;
  hasError?: boolean;
  /** Visual variant matching host input surface */
  variant?: "hero" | "workbench";
  /** Sizing mode: inline inside input box (default) or standalone action button */
  size?: "inline" | "action";
  className?: string;
}

/**
 * Tactile botanical-glass Paste button with concentric radius, inner specular
 * highlight, pointer-tracking radial spotlight, and spring-animated icon swap.
 */
export function UrlPasteButton({
  onClick,
  pasted,
  hasError = false,
  variant = "hero",
  size = "inline",
  className = "",
}: UrlPasteButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const pointerX = useMotionValue(36);
  const pointerY = useMotionValue(18);
  const spotlight = useMotionTemplate`radial-gradient(64px circle at ${pointerX}px ${pointerY}px, var(--paste-glow), transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerX.set(e.clientX - rect.left);
    pointerY.set(e.clientY - rect.top);
  };

  const isHero = variant === "hero";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      onPointerMove={handlePointerMove}
      whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.94, y: 0.5 }}
      transition={{ type: "spring", stiffness: 520, damping: 28, mass: 0.6 }}
      aria-label={pasted ? "Link pasted from clipboard" : "Paste latest link from clipboard"}
      data-variant={variant}
      data-state={pasted ? "pasted" : hasError ? "error" : "idle"}
      className={[
        "group relative isolate overflow-hidden inline-flex items-center justify-center shrink-0",
        size === "action"
          ? "h-11 sm:h-12 px-4 rounded-2xl text-[13.5px] font-semibold tracking-[-0.01em]"
          : "h-9 px-3 rounded-[11px] text-[12px] sm:text-[12.5px] font-semibold tracking-[-0.01em]",
        "cursor-pointer select-none whitespace-nowrap outline-none",
        "focus-visible:ring-2 focus-visible:ring-[#3d6a12]/40 dark:focus-visible:ring-[#c4dc52]/45",
        "transition-[background-color,border-color,color,box-shadow] duration-200",
        pasted
          ? [
              "bg-[#3d6a12] dark:bg-[#c4dc52]",
              "text-[#f4f6f0] dark:text-[#0e1a10]",
              "border border-[#2f540d] dark:border-[#d8ec75]",
              "shadow-[0_4px_14px_-4px_rgba(61,106,18,0.5),inset_0_1px_0_rgba(255,255,255,0.28)]",
              "dark:shadow-[0_4px_14px_-4px_rgba(196,220,82,0.45),inset_0_1px_0_rgba(255,255,255,0.45)]",
              "[--paste-glow:rgba(255,255,255,0.24)]",
            ].join(" ")
          : hasError
            ? [
                "bg-[#b4484c]/[0.06] dark:bg-[#e2787c]/[0.08]",
                "text-[#922d31] dark:text-[#f2a6a9]",
                "border border-[#b4484c]/25 dark:border-[#e2787c]/30",
                "hover:bg-[#b4484c]/[0.11] dark:hover:bg-[#e2787c]/[0.14]",
                "[--paste-glow:rgba(180,72,76,0.18)]",
              ].join(" ")
            : isHero
              ? [
                  "bg-gradient-to-b from-[#eef3e3] to-[#e2ebcf] dark:from-[#1f2c1f] dark:to-[#162018]",
                  "text-[#2c4e0c] dark:text-[#d4eb6a]",
                  "border border-[#3d6a12]/22 dark:border-[#c4dc52]/25",
                  "shadow-[0_1px_2px_rgba(14,26,16,0.06),inset_0_1px_0_rgba(255,255,255,0.85)]",
                  "dark:shadow-[0_1px_3px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.1)]",
                  "hover:border-[#3d6a12]/42 dark:hover:border-[#c4dc52]/50",
                  "hover:shadow-[0_4px_12px_-4px_rgba(61,106,18,0.28),inset_0_1px_0_rgba(255,255,255,0.92)]",
                  "dark:hover:shadow-[0_4px_14px_-4px_rgba(196,220,82,0.25),inset_0_1px_0_rgba(255,255,255,0.16)]",
                  "[--paste-glow:rgba(111,154,42,0.22)] dark:[--paste-glow:rgba(196,220,82,0.24)]",
                ].join(" ")
              : [
                  "bg-[var(--ovs-accent)]/[0.1] dark:bg-[var(--ovs-accent)]/[0.14]",
                  "text-[var(--ovs-accent)]",
                  "border border-[var(--ovs-accent)]/25",
                  "shadow-[0_1px_2px_rgba(14,26,16,0.05),inset_0_1px_0_rgba(255,255,255,0.5)]",
                  "dark:shadow-[0_1px_2px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]",
                  "hover:bg-[var(--ovs-accent)]/[0.16] hover:border-[var(--ovs-accent)]/40",
                  "[--paste-glow:rgba(196,220,82,0.24)]",
                ].join(" "),
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Pointer-tracking radial spotlight (desktop hover) */}
      {!prefersReducedMotion ? (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{ background: spotlight }}
        />
      ) : null}

      {/* Top specular hairline sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent dark:via-white/25"
      />

      <span className="relative z-10 inline-flex items-center gap-1.5">
        <AnimatePresence mode="popLayout" initial={false}>
          {pasted ? (
            <motion.span
              key="pasted"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 520, damping: 26 }}
              className="inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" aria-hidden="true" />
              <span>Pasted</span>
            </motion.span>
          ) : (
            <motion.span
              key="paste"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 520, damping: 26 }}
              className="inline-flex items-center gap-1.5"
            >
              <ClipboardPaste
                className="w-3.5 h-3.5 stroke-[2.1] shrink-0 transition-transform duration-200 group-hover:-rotate-6"
                aria-hidden="true"
              />
              <span>Paste</span>
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
