/**
 * simulatedSource.ts
 * Purpose: Demo mode. Produces a realistic accelerometer stream in real time so anyone on
 * a laptop (no phone, no sensor) can watch the real pipeline, cues and report work.
 * The simulated learner follows a script: starts shallow, drifts fast, then corrects,
 * which exercises every coaching cue.
 * Input: a script of segments. Output: MotionSamples at 60 Hz via the MotionSource API.
 * Serves: Demo mode, E2E tests. Events from Demo mode are labelled source 'simulated'
 * and the UI shows a "Demo" badge so simulated results are never mistaken for real ones.
 */
import { STANDARD_GRAVITY_MS2 } from './accel/gravity';
import type { MotionSource } from './accel/motionSource';
import { seededGaussian, syntheticVerticalAccel } from './synthetic';
import type { MotionSample } from './types';

/** One stretch of simulated pushing. */
export interface DemoSegment {
  /** How long this stretch lasts, seconds. */
  durationS: number;
  depthCm: number;
  rateCpm: number;
  /** true = hands off (no compressions) for this stretch. */
  pause?: boolean;
}

/** The default demo learner: shallow → too fast → corrected → steady. */
export const DEFAULT_DEMO_SCRIPT: DemoSegment[] = [
  { durationS: 8, depthCm: 4.2, rateCpm: 108 },
  { durationS: 7, depthCm: 5.4, rateCpm: 128 },
  { durationS: 10, depthCm: 5.5, rateCpm: 112 },
  { durationS: 3, depthCm: 0, rateCpm: 110, pause: true },
  { durationS: 40, depthCm: 5.6, rateCpm: 110 },
];

/** Used only if someone passes an empty script. */
const FALLBACK_SEGMENT: DemoSegment = { durationS: 60, depthCm: 5.5, rateCpm: 110 };
const SAMPLE_HZ = 60;
const NOISE_SIGMA_MS2 = 0.12;

/** Simulated phone accelerometer driven by a timer. */
export class SimulatedMotionSource implements MotionSource {
  private timer: number | null = null;
  private readonly gauss = seededGaussian(42);
  private cycle: { startS: number; segment: DemoSegment };

  constructor(private readonly script: DemoSegment[] = DEFAULT_DEMO_SCRIPT) {
    this.cycle = { startS: 0, segment: script[0] ?? FALLBACK_SEGMENT };
  }

  start(onSample: (s: MotionSample) => void): void {
    this.stop();
    this.cycle = { startS: 0, segment: this.script[0] ?? FALLBACK_SEGMENT };
    const startT = performance.now();
    let i = 0;
    // Emit in small batches every 50 ms; each sample carries its exact virtual time.
    this.timer = window.setInterval(() => {
      const due = Math.floor(((performance.now() - startT) / 1000) * SAMPLE_HZ);
      for (; i < due; i++) onSample(this.sampleAt(i / SAMPLE_HZ, startT));
    }, 50);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * The sample at `tS` seconds after start. Must be called with increasing tS.
   * Why cycles: a real hand only changes depth or speed between pushes, at the top where
   * it is still. So the simulator picks new parameters only when a cycle ends; switching
   * mid-push would create an impossible jolt that no real phone would ever measure.
   */
  private sampleAt(tS: number, startT: number): MotionSample {
    const periodS = 60 / this.cycle.segment.rateCpm;
    if (tS >= this.cycle.startS + periodS) {
      const nextStartS = this.cycle.startS + periodS;
      this.cycle = { startS: nextStartS, segment: this.segmentAt(nextStartS).segment };
    }
    const seg = this.cycle.segment;
    const aDown =
      seg.pause === true
        ? 0
        : syntheticVerticalAccel(tS - this.cycle.startS, seg.depthCm, seg.rateCpm);
    return {
      t: startT + tS * 1000,
      ax: NaN,
      ay: NaN,
      az: NaN,
      gx: 0.05 * this.gauss(),
      gy: 0.05 * this.gauss(),
      gz: STANDARD_GRAVITY_MS2 - aDown + NOISE_SIGMA_MS2 * this.gauss(),
    };
  }

  /** Which segment is active at time tS (the last one repeats forever). */
  private segmentAt(tS: number): { segment: DemoSegment; localS: number } {
    let start = 0;
    for (const segment of this.script) {
      if (tS < start + segment.durationS) return { segment, localS: tS - start };
      start += segment.durationS;
    }
    const last = this.script[this.script.length - 1] ?? FALLBACK_SEGMENT;
    return { segment: last, localS: tS - start };
  }
}
