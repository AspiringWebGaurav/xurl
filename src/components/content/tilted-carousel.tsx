"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface TiltedCarouselProps {
  items: React.ReactNode[];
  className?: string;
  rowClassName?: string;
  itemClassName?: string;
  speed?: number;
  rows?: number;
  multiplier?: number;
  direction?: "left" | "right" | "alternate";
  pauseOnHover?: boolean;
  preset?: "default" | "isometric" | "cinematic";
}

const PRESETS = {
  default: {
    rotateX: 25,
    rotateZ: -15,
    rotateY: 0,
    scale: 1.2,
  },
  isometric: {
    rotateX: 45,
    rotateZ: -45,
    rotateY: 0,
    scale: 1.45,
  },
  cinematic: {
    rotateX: 10,
    rotateZ: 0,
    rotateY: 20,
    scale: 1.1,
  },
};

export function TiltedCarousel({
  items,
  className,
  rowClassName,
  itemClassName,
  speed = 46,
  rows = 4,
  multiplier = 6,
  direction = "alternate",
  pauseOnHover = false,
  preset = "isometric",
}: TiltedCarouselProps) {
  const prefersReduced = useReducedMotion();
  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [isHovered, setIsHovered] = React.useState(false);

  if (!isMounted || items.length === 0) return null;

  const config = PRESETS[preset] || PRESETS.isometric;
  const extendedItems = Array.from({ length: multiplier }).flatMap(() => items);
  const itemsPerRow = Math.ceil(extendedItems.length / rows);
  const rowData = Array.from({ length: rows }).map((_, i) =>
    extendedItems.slice(i * itemsPerRow, (i + 1) * itemsPerRow)
  );

  return (
    <div
      className={cn(
        "relative overflow-hidden w-full h-full flex items-center justify-center pointer-events-none select-none",
        className
      )}
      style={{ perspective: "1000px" }}
      onMouseEnter={() => pauseOnHover && setIsHovered(true)}
      onMouseLeave={() => pauseOnHover && setIsHovered(false)}
    >
      <div
        className="flex flex-col gap-4 absolute w-[160%] h-[160%] items-center justify-center pointer-events-none"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${config.rotateX}deg) rotateZ(${config.rotateZ}deg) rotateY(${config.rotateY}deg) scale(${config.scale})`,
        }}
      >
        {rowData.map((rowItems, rowIndex) => {
          const rowDirection =
            direction === "alternate"
              ? rowIndex % 2 === 0
                ? -1
                : 1
              : direction === "left"
              ? -1
              : 1;

          return (
            <div key={rowIndex} className={cn("flex gap-4", rowClassName)}>
              <motion.div
                className="flex gap-4 will-change-transform"
                animate={
                  prefersReduced || isHovered
                    ? undefined
                    : {
                        x:
                          rowDirection === -1
                            ? [0, -1000]
                            : [-1000, 0],
                      }
                }
                transition={{
                  repeat: Infinity,
                  repeatType: "loop",
                  duration: speed + (rowIndex % 2) * 6,
                  ease: "linear",
                }}
              >
                {rowItems.map((node, itemIndex) => (
                  <div
                    key={`${rowIndex}-${itemIndex}`}
                    className={cn(
                      "relative flex-shrink-0 w-[260px] h-[190px] md:w-[360px] md:h-[250px] rounded-2xl overflow-hidden border border-black/[0.06] dark:border-white/[0.08] shadow-[0_24px_50px_-20px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.65)] bg-white dark:bg-[#0c1411]",
                      itemClassName
                    )}
                  >
                    {node}
                  </div>
                ))}
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
