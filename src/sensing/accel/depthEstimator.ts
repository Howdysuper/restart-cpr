/**
 * depthEstimator.ts
 * Purpose: measure how deep ONE compression was, from the acceleration samples of that
 * compression alone. This is the heart of ReStart.
 * Input: vertical linear acceleration samples (m/s²) covering one cycle (top → top).
 * Output: depth in cm, plus the "duty cycle" used for the release estimate.
 * Serves: F1, F2. Playbook §18.1 steps 6 and 7. Tested in tests/unit/depthEstimator.test.ts.
 *
 * PLAIN-LANGUAGE VERSION (memorise this):
 * The phone feels acceleration. Integrate acceleration once → speed; integrate again →
 * distance. Integration slowly drifts because sensors are noisy and slightly biased. But
 * CPR has a trick: at the top of every compression the hands are briefly still. So we chop
 * the signal into single compressions and, inside each one, force the speed to start and
 * end at zero and the position to return to where it started. That cancels the drift and
 * leaves an accurate depth for every push.
 */
import { DUTY_CYCLE_TOLERANCE, IDEAL_DUTY_CYCLE } from '../../science/ahaTargets';

const METRES_TO_CM = 100;

/**
 * Integrate with the trapezoid rule: area under each pair of samples = average × width.
 * @param y    the values to integrate
 * @param dtS  the sample interval in seconds
 * @returns    the running integral, same length as `y`, starting at 0
 */
export function trapezoidIntegrate(y: readonly number[], dtS: number): number[] {
  const out = new Array<number>(y.length).fill(0);
  for (let i = 1; i < y.length; i++) {
    out[i] = (out[i - 1] ?? 0) + 0.5 * ((y[i] ?? 0) + (y[i - 1] ?? 0)) * dtS;
  }
  return out;
}

/**
 * Subtract the straight line that joins the first and last value, so the series starts
 * and ends at the same level. Why: velocity must be zero at both ends of a compression
 * (the hands are still at the top), and position must return to where it started.
 * Any slope left over is drift caused by sensor bias, so removing it removes the drift.
 */
export function removeLinearTrend(y: number[]): number[] {
  const n = y.length;
  if (n < 2) return y.slice();
  const first = y[0] ?? 0;
  const slope = ((y[n - 1] ?? 0) - first) / (n - 1);
  return y.map((value, i) => value - first - slope * i);
}

/** Result of analysing one compression cycle. */
export interface CycleMeasurement {
  /** Peak-to-peak displacement, cm. */
  depthCm: number;
  /** Fraction of the cycle spent pushing down (0..1). */
  dutyCycle: number;
}

/**
 * Estimate the depth of ONE compression cycle (playbook reference implementation).
 * Why: double integration drifts; CPR cycles start and end at rest, so we remove a
 * linear trend from velocity and position inside each cycle.
 * @param aV   vertical linear acceleration samples (m/s²), one cycle, positive = down
 * @param dtS  sample interval (s)
 * @returns    peak-to-peak displacement in centimetres
 * @example cycleDepthCm(samplesOfOnePush, 1 / 60) // → 5.4
 */
export function cycleDepthCm(aV: readonly number[], dtS: number): number {
  return measureCycle(aV, dtS).depthCm;
}

/**
 * Depth plus duty cycle for one compression.
 * @param aV   vertical acceleration for one cycle (m/s², positive = down)
 * @param dtS  sample interval (s)
 */
export function measureCycle(aV: readonly number[], dtS: number): CycleMeasurement {
  if (aV.length < 4) return { depthCm: 0, dutyCycle: IDEAL_DUTY_CYCLE };
  const velocity = removeLinearTrend(trapezoidIntegrate(aV, dtS)); // v(start)=v(end)=0
  const position = removeLinearTrend(trapezoidIntegrate(velocity, dtS)); // x(start)=x(end)
  let maxIdx = 0;
  let minIdx = 0;
  position.forEach((x, i) => {
    if (x > (position[maxIdx] ?? 0)) maxIdx = i; // bottom: furthest toward the floor
    if (x < (position[minIdx] ?? 0)) minIdx = i; // top: hands highest
  });
  const span = position.length - 1;
  // Why modulo: the window is one full period but may not start exactly at the top, so
  // "top → bottom" can wrap around the end of the window. Over one full period the
  // detrended shape is still exact; only the starting point is shifted.
  const downSamples = (((maxIdx - minIdx) % span) + span) % span;
  const depthM = (position[maxIdx] ?? 0) - (position[minIdx] ?? 0);
  return { depthCm: depthM * METRES_TO_CM, dutyCycle: downSamples / span };
}

/**
 * Turn a duty cycle into a 0..1 release-quality estimate (playbook §18.1 step 7).
 * releaseQ = clamp(1 − |duty − 0.5| / 0.25, 0, 1).
 * Honest limitation: one accelerometer cannot fully detect leaning, so this is labelled
 * an estimate in the UI and never fails a test on its own.
 */
export function releaseQuality(dutyCycle: number): number {
  const q = 1 - Math.abs(dutyCycle - IDEAL_DUTY_CYCLE) / DUTY_CYCLE_TOLERANCE;
  return Math.min(1, Math.max(0, q));
}
