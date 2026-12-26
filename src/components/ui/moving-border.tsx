"use client";

import React from "react";
import {
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

export function Button({
  borderRadius = "1.75rem",
  children,
  as: Component = "button",
  containerClassName,
  borderClassName,
  duration = 11200,
  className,
  ...otherProps
}: {
  borderRadius?: string;
  children: React.ReactNode;
  as?: React.ElementType;
  containerClassName?: string;
  borderClassName?: string;
  duration?: number;
  className?: string;
  [key: string]: unknown;
}) {
  return (
    <Component
      className={cn(
        "relative inline-flex h-10 overflow-hidden bg-transparent p-[1.5px] text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]",
        containerClassName
      )}
      style={{ borderRadius }}
      {...otherProps}
    >
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ borderRadius: `calc(${borderRadius} * 0.96)` }}
        aria-hidden="true"
      >
        <MovingBorder duration={duration} rx="50%" ry="50%">
          <div
            className={cn(
              "h-16 w-16 opacity-90",
              "bg-[radial-gradient(var(--ovs-accent)_35%,transparent_68%)] dark:bg-[radial-gradient(var(--ovs-soft)_38%,transparent_70%)]",
              borderClassName
            )}
          />
        </MovingBorder>
      </div>

      <div
        className={cn(
          "relative z-10 inline-flex h-full w-full items-center justify-center gap-1.5 px-3.5 py-1.5 antialiased backdrop-blur-xl whitespace-nowrap",
          "border border-[color-mix(in_srgb,var(--ovs-accent)_34%,transparent)] dark:border-[color-mix(in_srgb,var(--ovs-soft)_36%,transparent)]",
          "bg-[color-mix(in_srgb,var(--ovs-paper)_88%,transparent)] dark:bg-[color-mix(in_srgb,var(--ovs-card)_88%,transparent)]",
          "text-[var(--ovs-accent)] dark:text-[var(--ovs-soft)]",
          className
        )}
        style={{ borderRadius: `calc(${borderRadius} * 0.96)` }}
      >
        {children}
      </div>
    </Component>
  );
}

export const MovingBorder = ({
  children,
  duration = 11200,
  rx,
  ry,
  ...otherProps
}: {
  children: React.ReactNode;
  duration?: number;
  rx?: string;
  ry?: string;
  [key: string]: unknown;
}) => {
  const prefersReducedMotion = useReducedMotion();
  const pathRef = React.useRef<SVGRectElement | null>(null);
  const progress = useMotionValue<number>(0);

  useAnimationFrame((time) => {
    if (prefersReducedMotion) return;
    const length = pathRef.current?.getTotalLength();
    if (length) {
      const pxPerMillisecond = length / duration;
      progress.set((time * pxPerMillisecond) % length);
    }
  });

  const x = useTransform(progress, (val) => {
    const el = pathRef.current;
    if (!el) return 0;
    try {
      return el.getPointAtLength(val).x;
    } catch {
      return 0;
    }
  });

  const y = useTransform(progress, (val) => {
    const el = pathRef.current;
    if (!el) return 0;
    try {
      return el.getPointAtLength(val).y;
    } catch {
      return 0;
    }
  });

  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) translateX(-50%) translateY(-50%)`;

  return (
    <>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="absolute h-full w-full"
        width="100%"
        height="100%"
        {...otherProps}
      >
        <rect
          fill="none"
          width="100%"
          height="100%"
          rx={rx}
          ry={ry}
          ref={pathRef}
        />
      </svg>
      <motion.div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          display: "inline-block",
          transform,
          willChange: "transform",
        }}
      >
        {children}
      </motion.div>
    </>
  );
};
