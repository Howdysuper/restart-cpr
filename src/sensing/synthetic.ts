/**
 * synthetic.ts
 * Purpose: generate accelerometer signals for a compression of known depth and rate.
 * Used by the unit tests (ground truth) and by Demo mode, which lets someone without a
 * phone (for example a judge reading the repo on a laptop) see the full pipeline work.
 * Serves: F1 tests, E2E tests, Demo mode.
 *
 * Model: displacement x(t) = (D/2)·(1 − cos(2π·f·t)), positive toward the floor.
 * That is 0 at the top (hands still) and D at the bottom. Differentiating twice gives
 * the vertical acceleration a(t) = (D/2)·(2πf)²·cos(2πft).
 */
import { STANDARD_GRAVITY_MS2 } from './accel/gravity';
import type { MotionSample } from './types';

const CM_TO_M = 0.01;
const MS_PER_S = 1000;
const SECONDS_PER_MINUTE = 60;

/**
 * Deterministic Gaussian random numbers (so tests are repeatable).
 * Uses a small linear-congruential generator + the Box-Muller transform.
 * @param seed any integer
 */
export function seededGaussian(seed: number): () => number {
  let state = seed >>> 0 || 1;
  const uniform = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state + 1) / 4294967297;
  };
  return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
}

/** Options describing one synthetic practice segment. */
export interface SyntheticOptions {
  depthCm: number;
  rateCpm: number;
  sampleHz: number;
  durationS: number;
  /** Gaussian noise standard deviation, m/s². */
  noiseSigma?: number;
  /** Constant sensor bias added to every vertical reading, m/s². */
  bias?: number;
  /** Fraction of each cycle spent pushing down (0.5 = equal push/release). */
  dutyCycle?: number;
  seed?: number;
  /** Start time in ms. */
  startMs?: number;
}

/**
 * Vertical acceleration (positive toward the floor) of an ideal compression at time t.
 * With an uneven duty cycle the push and release halves are stretched separately.
 */
export function syntheticVerticalAccel(
  tS: number,
  depthCm: number,
  rateCpm: number,
  dutyCycle = 0.5,
): number {
  const periodS = SECONDS_PER_MINUTE / rateCpm;
  const halfDepthM = (depthCm * CM_TO_M) / 2;
  const phaseS = tS % periodS;
  const downS = periodS * dutyCycle;
  // Each half is half a cosine wave of its own length: x = (D/2)(1 − cos(π·phase/len)).
  if (phaseS < downS) {
    const w = Math.PI / downS;
    return halfDepthM * w * w * Math.cos(w * phaseS);
  }
  const upS = periodS - downS;
  const w = Math.PI / upS;
  return -halfDepthM * w * w * Math.cos(w * (phaseS - downS));
}

/**
 * A stream of MotionSamples for a phone lying flat (screen up) under the hands.
 * accelerationIncludingGravity reads +9.81 "up" at rest, minus the downward push.
 */
export function syntheticSamples(o: SyntheticOptions): MotionSample[] {
  const gauss = seededGaussian(o.seed ?? 7);
  const n = Math.round(o.durationS * o.sampleHz);
  const out: MotionSample[] = [];
  for (let i = 0; i < n; i++) {
    const tS = i / o.sampleHz;
    const aDown =
      syntheticVerticalAccel(tS, o.depthCm, o.rateCpm, o.dutyCycle ?? 0.5) +
      (o.bias ?? 0) +
      (o.noiseSigma ?? 0) * gauss();
    out.push({
      t: (o.startMs ?? 0) + tS * MS_PER_S,
      ax: NaN,
      ay: NaN,
      az: NaN,
      gx: 0,
      gy: 0,
      gz: STANDARD_GRAVITY_MS2 - aDown,
    });
  }
  return out;
}
