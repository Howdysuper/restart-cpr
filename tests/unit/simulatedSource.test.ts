// @vitest-environment jsdom
/**
 * simulatedSource.test.ts — Demo mode must be physically plausible: the pipeline should
 * measure each scripted segment's depth, with no impossible spikes at segment changes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccelPipeline } from '../../src/sensing/accel/accelPipeline';
import { SimulatedMotionSource } from '../../src/sensing/simulatedSource';
import { median } from '../../src/session/scorer';
import type { CompressionEvent } from '../../src/sensing/types';

beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] }));
afterEach(() => vi.useRealTimers());

describe('SimulatedMotionSource', () => {
  it('reproduces the scripted depths with no spikes', () => {
    const events: CompressionEvent[] = [];
    const pipe = new AccelPipeline((e) => events.push(e), 'simulated');
    const src = new SimulatedMotionSource([
      { durationS: 10, depthCm: 4.2, rateCpm: 108 },
      { durationS: 10, depthCm: 5.6, rateCpm: 128 },
    ]);
    const t0 = performance.now();
    src.start((s) => pipe.push(s));
    vi.advanceTimersByTime(20000);
    src.stop();
    const first = events.filter((e) => e.t - t0 > 2000 && e.t - t0 < 9500).map((e) => e.depthCm);
    const second = events.filter((e) => e.t - t0 > 12000).map((e) => e.depthCm);
    expect(Math.abs(median(first) - 4.2)).toBeLessThan(0.3);
    expect(Math.abs(median(second) - 5.6)).toBeLessThan(0.3);
    expect(Math.max(...events.map((e) => e.depthCm))).toBeLessThan(6.5);
    expect(events.every((e) => e.source === 'simulated')).toBe(true);
  });
});
