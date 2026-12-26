"use client";

import * as React from "react";
import { Loader2, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { getTurnstileSiteKey } from "@/lib/security/turnstile-client";

const TURNSTILE_SCRIPT_ID = "cf-turnstile-api-script";
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  action?: string;
  callback?: (token: string) => void;
  "error-callback"?: (errorCode?: string) => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
  "refresh-expired"?: "auto" | "manual" | "never";
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser environment."));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      const onLoad = () => {
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error("Turnstile failed to initialize."));
      };
      const onError = () => {
        turnstileScriptPromise = null;
        reject(new Error("Could not load Cloudflare Turnstile script."));
      };
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "load",
      () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          turnstileScriptPromise = null;
          reject(new Error("Turnstile failed to initialize."));
        }
      },
      { once: true }
    );
    script.addEventListener(
      "error",
      () => {
        turnstileScriptPromise = null;
        script.remove();
        reject(new Error("Could not load Cloudflare Turnstile script."));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export interface TurnstileWidgetProps {
  action?: string;
  resetSignal?: number;
  onVerify: (token: string) => void;
  onError?: (message: string) => void;
  onExpire?: () => void;
  className?: string;
}

export function TurnstileWidget({
  action = "custom_pricing_submit",
  resetSignal = 0,
  onVerify,
  onError,
  onExpire,
  className = "",
}: TurnstileWidgetProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const widgetIdRef = React.useRef<string | null>(null);
  const callbacksRef = React.useRef({ onVerify, onError, onExpire });

  const [loadState, setLoadState] = React.useState<"loading" | "ready" | "verified" | "error">(
    "loading"
  );
  const [widgetError, setWidgetError] = React.useState<string | null>(null);
  const [isTinyViewport, setIsTinyViewport] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  React.useEffect(() => {
    callbacksRef.current = { onVerify, onError, onExpire };
  }, [onVerify, onError, onExpire]);

  React.useEffect(() => {
    const checkWidth = () => {
      const containerW = containerRef.current?.clientWidth || window.innerWidth;
      setIsTinyViewport(window.innerWidth < 430 || containerW < 304);
    };
    checkWidth();
    window.addEventListener("resize", checkWidth, { passive: true });
    return () => window.removeEventListener("resize", checkWidth);
  }, []);

  React.useEffect(() => {
    let active = true;
    const siteKey = getTurnstileSiteKey();

    if (!siteKey) {
      queueMicrotask(() => {
        if (!active) return;
        const msg = "Security verification key is missing. Please contact support.";
        setLoadState("error");
        setWidgetError(msg);
        callbacksRef.current.onError?.(msg);
      });
      return () => {
        active = false;
      };
    }

    loadTurnstileScript()
      .then((turnstile) => {
        if (!active || !containerRef.current) return;
        if (widgetIdRef.current) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null;
        }
        containerRef.current.innerHTML = "";
        setLoadState("ready");
        setWidgetError(null);

        const widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: resolvedTheme === "dark" ? "dark" : "light",
          size: isTinyViewport ? "compact" : "flexible",
          action,
          "refresh-expired": "manual",
          callback: (token: string) => {
            if (!active) return;
            setLoadState("verified");
            setWidgetError(null);
            callbacksRef.current.onVerify(token);
          },
          "error-callback": () => {
            if (!active) return;
            const msg = "Security check failed to complete. Please retry.";
            setLoadState("error");
            setWidgetError(msg);
            callbacksRef.current.onError?.(msg);
          },
          "expired-callback": () => {
            if (!active) return;
            const msg = "Security check expired. Please verify again.";
            setLoadState("error");
            setWidgetError(msg);
            callbacksRef.current.onExpire?.();
          },
          "timeout-callback": () => {
            if (!active) return;
            const msg = "Security check timed out. Please retry.";
            setLoadState("error");
            setWidgetError(msg);
            callbacksRef.current.onError?.(msg);
          },
        });
        widgetIdRef.current = widgetId;
      })
      .catch(() => {
        if (!active) return;
        const msg = "Unable to load Cloudflare security check. Check your connection and retry.";
        setLoadState("error");
        setWidgetError(msg);
        callbacksRef.current.onError?.(msg);
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [action, resolvedTheme, isTinyViewport, retryNonce]);

  // Reset widget cleanly when parent increments resetSignal (or retry script load if unmounted)
  React.useEffect(() => {
    if (resetSignal === 0) return;
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        queueMicrotask(() => {
          setLoadState("ready");
          setWidgetError(null);
        });
      } catch {
        // Fallback to full remount on reset error
        queueMicrotask(() => setRetryNonce((n) => n + 1));
      }
    } else {
      queueMicrotask(() => {
        setLoadState("loading");
        setWidgetError(null);
        setRetryNonce((n) => n + 1);
      });
    }
  }, [resetSignal]);

  return (
    <div
      className={`w-full max-w-full overflow-hidden rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/80 px-3 py-2.5 sm:px-3.5 sm:py-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ovs-ink)]">
          {loadState === "verified" ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          ) : loadState === "error" ? (
            <ShieldAlert className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
          ) : (
            <Loader2
              className={`w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0 ${
                loadState === "loading" ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
          )}
          <span>
            {loadState === "verified"
              ? "Verified · Sending proposal…"
              : loadState === "error"
                ? "Verification needed"
                : loadState === "loading"
                  ? "Loading Cloudflare check…"
                  : "Complete security check to submit"}
          </span>
        </span>
        <span className="text-[10.5px] text-[var(--ovs-ink2)] shrink-0 hidden xs:inline">
          Protected
        </span>
      </div>

      {/* Zero-CLS reserved viewport for Turnstile iframe */}
      <div className="relative w-full min-h-[68px] flex items-center justify-center overflow-hidden rounded-xl bg-[var(--ovs-card)]/60">
        {loadState === "loading" ? (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-[12px] text-[var(--ovs-ink2)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--ovs-accent)]" aria-hidden="true" />
            <span>Initializing verification…</span>
          </div>
        ) : null}
        <div
          ref={containerRef}
          className="w-full max-w-full flex items-center justify-center [&>iframe]:max-w-full"
        />
      </div>

      {widgetError ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-red-600 dark:text-red-400 leading-snug">
            {widgetError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoadState("loading");
              setWidgetError(null);
              setRetryNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
