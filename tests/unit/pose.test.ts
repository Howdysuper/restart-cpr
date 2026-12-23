/** pose.test.ts — geometry on known triangles, form metrics, video rate (playbook §20.1). */
import { describe, expect, it } from 'vitest';
import { distance, jointAngleDeg, midpoint, OneEuroFilter } from '../../src/sensing/pose/geometry';
import {
  computeFormFrame,
  isGoodForm,
  judgedElbowAngle,
  LM,
  videoRateCpm,
  type Landmark,
} from '../../src/sensing/pose/formMetrics';
import type { FormFrame } from '../../src/sensing/types';

describe('jointAngleDeg', () => {
  it.each([
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 90],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 180],
    [{ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 45],
    [{ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 90],
  ])('angle %#', (a, b, c, deg) => expect(jointAngleDeg(a, b, c)).toBeCloseTo(deg, 1));

  it('returns 0 for a zero-length limb instead of NaN', () => {
    expect(jointAngleDeg({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(0);
  });
});

describe('midpoint / distance', () => {
  it('3-4-5 triangle', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(midpoint({ x: 0, y: 0 }, { x: 2, y: 4 })).toMatchObject({ x: 1, y: 2 });
  });
});

describe('OneEuroFilter', () => {
  it('smooths jitter on a still value', () => {
    const f = new OneEuroFilter();
    let y = 0;
    for (let i = 0; i < 60; i++) y = f.next(1 + (i % 2 ? 0.05 : -0.05), i * 33);
    expect(Math.abs(y - 1)).toBeLessThan(0.03);
  });
});

/** A side-view pose: straight or bent arms, shoulders over or behind the hands. */
function pose(elbowBend: number, shoulderShiftX: number): { image: Landmark[]; world: Landmark[] } {
  const image: Landmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 0.95,
  }));
  const world: Landmark[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    visibility: 0.95,
  }));
  for (const side of ['left', 'right'] as const) {
    const s = side === 'left' ? LM.leftShoulder : LM.rightShoulder;
    const e = side === 'left' ? LM.leftElbow : LM.rightElbow;
    const w = side === 'left' ? LM.leftWrist : LM.rightWrist;
    const h = side === 'left' ? LM.leftHip : LM.rightHip;
    image[s] = { x: 0.5 + shoulderShiftX, y: 0.3, visibility: 0.95 };
    image[w] = { x: 0.5, y: 0.7, visibility: 0.95 };
    image[e] = { x: 0.5, y: 0.5, visibility: 0.95 };
    image[h] = { x: 0.5 + shoulderShiftX + 0.4, y: 0.35, visibility: 0.95 };
    world[s] = { x: 0, y: -0.5, z: 0 };
    world[e] = { x: elbowBend, y: -0.25, z: 0 };
    world[w] = { x: 0, y: 0, z: 0 };
  }
  return { image, world };
}

describe('computeFormFrame', () => {
  it('straight arms + shoulders over hands = good form', () => {
    const { image, world } = pose(0, 0);
    const f = computeFormFrame(image, world, 0);
    expect(f).not.toBeNull();
    expect(judgedElbowAngle(f as FormFrame)).toBeCloseTo(180, 0);
    expect(isGoodForm(f as FormFrame)).toBe(true);
  });

  it('bent elbows are flagged', () => {
    const { image, world } = pose(0.12, 0);
    const f = computeFormFrame(image, world, 0) as FormFrame;
    expect(judgedElbowAngle(f)).toBeLessThan(160);
    expect(isGoodForm(f)).toBe(false);
  });

  it('shoulders far behind the hands are flagged', () => {
    const { image, world } = pose(0, -0.15);
    const f = computeFormFrame(image, world, 0) as FormFrame;
    expect(f.shoulderOverWristOffset).toBeGreaterThan(0.15);
    expect(isGoodForm(f)).toBe(false);
  });

  it('missing landmarks → null', () => {
    expect(computeFormFrame([], [], 0)).toBeNull();
  });
});

describe('videoRateCpm (autocorrelation)', () => {
  it.each([100, 110, 120])(
    'recovers %d cpm from a 4 s wrist signal at 30 fps within 4 cpm',
    (cpm) => {
      const frames: FormFrame[] = Array.from({ length: 120 }, (_, i) => ({
        t: i * (1000 / 30),
        elbowAngleDeg: { left: 170, right: 170 },
        shoulderOverWristOffset: 0,
        wristY: 0.6 + 0.02 * Math.cos((2 * Math.PI * cpm * (i / 30)) / 60),
        confidence: 0.9,
      }));
      expect(Math.abs((videoRateCpm(frames) ?? 0) - cpm)).toBeLessThanOrEqual(4);
    },
  );

  it('no rhythm → null', () => {
    const frames: FormFrame[] = Array.from({ length: 120 }, (_, i) => ({
      t: i * 33,
      elbowAngleDeg: { left: 170, right: 170 },
      shoulderOverWristOffset: 0,
      wristY: 0.6,
      confidence: 0.9,
    }));
    expect(videoRateCpm(frames)).toBeNull();
  });
});
