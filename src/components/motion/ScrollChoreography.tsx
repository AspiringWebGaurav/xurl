"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  XURL_SCROLL_REQUEST_EVENT,
  computeWindowClearBlur,
  emitAscendProgress,
  emitNavTransit,
  getTransitProfile,
  trainStationEase,
  type ScrollRequestDetail,
} from "@/lib/scroll-choreography";

const STATION_LABELS: Record<string, string> = {
  top: "TOP",
  about: "ABOUT",
  services: "PLATFORM",
  work: "WORK",
  process: "HOW IT WORKS",
  quotes: "VOICES",
  pricing: "PRICING",
  faq: "FAQ",
  contact: "CONTACT",
};

export function ScrollChoreography() {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    let mounted = true;

    let navTimer: number | null = null;
    let arrivedTimer: number | null = null;
    let settledSectionEl: HTMLElement | null = null;
    let settleClassTimer: number | null = null;
    let activeRafId: number | null = null;
    let isProgrammaticScroll = false;
    let programmaticAllowImmediateInterrupt = false;
    let programmaticStartAt = 0;

    const getNavEl = () =>
      document.querySelector<HTMLElement>("[data-xurl-nav]");

    const getDefaultNavOffset = (targetId?: string | null) => {
      if (targetId === "pricing") return 18;
      const nav = getNavEl();
      if (nav) {
        const gap = window.innerWidth <= 640 ? 8 : 14;
        return Math.max(0, nav.getBoundingClientRect().bottom + gap);
      }
      return window.innerWidth >= 1024 ? 88 : 72;
    };

    const clearStationSettle = () => {
      if (settleClassTimer !== null) {
        window.clearTimeout(settleClassTimer);
        settleClassTimer = null;
      }
      if (settledSectionEl) {
        settledSectionEl.classList.remove("is-station-arrived");
        settledSectionEl = null;
      }
    };

    const cancelProgrammaticScroll = () => {
      if (navTimer !== null) {
        window.clearTimeout(navTimer);
        navTimer = null;
      }
      if (arrivedTimer !== null) {
        window.clearTimeout(arrivedTimer);
        arrivedTimer = null;
      }
      if (activeRafId !== null) {
        cancelAnimationFrame(activeRafId);
        activeRafId = null;
      }
      clearStationSettle();
      if (isProgrammaticScroll) {
        isProgrammaticScroll = false;
        programmaticAllowImmediateInterrupt = false;
        lenisRef.current?.scrollTo(window.scrollY, { immediate: true, force: true });
        lenisRef.current?.start();
      }
      emitNavTransit({ active: false, targetId: null });
      emitAscendProgress({ active: false, progress: 0, blurPx: 0 });
    };

    const onWheelInterrupt = (event: WheelEvent) => {
      if (!isProgrammaticScroll) return;
      if (!programmaticAllowImmediateInterrupt && performance.now() - programmaticStartAt < 250) {
        return;
      }
      if (Math.abs(event.deltaY) < 12 && Math.abs(event.deltaX) < 12) return;
      cancelProgrammaticScroll();
    };

    const onTouchInterrupt = () => {
      if (!isProgrammaticScroll) return;
      if (!programmaticAllowImmediateInterrupt && performance.now() - programmaticStartAt < 250) {
        return;
      }
      cancelProgrammaticScroll();
    };

    const runProgrammaticScroll = (detail: ScrollRequestDetail) => {
      cancelProgrammaticScroll();

      const mode = detail.mode ?? (detail.targetId || detail.targetSelector ? "transit" : "ascend");
      const isPricingTarget =
        detail.targetId === "pricing" || detail.targetSelector === "[data-pricing-anchor]";
      const targetEl = detail.targetSelector
        ? document.querySelector<HTMLElement>(detail.targetSelector) ||
          (detail.targetId
            ? document.querySelector<HTMLElement>(`[data-sec="${detail.targetId}"]`) ||
              document.getElementById(detail.targetId)
            : null)
        : isPricingTarget
          ? document.querySelector<HTMLElement>("[data-pricing-anchor]") ||
            document.querySelector<HTMLElement>('[data-sec="pricing"]') ||
            document.getElementById("pricing")
          : detail.targetId
            ? document.querySelector<HTMLElement>(`[data-sec="${detail.targetId}"]`) ||
              document.getElementById(detail.targetId)
            : null;

      const resolvedTargetId =
        detail.targetId ??
        (isPricingTarget ? "pricing" : targetEl?.dataset.sec ?? targetEl?.id ?? null);

      const hideNavOnArrive = Boolean(detail.hideNavOnArrive || resolvedTargetId === "pricing");

      const navOffset =
        typeof detail.offsetPx === "number"
          ? detail.offsetPx
          : mode === "ascend"
            ? 0
            : getDefaultNavOffset(resolvedTargetId);

      const targetTop = typeof detail.targetTop === "number" ? detail.targetTop : 0;

      const label =
        detail.label?.trim().toUpperCase() ||
        (mode === "ascend"
          ? "TOP"
          : (resolvedTargetId && STATION_LABELS[resolvedTargetId]) ||
            resolvedTargetId?.toUpperCase() ||
            "SECTION");

      const getTargetY = () => {
        if (!targetEl) return targetTop;
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        return Math.min(
          maxScroll,
          Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - navOffset)
        );
      };

      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const startY = window.scrollY;
      const initialDestinationY = getTargetY();
      const delta = Math.abs(startY - initialDestinationY);

      if (prefersReduced || delta < 2) {
        window.scrollTo({ top: initialDestinationY, behavior: "instant" as ScrollBehavior });
        lenisRef.current?.scrollTo(initialDestinationY, { immediate: true, force: true });
        ScrollTrigger.update();
        if (resolvedTargetId) {
          window.dispatchEvent(
            new CustomEvent("xurl:section-arrival", {
              detail: { section: resolvedTargetId, plan: detail.plan ?? null },
            })
          );
        }
        return;
      }

      const { maxBlur, durationSec: transitDuration } = getTransitProfile(delta);
      const durationSec =
        mode === "ascend"
          ? Math.min(2.6, Math.max(1.15, delta / 3400))
          : transitDuration;
      const easing =
        mode === "ascend"
          ? (t: number) => -(Math.cos(Math.PI * t) - 1) / 2
          : trainStationEase;

      const showAscendUi = detail.showAscendUi ?? (mode === "ascend" ? delta > 120 : delta > 80);

      isProgrammaticScroll = true;
      programmaticAllowImmediateInterrupt = !showAscendUi;
      programmaticStartAt = performance.now();

      if (showAscendUi) {
        if (mode === "transit" && resolvedTargetId) {
          emitNavTransit({
            active: true,
            targetId: resolvedTargetId,
            hideNav: hideNavOnArrive,
          });
        }
        emitAscendProgress({
          active: true,
          progress: 0,
          mode,
          label,
          phase: "cruising",
          blurPx: 0,
        });
      }

      lenisRef.current?.stop();

      const finish = () => {
        if (!mounted) return;
        if (navTimer !== null) {
          window.clearTimeout(navTimer);
          navTimer = null;
        }
        if (activeRafId !== null) {
          cancelAnimationFrame(activeRafId);
          activeRafId = null;
        }
        isProgrammaticScroll = false;
        programmaticAllowImmediateInterrupt = false;

        const anchorToTarget = () => {
          ScrollTrigger.update();
          const settledY = getTargetY();
          window.scrollTo({ top: settledY, behavior: "instant" as ScrollBehavior });
          lenisRef.current?.scrollTo(settledY, { immediate: true, force: true });
          ScrollTrigger.update();
        };

        anchorToTarget();
        lenisRef.current?.start();

        if (resolvedTargetId) {
          window.dispatchEvent(
            new CustomEvent("xurl:section-arrival", {
              detail: { section: resolvedTargetId, plan: detail.plan ?? null },
            })
          );
        }

        requestAnimationFrame(() => {
          if (!mounted || isProgrammaticScroll) return;
          const drift = targetEl
            ? Math.abs(targetEl.getBoundingClientRect().top - navOffset)
            : Math.abs(window.scrollY - targetTop);
          if (drift > 4) {
            anchorToTarget();
          }
        });

        if (showAscendUi && mode === "transit" && targetEl) {
          clearStationSettle();
          settledSectionEl = targetEl;
          targetEl.classList.add("is-station-arrived");
          settleClassTimer = window.setTimeout(() => {
            settleClassTimer = null;
            clearStationSettle();
          }, 520);

          emitAscendProgress({
            active: true,
            progress: 100,
            mode,
            label,
            phase: "arrived",
            blurPx: 0,
          });
          arrivedTimer = window.setTimeout(() => {
            arrivedTimer = null;
            if (!mounted || isProgrammaticScroll) return;
            emitAscendProgress({
              active: false,
              progress: 0,
              mode,
              label,
              phase: "cruising",
              blurPx: 0,
            });
            emitNavTransit({ active: false, targetId: null, hideNav: hideNavOnArrive });
          }, 900);
        } else {
          emitAscendProgress({
            active: false,
            progress: 0,
            mode,
            label,
            phase: "cruising",
            blurPx: 0,
          });
          emitNavTransit({ active: false, targetId: null, hideNav: hideNavOnArrive });
        }
      };

      const durationMs = durationSec * 1000;
      let startTime: number | null = null;
      let lastEmittedPct = -1;
      let lastEmittedBlur = -1;

      const step = (now: number) => {
        if (!isProgrammaticScroll || !mounted) return;
        if (startTime === null) startTime = now;
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = easing(progress);
        const liveDestinationY = getTargetY();
        const nextY = startY + (liveDestinationY - startY) * eased;
        window.scrollTo({ top: nextY, behavior: "instant" as ScrollBehavior });
        ScrollTrigger.update();

        if (showAscendUi) {
          const pct = Math.round(progress * 100);
          const blurPx = computeWindowClearBlur(progress, maxBlur);
          const blurStep = Math.round(blurPx * 2) / 2;
          if (pct !== lastEmittedPct || blurStep !== lastEmittedBlur) {
            lastEmittedPct = pct;
            lastEmittedBlur = blurStep;
            emitAscendProgress({
              active: true,
              progress: pct,
              mode,
              label,
              phase: "cruising",
              blurPx: blurStep,
            });
          }
        }

        if (progress < 1) {
          activeRafId = requestAnimationFrame(step);
        } else {
          finish();
        }
      };

      activeRafId = requestAnimationFrame(step);
      navTimer = window.setTimeout(finish, Math.round(durationMs) + 250);
    };

    const onScrollRequest = (event: Event) => {
      const custom = event as CustomEvent<ScrollRequestDetail>;
      if (!custom.detail) return;
      runProgrammaticScroll(custom.detail);
    };

    window.addEventListener("wheel", onWheelInterrupt, { passive: true });
    window.addEventListener("touchstart", onTouchInterrupt, { passive: true });
    window.addEventListener(XURL_SCROLL_REQUEST_EVENT, onScrollRequest);

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({
        duration: 0.95,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        syncTouch: false,
        anchors: false,
      });
      lenisRef.current = lenis;
      const tick = (time: number) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      return () => {
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
        lenisRef.current = null;
      };
    });

    return () => {
      mounted = false;
      cancelProgrammaticScroll();
      window.removeEventListener("wheel", onWheelInterrupt);
      window.removeEventListener("touchstart", onTouchInterrupt);
      window.removeEventListener(XURL_SCROLL_REQUEST_EVENT, onScrollRequest);
      mm.revert();
    };
  }, []);

  return null;
}
