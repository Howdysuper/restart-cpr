/** cueEngine.test.ts — priority order and the 2-second minimum display (playbook §11). */
import { describe, expect, it } from 'vitest';
import { CueDebouncer, cueById, MIN_CUE_DISPLAY_MS, pickCue } from '../../src/session/cueEngine';
import type { CompressionEvent } from '../../src/sensing/types';

const ev = (depthCm: number, rateCpm: number, releaseQ = 1, n = 6): CompressionEvent[] =>
  Array.from({ length: n }, (_, i) => ({
    t: i * 545,
    depthCm,
    periodMs: 60000 / rateCpm,
    releaseQ,
    source: 'accel',
  }));

describe('pickCue priority', () => {
  it.each([
    ['no pushes yet → start', { events: [], msSinceLast: 500 }, 'start'],
    ['3 s pause → keep going', { events: ev(5.5, 110), msSinceLast: 3000 }, 'keepGoing'],
    [
      'rate mismatch → check phone',
      { events: ev(5.5, 110), msSinceLast: 100, rateMismatch: true },
      'checkPhone',
    ],
    ['shallow → push harder', { events: ev(4.0, 110), msSinceLast: 100 }, 'pushHarder'],
    ['deep → ease off', { events: ev(7.0, 110), msSinceLast: 100 }, 'easeOff'],
    ['leaning → let it rise', { events: ev(5.5, 110, 0.2), msSinceLast: 100 }, 'letItRise'],
    ['slow → speed up', { events: ev(5.5, 90), msSinceLast: 100 }, 'speedUp'],
    ['fast → slow down', { events: ev(5.5, 130), msSinceLast: 100 }, 'slowDown'],
    [
      'bent elbows → lock',
      {
        events: ev(5.5, 110),
        msSinceLast: 100,
        form: { elbowAngleDeg: 140, shoulderOffset: 0.05, visible: true },
      },
      'lockElbows',
    ],
    [
      'shoulders behind → shoulders over',
      {
        events: ev(5.5, 110),
        msSinceLast: 100,
        form: { elbowAngleDeg: 170, shoulderOffset: 0.3, visible: true },
      },
      'shouldersOver',
    ],
    [
      'out of view → move into view',
      {
        events: ev(5.5, 110),
        msSinceLast: 100,
        form: { elbowAngleDeg: 170, shoulderOffset: 0, visible: false },
      },
      'moveIntoView',
    ],
    ['all good → good', { events: ev(5.5, 110), msSinceLast: 100 }, 'good'],
    [
      'depth beats rate (shallow AND fast)',
      { events: ev(4.0, 130), msSinceLast: 100 },
      'pushHarder',
    ],
  ])('%s', (_name, input, expected) => {
    expect(pickCue(input).id).toBe(expected);
  });
});

describe('CueDebouncer', () => {
  it('keeps a cue for at least 2 s, then switches', () => {
    const d = new CueDebouncer();
    expect(d.update(cueById('pushHarder'), 0)).toEqual({
      cue: cueById('pushHarder'),
      changed: true,
    });
    expect(d.update(cueById('good'), 500).cue.id).toBe('pushHarder');
    const later = d.update(cueById('good'), MIN_CUE_DISPLAY_MS + 1);
    expect(later).toEqual({ cue: cueById('good'), changed: true });
  });

  it('does not report a change when the same cue repeats', () => {
    const d = new CueDebouncer();
    d.update(cueById('good'), 0);
    expect(d.update(cueById('good'), 5000).changed).toBe(false);
  });
});
