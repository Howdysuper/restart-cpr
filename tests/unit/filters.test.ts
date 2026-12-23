/**
 * filters.test.ts — step and sine responses; -3 dB at the cut-off within 5% (playbook §20.1).
 */
import { describe, expect, it } from 'vitest';
import {
  BandPass,
  Biquad,
  butterworthCoefficients,
  EmaLowPass,
  LeakyIntegrator,
} from '../../src/sensing/accel/filters';

const FS = 100;

/** Steady-state amplitude of a filter's response to a sine of frequency f. */
function gainAt(filter: { next: (x: number) => number }, f: number): number {
  let peak = 0;
  const n = FS * 20;
  for (let i = 0; i < n; i++) {
    const y = filter.next(Math.sin((2 * Math.PI * f * i) / FS));
    if (i > n / 2) peak = Math.max(peak, Math.abs(y));
  }
  return peak;
}

describe('Butterworth biquad', () => {
  it('low-pass is -3 dB (×0.707) at its cut-off, within 5%', () => {
    const g = gainAt(new Biquad(butterworthCoefficients('lowpass', 5, FS)), 5);
    expect(Math.abs(g - Math.SQRT1_2) / Math.SQRT1_2).toBeLessThan(0.05);
  });

  it('high-pass is -3 dB at its cut-off, within 5%', () => {
    const g = gainAt(new Biquad(butterworthCoefficients('highpass', 0.5, FS)), 0.5);
    expect(Math.abs(g - Math.SQRT1_2) / Math.SQRT1_2).toBeLessThan(0.05);
  });

  it('low-pass settles to 1 on a step input', () => {
    const f = new Biquad(butterworthCoefficients('lowpass', 5, FS));
    let y = 0;
    for (let i = 0; i < 500; i++) y = f.next(1);
    expect(y).toBeCloseTo(1, 3);
  });
});

describe('BandPass 0.5-5 Hz', () => {
  it('passes the CPR band (1.8 Hz) and rejects drift (0.05 Hz) and tremor (20 Hz)', () => {
    expect(gainAt(new BandPass(0.5, 5, FS), 1.8)).toBeGreaterThan(0.9);
    expect(gainAt(new BandPass(0.5, 5, FS), 0.05)).toBeLessThan(0.05);
    expect(gainAt(new BandPass(0.5, 5, FS), 20)).toBeLessThan(0.1);
  });
});

describe('EmaLowPass', () => {
  it('starts at the first input and tracks a constant', () => {
    const f = new EmaLowPass(0.3);
    expect(f.next(9.8, 0.01)).toBe(9.8);
    expect(f.next(9.8, 0.01)).toBeCloseTo(9.8);
  });
});

describe('LeakyIntegrator', () => {
  it('forgets a constant input instead of growing forever', () => {
    const f = new LeakyIntegrator(1);
    let y = 0;
    for (let i = 0; i < 2000; i++) y = f.next(1, 0.01);
    expect(y).toBeCloseTo(1, 1); // steady state = input × τ
  });
});
