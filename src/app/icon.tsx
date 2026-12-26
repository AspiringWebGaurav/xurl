import { ImageResponse } from "next/og";
import {
  XURL_BRAND_VIEWBOX,
  XURL_CENTER_RADIUS,
  XURL_PETAL_COUNT,
  XURL_PETAL_PATH,
} from "@/components/ui/BrandMark";

export const dynamic = "force-static";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0e1a10",
          borderRadius: 7,
        }}
      >
        <svg width="24" height="24" viewBox={XURL_BRAND_VIEWBOX} fill="none">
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
      </div>
    ),
    { ...size }
  );
}
