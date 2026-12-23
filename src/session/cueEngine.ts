/**
 * cueEngine.ts
 * Purpose: choose the ONE coaching instruction to show right now (design principle 1:
 * "one cue at a time"). Input: recent compression events, time since the last one,
 * optional camera form. Output: a Cue with a word, a shape and a colour role.
 * Serves: F1, F4, F11. Playbook §11 "Cue banner" and §18.3.
 *
 * Priority (playbook §11): safety/stop → depth → release → rate → form.
 * A cue stays at least 2 s on screen so it never flickers.
 */
import {
  DEPTH_PRACTICE_MAX_CM,
  DEPTH_PRACTICE_MIN_CM,
  ELBOW_LOCKED_MIN_DEG,
  HANDS_OFF_GAP_MS,
  RATE_TARGET_MAX_CPM,
  RATE_TARGET_MIN_CPM,
  SHOULDER_OFFSET_MAX_FRACTION,
} from '../science/ahaTargets';
import type { CompressionEvent } from '../sensing/types';
import { median, rollingRatesCpm } from './scorer';

/** Every cue the app can give. Keys into the i18n strings (verb first, 2-4 words). */
export type CueId =
  | 'start'
  | 'keepGoing'
  | 'checkPhone'
  | 'moveIntoView'
  | 'pushHarder'
  | 'easeOff'
  | 'letItRise'
  | 'speedUp'
  | 'slowDown'
  | 'lockElbows'
  | 'shouldersOver'
  | 'good';

/** Colour role: amber = too little, blue = too much, green = on target, neutral = info. */
export type CueTone = 'good' | 'low' | 'high' | 'neutral';
/** Shape shown next to the word so colour is never the only signal (WCAG 1.4.1). */
export type CueIcon = 'up' | 'down' | 'check' | 'info' | 'pause';

/** One coaching cue. */
export interface Cue {
  id: CueId;
  tone: CueTone;
  icon: CueIcon;
}

/** Camera form summary for the last second (paired mode only). */
export interface FormSnapshot {
  elbowAngleDeg: number;
  shoulderOffset: number;
  visible: boolean;
}

/** What the engine looks at. */
export interface CueInput {
  events: readonly CompressionEvent[];
  /** ms since the last compression (or since start if none yet). */
  msSinceLast: number;
  form?: FormSnapshot;
  /** true when accelerometer and camera rates disagree by > 15 cpm for 5 s (§18.3). */
  rateMismatch?: boolean;
}

/** Minimum time a cue stays visible (playbook §11). */
export const MIN_CUE_DISPLAY_MS = 2000;
/** How many recent pushes a cue looks at: enough to ignore one odd push. */
const RECENT_EVENTS = 3;
/** Release quality below this on recent pushes triggers "Let it rise". */
const LOW_RELEASE_Q = 0.45;

const CUES: Record<CueId, Cue> = {
  start: { id: 'start', tone: 'neutral', icon: 'info' },
  keepGoing: { id: 'keepGoing', tone: 'low', icon: 'pause' },
  checkPhone: { id: 'checkPhone', tone: 'neutral', icon: 'info' },
  moveIntoView: { id: 'moveIntoView', tone: 'neutral', icon: 'info' },
  pushHarder: { id: 'pushHarder', tone: 'low', icon: 'up' },
  easeOff: { id: 'easeOff', tone: 'high', icon: 'down' },
  letItRise: { id: 'letItRise', tone: 'low', icon: 'up' },
  speedUp: { id: 'speedUp', tone: 'low', icon: 'up' },
  slowDown: { id: 'slowDown', tone: 'high', icon: 'down' },
  lockElbows: { id: 'lockElbows', tone: 'low', icon: 'info' },
  shouldersOver: { id: 'shouldersOver', tone: 'low', icon: 'info' },
  good: { id: 'good', tone: 'good', icon: 'check' },
};

/** Look up a cue by id. */
export function cueById(id: CueId): Cue {
  return CUES[id];
}

/**
 * Pure rule: which cue is most important right now? (No timing/debounce here.)
 * Order of checks = priority order.
 */
export function pickCue(input: CueInput): Cue {
  const { events, msSinceLast, form } = input;
  if (events.length === 0) return CUES[msSinceLast > HANDS_OFF_GAP_MS ? 'keepGoing' : 'start'];
  // 1. Safety / stop: no pushes for 2 s, or the phone is probably not under the hands.
  if (msSinceLast > HANDS_OFF_GAP_MS) return CUES.keepGoing;
  if (input.rateMismatch) return CUES.checkPhone;
  if (form && !form.visible) return CUES.moveIntoView;

  const recent = events.slice(-RECENT_EVENTS);
  // 2. Depth (the most common failure).
  const depth = median(recent.map((e) => e.depthCm));
  if (depth < DEPTH_PRACTICE_MIN_CM) return CUES.pushHarder;
  if (depth > DEPTH_PRACTICE_MAX_CM) return CUES.easeOff;
  // 3. Release.
  const release = recent.reduce((a, e) => a + e.releaseQ, 0) / recent.length;
  if (release < LOW_RELEASE_Q) return CUES.letItRise;
  // 4. Rate (rolling median of the last 5 periods).
  const rate = rollingRatesCpm(events).at(-1) ?? 0;
  if (rate < RATE_TARGET_MIN_CPM) return CUES.speedUp;
  if (rate > RATE_TARGET_MAX_CPM) return CUES.slowDown;
  // 5. Form (camera, paired only).
  if (form && form.elbowAngleDeg < ELBOW_LOCKED_MIN_DEG) return CUES.lockElbows;
  if (form && form.shoulderOffset > SHOULDER_OFFSET_MAX_FRACTION) return CUES.shouldersOver;
  return CUES.good;
}

/**
 * Adds the 2-second minimum display time on top of pickCue.
 * A new cue replaces the current one only after the current one has shown for 2 s.
 */
export class CueDebouncer {
  private current: Cue = CUES.start;
  private shownAt = -Infinity;

  /**
   * @param candidate  what pickCue wants to show now
   * @param nowMs      current time in ms
   * @returns          the cue to display and whether it just changed (speak it once)
   */
  update(candidate: Cue, nowMs: number): { cue: Cue; changed: boolean } {
    if (candidate.id === this.current.id) return { cue: this.current, changed: false };
    if (nowMs - this.shownAt < MIN_CUE_DISPLAY_MS) return { cue: this.current, changed: false };
    this.current = candidate;
    this.shownAt = nowMs;
    return { cue: candidate, changed: true };
  }

  /** Back to the initial "Start pushing" cue. */
  reset(): void {
    this.current = CUES.start;
    this.shownAt = -Infinity;
  }
}
