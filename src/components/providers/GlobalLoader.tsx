"use client";

import * as React from "react";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandLoader } from "@/components/ui/BrandLoader";

const INITIAL_MIN_MS = 650;
const NAV_MIN_MS = 220;
const FADE_OUT_MS = 260;
const SAFETY_TIMEOUT_MS = 6000;

/**
 * Watches client-side route transitions via pathname + searchParams.
 * Fires `onRouteChanged` strictly when the URL actually changes so state
 * toggles in the parent can never prematurely dismiss the loader.
 */
function NavigationObserver({
  onRouteChanged,
}: {
  onRouteChanged: (routeKey: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const routeKey = `${pathname}?${searchKey}`;
  const prevRouteRef = React.useRef<string>(routeKey);
  const callbackRef = React.useRef(onRouteChanged);

  React.useEffect(() => {
    callbackRef.current = onRouteChanged;
  }, [onRouteChanged]);

  React.useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    callbackRef.current(routeKey);
  }, [routeKey]);

  return null;
}

/**
 * Global XURL loader overlay (single source of truth).
 * - Renders immediately in SSR HTML so hard refreshes show the centered leaf bloom.
 * - Intercepts internal link clicks so route transitions animate smoothly once.
 * - Uses refs for active state so NavigationObserver never misfires on old pathnames.
 * - Uses GPU-only opacity + transform transitions and honors prefers-reduced-motion.
 */
export function GlobalLoader() {
  const [visible, setVisible] = React.useState(true);
  const [fading, setFading] = React.useState(false);

  const visibleRef = React.useRef(true);
  const shownAtRef = React.useRef<number>(0);
  const originRouteRef = React.useRef<string | null>(null);
  const fadeTimerRef = React.useRef<number | null>(null);
  const hideTimerRef = React.useRef<number | null>(null);
  const safetyTimerRef = React.useRef<number | null>(null);

  const clearTimers = React.useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const beginFadeOut = React.useCallback(
    (minDurationMs: number) => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      const elapsed = Date.now() - shownAtRef.current;
      const waitMs = Math.max(0, minDurationMs - elapsed);

      fadeTimerRef.current = window.setTimeout(() => {
        fadeTimerRef.current = null;
        setFading(true);
        hideTimerRef.current = window.setTimeout(() => {
          hideTimerRef.current = null;
          visibleRef.current = false;
          originRouteRef.current = null;
          setVisible(false);
          setFading(false);
          clearTimers();
        }, FADE_OUT_MS);
      }, waitMs);
    },
    [clearTimers]
  );

  const showLoader = React.useCallback(
    (originRoute: string) => {
      clearTimers();
      shownAtRef.current = Date.now();
      originRouteRef.current = originRoute;
      visibleRef.current = true;
      setFading(false);
      setVisible(true);

      safetyTimerRef.current = window.setTimeout(() => {
        beginFadeOut(0);
      }, SAFETY_TIMEOUT_MS);
    },
    [beginFadeOut, clearTimers]
  );

  // Dismiss initial hard-refresh loader cleanly once document is ready.
  React.useEffect(() => {
    shownAtRef.current = Date.now();
    const dismiss = () => beginFadeOut(INITIAL_MIN_MS);

    if (document.readyState === "complete") {
      dismiss();
    } else {
      window.addEventListener("load", dismiss, { once: true });
      safetyTimerRef.current = window.setTimeout(dismiss, 2200);
    }

    return () => {
      window.removeEventListener("load", dismiss);
      clearTimers();
    };
  }, [beginFadeOut, clearTimers]);

  // Intercept internal same-tab link clicks to show the single loader once.
  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      if (anchor.hasAttribute("download")) return;

      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      if (
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;

      const currentUrl = new URL(window.location.href);
      // Skip same-page hash jumps or clicking the exact current route.
      if (
        nextUrl.pathname === currentUrl.pathname &&
        nextUrl.search === currentUrl.search
      ) {
        return;
      }

      const currentKey = `${currentUrl.pathname}?${currentUrl.searchParams.toString()}`;
      showLoader(currentKey);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [showLoader]);

  // Stable callback: reads refs instead of React state so it never re-fires on old routes.
  const handleRouteChanged = React.useCallback(
    (nextRouteKey: string) => {
      if (!visibleRef.current) return;
      if (originRouteRef.current && nextRouteKey === originRouteRef.current) return;
      beginFadeOut(NAV_MIN_MS);
    },
    [beginFadeOut]
  );

  return (
    <>
      <Suspense fallback={null}>
        <NavigationObserver onRouteChanged={handleRouteChanged} />
      </Suspense>
      {visible ? (
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading XURL"
          style={{
            transitionDuration: `${FADE_OUT_MS}ms`,
          }}
          className={`xurl-loader-screen fixed top-0 left-0 w-screen h-[100dvh] z-[9999] grid place-items-center bg-[var(--ovs-paper)] text-[var(--ovs-accent)] transition-opacity ease-out motion-reduce:transition-none ${
            fading ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-80 h-80 rounded-full xurl-loader-halo"
          />
          <div
            style={{ transitionDuration: `${FADE_OUT_MS}ms` }}
            className={`relative transition-transform ease-out motion-reduce:transition-none ${
              fading ? "scale-105" : "scale-100"
            }`}
          >
            <BrandLoader size="xl" decorative />
          </div>
          <span className="sr-only">Loading XURL</span>
        </div>
      ) : null}
    </>
  );
}
