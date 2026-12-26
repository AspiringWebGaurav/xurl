"use client";

import * as React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[XURL GlobalError]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100svh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#f4f6f0",
          color: "#10150d",
          fontFamily:
            '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <main style={{ maxWidth: 460, width: "100%" }}>
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 13,
              fontWeight: 500,
              color: "#4b5546",
            }}
          >
            XURL · System Error
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: 32,
              fontWeight: 600,
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
            }}
          >
            We hit a critical error
          </h1>
          <p
            style={{
              margin: "0 0 24px",
              fontSize: 15,
              lineHeight: 1.55,
              color: "#4b5546",
            }}
          >
            The application shell could not recover automatically. Retry
            rendering or open the home page in a new tab.
          </p>
          {error?.digest ? (
            <p
              style={{
                margin: "0 0 24px",
                padding: "10px 0",
                borderTop: "1px solid rgba(16, 21, 13, 0.12)",
                borderBottom: "1px solid rgba(16, 21, 13, 0.12)",
                fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                fontSize: 12,
                color: "#4b5546",
              }}
            >
              Reference: {error.digest}
            </p>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              onClick={reset}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 9999,
                border: "none",
                backgroundColor: "#10150d",
                color: "#f4f6f0",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 9999,
                border: "1px solid rgba(16, 21, 13, 0.12)",
                color: "#10150d",
                fontSize: 14,
                fontWeight: 500,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              Back Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
