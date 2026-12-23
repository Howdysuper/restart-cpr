/**
 * fuser.ts
 * Purpose: combine the phone's compression events with the laptop camera's form frames
 * into one view for the paired coach screen.
 * Serves: F4, F5. Playbook §18.3 "Merge rules" and "Sanity cross-check".
 *
 * Merge rules:
 *   depth and release → accelerometer (the only source that can measure depth)
 *   rate              → accelerometer when paired (more precise), camera otherwise
 *   form              → camera only
 * Cross-check: if accelerometer rate and camera rate disagree by > 15 cpm for 5 s, ask
 * "Is the phone under your hands?" (the most common user mistake).
 */
import { ELBOW_LOCKED_MIN_DEG, SHOULDER_OFFSET_MAX_FRACTION } from '../science/ahaTargets';
import { median } from '../session/scorer';
import type { FormSnapshot } from '../session/cueEngine';
import {
  isGoodForm,
  judgedElbowAngle,
  MIN_VISIBILITY,
  videoRateCpm,
  RATE_WINDOW_MS,
} from '../sensing/pose/formMetrics';
import type { CompressionEvent, FormFrame } from '../sensing/types';

/** Disagreement that counts as a mismatch (playbook §18.3). */
export const RATE_MISMATCH_CPM = 15;
/** How long the disagreement must last. */
export const RATE_MISMATCH_HOLD_MS = 5000;
/** Form snapshot covers the last second of frames. */
const FORM_WINDOW_MS = 1000;
const MS_PER_MINUTE = 60000;

/** The merged live picture. */
export interface FusedState {
  rateCpm: number | null;
  rateSource: 'accel' | 'camera' | null;
  cameraRateCpm: number | null;
  form: FormSnapshot | null;
  rateMismatch: boolean;
}

/** Streaming fuser for one session. */
export class Fuser {
  private frames: FormFrame[] = [];
  private mismatchSince: number | null = null;
  private goodFrames = 0;
  private judgedFrames = 0;
  private elbowLockedFrames = 0;
  private alignedFrames = 0;

  /** Add a camera frame (laptop clock). */
  addFrame(f: FormFrame): void {
    this.frames.push(f);
    const cutoff = f.t - RATE_WINDOW_MS;
    while (this.frames.length && (this.frames[0]?.t ?? 0) < cutoff) this.frames.shift();
    if (f.confidence >= MIN_VISIBILITY) {
      this.judgedFrames++;
      if (isGoodForm(f)) this.goodFrames++;
      if (judgedElbowAngle(f) >= ELBOW_LOCKED_MIN_DEG) this.elbowLockedFrames++;
      if (f.shoulderOverWristOffset <= SHOULDER_OFFSET_MAX_FRACTION) this.alignedFrames++;
    }
  }

  /**
   * Current fused state.
   * @param events  accelerometer events, already converted to laptop time
   * @param nowMs   laptop clock
   */
  state(events: readonly CompressionEvent[], nowMs: number): FusedState {
    const recentPeriods = events.slice(-5).map((e) => e.periodMs);
    const accelRate = recentPeriods.length >= 2 ? MS_PER_MINUTE / median(recentPeriods) : null;
    const cameraRate = videoRateCpm(this.frames);
    const rateCpm = accelRate ?? cameraRate;
    const rateSource = accelRate !== null ? 'accel' : cameraRate !== null ? 'camera' : null;

    const disagree =
      accelRate !== null &&
      cameraRate !== null &&
      Math.abs(accelRate - cameraRate) > RATE_MISMATCH_CPM;
    if (!disagree) this.mismatchSince = null;
    else if (this.mismatchSince === null) this.mismatchSince = nowMs;
    const rateMismatch =
      this.mismatchSince !== null && nowMs - this.mismatchSince >= RATE_MISMATCH_HOLD_MS;

    return {
      rateCpm,
      rateSource,
      cameraRateCpm: cameraRate,
      form: this.formSnapshot(nowMs),
      rateMismatch,
    };
  }

  /** Session summary for the report (fractions of judged frames). */
  summary(): { formPct: number; elbowLockPct: number; alignmentPct: number } | null {
    if (this.judgedFrames === 0) return null;
    return {
      formPct: this.goodFrames / this.judgedFrames,
      elbowLockPct: this.elbowLockedFrames / this.judgedFrames,
      alignmentPct: this.alignedFrames / this.judgedFrames,
    };
  }

  private formSnapshot(nowMs: number): FormSnapshot | null {
    const recent = this.frames.filter((f) => nowMs - f.t <= FORM_WINDOW_MS);
    if (recent.length === 0) return null;
    const visible = median(recent.map((f) => f.confidence)) >= MIN_VISIBILITY;
    const elbows = recent.map(judgedElbowAngle).filter(Number.isFinite);
    return {
      visible,
      elbowAngleDeg: elbows.length ? median(elbows) : 0,
      shoulderOffset: median(recent.map((f) => f.shoulderOverWristOffset)),
    };
  }
}
