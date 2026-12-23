# Requirements (playbook §9) and status

MUST = required for State · SHOULD = by Nationals · COULD = if time allows. "Built" means the code exists and its automated tests pass; "device check" means it still needs the manual tests in `device-test.md`.

| ID  | Feature                        | Acceptance criteria                                                                                     | Tier   | Status                                                                        |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| F1  | Phone practice (accelerometer) | Depth MAE ≤ 6 mm, rate MAE ≤ 3 cpm on the validation rig; UI updates ≤ 150 ms after each compression    | MUST   | Built; synthetic error ≤ 2 mm; real-world accuracy needs the validation study |
| F2  | Session report                 | Numbers match raw logs in tests                                                                         | MUST   | Built; test recomputes stored score from events                               |
| F3  | Guided calibration             | Permission from a tap, placement guide, 5 s stillness, surface check                                    | MUST   | Built; device check                                                           |
| F4  | Laptop coach (camera form)     | ≥ 20 fps mid-range laptop; form flags agree with a human rater ≥ 85 %                                   | MUST   | Built; model verified in browser; needs labelled-frame agreement study        |
| F5  | Offline pairing                | Pairs < 20 s on a hotspot with data off; latency < 100 ms                                               | MUST   | Built; device check                                                           |
| F6  | Decay-aware scheduler          | Unit tests on scripted histories; .ics download                                                         | MUST   | Built and tested                                                              |
| F7  | 5 micro-lessons                | Plain language, captions, original illustrations, 30 s practice each                                    | MUST   | Built                                                                         |
| F8  | Teacher skills-check           | Class code, initials only, 2-min standardized test, checklist, CSV + print                              | SHOULD | Built; CSV tested                                                             |
| F9  | Scenario drills                | Story, timed decisions, compressions with distractions                                                  | SHOULD | Built (2 scenarios)                                                           |
| F10 | Progress dashboard             | History, streak, bests, freshness forecast, consistency badges                                          | SHOULD | Built                                                                         |
| F11 | Accessibility pack             | High contrast + large type, visual + haptic metronome, captions, labels, reduced motion, Spanish toggle | SHOULD | Built; screen-reader pass on devices                                          |
| F12 | Result hand-off by QR          | Phone shows result QR; teacher/laptop imports it                                                        | SHOULD | Built                                                                         |
| F13 | Child / infant modes           | AHA 2025 Pediatric BLS targets                                                                          | COULD  | Targets in place; verify wording before release                               |
| F14 | Sensor puck (ESP32)            | Web Serial, 200 Hz                                                                                      | COULD  | Not built                                                                     |
| F15 | Research mode                  | Anonymous CSV export of sessions, pushes and raw samples                                                | MUST   | Built                                                                         |

## Non-goals (say these to judges)

ReStart does not certify anyone, does not diagnose, is not for use during a real emergency (every screen links to 911), does not record or upload video, and does not require an account.
