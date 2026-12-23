# Architecture decision records

Each record: the decision, why, and what we rejected. Say the "why" to judges.

## ADR 001: Web app (PWA), not native

**Decision.** One TypeScript/React codebase served as an installable Progressive Web App.
**Why.** Runs on iPhone, Android, Chromebook, Windows and Mac from a single link; works offline through a service worker; judges can open the repo and run it.
**Rejected.** Native iOS/Android apps (two codebases, app-store review, judges cannot run them).

## ADR 002: All processing on the device

**Decision.** Sensor maths and pose estimation run in the browser. No backend.
**Why.** Privacy (no video leaves the device), works without Wi-Fi at Nationals, zero hosting cost for schools.
**Rejected.** Cloud pose estimation (privacy, needs internet).

## ADR 003: Depth from the accelerometer only

**Decision.** Depth and release come from the phone's accelerometer; the camera only measures arm form and (as a cross-check) rate.
**Why.** Published validation: phone accelerometers estimate depth within about ±4-5 mm; a 2024 MediaPipe study found camera depth had "major inaccuracies" while rate agreed well.
**Rejected.** Camera depth.

## ADR 004: WebRTC + QR signaling

**Decision.** The laptop and phone talk over a WebRTC data channel with `iceServers: []`; the offer and answer are exchanged as QR codes.
**Why.** A peer-to-peer link with no server and no internet; works on a phone hotspot with mobile data off.
**Limit.** Both devices must be on the same network. If pairing fails, phone-only mode is complete and results can be handed over by QR (F12).

## ADR 005: Shared core

**Decision.** The scorer, cue engine and state machine are the same TypeScript modules on both devices.
**Why.** Tested once; the phone and laptop can never disagree about a score.

## ADR 006: Event-sourced sessions

**Decision.** Every compression is stored as an event; reports and teacher exports are computed from the log.
**Why.** Reproducible: a unit test recomputes a stored session's score from its events and checks they match.

## ADR 007: Offline strategy

**Decision.** The app shell (≈1 MB) is precached on first visit. The 20 MB pose model and WebAssembly runtime are cached the first time the Laptop Coach opens (CacheFirst) and are loaded with a dynamic import.
**Why.** Phone-only learners never download the vision model; the laptop still works offline after one use.

## ADR 008: Hosting on Cloudflare Workers static assets

**Decision.** The built `dist/` folder is served by a Cloudflare Worker (static assets only, no server code) at a `workers.dev` address.
**Why.** Always-on HTTPS (required for DeviceMotion and getUserMedia), global CDN, free tier, deploys in seconds with `npm run deploy`. GitHub Pages is an equally valid alternative (playbook §15).

## ADR 009: Hash routing and a hand-written router

**Decision.** Routes look like `#/practice`. The router is 60 lines in `src/ui/router.ts`.
**Why.** Works on any static host and offline with no rewrite rules; small enough to explain.

## ADR 010: Brand red for buttons, one step deeper

**Decision.** Primary buttons use `#D6383E`; the pinned brand red `#E5484D` stays on the logo, marks and chart dots.
**Why.** White 16 px text on `#E5484D` is 3.91:1, below WCAG AA (4.5:1). `#D6383E` is 4.67:1 and reads as the same red.
