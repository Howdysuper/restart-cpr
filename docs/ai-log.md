# AI log

Every AI-assisted change, the same day (playbook §22 rule). This feeds the Resources and AI Reflection PDF (playbook §25). Format: date · tool · what was asked · what we changed · what was wrong and how it was caught.

## 2026-12-03 · Claude (Opus 5.5, Claude Code)

**Asked.** Build the ReStart PWA from the playbook (Sections 9-21), milestones M0-M7, then deploy it.

**Produced.** Repository scaffold (Vite, React 19, TypeScript strict, ESLint, Prettier, Vitest, CI); accelerometer pipeline; pose metrics; fusion; WebRTC/QR pairing; scorer, cue engine, state machine, session engine; decay scheduler and .ics; lessons, scenarios, teacher station, progress, settings; 117 unit tests; docs.

**What the AI got wrong, and how it was caught** (keep adding to this list: it is what makes the reflection "critical"):

1. **Duty cycle assumed the window started at the top of a push.** The detection signal is band-passed, so its "tops" are phase-shifted. Depth is unaffected over a full period, but release quality was wrong. Caught by reasoning through the filter phase; fixed with a wrap-around top→bottom calculation in `measureCycle`.
2. **Gravity subtraction used the filtered vector's length.** Compression ripple leaks into the length of a low-passed gravity vector. Fixed by using the filter only for the direction and the known 9.80665 m/s² for the length (`gravity.ts`).
3. **The per-cycle noise test was impossible as first written** ("every one of 100 noisy cycles within 2 mm"). Double-integrated white noise leaves about 2.2 mm worst case. The test now asserts honest statistics (95 % within 2 mm, all within 3 mm, mean within 0.5 mm).
4. **Video rate returned a value for a motionless wrist** (floating-point dust in a flat signal). Caught by the "no rhythm → null" test; fixed with a minimum-motion check.
5. **`pause()` published its snapshot before recording the pause time,** so the timer flashed 0:00. Caught by the session-engine unit test.
6. **React StrictMode aborted engines created in `useMemo`.** Caught in the browser (the demo ring did not move); fixed by creating the engine inside the same effect that aborts it.
7. **Demo learner switched depth mid-push,** producing an impossible 7.9 cm reading. Caught on screen; the simulator now changes parameters only at the top of a cycle, with a test.
8. **Teacher "Save result" reopened the saved result** (a stale closure). Caught while clicking through the teacher flow.
9. **Brand red failed contrast for white button text (3.91:1).** Caught by computing WCAG ratios; buttons use a deeper shade (ADR 010).

**Verification.** All algorithms have unit tests with known answers; the UI was clicked through in a browser at phone and laptop sizes; design reviews were run with the Impeccable detector, the Better Design reviewer and the Unslop checklist.

**Still to verify by the team.** Real-device accuracy (validation study), real phone sample rates, pairing on a phone hotspot, camera form agreement with a human rater, pediatric target wording.

## 2026-12-22 · Claude (Opus 5.6, Claude Code)

**Asked.** Finish checking the build and the live site.

**Found by clicking through, and fixed:**

1. **The live session page scrolled sideways** once a rate appeared: the needle's full-width rail was pushed past the edge. Fixed by clipping the page (`session.module.css`, `coach.module.css`).
2. **"Begin" was below the fold** on short screens. The ring now shrinks to fit the screen height.
3. **The target text ran into the 0 and 8 labels** on a small ring. It now sits in the gap under the arc.
4. **The info icon shrank** in notes with more than one line.
5. **Sizes were in px,** which ignore a reader's larger font setting. Most are now rem.

**Added.** Browser tests in `tests/e2e` for the session, phone-width layout and offline use.
