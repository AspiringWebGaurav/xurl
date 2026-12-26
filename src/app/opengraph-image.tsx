import { ImageResponse } from "next/og";
import {
  XURL_BRAND_VIEWBOX,
  XURL_CENTER_RADIUS,
  XURL_PETAL_COUNT,
  XURL_PETAL_PATH,
} from "@/components/ui/BrandMark";

export const dynamic = "force-static";

export const alt = "XURL — Fast URL Shortener & Link Analytics";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #0b110e 0%, #112415 55%, #1c3a1f 100%)",
          color: "#edf1e6",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width="46" height="46" viewBox={XURL_BRAND_VIEWBOX} fill="none">
            {Array.from({ length: XURL_PETAL_COUNT }, (_, i) => (
              <path
                key={i}
                transform={`rotate(${i * 45} 16 16)`}
                d={XURL_PETAL_PATH}
                fill="#c4dc52"
                opacity={i % 2 ? 0.55 : 1}
              />
            ))}
            <circle cx="16" cy="16" r={XURL_CENTER_RADIUS} fill="#c4dc52" />
          </svg>
          <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.03em" }}>
            XURL
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 920 }}>
          <div
            style={{
              fontSize: 68,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.04em",
            }}
          >
            Short links built for speed, clarity, and control.
          </div>
          <div style={{ fontSize: 28, color: "#a5b09d", lineHeight: 1.35 }}>
            Custom aliases, instant edge redirects, QR codes, real-time analytics, and developer APIs.
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#c4dc52", fontSize: 24, fontWeight: 600 }}>
          <div>xurl.eu.cc</div>
          <div style={{ color: "#a5b09d", fontSize: 20, fontWeight: 500 }}>Fast · Secure · Responsive</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
