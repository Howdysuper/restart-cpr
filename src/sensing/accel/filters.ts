/**
 * filters.ts
 * Purpose: small, explainable digital filters used by the accelerometer pipeline.
 * Inputs: one number at a time (streaming). Outputs: the filtered number.
 * Serves: F1 (phone practice). Playbook §18.1 steps 2 and 4.
 *
 * Why hand-written: judges may point at any line. Every coefficient below comes from a
 * formula you can derive on a whiteboard (the "RBJ Audio EQ Cookbook" biquad formulas),
 * not from a black-box library.
 */

/** Butterworth quality factor: 1/√2 gives the flattest possible pass-band. */
const BUTTERWORTH_Q = Math.SQRT1_2;

/**
 * Exponential moving average (first-order low-pass).
 * Why: estimates slowly changing quantities, like the direction of gravity, while
 * ignoring fast changes like individual compressions.
 */
export class EmaLowPass {
  private value: number | null = null;

  /**
   * @param cutoffHz  frequencies well above this are smoothed away
   */
  constructor(private readonly cutoffHz: number) {}

  /**
   * Feed one sample.
   * @param x   the new input value
   * @param dtS time since the previous sample, in seconds
   * @returns   the smoothed value
   */
  next(x: number, dtS: number): number {
    if (this.value === null) {
      // First sample: start at the input instead of zero, so there is no slow ramp-up.
      this.value = x;
      return x;
    }
    // α = 1 − e^(−2π·fc·dt): the exact discrete equivalent of an RC low-pass filter.
    const alpha = 1 - Math.exp(-2 * Math.PI * this.cutoffHz * dtS);
    this.value += alpha * (x - this.value);
    return this.value;
  }

  /** Forget history (used when a new session starts). */
  reset(): void {
    this.value = null;
  }
}

/** The five numbers that define a biquad, normalised so a0 = 1. */
interface BiquadCoefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/**
 * Compute 2nd-order Butterworth coefficients (RBJ cookbook).
 * @param kind      'lowpass' keeps slow motion, 'highpass' keeps fast motion
 * @param cutoffHz  the -3 dB frequency
 * @param sampleHz  how many samples per second the filter will see
 */
export function butterworthCoefficients(
  kind: 'lowpass' | 'highpass',
  cutoffHz: number,
  sampleHz: number,
): BiquadCoefficients {
  const w0 = (2 * Math.PI * cutoffHz) / sampleHz;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * BUTTERWORTH_Q);
  const a0 = 1 + alpha;
  const b1 = kind === 'lowpass' ? 1 - cosW0 : -(1 + cosW0);
  const b0 = kind === 'lowpass' ? (1 - cosW0) / 2 : (1 + cosW0) / 2;
  return { b0: b0 / a0, b1: b1 / a0, b2: b0 / a0, a1: (-2 * cosW0) / a0, a2: (1 - alpha) / a0 };
}

/**
 * One second-order IIR filter section ("biquad"), Direct Form I.
 * y[n] = b0·x[n] + b1·x[n−1] + b2·x[n−2] − a1·y[n−1] − a2·y[n−2]
 */
export class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(private readonly c: BiquadCoefficients) {}

  /** Feed one sample, get one filtered sample back. */
  next(x: number): number {
    const { b0, b1, b2, a1, a2 } = this.c;
    const y = b0 * x + b1 * this.x1 + b2 * this.x2 - a1 * this.y1 - a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  /** Clear the filter's memory. */
  reset(): void {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
  }
}

/**
 * Band-pass = high-pass then low-pass (two cascaded Butterworth biquads).
 * Why 0.5-5 Hz: CPR at 100-120 per minute is about 1.7-2 Hz. Below 0.5 Hz is slow drift
 * and tilt; above 5 Hz is hand tremor and sensor noise.
 */
export class BandPass {
  private readonly high: Biquad;
  private readonly low: Biquad;

  /**
   * @param lowHz   lower edge (high-pass cut-off)
   * @param highHz  upper edge (low-pass cut-off)
   * @param sampleHz expected sample rate
   */
  constructor(lowHz: number, highHz: number, sampleHz: number) {
    this.high = new Biquad(butterworthCoefficients('highpass', lowHz, sampleHz));
    this.low = new Biquad(butterworthCoefficients('lowpass', highHz, sampleHz));
  }

  /** Feed one sample, get one band-passed sample back. */
  next(x: number): number {
    return this.low.next(this.high.next(x));
  }

  /** Clear both sections. */
  reset(): void {
    this.high.reset();
    this.low.reset();
  }
}

/**
 * Leaky integrator: like a normal running sum, but it slowly "forgets" the past.
 * Why: plain integration of noisy acceleration drifts away forever. The leak pulls the
 * result back towards zero with time constant τ, which is fine for *finding*
 * compressions (we never measure depth with this; see depthEstimator.ts).
 */
export class LeakyIntegrator {
  private value = 0;

  /** @param timeConstantS how many seconds the integrator "remembers" */
  constructor(private readonly timeConstantS: number) {}

  /** Add x·dt and apply the leak. Returns the new running value. */
  next(x: number, dtS: number): number {
    const keep = Math.exp(-dtS / this.timeConstantS);
    this.value = this.value * keep + x * dtS;
    return this.value;
  }

  /** Back to zero. */
  reset(): void {
    this.value = 0;
  }
}
