/**
 * scorer.ts
 * Purpose: turn a session's compression events into a 0-100 score plus exactly one
 * strength and one fix. Input: events + duration (+ optional camera form).
 * Output: ScoreBreakdown. Pure functions: the same log always gives the same report
 * (ADR 006, event-sourced sessions). Serves: F2, F8. Playbook §18.4.
 */
import {
  DEPTH_TARGETS_CM,
  HANDS_OFF_GAP_MS,
  RATE_TARGET_MAX_CPM,
  RATE_TARGET_MIN_CPM,
  type Population,
} from '../science/ahaTargets';
import type { CompressionEvent } from '../sensing/types';
import type { ComponentKey, ScoreBreakdown } from './types';

/**
 * Score weights (playbook §18.4). Depth weighs most because research on students found
 * "compression depth was frequently suboptimal" (2023 meta-analysis, 96 studies), so it
 * is the most common failure and the most worth practicing.
 */
export const SCORE_WEIGHTS = { depth: 0.4, rate: 0.3, release: 0.15, flow: 0.15 } as const;
/** Long pauses mean "needs practice" no matter what: cap the score below a pass. */
export const HANDS_OFF_CAP_FRACTION = 0.2;
/** The cap applied when hands-off time exceeds 20% of the session. */
export const HANDS_OFF_SCORE_CAP = 59;
/** Rolling window for "rate" (playbook §18.1 step 8: median of the last 5 periods). */
export const RATE_WINDOW = 5;
const MS_PER_MINUTE = 60000;

/** Median of a list (0 for an empty list). */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/**
 * Rolling rate in compressions per minute at each event: 60000 / median(last 5 periods).
 * Why median: one missed or double-counted push should not swing the rate wildly.
 */
export function rollingRatesCpm(events: readonly CompressionEvent[]): number[] {
  return events.map((_, i) => {
    const periods = events.slice(Math.max(0, i - RATE_WINDOW + 1), i + 1).map((e) => e.periodMs);
    const m = median(periods);
    return m > 0 ? MS_PER_MINUTE / m : 0;
  });
}

/**
 * Seconds with no compressions: every gap longer than 2 s counts in full, including the
 * time before the first push and after the last one.
 * @param events      the session's events (t in ms on the session clock)
 * @param startT      session start (ms, same clock)
 * @param durationS   session length in seconds
 */
export function handsOffSeconds(
  events: readonly CompressionEvent[],
  startT: number,
  durationS: number,
): number {
  const endT = startT + durationS * 1000;
  // Each event's t is the END of its cycle; the push began one period earlier.
  const marks = [startT, ...events.map((e) => e.t), endT];
  let offMs = 0;
  for (let i = 1; i < marks.length; i++) {
    const gap = (marks[i] ?? 0) - (marks[i - 1] ?? 0);
    if (gap > HANDS_OFF_GAP_MS) offMs += gap;
  }
  return Math.min(durationS, offMs / 1000);
}

/** Inputs to the scorer. */
export interface ScoreInput {
  events: readonly CompressionEvent[];
  startT: number;
  durationS: number;
  population?: Population;
  /** Camera form fraction (0..1) when paired with a laptop. */
  formPct?: number;
}

/**
 * Compute the full score (playbook §18.4).
 * score = round(100 × (0.40·D + 0.30·R + 0.15·Rel + 0.15·F)), capped at 59 if hands-off > 20%.
 */
export function scoreSession(input: ScoreInput): ScoreBreakdown {
  const { events, startT, durationS } = input;
  const band = DEPTH_TARGETS_CM[input.population ?? 'adult'];
  const n = events.length;
  const rates = rollingRatesCpm(events);
  const depthHits = events.filter((e) => e.depthCm >= band.min && e.depthCm <= band.max).length;
  const rateHits = rates.filter((r) => r >= RATE_TARGET_MIN_CPM && r <= RATE_TARGET_MAX_CPM).length;

  const D = n ? depthHits / n : 0;
  const R = n ? rateHits / n : 0;
  const Rel = n ? events.reduce((a, e) => a + e.releaseQ, 0) / n : 0;
  const handsOffS = handsOffSeconds(events, startT, durationS);
  const handsOffFraction = durationS > 0 ? handsOffS / durationS : 1;
  const flow = 1 - handsOffFraction;
  const F = input.formPct ?? flow;

  const w = SCORE_WEIGHTS;
  let total = Math.round(100 * (w.depth * D + w.rate * R + w.release * Rel + w.flow * F));
  if (handsOffFraction > HANDS_OFF_CAP_FRACTION) total = Math.min(total, HANDS_OFF_SCORE_CAP);

  const components: Record<ComponentKey | 'form', number> = {
    depth: D,
    rate: R,
    release: Rel,
    flow,
    ...(input.formPct !== undefined ? { form: input.formPct } : {}),
  } as Record<ComponentKey | 'form', number>;
  const { strength, fix } = pickStrengthAndFix(components);

  return {
    total: n ? total : 0,
    depthInTargetPct: D,
    rateInTargetPct: R,
    releasePct: Rel,
    handsOffS,
    ...(input.formPct !== undefined ? { formPct: input.formPct } : {}),
    strength,
    fix,
    compressions: n,
    medianDepthCm: median(events.map((e) => e.depthCm)),
    medianRateCpm: median(rates),
  };
}

/**
 * Exactly one strength (highest component) and one fix (lowest). Ties resolve in weight
 * order (depth first), because depth matters most.
 */
export function pickStrengthAndFix(components: Partial<Record<ComponentKey | 'form', number>>): {
  strength: ComponentKey | 'form';
  fix: ComponentKey | 'form';
} {
  const order: (ComponentKey | 'form')[] = ['depth', 'rate', 'release', 'form', 'flow'];
  const present = order.filter((k) => components[k] !== undefined);
  let strength = present[0] ?? 'depth';
  let fix = present[0] ?? 'depth';
  for (const k of present) {
    if ((components[k] ?? 0) > (components[strength] ?? 0)) strength = k;
    if ((components[k] ?? 0) < (components[fix] ?? 0)) fix = k;
  }
  return { strength, fix };
}

/** Teacher test defaults (playbook §18.4): score ≥ 75 and D ≥ 0.6 and R ≥ 0.6. */
export interface PassRule {
  minScore: number;
  minDepthPct: number;
  minRatePct: number;
}

/** Documented default pass rule; teachers may change it per class. */
export const DEFAULT_PASS_RULE: PassRule = { minScore: 75, minDepthPct: 0.6, minRatePct: 0.6 };

/** Does this score pass a teacher skills-check? */
export function isPass(score: ScoreBreakdown, rule: PassRule = DEFAULT_PASS_RULE): boolean {
  return (
    score.total >= rule.minScore &&
    score.depthInTargetPct >= rule.minDepthPct &&
    score.rateInTargetPct >= rule.minRatePct
  );
}
