/**
 * accelPipeline.ts
 * Purpose: wire gravity → band-pass → rough displacement → cycle detection → precise
 * per-cycle depth together, and emit one CompressionEvent per push.
 * Input: MotionSamples in time order. Output: CompressionEvents + a live "rough depth".
 * Serves: F1. Playbook §18.1 (all steps) and Figure 2.
 */
import type { CompressionEvent, EventSource, MotionSample } from '../types';
import { BandPass, LeakyIntegrator } from './filters';
import { GravityProjector } from './gravity';
import { CycleDetector } from './cycleDetector';
import { measureCycle, releaseQuality } from './depthEstimator';

/** Band-pass edges for the detection signal (playbook §18.1 step 4). */
const DETECT_LOW_HZ = 0.5;
const DETECT_HIGH_HZ = 5;
/** Leaky-integrator memory: long enough to keep one cycle, short enough to stop drift. */
const LEAK_TIME_CONSTANT_S = 1.0;
/** Keep this much raw history so the newest cycle can always be re-integrated. */
const HISTORY_MS = 4000;
/** Sanity limits: a gap this long means the hands stopped; reject absurd depths. */
const MAX_CYCLE_MS = 1500;
const MAX_PLAUSIBLE_DEPTH_CM = 12;
const MS_PER_S = 1000;
const CM_PER_M = 100;

/** Live readout for the instant motion of the depth ring between events. */
export interface LiveReading {
  /** Rough current displacement below the last top, cm (≥ 0). */
  roughDepthCm: number;
  /** Measured sample rate, Hz. */
  sampleHz: number;
}

interface HistoryPoint {
  index: number;
  t: number;
  aV: number;
  roughM: number;
}

/**
 * Streaming accelerometer pipeline. One instance per session.
 * @example
 *   const p = new AccelPipeline((e) => console.log(e.depthCm));
 *   motionSource.onSample((s) => p.push(s));
 */
export class AccelPipeline {
  private readonly gravity = new GravityProjector();
  private bandPass: BandPass | null = null;
  private readonly velocity = new LeakyIntegrator(LEAK_TIME_CONSTANT_S);
  private readonly position = new LeakyIntegrator(LEAK_TIME_CONSTANT_S);
  private readonly detector = new CycleDetector();
  private history: HistoryPoint[] = [];
  private index = 0;
  private lastT: number | null = null;
  private lastTop: { index: number; t: number } | null = null;
  private lastTopRoughM = 0;
  private roughM = 0;
  private hzEstimate = 60;

  /**
   * @param onEvent  called once per detected compression
   * @param source   label stamped on events ('accel' for a real phone)
   */
  constructor(
    private readonly onEvent: (e: CompressionEvent) => void,
    private readonly source: EventSource = 'accel',
  ) {}

  /** Feed one sample. Samples must arrive in time order. */
  push(s: MotionSample): void {
    const dtS = this.lastT === null ? 1 / this.hzEstimate : (s.t - this.lastT) / MS_PER_S;
    this.lastT = s.t;
    if (dtS <= 0 || dtS > 0.5) return; // duplicate or stalled sample: skip safely
    // Running sample-rate estimate (smoothed), used to design the band-pass once.
    this.hzEstimate = 0.95 * this.hzEstimate + 0.05 * (1 / dtS);
    if (this.bandPass === null && this.index > 10) {
      this.bandPass = new BandPass(DETECT_LOW_HZ, DETECT_HIGH_HZ, this.hzEstimate);
    }

    const aV = this.gravity.verticalAcceleration(s, dtS);
    const filtered = this.bandPass ? this.bandPass.next(aV) : 0;
    this.roughM = this.position.next(this.velocity.next(filtered, dtS), dtS);

    const point: HistoryPoint = { index: this.index, t: s.t, aV, roughM: this.roughM };
    this.history.push(point);
    this.trimHistory(s.t);

    const top = this.detector.push(this.roughM, this.index, s.t);
    if (top) this.onTop(top);
    this.index++;
  }

  /** The current live reading for the UI. */
  live(): LiveReading {
    const roughDepthCm = Math.max(0, (this.roughM - this.lastTopRoughM) * CM_PER_M);
    return { roughDepthCm, sampleHz: this.hzEstimate };
  }

  /** Measured sample rate in Hz (warn the user below 50 Hz, playbook §18.1 step 1). */
  get sampleHz(): number {
    return this.hzEstimate;
  }

  private onTop(top: { index: number; t: number }): void {
    const previous = this.lastTop;
    this.lastTop = top;
    const topPoint = this.history.find((h) => h.index === top.index);
    this.lastTopRoughM = topPoint ? topPoint.roughM : this.roughM;
    if (!previous) return; // the first top only marks where cycle 1 starts
    const periodMs = top.t - previous.t;
    if (periodMs > MAX_CYCLE_MS) return; // hands stopped in between: not one compression

    const window = this.history.filter((h) => h.index >= previous.index && h.index <= top.index);
    if (window.length < 4) return;
    const meanDtS = periodMs / MS_PER_S / (window.length - 1);
    const { depthCm, dutyCycle } = measureCycle(
      window.map((h) => h.aV),
      meanDtS,
    );
    if (depthCm <= 0 || depthCm > MAX_PLAUSIBLE_DEPTH_CM) return;
    this.onEvent({
      t: top.t,
      depthCm,
      periodMs,
      releaseQ: releaseQuality(dutyCycle),
      source: this.source,
    });
  }

  private trimHistory(nowT: number): void {
    const oldest = nowT - HISTORY_MS;
    let drop = 0;
    while (drop < this.history.length && (this.history[drop]?.t ?? 0) < oldest) drop++;
    if (drop > 0) this.history = this.history.slice(drop);
  }
}
