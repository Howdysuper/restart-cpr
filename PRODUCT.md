# Product

<!-- impeccable:product-schema 1 -->

> Source: the team's ReStart playbook (TSA Software Development 2026-27). Facts below are taken from that brief; nothing here was invented. Items marked _(inferred)_ were not asked in an interview because the user asked for the build to proceed directly from the playbook.

## Platform

web

## Stack

React 19 + Vite + TypeScript (strict), CSS Modules + tokens.css, Zustand, Dexie (IndexedDB), vite-plugin-pwa, Vitest, Playwright. Fixed by the playbook (Section 15). Static hosting over HTTPS; deployed to Cloudflare Workers static assets _(the user asked for an always-on link)_.

## Users

- Lifetime Wellness students (about 15) who learned CPR once on a manikin and need to pass a skills check and keep the skill.
- Health/PE teachers who must skills-test a class of ~30 with 4 manikins and no data.
- Parents and coaches refreshing hands-only CPR before a season.
- Designed-for accessibility personas: low vision, deaf/hard of hearing, ADHD.

## Product Purpose

A CPR skill coach that turns a phone (and optionally a laptop) into a real-time feedback trainer: it measures compression depth, rate, release and pauses, checks arm form with the laptop camera, and schedules short refreshers before the skill fades (6-8 months after school training). Success: depth MAE ≤ 6 mm, rate MAE ≤ 3 cpm, and a learner who can push 5-6 cm at 100-120 per minute months later.

## Positioning

Uses the phone already in the learner's pocket as the feedback "manikin": accelerometer for depth (validated ±4-5 mm), camera only for form and rate, all on-device and offline, plus a decay-aware refresher scheduler. Videos and posters cannot see the learner's hands; class manikins cannot go home.

## Operating Context

Practised kneeling on the floor with the phone on a firm cushion under the hands; the screen is read from ~1.5 m, often via a paired laptop. Classroom skills-check stations. Competition demo at TSA Nationals with no Wi-Fi (phone hotspot only), a judge doing 20-30 s of compressions.

## Capabilities and Constraints

- Features F1-F15 per playbook Section 9 (phone practice, report, calibration, laptop camera coach, offline QR/WebRTC pairing, decay scheduler, learn mode, teacher skills-check, scenarios, progress, accessibility pack, QR result handoff, research CSV export).
- Not a certification, diagnostic or emergency device. First screen: "Real emergency? Call 911."
- No account, no server at runtime, no video recorded or uploaded, initials only in teacher mode.
- No school or student names anywhere (team ID only).
- AHA 2025 targets live in one cited file.

## Brand Commitments

- Name "ReStart"; tagline "Practice the skill that restarts a heart."
- Tone: calm, confident, coach-like. Never gory, never fear-based. Cues 2-4 words, verb first. "Needs practice", never "Fail".
- Design system pinned in playbook Section 11 (tokens, Inter with tabular numerals, depth ring, rate strip, cue banner, pose overlay, report card, freshness meter).

## Evidence on Hand

Cited statistics in the playbook (CARES, AHA 2025, 2025 meta-analyses). No validation-study results yet: accuracy numbers from the team's own study must not be fabricated; the app shows design targets, not measured results.

## Product Principles

1. One cue at a time.
2. Glanceable from 1.5 m.
3. Measure, then celebrate: one strength, one fix.
4. Works anywhere: offline, no account, no ads, no upload.
5. Honest science: every target cites AHA 2025.

## Accessibility & Inclusion

WCAG 2.2 AA; touch targets ≥ 48 px; colour + shape + word for every status; visual metronome (iOS has no vibrate), haptics on Android, captions, reduced motion, high-contrast + large type, screen-reader labels, Spanish UI strings as a toggle.
