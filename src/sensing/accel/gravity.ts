/**
 * gravity.ts
 * Purpose: work out which way is "down" and how hard the phone is accelerating along it.
 * Input: a MotionSample. Output: vertical linear acceleration in m/s², positive = toward
 * the floor (the direction the hands push).
 * Serves: F1. Playbook §18.1 steps 2 and 3.
 *
 * Plain language: gravity barely changes, compressions change twice a second. A slow
 * low-pass filter on the raw reading therefore "sees" only gravity. Its direction tells us
 * which way is down even if the cushion tilts the phone a little.
 */
import type { MotionSample } from '../types';
import { EmaLowPass } from './filters';

/** Standard gravity, m/s². */
export const STANDARD_GRAVITY_MS2 = 9.80665;
/** Gravity filter cut-off (playbook §18.1 step 2): far below the ~1.8 Hz compression rate. */
const GRAVITY_CUTOFF_HZ = 0.3;

/** A 3-D vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Dot product of two vectors. */
export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Vector length. */
export function norm(a: Vec3): number {
  return Math.sqrt(dot(a, a));
}

/**
 * Streaming gravity estimator + vertical projection.
 * Create one per session; call `verticalAcceleration` for every sample in order.
 */
export class GravityProjector {
  private readonly fx = new EmaLowPass(GRAVITY_CUTOFF_HZ);
  private readonly fy = new EmaLowPass(GRAVITY_CUTOFF_HZ);
  private readonly fz = new EmaLowPass(GRAVITY_CUTOFF_HZ);
  private up: Vec3 = { x: 0, y: 0, z: 1 };

  /** The current unit vector pointing away from the floor (opposite to gravity). */
  get upDirection(): Vec3 {
    return this.up;
  }

  /**
   * @param s    one sample (accelerationIncludingGravity in gx/gy/gz)
   * @param dtS  seconds since the previous sample
   * @returns    vertical linear acceleration, m/s², positive = toward the floor
   */
  verticalAcceleration(s: MotionSample, dtS: number): number {
    const g: Vec3 = {
      x: this.fx.next(s.gx, dtS),
      y: this.fy.next(s.gy, dtS),
      z: this.fz.next(s.gz, dtS),
    };
    const gLen = norm(g);
    // A phone at rest reads ~9.8 m/s² "upwards". Guard against a zero vector at startup.
    if (gLen > 1) this.up = { x: g.x / gLen, y: g.y / gLen, z: g.z / gLen };

    // Why subtract 9.80665·û and not the filtered vector itself: the filter still lets a
    // little compression ripple through its *length*. The length of gravity is known
    // exactly, so we only trust the filter for the *direction*.
    const hasLinear = Number.isFinite(s.ax) && Number.isFinite(s.ay) && Number.isFinite(s.az);
    const linear: Vec3 = hasLinear
      ? { x: s.ax, y: s.ay, z: s.az }
      : {
          x: s.gx - STANDARD_GRAVITY_MS2 * this.up.x,
          y: s.gy - STANDARD_GRAVITY_MS2 * this.up.y,
          z: s.gz - STANDARD_GRAVITY_MS2 * this.up.z,
        };

    // Project onto "up" and flip the sign so that pushing toward the floor is positive.
    return -dot(linear, this.up);
  }

  /** Forget the gravity estimate. */
  reset(): void {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
    this.up = { x: 0, y: 0, z: 1 };
  }
}
