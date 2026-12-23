# ReStart design system

The look says **calm medical coach**: not a video game, not a hospital chart. Light, warm paper everywhere a learner reads; a dark "night" surface while practising, where the depth ring is the one lit object (glanceable from 1.5 m, easy on OLED batteries). Tokens live in `src/ui/tokens.css`; source of truth is playbook §11.

## Signature

**The depth ring.** A 270° gauge from 0 to 8 cm with the 5-6 cm target band painted in, a fill that follows the hands live, a marker at the last measured push, and an outer ring that pulses with the 110/min metronome. It appears on the Welcome screen (driven by the simulated learner), the session and the laptop coach. Nothing else on a screen competes with it.

## Colour

| Token             | Hex     | Role                                                                   |
| ----------------- | ------- | ---------------------------------------------------------------------- |
| `--rs-heart`      | #E5484D | Brand red: logo, marks, chart dots                                     |
| `--rs-heart-fill` | #D6383E | Primary button fill (white text 4.67:1)                                |
| `--rs-heart-ink`  | #C4282E | Red as text or border on paper (5.46:1)                                |
| `--rs-ink`        | #11181C | Text on light; the night surface                                       |
| `--rs-paper`      | #FBFAF8 | App background                                                         |
| `--rs-good`       | #30A46C | In target                                                              |
| `--rs-low`        | #F5A524 | Too shallow / too slow (amber coaching, never red)                     |
| `--rs-high`       | #3E63DD | Too deep / too fast (blue, distinct from amber for colour-blind users) |
| `--rs-muted`      | #687076 | Secondary text (4.83:1 on paper, 4.58:1 on sunk surface)               |

Every status uses colour **and** a shape **and** a word (arrow up + "Push harder"). Red is never used to mean "error".

### Measured contrast (WCAG 2.2)

ink on paper 17.19 · muted on paper 4.83 · heart-ink on paper 5.46 · white on button 4.67 · good-ink on paper 5.10 · low-ink on paper 5.68 · night text 15.79 · night muted 7.91 · cue green 10.49 · cue amber 11.51 · cue blue 9.67 · blue ring (UI, 3:1 rule) 3.44.

## Type

Inter Variable, self-hosted (OFL). One family. Tabular numerals for every live number. Live depth scales with the ring (21 % of its width); labels 14-16 px; body ≥ 16 px. Headings 650, labels 600, body 400. Sentence case throughout; no tracked capitals.

## Space, shape, motion

Spacing 4 · 8 · 12 · 16 · 24 · 32 · 48. Radius 14 (cards), 10 (fields, notes), pill (buttons, segmented controls). Touch targets ≥ 48 px. Shadows are offset and soft. Motion: 120 ms ease-out per compression on the ring, 200 ms for state changes, one beat pulse; everything becomes instant under reduced motion.

## Components

Depth ring, rate strip (80-140 with the 100-120 band, needle moves by transform), cue banner (one instruction, 2 s minimum, spoken once), pose overlay (6 joints, 6 px lines, green locked / amber bent), report (score dial, three bars, per-push timeline, one strength, one fix), freshness meter (5-cell battery), row lists for navigation (not card grids), segmented controls, switches.

## Copy

Cues are 2-4 words, verb first: "Push harder", "Slow down", "Let it rise", "Lock your elbows". Never shame: "Not quite yet", "Needs practice". Numbers always carry units; depth shows inches in brackets on reports. American English.
