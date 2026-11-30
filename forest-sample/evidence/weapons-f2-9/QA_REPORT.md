# F2.9 independent QA

Runtime candidate: `b9eff3b14dbf216ef06307c2d4c89cc405ca9fef`.

- Public fresh profile: only 青锋 owned at first. Native CDP touch legitimately defeated the official guardian trial at 29.7655 simulated seconds, HP 118, earning one 玄铁.
- Loot entered the library without automatic equipment. Selecting 玄铁 left current 青锋 damage 4 / interval 0.765 intact. A real touch pan exposed the carry-and-restart button. The next run used 玄铁 damage 5 / interval 0.9775.
- The entire browser process then closed. A second process using the same earned profile restored both owned swords and equipped 玄铁. This is localStorage persistence, not cloud save.
- 25 seconds continuous original-speed primary take includes finishing the actual fight, loot, comparison, next-run selection, native modal pan, and new-sword combat. Later process restart is a separate test and recording.
- Active-play frame intervals only: 1,387 intervals, 59.9157 FPS, P95 16.8 ms, maximum 33.3 ms. Result/equipment pauses and run reset are excluded. This is cloud Linux Chromium software Canvas2D, 390×844 DPR1; no physical iPhone or WeChat performance claim.
- 31/31 actual network responses matched the frozen manifest by bytes and SHA256, all HTTP 200. No page errors or failed requests. Runtime source stayed frozen during the run.
- All 1,497 render samples used the current run sword, 28 body and hand poses / 2 weapon caches, no fallback, old blade removed, zero foot-root drift. Guard-to-tip lengths matched 22/27 CSS px.
- Same-camera normal62 screenshots: 390×844 DPR2, identical camera, zoom, feet, and actual hero scale. Both idle images and a normal attack frame were inspected: thin pale 青锋 and broader dark 玄铁 differ visibly, with no second old blade or detached hand observed. Natural attack-clock frames were paused solely for diagnostic stills.
- WebKit compatibility: 7 checks passed with zero errors/failed requests. Both-owned fixture was imported from actual earned localhost gameplay and is explicitly labelled. Separate synthetic SecurityError storage fixture stayed playable and displayed “当前无法保存 · 仅本次打开有效”. WebKit button/scroll locator assistance is separate from the real native Chromium modal pan; no physical-device or WebKit FPS claim.
- Independent CPU integration: 7 checks. Full first-level pure-public-API CPU victory: both swords, actual elite drop and normal map progression, 2/2. Those are CPU simulations, not native browser full-story wins.

## Retained QA failure

`local-first-offscreen-start/test.json` retains an initial harness failure: it tapped the carry button below the viewport after real earning/equipment, then timed out. A second browser process with that genuinely earned profile and actual native modal pan succeeded (`first-earned-profile-reopen/test.json`). The corrected harness then passed complete new local and public profiles. No runtime source was changed to conceal this failure.

## Publication

Published: [summary](public-test.json), [validation](public-validation.json), [full session](public-native-session.json), [WebKit](webkit-compat.json), [normal62 metadata](normal62-metadata.json), and selected normal-camera screenshots. Cookie/storage-state files and persistent browser profile directories are excluded.

Root completed actual encoded marker calibration (host correction −0.744613s, ≤40ms quantization), exported [24.952s original-speed MP4](weapons-touch-25s.mp4) with the real game audio, and directly reopened the public default-seed entry at requested DPR3/game cap2 for native movement, multi-touch frost, pause and library close checks. See [video metadata](video-info.json) and [final direct open](public-final-open.json).
