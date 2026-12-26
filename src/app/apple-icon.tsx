import { ImageResponse } from "next/og";
import {
  XURL_BRAND_VIEWBOX,
  XURL_CENTER_RADIUS,
  XURL_PETAL_COUNT,
  XURL_PETAL_PATH,
} from "@/components/ui/BrandMark";

export const dynamic = "force-static";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "transparent",
        }}
      >
        <svg width="160" height="160" viewBox={XURL_BRAND_VIEWBOX} fill="none">
          {Array.from({ length: XURL_PETAL_COUNT }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 45} 16 16)`}
              d={XURL_PETAL_PATH}
              fill="#3d6a12"
              opacity={i % 2 ? 0.55 : 1}
            />
          ))}
          <circle cx="16" cy="16" r={XURL_CENTER_RADIUS} fill="#3d6a12" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
