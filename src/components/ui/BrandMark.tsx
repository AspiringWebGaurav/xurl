/**
 * Locked canonical XURL brand mark geometry.
 * Single source of truth used by static UI, animated loaders, favicons, and OG images.
 */
export const XURL_BRAND_VIEWBOX = "0 0 32 32";
export const XURL_PETAL_COUNT = 8;
export const XURL_PETAL_PATH =
  "M16 1.6c2.6 1.9 3.6 4.4 2.6 7.2-.6 1.6-1.6 2.4-2.6 2.8-1-.4-2-1.2-2.6-2.8-1-2.8 0-5.3 2.6-7.2z";
export const XURL_CENTER_RADIUS = 2.4;

export function BrandMark({
  className = "w-6 h-6",
  ariaHidden = true,
}: {
  className?: string;
  ariaHidden?: boolean;
}) {
  return (
    <svg
      className={className}
      viewBox={XURL_BRAND_VIEWBOX}
      fill="none"
      aria-hidden={ariaHidden}
    >
      {Array.from({ length: XURL_PETAL_COUNT }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 45} 16 16)`}
          d={XURL_PETAL_PATH}
          fill="currentColor"
          opacity={i % 2 ? 0.55 : 1}
        />
      ))}
      <circle cx="16" cy="16" r={XURL_CENTER_RADIUS} fill="currentColor" />
    </svg>
  );
}
