import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "XURL — Modern URL Shortener & Analytics",
    short_name: "XURL",
    description:
      "Shorten links with custom aliases, QR codes, real-time analytics, and developer APIs.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f0",
    theme_color: "#0e1a10",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
