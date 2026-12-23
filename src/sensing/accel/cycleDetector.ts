/**
 * cycleDetector.ts
 * Purpose: split a continuous stream into individual compressions.
 * Input: a rough displacement signal (metres, positive = toward the floor), one value per
 * sample. Output: the sample index of each "top" (hands at rest) once it is confirmed.
 * Serves: F1. Playbook §18.1 step 5.
 *
 * Plain language: a compression goes down to a bottom, then back up to a top. We wait
 * until the signal has turned around by a clear margin (the "prominence") before we
 * believe a bottom or top happened, so sensor wiggles are not counted as pushes.
 */

/** Smallest allowed time between two compressions: 250 ms = at most 240 per minute. */
export const MIN_CYCLE_MS = 250;
/**
 * How far the rough signal must turn around before we accept a bottom/top, in metres.
 * The playbook suggests ~1 cm on true depth; the rough (band-passed, leaky) signal is
 * attenuated to roughly 70% of true depth, so 0.6 cm here ≈ 0.85 cm of real motion.
 */
export const MIN_PROMINENCE_M = 0.006;

/** What the detector is currently looking for. */
type Phase = 'seekingBottom' | 'seekingTop';

/** A confirmed turning point. */
export interface TurningPoint {
  /** Sample index where it happened. */
  index: number;
  /** Timestamp (ms) of that sample. */
  t: number;
}

/**
 * Streaming hysteresis peak detector.
 * Call `push` once per sample; it returns a TurningPoint whenever a new TOP is confirmed.
 */
export class CycleDetector {
  private phase: Phase = 'seekingBottom';
  private extremeValue = 0;
  private extremeIndex = 0;
  private extremeT = 0;
  private lastBottomT = -Infinity;
  private lastTopT = -Infinity;
  private started = false;

  /**
   * @param x      rough displacement, metres, positive = toward the floor
   * @param index  this sample's index in the session
   * @param t      this sample's timestamp in ms
   * @returns      the confirmed top (start of the next cycle), or null
   */
  push(x: number, index: number, t: number): TurningPoint | null {
    if (!this.started) {
      this.started = true;
      this.setExtreme(x, index, t);
      return null;
    }
    if (this.phase === 'seekingBottom') {
      // Going down: remember the deepest point seen so far.
      if (x > this.extremeValue) this.setExtreme(x, index, t);
      const turnedUp = this.extremeValue - x > MIN_PROMINENCE_M;
      if (turnedUp && this.extremeT - this.lastBottomT >= MIN_CYCLE_MS) {
        this.lastBottomT = this.extremeT;
        this.phase = 'seekingTop';
        this.setExtreme(x, index, t);
      }
      return null;
    }
    // Going up: remember the highest point (smallest x) seen so far.
    if (x < this.extremeValue) this.setExtreme(x, index, t);
    const turnedDown = x - this.extremeValue > MIN_PROMINENCE_M;
    if (turnedDown && this.extremeT - this.lastTopT >= MIN_CYCLE_MS) {
      const top: TurningPoint = { index: this.extremeIndex, t: this.extremeT };
      this.lastTopT = this.extremeT;
      this.phase = 'seekingBottom';
      this.setExtreme(x, index, t);
      return top;
    }
    return null;
  }

  /** Start over (new session). */
  reset(): void {
    this.phase = 'seekingBottom';
    this.started = false;
    this.lastBottomT = -Infinity;
    this.lastTopT = -Infinity;
  }

  private setExtreme(x: number, index: number, t: number): void {
    this.extremeValue = x;
    this.extremeIndex = index;
    this.extremeT = t;
  }
}
