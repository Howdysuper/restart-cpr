/**
 * formMetrics.ts
 * Purpose: turn one frame of pose landmarks into arm-form numbers, and estimate rate from
 * the wrist moving up and down. Input: MediaPipe landmarks. Output: FormFrame + rate.
 * Serves: F4, F5 (fusion cross-check). Playbook §18.2 steps 2-6.
 *
 * Camera is used for FORM and RATE only, never for depth: a 2024 MediaPipe study found
 * rate agreement was high but depth had "major inaccuracies" (ADR 003).
 */
import { ELBOW_LOCKED_MIN_DEG, SHOULDER_OFFSET_MAX_FRACTION } from '../../science/ahaTargets';
import type { FormFrame } from '../types';
import { distance, jointAngleDeg, midpoint, type Point } from './geometry';

/** MediaPipe Pose landmark indices we use (playbook §18.2 step 2). */
export const LM = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
} as const;

/** Below this landmark visibility, show "Move into view" instead of a wrong cue. */
export const MIN_VISIBILITY = 0.6;
/** A single arm is trusted for the elbow angle only when this visible. */
const ARM_VISIBILITY = 0.5;

/** A landmark as MediaPipe returns it. */
export interface Landmark extends Point {
  visibility?: number;
}

type JointName = keyof typeof LM;

/** Pull the 8 joints we use out of a landmark list, or null if any is missing. */
function pick(arr: readonly Landmark[]): Record<JointName, Landmark> | null {
  const out = {} as Record<JointName, Landmark>;
  for (const name of Object.keys(LM) as JointName[]) {
    const lm = arr[LM[name]];
    if (!lm) return null;
    out[name] = lm;
  }
  return out;
}

/**
 * Compute one FormFrame.
 * @param image  normalised image landmarks (x, y in 0..1), used for alignment and wrist y
 * @param world  3-D world landmarks in metres, used for angles (less camera distortion)
 * @param tMs    frame timestamp
 */
export function computeFormFrame(
  image: readonly Landmark[],
  world: readonly Landmark[],
  tMs: number,
): FormFrame | null {
  const img = pick(image);
  const wld = pick(world);
  if (!img || !wld) return null;
  const vis = (k: JointName): number => img[k].visibility ?? 0;

  const left = jointAngleDeg(wld.leftShoulder, wld.leftElbow, wld.leftWrist);
  const right = jointAngleDeg(wld.rightShoulder, wld.rightElbow, wld.rightWrist);

  const shoulderMid = midpoint(img.leftShoulder, img.rightShoulder);
  const wristMid = midpoint(img.leftWrist, img.rightWrist);
  const hipMid = midpoint(img.leftHip, img.rightHip);
  const torso = distance(shoulderMid, hipMid);
  // Side view: how far the shoulders sit in front of / behind the hands, per torso length.
  const offset = torso > 0 ? Math.abs(shoulderMid.x - wristMid.x) / torso : 1;

  // In a side view the far arm is often hidden; trust only the arms we can see.
  const leftOk =
    Math.min(vis('leftShoulder'), vis('leftElbow'), vis('leftWrist')) >= ARM_VISIBILITY;
  const rightOk =
    Math.min(vis('rightShoulder'), vis('rightElbow'), vis('rightWrist')) >= ARM_VISIBILITY;
  const bestArm = Math.max(leftOk ? vis('leftElbow') : 0, rightOk ? vis('rightElbow') : 0);
  const torsoVis = Math.min(
    Math.max(vis('leftShoulder'), vis('rightShoulder')),
    Math.max(vis('leftHip'), vis('rightHip')),
  );

  return {
    t: tMs,
    elbowAngleDeg: { left: leftOk ? left : NaN, right: rightOk ? right : NaN },
    shoulderOverWristOffset: offset,
    wristY: wristMid.y,
    confidence: Math.min(bestArm, torsoVis),
  };
}

/** The elbow angle we judge on: the more bent of the visible arms. */
export function judgedElbowAngle(f: FormFrame): number {
  const angles = [f.elbowAngleDeg.left, f.elbowAngleDeg.right].filter(Number.isFinite);
  // Both arms must be locked (playbook §18.2 step 3), so judge the more bent one.
  return angles.length ? Math.min(...angles) : NaN;
}

/** Is this frame "good form" (elbows locked AND shoulders over hands)? */
export function isGoodForm(f: FormFrame): boolean {
  const elbow = judgedElbowAngle(f);
  return (
    f.confidence >= MIN_VISIBILITY &&
    Number.isFinite(elbow) &&
    elbow >= ELBOW_LOCKED_MIN_DEG &&
    f.shoulderOverWristOffset <= SHOULDER_OFFSET_MAX_FRACTION
  );
}

/** Rate search range: lags 0.4-0.75 s = 80-150 compressions per minute. */
const MIN_LAG_S = 0.4;
const MAX_LAG_S = 0.75;
/** Window for the video rate estimate (playbook §18.2 step 5). */
export const RATE_WINDOW_MS = 4000;
/** Reject a periodicity weaker than this (no clear rhythm = no rate). */
const MIN_AUTOCORR = 0.3;
/** Minimum wrist movement (RMS, fraction of image height) to look for a rhythm at all. */
const MIN_WRIST_MOTION = 0.003;

/**
 * Rate from video: wrist height over the last 4 s → remove the mean → autocorrelation;
 * the lag of the highest peak between 0.4 and 0.75 s is one compression period.
 * @param frames  recent frames, oldest first, roughly evenly spaced
 * @returns       compressions per minute, or null if there is no clear rhythm
 */
export function videoRateCpm(frames: readonly FormFrame[]): number | null {
  if (frames.length < 20) return null;
  const spanMs = (frames[frames.length - 1]?.t ?? 0) - (frames[0]?.t ?? 0);
  if (spanMs <= 0) return null;
  const dtS = spanMs / 1000 / (frames.length - 1);
  const y = frames.map((f) => f.wristY);
  const mean = y.reduce((a, b) => a + b, 0) / y.length;
  const centered = y.map((v) => v - mean);
  const energy = centered.reduce((a, v) => a + v * v, 0);
  // A wrist that is not really moving has no rhythm; without this check, rounding noise
  // in a still signal would still produce a "rate".
  if (Math.sqrt(energy / centered.length) < MIN_WRIST_MOTION) return null;

  let bestLag = 0;
  let bestR = -Infinity;
  const minLag = Math.max(1, Math.round(MIN_LAG_S / dtS));
  const maxLag = Math.min(centered.length - 2, Math.round(MAX_LAG_S / dtS));
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < centered.length; i++)
      sum += (centered[i] ?? 0) * (centered[i + lag] ?? 0);
    const r = sum / energy;
    if (r > bestR) {
      bestR = r;
      bestLag = lag;
    }
  }
  if (bestLag === 0 || bestR < MIN_AUTOCORR) return null;
  return 60 / (bestLag * dtS);
}
