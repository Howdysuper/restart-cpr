/** decayScheduler.test.ts — scripted histories with exact expected outputs (playbook §18.5). */
import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  daysUntilDue,
  forecastBelowThreshold,
  freshnessPct,
  planFromHistory,
  predictedScore,
  START_TAU_DAYS,
  updateTau,
} from '../../src/schedule/decayScheduler';

describe('updateTau', () => {
  it.each([
    [30, 90, 48], // strong: ×1.6
    [100, 95, 120], // capped at 120 days
    [30, 70, 33], // ok: ×1.1
    [30, 50, 21], // weak: ×0.7
    [8, 40, 7], // floored at 7 days
  ])('τ=%d, score=%d → %d', (tau, score, expected) =>
    expect(updateTau(tau, score)).toBeCloseTo(expected),
  );
});

describe('daysUntilDue', () => {
  it('Δ = τ·ln(S/70)', () => expect(daysUntilDue(48, 90)).toBeCloseTo(48 * Math.log(90 / 70)));
  it('score ≤ 70 → 2 days', () => expect(daysUntilDue(48, 65)).toBe(2));
  it('clamped to at most 120 days', () =>
    expect(daysUntilDue(120, 100)).toBeCloseTo(120 * Math.log(100 / 70)));
  it('clamped to at least 2 days', () => expect(daysUntilDue(7, 71)).toBe(2));
});

describe('planFromHistory', () => {
  it('new learner: τ starts at 30 days', () => {
    expect(planFromHistory([]).tauDays).toBe(START_TAU_DAYS);
  });

  it('replays a scripted history in time order', () => {
    const t0 = Date.UTC(2027, 0, 1);
    const plan = planFromHistory([
      { at: t0 + 7 * DAY_MS, score: 85 },
      { at: t0, score: 55 },
    ]);
    // 30 → weak ×0.7 = 21 → strong ×1.6 = 33.6
    expect(plan.tauDays).toBeCloseTo(33.6);
    expect(plan.nextDueAt).toBeCloseTo(t0 + 7 * DAY_MS + 33.6 * Math.log(85 / 70) * DAY_MS, -2);
  });

  it('predicted score and freshness decay exponentially', () => {
    const t0 = 0;
    const plan = planFromHistory([{ at: t0, score: 90 }]); // τ = 48
    expect(predictedScore(plan, t0)).toBe(90);
    expect(predictedScore(plan, t0 + 48 * DAY_MS)).toBeCloseTo(90 / Math.E);
    expect(freshnessPct(plan, t0)).toBe(100);
    expect(freshnessPct(plan, t0 + 48 * DAY_MS)).toBe(37);
  });

  it('forecast is when the prediction crosses 70', () => {
    const plan = planFromHistory([{ at: 0, score: 90 }]);
    const at = forecastBelowThreshold(plan) ?? 0;
    expect(predictedScore(plan, at)).toBeCloseTo(70);
  });
});
