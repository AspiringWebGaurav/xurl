import type { Metadata } from "next";
import { StatusView } from "@/components/shell/StatusView";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Link Expired",
  description: "This short link has expired. Create a new permanent short URL with XURL.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ExpiredPage() {
  return (
    <StatusView
      variant="expired"
      code="410"
      title="This link has expired"
      description="The short URL you followed is no longer active. Create a new permanent link with XURL in seconds."
      primaryAction={{ href: "/app", label: "Create New Link" }}
      secondaryAction={{ href: "/", label: "Back Home" }}
      quickLinks={[
        { href: "/dashboard", label: "Dashboard" },
        { href: "/pricing", label: "Pricing" },
      ]}
    />
  );
}
