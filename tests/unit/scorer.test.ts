/** scorer.test.ts — table-driven tests for the 0-100 score (playbook §18.4). */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PASS_RULE,
  handsOffSeconds,
  isPass,
  median,
  pickStrengthAndFix,
  rollingRatesCpm,
  scoreSession,
} from '../../src/session/scorer';
import type { CompressionEvent } from '../../src/sensing/types';

/** n evenly spaced events at `rateCpm` with depth `depthCm`. */
function events(
  n: number,
  depthCm: number,
  rateCpm: number,
  releaseQ = 1,
  startT = 0,
): CompressionEvent[] {
  const period = 60000 / rateCpm;
  return Array.from({ length: n }, (_, i) => ({
    t: startT + (i + 1) * period,
    depthCm,
    periodMs: period,
    releaseQ,
    source: 'simulated',
  }));
}

describe('median', () => {
  it.each([
    [[], 0],
    [[3], 3],
    [[1, 3, 2], 2],
    [[1, 2, 3, 4], 2.5],
  ])('median(%j) = %d', (xs, m) => expect(median(xs)).toBe(m));
});

describe('scoreSession', () => {
  it('a perfect minute scores 100 and has no hands-off time', () => {
    const sc = scoreSession({ events: events(110, 5.5, 110), startT: 0, durationS: 60 });
    expect(sc.total).toBe(100);
    expect(sc.handsOffS).toBe(0);
    expect(sc.compressions).toBe(110);
    expect(sc.medianDepthCm).toBeCloseTo(5.5);
    expect(Math.round(sc.medianRateCpm)).toBe(110);
  });

  it('all too shallow: depth 0%, so the score is 60 and the fix is depth', () => {
    const sc = scoreSession({ events: events(110, 4.0, 110), startT: 0, durationS: 60 });
    expect(sc.depthInTargetPct).toBe(0);
    expect(sc.total).toBe(60); // 0.3 + 0.15 + 0.15
    expect(sc.fix).toBe('depth');
  });

  it('too fast: rate 0%, total 70, fix = rate', () => {
    const sc = scoreSession({ events: events(130, 5.5, 130), startT: 0, durationS: 60 });
    expect(sc.rateInTargetPct).toBe(0);
    expect(sc.total).toBe(70);
    expect(sc.fix).toBe('rate');
  });

  it('caps at 59 when hands-off time exceeds 20% of the session', () => {
    // 30 s of perfect pushes in a 60 s session: 30 s hands-off.
    const sc = scoreSession({ events: events(55, 5.5, 110), startT: 0, durationS: 60 });
    expect(sc.handsOffS).toBeGreaterThan(12);
    expect(sc.total).toBeLessThanOrEqual(59);
  });

  it('uses camera form instead of flow when paired', () => {
    const sc = scoreSession({
      events: events(110, 5.5, 110),
      startT: 0,
      durationS: 60,
      formPct: 0,
    });
    expect(sc.total).toBe(85);
    expect(sc.fix).toBe('form');
  });

  it('no events → score 0', () => {
    expect(scoreSession({ events: [], startT: 0, durationS: 60 }).total).toBe(0);
  });

  it('child targets change what counts as in target', () => {
    const sc = scoreSession({
      events: events(110, 5.0, 110),
      startT: 0,
      durationS: 60,
      population: 'child',
    });
    expect(sc.depthInTargetPct).toBe(1);
  });
});

describe('rollingRatesCpm', () => {
  it('ignores one odd period thanks to the median', () => {
    const evs = events(6, 5.5, 110).map((e, i) => (i === 3 ? { ...e, periodMs: 1200 } : e));
    expect(Math.round(rollingRatesCpm(evs).at(-1) ?? 0)).toBe(110);
  });
});

describe('handsOffSeconds', () => {
  it('counts gaps over 2 s including the start and end', () => {
    const evs: CompressionEvent[] = [5000, 5500, 6000].map((t) => ({
      t,
      depthCm: 5,
      periodMs: 500,
      releaseQ: 1,
      source: 'accel',
    }));
    expect(handsOffSeconds(evs, 0, 10)).toBe(9); // 0→5 s gap + 6→10 s gap
  });
});

describe('pickStrengthAndFix', () => {
  it('picks the highest and lowest components', () => {
    expect(pickStrengthAndFix({ depth: 0.5, rate: 0.9, release: 0.7, flow: 0.8 })).toEqual({
      strength: 'rate',
      fix: 'depth',
    });
  });
});

describe('isPass (teacher default rule)', () => {
  const base = scoreSession({ events: events(110, 5.5, 110), startT: 0, durationS: 60 });
  it.each([
    [{ ...base }, true],
    [{ ...base, total: 74 }, false],
    [{ ...base, depthInTargetPct: 0.59 }, false],
    [{ ...base, rateInTargetPct: 0.59 }, false],
  ])('case %#', (score, expected) => expect(isPass(score, DEFAULT_PASS_RULE)).toBe(expected));
});
