"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BrandLoader } from "@/components/ui/BrandLoader";

export interface SignOutOverlayProps {
  visible: boolean;
}

/**
 * Full-viewport frosted botanical sign-out transition overlay.
 * Masks the abrupt Firebase auth-state swap with a calm, GPU-composited
 * bloom loader, ambient radial halo, and hairline progress sweep.
 */
export function SignOutOverlay({ visible }: SignOutOverlayProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="xurl-signout-overlay"
          role="status"
          aria-live="polite"
          aria-label="Signing out"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.1 }
              : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
          }
          className="fixed top-0 left-0 w-screen h-[100dvh] z-[9998] grid place-items-center bg-[var(--ovs-paper)]/85 backdrop-blur-xl text-[var(--ovs-ink)] select-none overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full xurl-loader-halo"
          />
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.03, y: -4 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: "spring", stiffness: 320, damping: 28 }
            }
            className="relative flex flex-col items-center gap-4 px-8 py-6"
          >
            <BrandLoader
              size="lg"
              decorative
              className="text-[var(--ovs-accent)]"
            />
            <span className="text-[14px] font-medium tracking-tight text-[var(--ovs-ink)]">
              Signing out…
            </span>
            <div
              aria-hidden="true"
              className="relative h-[2px] w-24 overflow-hidden rounded-full bg-[var(--ovs-line)]"
            >
              <motion.span
                initial={{ x: "-100%" }}
                animate={
                  prefersReducedMotion
                    ? { x: "0%" }
                    : { x: ["-100%", "100%"] }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : {
                        duration: 0.95,
                        ease: [0.4, 0, 0.2, 1],
                        repeat: Infinity,
                      }
                }
                className="block h-full w-1/2 rounded-full bg-[var(--ovs-accent)]"
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
