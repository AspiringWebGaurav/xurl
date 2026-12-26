import type { Metadata } from "next";
import { StatusView } from "@/components/shell/StatusView";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "404 · Page Not Found",
  description: "The requested XURL link or page could not be found.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  return (
    <StatusView
      variant="not-found"
      code="404"
      title="We couldn't find that link"
      description="The short slug may have been mistyped, removed, or never created. Create a fresh short link in seconds."
      showRequestedPath
      primaryAction={{ href: "/app", label: "Shorten a URL" }}
      secondaryAction={{ href: "/", label: "Back Home" }}
      quickLinks={[
        { href: "/dashboard", label: "Dashboard" },
        { href: "/api-docs", label: "API Docs" },
      ]}
    />
  );
}
