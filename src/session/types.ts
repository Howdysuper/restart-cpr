/**
 * types.ts (session)
 * Purpose: the stored shape of a practice session and its score (playbook §17).
 * Serves: F2 (report), F6 (scheduler input), F8 (teacher), F15 (research export).
 */
import type { Population } from '../science/ahaTargets';
import type { CompressionEvent } from '../sensing/types';

/** How the session was run. */
export type SessionMode = 'phone' | 'paired' | 'teacher-test' | 'scenario' | 'demo';

/** Keys of the four score components; also used to pick "one strength, one fix". */
export type ComponentKey = 'depth' | 'rate' | 'release' | 'flow';

/** The full score of one session. All percentages are 0..1 fractions. */
export interface ScoreBreakdown {
  /** 0..100 */
  total: number;
  depthInTargetPct: number;
  rateInTargetPct: number;
  releasePct: number;
  /** Seconds with no compressions (gaps longer than 2 s). */
  handsOffS: number;
  /** Camera form score when paired (elbows + alignment), else undefined. */
  formPct?: number;
  /** Component the learner did best; key into i18n strings. */
  strength: ComponentKey | 'form';
  /** Component to fix next; key into i18n strings. */
  fix: ComponentKey | 'form';
  /** Number of compressions counted. */
  compressions: number;
  /** Median depth (cm) and median rate (cpm), for the report headline. */
  medianDepthCm: number;
  medianRateCpm: number;
}

/** One complete stored session (event-sourced: the score is recomputable from events). */
export interface Session {
  /** uuid */
  id: string;
  /** epoch ms */
  startedAt: number;
  mode: SessionMode;
  population: Population;
  durationS: number;
  events: CompressionEvent[];
  formSummary?: { elbowLockPct: number; alignmentPct: number };
  score: ScoreBreakdown;
  deviceInfo: { sampleHz: number; ua: string };
}
