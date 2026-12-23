/**
 * accelPipeline.test.ts — end-to-end on the streaming pipeline: count, depth, rate,
 * pauses (playbook §20.1 and Prompt 2 tests 1-3).
 */
import { describe, expect, it } from 'vitest';
import { AccelPipeline } from '../../src/sensing/accel/accelPipeline';
import type { CompressionEvent } from '../../src/sensing/types';
import { syntheticSamples } from './synthetic';

function run(samples: ReturnType<typeof syntheticSamples>): CompressionEvent[] {
  const events: CompressionEvent[] = [];
  const pipeline = new AccelPipeline((e) => events.push(e));
  samples.forEach((s) => pipeline.push(s));
  return events;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? NaN;
};

describe('AccelPipeline', () => {
  it('5.5 cm @ 110 cpm, 60 Hz, σ=0.15, bias 0.2: depth 5.5±0.2, rate 110±1, count within 1/60 s', () => {
    const events = run(
      syntheticSamples({
        depthCm: 5.5,
        rateCpm: 110,
        sampleHz: 60,
        durationS: 60,
        noiseSigma: 0.15,
        bias: 0.2,
      }),
    );
    expect(Math.abs(events.length - 110)).toBeLessThanOrEqual(2); // first cycles prime the filter
    const steady = events.slice(3);
    const depths = steady.map((e) => e.depthCm);
    expect(Math.abs(median(depths) - 5.5)).toBeLessThanOrEqual(0.2);
    const rate = 60000 / median(steady.map((e) => e.periodMs));
    expect(Math.abs(rate - 110)).toBeLessThanOrEqual(1);
  });

  it('sweeps depth 3-7 cm and rate 80-140 cpm with median error ≤ 2 mm', () => {
    for (const depth of [3, 4, 5, 6, 7]) {
      for (const rate of [80, 100, 120, 140]) {
        const events = run(
          syntheticSamples({ depthCm: depth, rateCpm: rate, sampleHz: 60, durationS: 12 }),
        );
        const got = median(events.slice(3).map((e) => e.depthCm));
        expect(Math.abs(got - depth)).toBeLessThanOrEqual(0.2);
      }
    }
  });

  it('a 3 s pause produces a gap longer than 2 s between events (hands-off)', () => {
    const a = syntheticSamples({ depthCm: 5.5, rateCpm: 110, sampleHz: 60, durationS: 10 });
    const lastT = a[a.length - 1]?.t ?? 0;
    const still = Array.from({ length: 180 }, (_, i) => ({
      t: lastT + (i + 1) * (1000 / 60),
      ax: NaN,
      ay: NaN,
      az: NaN,
      gx: 0,
      gy: 0,
      gz: 9.80665,
    }));
    const b = syntheticSamples({
      depthCm: 5.5,
      rateCpm: 110,
      sampleHz: 60,
      durationS: 10,
      startMs: lastT + 3000 + 1000 / 60,
    });
    const events = run([...a, ...still, ...b]);
    const gaps = events.slice(1).map((e, i) => e.t - (events[i]?.t ?? 0));
    expect(Math.max(...gaps)).toBeGreaterThan(2000);
  });

  it('reports the measured sample rate', () => {
    const pipeline = new AccelPipeline(() => undefined);
    syntheticSamples({ depthCm: 5, rateCpm: 110, sampleHz: 100, durationS: 5 }).forEach((s) =>
      pipeline.push(s),
    );
    expect(pipeline.sampleHz).toBeGreaterThan(95);
    expect(pipeline.sampleHz).toBeLessThan(105);
  });
});
