/**
 * progressLogic.ts
 * Purpose: streaks and badges for the Progress screen (F10). Badges reward consistency
 * (spaced practice), never speed (playbook §12 S8). Pure functions, unit-tested.
 */
import { isRealPractice } from '../../data/db';
import type { Session } from '../../session/types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Index of the ISO-like week (weeks since the Unix epoch, starting Monday). */
export function weekIndex(epochMs: number): number {
  const MONDAY_OFFSET_MS = 4 * 24 * 60 * 60 * 1000; // 1 Jan 1970 was a Thursday
  return Math.floor((epochMs - MONDAY_OFFSET_MS) / WEEK_MS);
}

/**
 * Consecutive weeks with at least one session, counting back from this week (or last
 * week, so a streak is not "broken" on Monday morning before you practice).
 */
export function weekStreak(sessionTimes: readonly number[], nowMs: number): number {
  const weeks = new Set(sessionTimes.map(weekIndex));
  let w = weekIndex(nowMs);
  if (!weeks.has(w)) w -= 1;
  let streak = 0;
  while (weeks.has(w)) {
    streak++;
    w--;
  }
  return streak;
}

/** Badge ids (strings in i18n as badge_<id>). */
export type BadgeId = 'first2' | 'steady' | 'weeks4' | 'deep';

/** Which badges this history has earned. */
export function earnedBadges(sessions: readonly Session[], nowMs: number): BadgeId[] {
  const real = sessions.filter(isRealPractice);
  const out: BadgeId[] = [];
  if (real.some((s) => s.durationS >= 115)) out.push('first2');
  if (real.some((s) => s.score.rateInTargetPct >= 0.9 && s.events.length >= 30)) out.push('steady');
  if (real.some((s) => s.score.depthInTargetPct >= 0.8 && s.events.length >= 30)) out.push('deep');
  if (
    weekStreak(
      real.map((s) => s.startedAt),
      nowMs,
    ) >= 4
  )
    out.push('weeks4');
  return out;
}
