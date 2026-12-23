/**
 * sessionMachine.ts
 * Purpose: the single state machine that decides "what happens when" during practice.
 * Input: actions (button taps, timer ticks). Output: the next state.
 * Serves: F1, F2, F8. Playbook §14 ("a single session state machine") and Prompt 3.
 *
 * TRANSITION TABLE (anything not listed is illegal and is ignored):
 *
 *   state       | action    | next state
 *   ------------|-----------|-----------
 *   idle        | PLACE     | placement
 *   idle        | START     | countdown     (skip placement once calibrated)
 *   placement   | START     | countdown
 *   placement   | ABORT     | aborted
 *   countdown   | GO        | active
 *   countdown   | ABORT     | aborted
 *   active      | PAUSE     | paused
 *   active      | FINISH    | done
 *   active      | ABORT     | aborted
 *   paused      | RESUME    | active
 *   paused      | FINISH    | done
 *   paused      | ABORT     | aborted
 *   done        | RESET     | idle
 *   aborted     | RESET     | idle
 *
 * Why a table: it can be drawn on a whiteboard, and the tests check every row.
 */

/** Every state a practice session can be in. */
export type SessionState =
  'idle' | 'placement' | 'countdown' | 'active' | 'paused' | 'done' | 'aborted';

/** Everything that can happen to a session. */
export type SessionAction =
  'PLACE' | 'START' | 'GO' | 'PAUSE' | 'RESUME' | 'FINISH' | 'ABORT' | 'RESET';

/** The table above, as data. */
export const TRANSITIONS: Record<SessionState, Partial<Record<SessionAction, SessionState>>> = {
  idle: { PLACE: 'placement', START: 'countdown' },
  placement: { START: 'countdown', ABORT: 'aborted' },
  countdown: { GO: 'active', ABORT: 'aborted' },
  active: { PAUSE: 'paused', FINISH: 'done', ABORT: 'aborted' },
  paused: { RESUME: 'active', FINISH: 'done', ABORT: 'aborted' },
  done: { RESET: 'idle' },
  aborted: { RESET: 'idle' },
};

/**
 * Pure transition function.
 * @returns the next state, or the same state if the action is not allowed here
 */
export function transition(state: SessionState, action: SessionAction): SessionState {
  return TRANSITIONS[state][action] ?? state;
}

/** Is this action legal from this state? */
export function canTransition(state: SessionState, action: SessionAction): boolean {
  return TRANSITIONS[state][action] !== undefined;
}
