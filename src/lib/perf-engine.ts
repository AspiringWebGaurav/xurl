// Adaptive Frame-Pacing & Rendering Quality Engine
//
// Measures real-time frame pacing against the display's native refresh rate
// (60 / 90 / 120 / 144 / 165 / 240 Hz) and applies asymmetric hysteresis to
// step visual quality down quickly on sustained frame drops and recover
// smoothly once headroom returns. Zero React re-renders: writes `data-perf`
// and `data-hz` directly on the target element.

export type PerfTier = "ultra" | "balanced" | "lite";

export interface PerfSnapshot {
  tier: PerfTier;
  mode: "auto" | PerfTier;
  detectedHz: number;
  targetFrameMs: number;
  p90FrameMs: number;
  jankRatio: number;
  samples: number;
  downgrades: number;
  upgrades: number;
}

export interface PerfController {
  destroy: () => void;
  getSnapshot: () => PerfSnapshot;
  setMode: (mode: "auto" | PerfTier) => void;
}

declare global {
  interface Window {
    __ovsPerf?: {
      getSnapshot: () => PerfSnapshot;
      setTier: (mode: "auto" | PerfTier) => void;
    };
  }
}

const STANDARD_HZ = [60, 75, 90, 120, 144, 165, 240];
const TIER_ORDER: PerfTier[] = ["ultra", "balanced", "lite"];

function snapRefreshRate(hz: number): number {
  let best = 60;
  let bestDiff = Infinity;
  for (const candidate of STANDARD_HZ) {
    const diff = Math.abs(hz - candidate);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidate;
    }
  }
  return best;
}

function initialTierSeed(): PerfTier {
  if (typeof navigator === "undefined") return "ultra";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 8;
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 8;
  if (mem <= 2 || cores <= 2) return "balanced";
  return "ultra";
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

export function startPerfEngine(target: HTMLElement): PerfController {
  const CALIBRATION_FRAMES = 30;
  const WINDOW_SIZE = 45;
  const EVAL_INTERVAL_MS = 600;
  const MIN_DT_MS = 2;
  const MAX_VALID_DT_MS = 120; // reject tab-switch / wake spikes

  let mode: "auto" | PerfTier = "auto";
  let tier: PerfTier = initialTierSeed();
  let detectedHz = 60;
  let targetFrameMs = 1000 / 60;
  let calibrated = false;
  let downgrades = 0;
  let upgrades = 0;

  const calDeltas: number[] = [];
  const ring: number[] = [];
  let ringIdx = 0;

  let badWindows = 0;
  let lastTierChangeAt = performance.now();
  let lastEvalAt = performance.now();
  let lastFrameAt = 0;
  let lastUpgradeAt = 0;
  let upgradeCooldownMs = 6000;
  let lastP90 = targetFrameMs;
  let lastJankRatio = 0;
  let rafId = 0;
  let destroyed = false;

  const applyAttributes = () => {
    target.setAttribute("data-perf", tier);
    target.setAttribute("data-hz", String(detectedHz));
  };

  const stepDown = (now: number) => {
    const idx = TIER_ORDER.indexOf(tier);
    if (idx >= TIER_ORDER.length - 1) return;
    // If a recent upgrade triggered an immediate drop, back off longer next time.
    if (lastUpgradeAt > 0 && now - lastUpgradeAt < 10000) {
      upgradeCooldownMs = Math.min(30000, upgradeCooldownMs * 1.8);
    }
    tier = TIER_ORDER[idx + 1];
    downgrades++;
    lastTierChangeAt = now;
    badWindows = 0;
    ring.length = 0;
    ringIdx = 0;
    applyAttributes();
  };

  const stepUp = (now: number) => {
    const idx = TIER_ORDER.indexOf(tier);
    if (idx <= 0) return;
    tier = TIER_ORDER[idx - 1];
    upgrades++;
    lastTierChangeAt = now;
    lastUpgradeAt = now;
    badWindows = 0;
    ring.length = 0;
    ringIdx = 0;
    applyAttributes();
  };

  const evaluate = (now: number) => {
    if (ring.length < 20) return;

    const p90 = percentile(ring, 0.9);
    const jankThreshold = targetFrameMs * 1.4;
    let jankCount = 0;
    for (let i = 0; i < ring.length; i++) {
      if (ring[i] > jankThreshold) jankCount++;
    }
    const jankRatio = jankCount / ring.length;
    lastP90 = p90;
    lastJankRatio = jankRatio;

    if (mode !== "auto") return;

    const downgradeTrigger = p90 > targetFrameMs * 1.38 || jankRatio > 0.24;
    const upgradeTrigger = p90 < targetFrameMs * 1.12 && jankRatio < 0.05;

    if (downgradeTrigger) {
      badWindows++;
      if (badWindows >= 2 && now - lastTierChangeAt > 900) {
        stepDown(now);
      }
      return;
    }

    badWindows = 0;
    if (upgradeTrigger && now - lastTierChangeAt > upgradeCooldownMs) {
      stepUp(now);
    }
  };

  const tick = (now: number) => {
    if (destroyed) return;
    rafId = requestAnimationFrame(tick);

    if (lastFrameAt === 0) {
      lastFrameAt = now;
      return;
    }

    const dt = now - lastFrameAt;
    lastFrameAt = now;

    if (dt < MIN_DT_MS || dt > MAX_VALID_DT_MS) return;

    if (!calibrated) {
      calDeltas.push(dt);
      if (calDeltas.length >= CALIBRATION_FRAMES) {
        // Use lower quartile to avoid early startup jitter pulling Hz down.
        const q25 = percentile(calDeltas, 0.25);
        if (q25 > 0) {
          detectedHz = snapRefreshRate(1000 / q25);
          targetFrameMs = 1000 / detectedHz;
        }
        calibrated = true;
        lastTierChangeAt = now;
        lastEvalAt = now;
        applyAttributes();
      }
      return;
    }

    if (ring.length < WINDOW_SIZE) {
      ring.push(dt);
    } else {
      ring[ringIdx] = dt;
      ringIdx = (ringIdx + 1) % WINDOW_SIZE;
    }

    if (now - lastEvalAt >= EVAL_INTERVAL_MS) {
      lastEvalAt = now;
      evaluate(now);
    }
  };

  const startLoop = () => {
    if (destroyed || rafId !== 0 || document.hidden) return;
    lastFrameAt = 0;
    rafId = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameAt = 0;
  };

  const onVisibility = () => {
    if (document.hidden) {
      stopLoop();
    } else {
      ring.length = 0;
      ringIdx = 0;
      badWindows = 0;
      startLoop();
    }
  };

  const getSnapshot = (): PerfSnapshot => ({
    tier,
    mode,
    detectedHz,
    targetFrameMs: Math.round(targetFrameMs * 100) / 100,
    p90FrameMs: Math.round(lastP90 * 100) / 100,
    jankRatio: Math.round(lastJankRatio * 1000) / 1000,
    samples: ring.length,
    downgrades,
    upgrades,
  });

  const setMode = (nextMode: "auto" | PerfTier) => {
    mode = nextMode;
    badWindows = 0;
    if (nextMode !== "auto") {
      tier = nextMode;
      applyAttributes();
    }
    lastTierChangeAt = performance.now();
  };

  applyAttributes();
  document.addEventListener("visibilitychange", onVisibility);
  window.__ovsPerf = { getSnapshot, setTier: setMode };
  startLoop();

  return {
    destroy: () => {
      destroyed = true;
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibility);
      if (window.__ovsPerf?.getSnapshot === getSnapshot) {
        delete window.__ovsPerf;
      }
      target.removeAttribute("data-perf");
      target.removeAttribute("data-hz");
    },
    getSnapshot,
    setMode,
  };
}
