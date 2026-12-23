/** sessionMachine.test.ts — every row of the transition table, and no illegal moves. */
import { describe, expect, it } from 'vitest';
import {
  canTransition,
  transition,
  TRANSITIONS,
  type SessionAction,
  type SessionState,
} from '../../src/session/sessionMachine';

const STATES = Object.keys(TRANSITIONS) as SessionState[];
const ACTIONS: SessionAction[] = [
  'PLACE',
  'START',
  'GO',
  'PAUSE',
  'RESUME',
  'FINISH',
  'ABORT',
  'RESET',
];

describe('sessionMachine', () => {
  it.each([
    ['idle', 'PLACE', 'placement'],
    ['idle', 'START', 'countdown'],
    ['placement', 'START', 'countdown'],
    ['placement', 'ABORT', 'aborted'],
    ['countdown', 'GO', 'active'],
    ['countdown', 'ABORT', 'aborted'],
    ['active', 'PAUSE', 'paused'],
    ['active', 'FINISH', 'done'],
    ['active', 'ABORT', 'aborted'],
    ['paused', 'RESUME', 'active'],
    ['paused', 'FINISH', 'done'],
    ['paused', 'ABORT', 'aborted'],
    ['done', 'RESET', 'idle'],
    ['aborted', 'RESET', 'idle'],
  ] as [SessionState, SessionAction, SessionState][])('%s --%s--> %s', (from, action, to) => {
    expect(transition(from, action)).toBe(to);
    expect(canTransition(from, action)).toBe(true);
  });

  it('every action not in the table leaves the state unchanged', () => {
    let illegal = 0;
    for (const s of STATES) {
      for (const a of ACTIONS) {
        if (!canTransition(s, a)) {
          expect(transition(s, a)).toBe(s);
          illegal++;
        }
      }
    }
    expect(illegal).toBe(STATES.length * ACTIONS.length - 14);
  });

  it('a full happy path ends in done', () => {
    const path: SessionAction[] = ['PLACE', 'START', 'GO', 'PAUSE', 'RESUME', 'FINISH'];
    expect(path.reduce<SessionState>(transition, 'idle')).toBe('done');
  });
});
