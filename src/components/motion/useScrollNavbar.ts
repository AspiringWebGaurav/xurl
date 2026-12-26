"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  XURL_NAV_TRANSIT_EVENT,
  type NavTransitDetail,
} from "@/lib/scroll-choreography";

export interface TrackedSectionItem {
  id: string;
  label: string;
}

interface UseScrollNavbarOptions {
  sections?: TrackedSectionItem[];
  defaultLabel?: string;
  isMenuOpen?: boolean;
  disableAutoHide?: boolean;
  disableTopHint?: boolean;
}

export function useScrollNavbar({
  sections = [],
  defaultLabel = "Overview",
  isMenuOpen = false,
  disableAutoHide = false,
  disableTopHint = false,
}: UseScrollNavbarOptions) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const springProgress = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });
  const activeProgress = prefersReducedMotion ? scrollYProgress : springProgress;

  const [isScrolled, setIsScrolled] = useState(false);
  const [isAutoHidden, setIsAutoHidden] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>(
    sections[0]?.id ?? ""
  );
  const [transitTargetId, setTransitTargetId] = useState<string | null>(null);
  const [showTopHint, setShowTopHint] = useState(false);

  const prevYRef = useRef(0);
  const directionAnchorYRef = useRef(0);
  const isInteractingRef = useRef(false);
  const isMenuOpenRef = useRef(isMenuOpen);
  const transitTargetIdRef = useRef<string | null>(null);
  const pctNodeRef = useRef<HTMLSpanElement | null>(null);
  const lastPctRef = useRef(-1);
  const hintHideTimerRef = useRef<number | null>(null);
  const lastHintAtRef = useRef(0);

  const setPctEl = useCallback(
    (node: HTMLSpanElement | null) => {
      pctNodeRef.current = node;
      if (node) {
        const livePct = Math.max(
          0,
          Math.min(100, Math.round((activeProgress.get() || scrollYProgress.get() || 0) * 100))
        );
        lastPctRef.current = livePct;
        node.textContent = `${livePct}%`;
      }
    },
    [activeProgress, scrollYProgress]
  );

  useEffect(() => {
    isMenuOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  useEffect(() => {
    transitTargetIdRef.current = transitTargetId;
  }, [transitTargetId]);

  useEffect(() => {
    const onTransit = (event: Event) => {
      const custom = event as CustomEvent<NavTransitDetail>;
      if (!custom.detail) return;
      if (custom.detail.active && custom.detail.targetId) {
        setTransitTargetId(custom.detail.targetId);
        setIsAutoHidden(Boolean(custom.detail.hideNav));
      } else {
        setTransitTargetId(null);
        if (custom.detail.hideNav) {
          directionAnchorYRef.current = window.scrollY;
          setIsAutoHidden(true);
        }
      }
    };
    window.addEventListener(XURL_NAV_TRANSIT_EVENT, onTransit);
    return () => window.removeEventListener(XURL_NAV_TRANSIT_EVENT, onTransit);
  }, []);

  const triggerTopHint = useCallback(
    (durationMs = 2600) => {
      if (disableTopHint) return;
      const now = Date.now();
      if (now - lastHintAtRef.current < 4200) return;
      lastHintAtRef.current = now;
      setShowTopHint(true);
      if (hintHideTimerRef.current !== null) {
        window.clearTimeout(hintHideTimerRef.current);
      }
      hintHideTimerRef.current = window.setTimeout(() => {
        hintHideTimerRef.current = null;
        setShowTopHint(false);
      }, durationMs);
    },
    [disableTopHint]
  );

  useMotionValueEvent(scrollY, "change", (latest) => {
    const nextScrolled = latest > 24;
    setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

    const prevY = prevYRef.current;
    prevYRef.current = latest;

    const nearBottom =
      typeof document !== "undefined" &&
      latest + window.innerHeight >= document.documentElement.scrollHeight - 120;

    if (
      disableAutoHide ||
      latest <= 120 ||
      nearBottom ||
      isMenuOpenRef.current ||
      isInteractingRef.current ||
      transitTargetIdRef.current !== null
    ) {
      directionAnchorYRef.current = latest;
      setIsAutoHidden(false);
    } else {
      const deltaFromAnchor = latest - directionAnchorYRef.current;
      if (deltaFromAnchor >= 12) {
        directionAnchorYRef.current = latest;
        setIsAutoHidden(true);
      } else if (deltaFromAnchor <= -8) {
        directionAnchorYRef.current = latest;
        setIsAutoHidden(false);
      } else if (
        (latest > prevY && deltaFromAnchor < 0) ||
        (latest < prevY && deltaFromAnchor > 0)
      ) {
        directionAnchorYRef.current = latest;
      }
    }

    if (disableTopHint || latest <= 220) {
      if (hintHideTimerRef.current !== null) {
        window.clearTimeout(hintHideTimerRef.current);
        hintHideTimerRef.current = null;
      }
      setShowTopHint(false);
      return;
    }

    const crossedIntoMidPage = prevY <= 260 && latest > 260;
    const scrollingUp = latest < prevY - 14 && latest > 280;
    if (crossedIntoMidPage || scrollingUp) {
      triggerTopHint(2600);
    }
  });

  useEffect(() => {
    if (isScrolled && pctNodeRef.current) {
      const livePct = Math.max(
        0,
        Math.min(100, Math.round((activeProgress.get() || scrollYProgress.get() || 0) * 100))
      );
      lastPctRef.current = livePct;
      pctNodeRef.current.textContent = `${livePct}%`;
    }
  }, [isScrolled, activeProgress, scrollYProgress]);

  useEffect(() => {
    if (!isScrolled || disableTopHint) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && window.scrollY > 280) {
        triggerTopHint(2600);
      }
    }, 8500);
    return () => window.clearInterval(interval);
  }, [isScrolled, disableTopHint, triggerTopHint]);

  useEffect(() => {
    return () => {
      if (hintHideTimerRef.current !== null) {
        window.clearTimeout(hintHideTimerRef.current);
      }
    };
  }, []);

  useMotionValueEvent(activeProgress, "change", (latest) => {
    const nextPct = Math.max(0, Math.min(100, Math.round(latest * 100)));
    const nextText = `${nextPct}%`;
    if (pctNodeRef.current && pctNodeRef.current.textContent !== nextText) {
      pctNodeRef.current.textContent = nextText;
    }
    if (nextPct === lastPctRef.current) return;
    lastPctRef.current = nextPct;
  });

  useEffect(() => {
    if (!sections.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          const id = el.dataset.sec || el.id;
          if (!id) return;
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        });
        let best = "";
        for (const section of sections) {
          if (visible.has(section.id)) best = section.id;
        }
        if (best) {
          setActiveSectionId((prev) => (prev === best ? prev : best));
        }
      },
      { rootMargin: "-28% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((section) => {
      const el =
        document.querySelector<HTMLElement>(`[data-sec="${section.id}"]`) ||
        document.getElementById(section.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);

  const resolvedSectionId = transitTargetId ?? activeSectionId;
  const activeSectionLabel = useMemo(() => {
    const match = sections.find((s) => s.id === resolvedSectionId);
    return match?.label ?? defaultLabel;
  }, [sections, resolvedSectionId, defaultLabel]);

  const onPointerEnter = useCallback(() => {
    isInteractingRef.current = true;
    setIsAutoHidden(false);
  }, []);

  const onPointerLeave = useCallback(() => {
    isInteractingRef.current = false;
  }, []);

  const onFocusCapture = useCallback(() => {
    isInteractingRef.current = true;
    setIsAutoHidden(false);
  }, []);

  const onBlurCapture = useCallback((event: React.FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      isInteractingRef.current = false;
    }
  }, []);

  return {
    activeProgress,
    prefersReducedMotion,
    isScrolled,
    isAutoHidden: !disableAutoHide && !isMenuOpen && isAutoHidden && transitTargetId === null,
    activeSectionId: resolvedSectionId,
    activeSectionLabel,
    transitTargetId,
    showTopHint,
    setPctEl,
    interactionHandlers: {
      onPointerEnter,
      onPointerLeave,
      onFocusCapture,
      onBlurCapture,
    },
  };
}
