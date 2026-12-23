/**
 * decayScheduler.ts
 * Purpose: predict when a learner's skill will fade below standard and book the next
 * 2-minute refresher just before it does. Input: session history (time + score).
 * Output: the PracticePlan (next due date, current decay constant) and a freshness %.
 * Serves: F6, F10 (freshness meter). Playbook §18.5.
 *
 * PLAIN-LANGUAGE VERSION:
 * Skills fade like a battery draining. We model your predicted score as falling
 * exponentially after each practice, and book the next refresher right before it is
 * predicted to drop below 70. Good, consistent sessions make the battery drain slower;
 * weak sessions make it drain faster. Hospitals call this "low-dose, high-frequency"
 * practice. The constants are design choices informed by decay research (skills decline
 * within 3-12 months; school training shows marked decline by 6-8 months) and are meant
 * to be tuned with the team's own pilot data.
 *
 *   predicted(t) = S_last · exp(−(t − t_last) / τ)
 *   after each session: S ≥ 80 → τ = min(τ·1.6, 120 d); 60-79 → τ·1.1; < 60 → max(τ·0.7, 7 d)
 *   next due Δ = τ · ln(S_last / 70)  (if S_last ≤ 70 → 2 days), clamped to [2, 120] days
 */

/** Days → milliseconds. */
export const DAY_MS = 24 * 60 * 60 * 1000;
/** Starting decay constant for a new learner (τ, days). */
export const START_TAU_DAYS = 30;
/** Predicted score we refuse to let the learner fall below. */
export const FRESHNESS_THRESHOLD = 70;
/** Bounds on τ and on the gap until the next refresher (days). */
export const TAU_MIN_DAYS = 7;
export const TAU_MAX_DAYS = 120;
export const DUE_MIN_DAYS = 2;
export const DUE_MAX_DAYS = 120;
/** Score bands that change how fast the skill is assumed to fade. */
const STRONG_SCORE = 80;
const OK_SCORE = 60;
const STRONG_FACTOR = 1.6;
const OK_FACTOR = 1.1;
const WEAK_FACTOR = 0.7;

/** One past practice: when and how well. */
export interface PracticeRecord {
  /** epoch ms */
  at: number;
  /** 0..100 */
  score: number;
}

/** The learner's current plan (stored in IndexedDB, playbook §17). */
export interface PracticePlan {
  /** epoch ms of the next recommended refresher */
  nextDueAt: number;
  /** current decay constant, days */
  tauDays: number;
  history: PracticeRecord[];
}

/** τ after one more session with score `score` (the update rule above). */
export function updateTau(tauDays: number, score: number): number {
  if (score >= STRONG_SCORE) return Math.min(tauDays * STRONG_FACTOR, TAU_MAX_DAYS);
  if (score >= OK_SCORE) return Math.min(tauDays * OK_FACTOR, TAU_MAX_DAYS);
  return Math.max(tauDays * WEAK_FACTOR, TAU_MIN_DAYS);
}

/**
 * Days until the predicted score reaches 70: solve S·e^(−Δ/τ) = 70 → Δ = τ·ln(S/70).
 * A session at or below 70 is already "not fresh", so practice again in 2 days.
 */
export function daysUntilDue(tauDays: number, lastScore: number): number {
  if (lastScore <= FRESHNESS_THRESHOLD) return DUE_MIN_DAYS;
  const days = tauDays * Math.log(lastScore / FRESHNESS_THRESHOLD);
  return Math.min(DUE_MAX_DAYS, Math.max(DUE_MIN_DAYS, days));
}

/**
 * Replay a whole history from scratch (so the plan is always reproducible from data).
 * @param history  sessions in any order
 */
export function planFromHistory(history: readonly PracticeRecord[]): PracticePlan {
  const sorted = [...history].sort((a, b) => a.at - b.at);
  let tauDays = START_TAU_DAYS;
  for (const record of sorted) tauDays = updateTau(tauDays, record.score);
  const last = sorted[sorted.length - 1];
  const nextDueAt = last ? last.at + daysUntilDue(tauDays, last.score) * DAY_MS : Date.now();
  return { nextDueAt, tauDays, history: sorted };
}

/**
 * Predicted score at time `nowMs`: S_last · e^(−(now − t_last)/τ).
 * @returns 0..100, or 0 when there is no history yet
 */
export function predictedScore(plan: PracticePlan, nowMs: number): number {
  const last = plan.history[plan.history.length - 1];
  if (!last) return 0;
  const elapsedDays = Math.max(0, nowMs - last.at) / DAY_MS;
  return last.score * Math.exp(-elapsedDays / plan.tauDays);
}

/**
 * "Skill freshness" for the Home meter: predicted score relative to the learner's last
 * score, so 100% right after any session and falling from there (playbook §11).
 */
export function freshnessPct(plan: PracticePlan, nowMs: number): number {
  const last = plan.history[plan.history.length - 1];
  if (!last || last.score <= 0) return 0;
  return Math.round((100 * predictedScore(plan, nowMs)) / last.score);
}

/**
 * The date the predicted score will cross 70 (Progress screen forecast), or null when the
 * learner has never practiced.
 */
export function forecastBelowThreshold(plan: PracticePlan): number | null {
  const last = plan.history[plan.history.length - 1];
  if (!last) return null;
  if (last.score <= FRESHNESS_THRESHOLD) return last.at;
  return last.at + plan.tauDays * Math.log(last.score / FRESHNESS_THRESHOLD) * DAY_MS;
}
