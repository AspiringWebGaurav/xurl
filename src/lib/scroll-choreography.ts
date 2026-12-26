"use client";

export type ScrollMotionMode = "ascend" | "transit";
export type ScrollMotionPhase = "cruising" | "arrived";

export interface AscendProgressDetail {
  active: boolean;
  progress: number;
  mode?: ScrollMotionMode;
  label?: string;
  phase?: ScrollMotionPhase;
  blurPx?: number;
}

export interface NavTransitDetail {
  active: boolean;
  targetId: string | null;
  hideNav?: boolean;
}

export interface ScrollRequestDetail {
  targetId?: string | null;
  targetSelector?: string | null;
  targetTop?: number;
  offsetPx?: number;
  mode?: ScrollMotionMode;
  label?: string;
  plan?: string | null;
  hideNav?: boolean;
  hideNavOnArrive?: boolean;
  showAscendUi?: boolean;
}

export const XURL_ASCEND_PROGRESS_EVENT = "xurl:ascend-progress";
export const XURL_NAV_TRANSIT_EVENT = "xurl:nav-transit";
export const XURL_SCROLL_REQUEST_EVENT = "xurl:scroll-request";

export function trainStationEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const launch = t < 0.16 ? 2 * t * t : 1;
  const brake = 1 - Math.pow(1 - t, 4.15);
  const blend = Math.min(1, Math.max(0, (t - 0.08) / 0.22));
  const smoothBlend = blend * blend * (3 - 2 * blend);
  return launch * (1 - smoothBlend) + brake * smoothBlend;
}

export function getTransitProfile(delta: number) {
  if (typeof window === "undefined") {
    return { maxBlur: 12, durationSec: 1.4, navGap: 14 };
  }
  const vw = window.innerWidth;
  const isMobile = vw <= 640;
  const isTablet = vw > 640 && vw <= 1024;
  const isLowPower =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency <= 4;

  const maxBlur = isMobile ? (isLowPower ? 4.5 : 6) : isTablet ? 9 : 12;
  const durationSec = isMobile
    ? Math.min(2.0, Math.max(1.05, delta / 3200))
    : isTablet
      ? Math.min(2.4, Math.max(1.25, delta / 2900))
      : Math.min(2.8, Math.max(1.4, delta / 2600));

  return {
    maxBlur,
    durationSec,
    navGap: isMobile ? 8 : 14,
  };
}

export function computeWindowClearBlur(t: number, maxBlur: number): number {
  if (t <= 0 || t >= 0.96) return 0;
  if (t < 0.14) {
    const u = t / 0.14;
    return maxBlur * (u * u * (3 - 2 * u));
  }
  if (t <= 0.44) return maxBlur;
  const u = (t - 0.44) / (0.96 - 0.44);
  return maxBlur * Math.pow(1 - u, 1.85);
}

export function emitAscendProgress(detail: AscendProgressDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(XURL_ASCEND_PROGRESS_EVENT, { detail }));
}

export function emitNavTransit(detail: NavTransitDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(XURL_NAV_TRANSIT_EVENT, { detail }));
}

export function requestProgrammaticScroll(detail: ScrollRequestDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(XURL_SCROLL_REQUEST_EVENT, { detail }));
}
