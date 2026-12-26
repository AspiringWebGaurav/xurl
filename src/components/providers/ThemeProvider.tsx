"use client";

import * as React from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "light" | "dark" | "auto";
export type ResolvedTheme = "light" | "dark";
export interface ThemeOrigin {
  x: number;
  y: number;
}
export type ThemeTrigger = React.MouseEvent<HTMLElement> | ThemeOrigin;

const STORAGE_KEY = "xurl-theme";
const TRANSITION_DURATION_MS = 560;
const FALLBACK_DURATION_MS = 440;

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (mode: ThemeMode, trigger?: ThemeTrigger, onBeforeApply?: () => void) => void;
  toggleTheme: (trigger?: ThemeTrigger) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDom(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-scheme", "dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-scheme", "light");
    root.style.colorScheme = "light";
  }
}

function resolveOrigin(trigger?: ThemeTrigger): ThemeOrigin {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  if (!trigger) {
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }
  if ("currentTarget" in trigger && trigger.currentTarget instanceof HTMLElement) {
    const rect = trigger.currentTarget.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
    return { x: trigger.clientX, y: trigger.clientY };
  }
  if ("x" in trigger && "y" in trigger) {
    return { x: trigger.x, y: trigger.y };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

function spawnThemeRipple(x: number, y: number, radius: number, target: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const ring = document.createElement("span");
  ring.className = "xurl-theme-ripple";
  ring.setAttribute("data-target", target);
  ring.setAttribute("aria-hidden", "true");
  const size = Math.ceil(radius * 2);
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = `${size}px`;
  ring.style.height = `${size}px`;
  document.body.appendChild(ring);
  window.setTimeout(() => {
    ring.remove();
  }, TRANSITION_DURATION_MS + 80);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeMode>("light");
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>("light");

  // Hydrate preference from localStorage on mount; default locked to light mode.
  React.useEffect(() => {
    let saved: ThemeMode = "light";
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "light" || raw === "dark" || raw === "auto") {
        saved = raw;
      }
    } catch {
      // Ignore storage access errors
    }
    const nextResolved = saved === "dark" ? "dark" : "light";
    applyThemeToDom(nextResolved);
    queueMicrotask(() => {
      setThemeState(saved === "dark" ? "dark" : "light");
      setResolvedTheme(nextResolved);
    });
  }, []);

  // Listen to OS preference changes when mode === "auto"
  React.useEffect(() => {
    if (theme !== "auto") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = mq.matches ? "dark" : "light";
      setResolvedTheme(next);
      applyThemeToDom(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const fallbackTimerRef = React.useRef<number | null>(null);
  const transitioningRef = React.useRef(false);

  const commitTheme = React.useCallback(
    (mode: ThemeMode, nextResolved: ResolvedTheme, onBeforeApply?: () => void) => {
      onBeforeApply?.();
      setThemeState(mode);
      setResolvedTheme(nextResolved);
      applyThemeToDom(nextResolved);
      try {
        window.localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // Ignore storage access errors
      }
      window.dispatchEvent(
        new CustomEvent("xurl-theme-change", {
          detail: { theme: mode, resolvedTheme: nextResolved },
        })
      );
    },
    []
  );

  const setTheme = React.useCallback(
    (mode: ThemeMode, trigger?: ThemeTrigger, onBeforeApply?: () => void) => {
      const nextResolved = mode === "auto" ? getSystemTheme() : mode;
      const isChanging = nextResolved !== resolvedTheme;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!isChanging || prefersReduced || typeof document === "undefined") {
        commitTheme(mode, nextResolved, onBeforeApply);
        return;
      }

      const { x, y } = resolveOrigin(trigger);
      const maxX = Math.max(x, window.innerWidth - x);
      const maxY = Math.max(y, window.innerHeight - y);
      const endRadius = Math.hypot(maxX, maxY);

      if (typeof document.startViewTransition === "function" && !transitioningRef.current) {
        transitioningRef.current = true;
        const root = document.documentElement;
        root.classList.add("xurl-vt-active");

        spawnThemeRipple(x, y, endRadius, nextResolved);

        const transition = document.startViewTransition(() => {
          flushSync(() => {
            commitTheme(mode, nextResolved, onBeforeApply);
          });
        });

        transition.ready
          .then(() => {
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: TRANSITION_DURATION_MS,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          })
          .catch(() => {
            // If transition was interrupted, state is already committed.
          });

        transition.finished
          .catch(() => {})
          .finally(() => {
            root.classList.remove("xurl-vt-active");
            transitioningRef.current = false;
          });
        return;
      }

      // Smooth CSS fallback for older browsers or rapid toggles
      const root = document.documentElement;
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      root.classList.add("xurl-theme-animating");
      spawnThemeRipple(x, y, endRadius, nextResolved);
      commitTheme(mode, nextResolved, onBeforeApply);
      fallbackTimerRef.current = window.setTimeout(() => {
        root.classList.remove("xurl-theme-animating");
        fallbackTimerRef.current = null;
      }, FALLBACK_DURATION_MS);
    },
    [commitTheme, resolvedTheme]
  );

  const toggleTheme = React.useCallback(
    (trigger?: ThemeTrigger) => {
      setTheme(resolvedTheme === "dark" ? "light" : "dark", trigger);
    },
    [resolvedTheme, setTheme]
  );

  React.useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "light",
      resolvedTheme: "light",
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}
