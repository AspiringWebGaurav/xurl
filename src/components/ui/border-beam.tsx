"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface BorderBeamProps {
  className?: string;
  durationSec?: number;
  size?: number;
}

/**
 * Subtle 1px traveling light beam around rounded cards.
 * Uses CSS border-box masking + GPU transform rotation with reduced-motion fallback.
 */
export function BorderBeam({
  className,
  durationSec = 10,
}: BorderBeamProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden",
        className,
      )}
      style={{
        padding: "1px",
        WebkitMask:
          "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor",
        maskComposite: "exclude",
      }}
    >
      <span
        className="xurl-border-beam-spinner absolute -inset-[100%]"
        style={{
          animationDuration: `${durationSec}s`,
          background:
            "conic-gradient(from 0deg, transparent 0deg, transparent 275deg, color-mix(in srgb, var(--ovs-accent) 45%, transparent) 325deg, color-mix(in srgb, var(--ovs-soft) 75%, var(--ovs-accent)) 350deg, transparent 360deg)",
        }}
      />
    </span>
  );
}
