# ReStart

**Practice the skill that restarts a heart.**

ReStart is a CPR skill coach that turns the phone you already own into a real-time feedback trainer. Put the phone flat on a firm cushion, stack your hands on it and push: ReStart measures every compression's **depth**, **rate**, **release** and **pauses**, coaches you with one clear cue at a time, and books your next 2-minute refresher before the skill fades. Pair a laptop and its camera also checks your **arm form**. Everything runs on the device, offline, with no account.

> ReStart is a practice tool aligned to the AHA 2025 guidelines. It does not provide CPR certification, diagnose, or replace a CPR class. **In a real emergency, call 911.**

![CI](https://img.shields.io/badge/CI-lint%20%C2%B7%20typecheck%20%C2%B7%20tests%20%C2%B7%20build-30A46C) · 117 unit tests · TypeScript strict · PWA, works offline

## Try it in 60 seconds

- **Online:** open the deployed link on a phone (HTTPS is required for the motion sensor and camera). No phone? Press **Try Demo mode**: a simulated learner runs through the real pipeline and scoring.
- **Locally:**

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 117 unit tests
npm run build    # production build in dist/
```

## What it does (features F1-F15, playbook §9)

| ID  | Feature                                                                                               | Where                                                      |
| --- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| F1  | Phone practice (accelerometer)                                                                        | `src/sensing/accel/*`, `src/ui/screens/Session.tsx`        |
| F2  | Session report (score, 1 strength, 1 fix)                                                             | `src/session/scorer.ts`, `src/ui/screens/Report.tsx`       |
| F3  | Guided calibration (permission, stillness, surface)                                                   | `src/ui/screens/Placement.tsx`                             |
| F4  | Laptop coach (camera arm form)                                                                        | `src/sensing/pose/*`, `src/ui/screens/Coach.tsx`           |
| F5  | Offline phone↔laptop pairing (WebRTC + QR)                                                            | `src/pairing/*`, `src/ui/screens/Pair.tsx`                 |
| F6  | Decay-aware refresher scheduler + .ics                                                                | `src/schedule/*`                                           |
| F7  | 5 micro-lessons                                                                                       | `src/content/lessons.ts`, `src/ui/screens/Learn.tsx`       |
| F8  | Teacher skills-check station, CSV + print                                                             | `src/teacher/*`, `src/ui/screens/Teacher.tsx`              |
| F9  | Scenario drills                                                                                       | `src/content/scenarios.ts`, `src/ui/screens/Scenarios.tsx` |
| F10 | Progress, streaks, badges, forecast                                                                   | `src/ui/screens/Progress.tsx`, `progressLogic.ts`          |
| F11 | Accessibility pack (contrast, large type, visual metronome, captions, reduced motion, Spanish toggle) | `src/ui/tokens.css`, `src/ui/i18n/strings.ts`              |
| F12 | Result hand-off by QR                                                                                 | `src/pairing/qrSignal.ts`, Report + Teacher screens        |
| F13 | Child / infant targets                                                                                | `src/science/ahaTargets.ts`                                |
| F15 | Research mode + CSV exports                                                                           | `src/ui/screens/Settings.tsx`, `src/teacher/exportCsv.ts`  |
| —   | Demo mode (simulated learner)                                                                         | `src/sensing/simulatedSource.ts`                           |

F14 (ESP32 sensor puck) is a COULD-tier item and is not built.

## Judge's map: the 8 most important files

1. **`src/sensing/accel/depthEstimator.ts`**: turns one compression's acceleration into a depth in cm. Double integration drifts, so it integrates per compression and removes the linear trend from velocity and position (the hands are still at the top of every push). Proven by synthetic tests: 5.5 cm at 110/min with noise and bias recovers 5.5 cm ± 0.05 cm on average.
2. **`src/sensing/accel/accelPipeline.ts`**: the streaming pipeline: gravity direction → vertical acceleration → 0.5-5 Hz band-pass → rough displacement → cycle detection → precise per-cycle depth → `CompressionEvent`.
3. **`src/sensing/accel/cycleDetector.ts`**: hysteresis peak detector that splits the stream into individual pushes (250 ms minimum spacing, prominence threshold).
4. **`src/sensing/pose/formMetrics.ts`**: camera form: elbow angle from 3-D world landmarks (locked ≥ 160°), shoulders-over-hands offset (≤ 15 % of torso), and rate from the wrist signal by autocorrelation.
5. **`src/session/scorer.ts`**: the 0-100 score: `0.40·depth + 0.30·rate + 0.15·release + 0.15·(form or flow)`, capped at 59 when hands-off time exceeds 20 %, plus exactly one strength and one fix.
6. **`src/session/sessionMachine.ts`**: the single state machine (idle → placement → countdown → active ⇄ paused → done/aborted) with its transition table in the header; every row is tested.
7. **`src/schedule/decayScheduler.ts`**: predicted score decays as `S·e^(−t/τ)`; τ grows after strong sessions and shrinks after weak ones; the next refresher is booked when the prediction would cross 70.
8. **`src/pairing/rtcPeer.ts`**: server-free WebRTC data channel; the offer and answer travel as QR codes (`qrSignal.ts`), and `clockSync.ts` aligns the two clocks NTP-style.

All guideline numbers live in **`src/science/ahaTargets.ts`** with their citation above each constant.

## Architecture

```
PHONE                                         LAPTOP
DeviceMotion (60-100 Hz)                      Webcam 640×480 → MediaPipe PoseLandmarker (on-device)
  → gravity → band-pass → cycle detection       → elbow angle, shoulder offset, wrist-rate → FormFrame
  → per-cycle depth → CompressionEvent          → Fuser: depth/release from phone, form from camera,
  → Session engine (state machine)                 15 cpm rate cross-check ("phone under your hands?")
  → Cue engine (audio, haptic, visual)          → same Scorer + Cue engine (shared TypeScript)
  → Scorer → Report → Decay scheduler (.ics)
  → IndexedDB (Dexie)                ── WebRTC data channel, QR signaling, no server ──
```

Decisions and the reasons for them are in [`docs/adr/`](docs/adr). Requirements with acceptance criteria are in [`docs/requirements.md`](docs/requirements.md).

## Tests and validation

- `npm test`: 117 unit tests: filters (−3 dB within 5 %), depth estimator (100 noisy cycles), streaming pipeline (depth sweep 3-7 cm × 80-140/min within 2 mm), hands-off detection, scorer, every state-machine transition, cue priority, scheduler histories, pose geometry, video rate, clock sync, QR packing, CSV, calendar files, and a full 60 s session through the real engine.
- `npm run build` then `npm run e2e`: 4 browser tests (demo session to report, phone-width layout, offline). Set `E2E_URL` to test the live site.
- `npm run coverage`: about 89 % of lines in `src/sensing`, `src/session`, `src/schedule`, `src/teacher`.
- **Real-world accuracy has not been measured yet.** The validation study (slow-motion video against a ruler, 10 volunteers × 3 surfaces) is described in [`docs/validation-study.md`](docs/validation-study.md); its results belong there once collected. Published phone-accelerometer studies report about ±4-5 mm.

## Privacy

Everything stays on this device. No account, no ads, no analytics, no network calls after the app loads. The camera image is analysed frame by frame in memory and never recorded or uploaded. Teacher mode stores initials only. Settings → **Delete all my data** removes everything.

## Accessibility

WCAG 2.2 AA contrast checked for every text/background pair (see `DESIGN.md`), 48 px touch targets, colour + shape + word for every status, a visual pulse ring for the metronome (iPhones cannot vibrate), vibration on Android, spoken cues, high-contrast + large type, reduced motion, keyboard focus rings, screen-reader labels and a Spanish UI toggle.

## AI use disclosure

Generative AI (Claude) helped write this code under the 2027-2028 TSA rules that permit GenAI. Every change is logged in [`docs/ai-log.md`](docs/ai-log.md), including what the AI got wrong and how it was caught. The team must be able to explain every file.

## Credits and licenses

- Code: MIT (see `LICENSE`).
- MediaPipe Tasks Vision and the Pose Landmarker Lite model: Apache-2.0, Google.
- Inter typeface: SIL Open Font License 1.1 (self-hosted via @fontsource-variable/inter).
- qrcode (MIT), jsQR (Apache-2.0), lz-string (MIT), Dexie (Apache-2.0), React (MIT), Zustand (MIT).
- Guideline targets: American Heart Association. (2025). _2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care._
- Illustrations, icons and the metronome sound are original to this project.
