/**
 * geometry.ts
 * Purpose: the maths behind arm form: angles between joints, distances, and smoothing.
 * Input: landmark points. Output: numbers (degrees, fractions).
 * Serves: F4. Playbook §18.2 steps 2-4. Tested in tests/unit/geometry.test.ts.
 */

/** A landmark point. z is optional so 2-D image points and 3-D world points both fit. */
export interface Point {
  x: number;
  y: number;
  z?: number;
}

const RAD_TO_DEG = 180 / Math.PI;

/** Vector from a to b. */
function sub(a: Point, b: Point): [number, number, number] {
  return [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
}

/**
 * Angle at joint B formed by A-B-C, in degrees (0-180).
 * θ = arccos( (A−B)·(C−B) / (|A−B|·|C−B|) )
 * For the elbow: A = shoulder, B = elbow, C = wrist. 180° = perfectly straight arm.
 */
export function jointAngleDeg(a: Point, b: Point, c: Point): number {
  const u = sub(a, b);
  const v = sub(c, b);
  const dotUV = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const lenU = Math.hypot(...u);
  const lenV = Math.hypot(...v);
  if (lenU === 0 || lenV === 0) return 0;
  // Clamp: rounding can push the cosine a hair outside [-1, 1], which would give NaN.
  const cos = Math.min(1, Math.max(-1, dotUV / (lenU * lenV)));
  return Math.acos(cos) * RAD_TO_DEG;
}

/** Midpoint of two points. */
export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 };
}

/** Straight-line distance between two points. */
export function distance(a: Point, b: Point): number {
  return Math.hypot(...sub(a, b));
}

/**
 * One-Euro filter (Casiez et al., CHI 2012): smooths jittery landmarks without making
 * fast motion lag. Slow movement → heavy smoothing; fast movement → light smoothing.
 */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev = 0;

  /**
   * @param minCutoffHz  smoothing when still (lower = smoother)
   * @param beta         how quickly smoothing relaxes with speed
   * @param dCutoffHz    smoothing of the speed estimate itself
   */
  constructor(
    private readonly minCutoffHz = 1.2,
    private readonly beta = 0.02,
    private readonly dCutoffHz = 1.0,
  ) {}

  /** Smooth one value taken at time tMs. */
  next(x: number, tMs: number): number {
    if (this.xPrev === null) {
      this.xPrev = x;
      this.tPrev = tMs;
      return x;
    }
    const dt = Math.max(1e-3, (tMs - this.tPrev) / 1000);
    this.tPrev = tMs;
    const dx = (x - this.xPrev) / dt;
    const dxHat = this.dxPrev + smoothingAlpha(this.dCutoffHz, dt) * (dx - this.dxPrev);
    const cutoff = this.minCutoffHz + this.beta * Math.abs(dxHat);
    const xHat = this.xPrev + smoothingAlpha(cutoff, dt) * (x - this.xPrev);
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    return xHat;
  }
}

/** Low-pass weight for a cut-off frequency and time step. */
function smoothingAlpha(cutoffHz: number, dtS: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtS);
}
