// @vitest-environment jsdom
/**
 * sessionEngine.test.ts — a full 60 s session through the real engine with a mock motion
 * source (playbook §20.1 "Mock motion source injects a 60 s synthetic session; checks
 * report numbers"). Fake timers make a minute of practice run in milliseconds.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MotionSource } from '../../src/sensing/accel/motionSource';
import type { MotionSample } from '../../src/sensing/types';
import { SessionEngine } from '../../src/session/sessionEngine';
import { scoreSession } from '../../src/session/scorer';
import { syntheticSamples } from './synthetic';

/** Emits synthetic samples on a 1/60 s timer, like a real phone. */
class MockSource implements MotionSource {
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor(
    private readonly depthCm: number,
    private readonly rateCpm: number,
  ) {}
  start(onSample: (s: MotionSample) => void): void {
    const all = syntheticSamples({
      depthCm: this.depthCm,
      rateCpm: this.rateCpm,
      sampleHz: 60,
      durationS: 70,
      noiseSigma: 0.1,
    });
    const t0 = performance.now();
    let i = 0;
    this.timer = setInterval(() => {
      const s = all[i++];
      if (s) onSample({ ...s, t: t0 + s.t });
    }, 1000 / 60);
  }
  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }
}

function makeEngine(depthCm = 5.5, rateCpm = 110, durationS = 60): SessionEngine {
  return new SessionEngine({
    mode: 'phone',
    durationS,
    population: 'adult',
    source: new MockSource(depthCm, rateCpm),
    sound: false,
    haptics: false,
    recordRaw: true,
  });
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'performance', 'Date'],
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('SessionEngine', () => {
  it('counts down, runs 60 s, and produces a report that matches its own event log', () => {
    const engine = makeEngine();
    let finished: ReturnType<SessionEngine['finish']> = null;
    engine.finished = (s) => (finished = s);
    engine.start();
    expect(engine.snapshot().state).toBe('countdown');
    vi.advanceTimersByTime(3100);
    expect(engine.snapshot().state).toBe('active');
    vi.advanceTimersByTime(61000);
    expect(engine.snapshot().state).toBe('done');
    expect(finished).not.toBeNull();
    const s = finished as unknown as NonNullable<ReturnType<SessionEngine['finish']>>;
    expect(s.durationS).toBe(60);
    expect(Math.abs(s.events.length - 110)).toBeLessThanOrEqual(4);
    expect(s.score.medianDepthCm).toBeGreaterThan(5.2);
    expect(s.score.medianDepthCm).toBeLessThan(5.8);
    expect(Math.abs(s.score.medianRateCpm - 110)).toBeLessThanOrEqual(2);
    expect(s.score.total).toBeGreaterThanOrEqual(85);
    // ADR 006: the stored score is exactly what the stored events recompute to.
    expect(scoreSession({ events: s.events, startT: 0, durationS: s.durationS }).total).toBe(
      s.score.total,
    );
    expect(engine.rawSamples().length).toBeGreaterThan(3000);
  });

  it('cues "Push harder" for shallow pushes', () => {
    const cues: string[] = [];
    const e2 = new SessionEngine({ ...engineOpts(4.0), onCueChange: (c) => cues.push(c.id) });
    e2.start();
    vi.advanceTimersByTime(3100 + 8000);
    expect(cues).toContain('pushHarder');
    e2.abort();
    expect(e2.snapshot().state).toBe('aborted');
  });

  it('pause stops the clock and resume continues it', () => {
    const engine = makeEngine();
    engine.start();
    vi.advanceTimersByTime(3100 + 10000);
    engine.pause();
    const at = engine.snapshot().elapsedS;
    vi.advanceTimersByTime(5000);
    expect(engine.snapshot().elapsedS).toBeCloseTo(at, 1);
    engine.resume();
    vi.advanceTimersByTime(2000);
    expect(engine.snapshot().elapsedS).toBeGreaterThan(at + 1.5);
    const s = engine.finish();
    expect(s?.durationS).toBeLessThan(15);
  });

  it('finish before starting returns null', () => {
    expect(makeEngine().finish()).toBeNull();
  });
});

function engineOpts(depthCm: number) {
  return {
    mode: 'phone' as const,
    durationS: 60,
    population: 'adult' as const,
    source: new MockSource(depthCm, 110),
    sound: false,
    haptics: false,
    recordRaw: false,
  };
}
