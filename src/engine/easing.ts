import type { EpisodeData } from '../data/episodes';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Exact CSS cubic-bezier(x1, y1, x2, y2) evaluator using Newton-Raphson + binary fallback.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = sampleDerivX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }

    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 12; i++) {
      const val = sampleX(t);
      if (Math.abs(val - x) < 1e-6) break;
      if (val < x) lo = t;
      else hi = t;
      t = 0.5 * (lo + hi);
    }
    return sampleY(t);
  };
}

export const easePortalCircle = cubicBezier(0.6, 0, 0.18, 1);
export const easeOutgoingZoom = cubicBezier(0.5, 0, 0.25, 1);

export interface PlateMetrics {
  plateX: number;
  plateY: number;
  plateW: number;
  plateH: number;
  discX: number;
  discY: number;
  discRadiusPx: number;
}

export function getPlateMetrics(W: number, H: number, ep: EpisodeData): PlateMetrics {
  const scale = Math.max(W / 16, H / 9);
  const plateW = 16 * scale;
  const plateH = 9 * scale;
  const plateX = (W - plateW) * 0.5;
  const plateY = (H - plateH) * 0.5;
  const discX = plateX + plateW * 0.5;
  const discYFrac =
    ep.discCenterY !== undefined ? ep.discCenterY : ep.horizon - ep.discRadius * (16 / 9) * 0.38;
  const discY = plateY + discYFrac * plateH;
  const discRadiusPx = ep.discRadius * plateW;

  return {
    plateX,
    plateY,
    plateW,
    plateH,
    discX,
    discY,
    discRadiusPx,
  };
}

export function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
