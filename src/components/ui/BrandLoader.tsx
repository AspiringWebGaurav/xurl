import {
  XURL_BRAND_VIEWBOX,
  XURL_CENTER_RADIUS,
  XURL_PETAL_COUNT,
  XURL_PETAL_PATH,
} from "@/components/ui/BrandMark";

export type BrandLoaderSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_MAP: Record<BrandLoaderSize, number> = {
  xs: 12,
  sm: 16,
  md: 24,
  lg: 44,
  xl: 60,
};

export interface BrandLoaderProps {
  size?: BrandLoaderSize | number;
  className?: string;
  label?: string;
  decorative?: boolean;
}

/**
 * Animated XURL 8-petal botanical bloom loader.
 * Rasterizes the SVG ONCE as a static crisp texture inside a GPU-promoted
 * wrapper `<span>`, so rotation runs 100% on the compositor thread at
 * 60/120/144Hz even while the main JS thread is busy hydrating.
 */
export function BrandLoader({
  size = "sm",
  className = "",
  label = "Loading",
  decorative = false,
}: BrandLoaderProps) {
  const px = typeof size === "number" ? size : SIZE_MAP[size];
  const isCompact = px <= 20;

  return (
    <span
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      style={{ width: px, height: px }}
      className={`xurl-loader-spin ${isCompact ? "xurl-loader-compact" : ""} ${className}`}
    >
      <svg
        width={px}
        height={px}
        viewBox={XURL_BRAND_VIEWBOX}
        fill="none"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
        className="block shrink-0"
      >
        {Array.from({ length: XURL_PETAL_COUNT }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${i * 45} 16 16)`}
            d={XURL_PETAL_PATH}
            fill="currentColor"
            opacity={i % 2 ? 0.52 : 1}
          />
        ))}
        <circle cx="16" cy="16" r={XURL_CENTER_RADIUS} fill="currentColor" />
      </svg>
    </span>
  );
}

/**
 * Compact card-level loading state for dashboard, analytics, and admin panels.
 */
export function BrandLoaderCard({
  label,
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label || "Loading"}
      className={`rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-10 flex flex-col items-center justify-center gap-3 text-sm text-[var(--ovs-ink2)] ${className}`}
    >
      <BrandLoader
        size="lg"
        decorative
        className="text-[var(--ovs-accent)]"
      />
      {label ? <span>{label}</span> : null}
    </div>
  );
}

/**
 * Full-viewport calm loading screen for Next.js App Router route transitions.
 * Pure animated mark with ambient accent halo — no extra badge or version text.
 */
export function BrandLoaderScreen({ label = "Loading XURL" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="xurl-loader-screen fixed top-0 left-0 w-screen h-[100dvh] z-50 grid place-items-center bg-[var(--ovs-paper)] text-[var(--ovs-accent)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-72 h-72 rounded-full xurl-loader-halo"
      />
      <BrandLoader size="xl" decorative className="relative" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
