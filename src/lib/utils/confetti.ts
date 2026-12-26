"use client";

const DEFAULT_COLORS = [
  "#c4dc52", // XURL soft lime
  "#6f9a2a", // leaf green
  "#3d6a12", // deep accent green
  "#f59e0b", // warm amber
  "#2c6b74", // botanical teal
  "#edf1e6", // paper mist
];

export interface ConfettiOptions {
  /** Number of confetti particles. Defaults to 80 (desktop) / 52 (mobile). */
  count?: number;
  /** Animation duration in milliseconds. Defaults to 1650ms. */
  durationMs?: number;
  /** Custom palette hex strings. */
  colors?: string[];
  /** Vertical start spread as a fraction of viewport height. */
  spread?: number;
}

/**
 * Lightweight, dependency-free, DPR-aware canvas confetti burst adapted from
 * source-read-only/xurl/lib/hooks/useUrlShortener.ts. Respects
 * `prefers-reduced-motion` and cleans up its canvas automatically.
 */
export function fireConfettiBurst(options: ConfettiOptions = {}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return () => {};
    }
  } catch {
    // Ignore matchMedia errors
  }

  const isCompact = window.innerWidth < 640;
  const count = options.count ?? (isCompact ? 52 : 84);
  const durationMs = options.durationMs ?? 1700;
  const colors = options.colors ?? DEFAULT_COLORS;
  const spread = options.spread ?? 0.32;

  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.position = "fixed";
  canvas.style.inset = "0";
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "9999";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return () => {};
  }
  ctx.scale(dpr, dpr);

  const particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: -18 - Math.random() * height * spread,
    vx: (Math.random() - 0.5) * (isCompact ? 3.2 : 4.4),
    vy: 2.2 + Math.random() * 3.4,
    size: (isCompact ? 4 : 5) + Math.random() * 5.5,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.14,
  }));

  let rafId: number | null = null;
  let cleaned = false;
  const startedAt = performance.now();

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    canvas.remove();
  };

  const draw = (time: number) => {
    if (cleaned) return;
    const elapsed = time - startedAt;
    const progress = Math.min(1, elapsed / durationMs);
    const alpha = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;

    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = alpha;

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04; // subtle gravity
      p.rotation += p.vRot;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.65);
      ctx.restore();
    }

    if (elapsed < durationMs) {
      rafId = requestAnimationFrame(draw);
    } else {
      cleanup();
    }
  };

  rafId = requestAnimationFrame(draw);
  return cleanup;
}
