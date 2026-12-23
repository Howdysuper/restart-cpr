# Manual device and pairing tests

Browser-only parts (motion permission, camera, Web Audio, WebRTC) cannot be unit-tested; run this list on real devices before each competition.

## Device matrix

| Check                                           | iPhone Safari | Android Chrome | Windows Chrome/Edge | Chromebook |
| ----------------------------------------------- | ------------- | -------------- | ------------------- | ---------- |
| Motion permission prompt appears on tap (iOS)   |               | n/a            | n/a                 | n/a        |
| Calibration shows ≥ 50 Hz                       |               |                | n/a                 | n/a        |
| 5 practice pushes detected                      |               |                | n/a                 | n/a        |
| Metronome audible; pulse ring visible           |               |                |                     |            |
| Vibration on beat                               | n/a (no API)  |                | n/a                 | n/a        |
| Works in airplane mode after one load           |               |                |                     |            |
| Camera coach ≥ 20 fps on battery                | n/a           | n/a            |                     |            |
| 200 % zoom, keyboard-only, screen reader labels |               |                |                     |            |

## Pairing (F5, playbook Prompt 5)

1. **Phone hotspot, mobile data OFF.** Laptop joins the hotspot. Laptop: Pair → This is the laptop. Phone: Pair → This is the phone → scan. Laptop scans the phone's code. Expect "Connected" in < 20 s and events on the laptop ring with < 100 ms delay.
2. **School Wi-Fi.** Same steps. Some networks block device-to-device traffic (client isolation): expect the fallback message.
3. **No network at all.** Expect the fallback after the timeout → phone-only mode → finish a session → Show result QR → Teacher → Import result by QR.
