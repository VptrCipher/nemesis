# NEMESIS • Formation Strike 3D

[Play 3D](https://vptrcipher.github.io/nemesis/3d/) · [Judge Mode](https://vptrcipher.github.io/nemesis/3d/?judge=1) · [Windows x64](https://github.com/VptrCipher/nemesis/releases/download/v2.0.0-preview/NEMESIS-3D-Windows.zip) · [Demo video](https://github.com/VptrCipher/nemesis/releases/download/v2.0.0-preview/NEMESIS-3D.mp4) · [Risk review and scoring](STRATEGY.md)

**Development prototype.** This branch was built and tested on an AMD Ryzen 5 4600G Windows PC. Game for Good 2026 rule g requires Intel Windows PCs for all development, testing and demonstration. Participation requires organizer clarification. No Intel hardware results, human-subject study or competition entry are claimed here.

![3D fighter and title](docs/formation.png)

Inspired by Galaga (Namco, 1981). The original aircraft, scenery, sound, formations and rules reinterpret the formation-shooter loop in a forward-scrolling 3D canyon. Three.js renders the volume in WebGL 2. The player steers within a moving rail plane. Targets form ranks at different depths, descend on curved paths, cross the player's plane and regroup. Shot collisions require overlap in both lane and depth. The lower and upper sights show the firing line at 12 and 33 metres. The cliffs are scenery.

The [earlier 2D game](https://vptrcipher.github.io/nemesis/) remains available separately.

## Judge walkthrough

1. Enable the local recorder when starting. Fly Ember Strait to see classic formation attacks. The rear rank is exposed. Shields on the front rank drop when each dive begins.
2. Aim the upper sight over a vulnerable target. It turns cyan in range. Fire, move out of closing rings, or roll through an incoming enemy. Clear nine waves, choose two upgrades and defeat Eclipse.
3. Enter Ion Reach through Judge Mode. Break away from the cyan forecast. B changes the next wave's brain. V hides forecasts and multiplies points by 1.5. End a recorded run from the pause menu for side-by-side replay. The same pilot inputs can yield different outcomes after a hit.
4. Enable Flight Assist on the title screen to use just the pointer. It holds fire, widens ordinary target tolerance, and runs the simulation at 65% speed during predicted close passes. Look for the turquoise border and FOCUS notice. Assisted and judge runs cannot set the standard high score.
5. Choose Flagship and open L after the first volley for the latest batch time, live inference data and locked measurements. Switch precision and run the benchmark in the Windows package.

![Predictive assistance in Ion Reach](docs/assist.png)

| Action | Controls |
| --- | --- |
| Steer and aim | Pointer, WASD or arrows |
| Fire | Left mouse, J or Space |
| Roll | Shift or K |
| Flight Assist | H on title or toggle |
| Vision / next wave brain | V / B |
| Pause / lab | P or Esc / L |
| Mute / fullscreen | M / F |

The player starts with three lives. At 20,000 points the game awards one extra life. Kills build a combo up to ×4. Damage resets it. A roll lasts 18 simulation ticks. OUTSMARTED rewards moving at least three metres from a high-confidence predicted point on a missed attack.

## Windows

Extract the entire ZIP and run nemesis_intel.exe. Leave its console open while playing. Close it to stop the loopback server. This is an unsigned development build. It needs a modern browser but no separate Python install. Assets, WASM and models ship locally. Cache and server diagnostics live under %LOCALAPPDATA%/NEMESIS. The server uses an ephemeral loopback port, so browser storage can be isolated between launches. Download logs before closing.

CPU FP32 is the default. Available accelerators compile in the background. Reopen the lab to refresh the available devices. Select INT8 or FP32 per tab. Failed switching retains the previous selection. If the native socket closes the client attempts browser inference. During loading or total inference failure the game uses Classic targeting.

## What adapts

DodgeNet is a fixed 35 → 48 → 32 → 7 network with five direction probabilities and two displacement outputs. It sees five movement samples, action flags, approach geometry, and a rolling profile of up to 20 dodges. Only the inputs change in play. The model weights were learned offline from six synthetic pilot profiles. The game stores no remote pilot profile. Play logs require opt-in, use random IDs, and are held locally. How to Play provides controls for the latest saved run. A new recorded debrief replaces the previous local replay.

The simulation runs at 60 Hz. A request is sent 27 ticks before firing. The warning appears during the final 21 ticks when the prediction is available. The same displacement sets the aim point for a 48-tick dive or volley. A late result falls back to constant velocity. Classic targets position at fire time. Eclipse scores 64 approach directions in one batch and selects the spread orientation and launch position using that angle. Inference runs in an ONNX Runtime Web worker or through a binary WebSocket to OpenVINO.

## Evidence and limits

The [development report](benchmark/development.json) covers 2,400 synthetic test cases and zero human pilots. This is an offline check of the predictor. Synthetic movement is generated from biased archetypes with noise. It cannot establish that the model improves hit rate, satisfaction or accessibility for human players. The video uses scripted pointer inputs and a fixed Judge seed. The [evaluation protocol](STRATEGY.md) explains how to investigate these issues separately.

| Predictor | Direction | Mean displacement error |
| --- | ---: | ---: |
| Current position | — | 3.87 m |
| Constant velocity | 59.2% | 4.19 m |
| Habit only | 33.0% | 4.31 m |
| Logistic regression | 57.7% | 3.02 m |
| DodgeNet FP32 | 63.8% | 2.50 m |
| DodgeNet INT8 | 64.2% | 2.51 m |

FP32 synthetic direction accuracy gains had paired bootstrap 95% intervals of 2.8–6.4 percentage points over constant velocity and 28.0–33.6 over habit only. The small synthetic advantage of INT8 over FP32 was not tested for statistical significance.

| OpenVINO CPU on Ryzen 5 4600G | Batch | Mean ms | p95 ms | benchmark_app samples/s |
| --- | ---: | ---: | ---: | ---: |
| FP32 | 1 | 0.081 | 0.184 | 17,592 |
| FP32 | 64 | 0.101 | 0.190 | 19,156 |
| INT8 | 1 | 0.098 | 0.177 | 9,115 |
| INT8 | 64 | 0.307 | 0.772 | 22,835 |

The latency columns use synchronous calls after warmup. [benchmark_app](benchmark/benchmark_app) is an independent run in throughput mode for batch 64. Its higher INT8 throughput coexists with worse single-call latency. The game defaults to FP32. The two test vectors for browser and native FP32 agreed to within 0.000001 for both batch sizes.

### Desktop rendering check

A [30-second flagship run](benchmark/flight-development.json) at 1920 × 1080 on Ryzen 5 4600G and RTX 3060 in headless Chrome recorded 3,001 frames containing instanced draws. The mean was 100.0 rendered frames/s with a 10.1 ms p95 frame interval. The buffer remained at 1080p. Timing measures submitted frame intervals, not monitor presentation or input latency. Use node tests/sustain.mjs with the native server URL including its trailing slash to repeat. The test overwrites the development sample. Record the CPU and GPU with any new result.

## Reproduce

Use Node 24, Python 3.11 and uv from the repository root. The checked-in weights allow immediate play.

~~~powershell
npm ci
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 5194
~~~

For a clean Windows native build use a separate environment.

~~~powershell
uv venv .pack --python 3.11
uv pip install --python .pack/Scripts/python.exe -r native/requirements-native.txt
native/build_exe.bat
~~~

For training and measurement use the following commands. Training regenerates the synthetic fixture, calibration rows and model checkpoint. Keep private logs outside Git under logs/train and logs/eval. Use different pilot codes across splits. For held-out recording choose Classic eval in Judge Mode, leave vision off and keep the Classic brain. A held-out run must be from a pilot excluded from training.

~~~powershell
uv venv .venv --python 3.11
uv pip install -r ml/requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/python ml/train.py
.venv/Scripts/python ml/export.py
.venv/Scripts/python benchmark/bench.py
npm run build
~~~

The benchmark reserves benchmark/results.json for Intel CPUs and writes benchmark/development.json elsewhere. The build prefers Intel results if present. Verify model and fixture provenance before publishing a new report. The report records the generator commit at measurement time. The corresponding trained files are in commit 4d6e984.

## Verification

Run npm test for feature parity, deterministic state, prediction timing, fallback, campaign completion, defeat, depth collisions and predictive focus. With Chrome and Edge installed, run node tests/smoke.mjs https://vptrcipher.github.io/nemesis/3d/ for the deployed site. For the native server substitute its printed URL with a trailing slash and append --native. Run node tests/parity.mjs with the same native URL to compare FP32 browser and native outputs. The native smoke test blocks nonlocal page requests.

Before judging, validate actual Intel hardware, sustained frame times, GPU availability, touchpad feel and Windows scaling. Collect consented human runs before replacing the synthetic evaluation. See [credits](CREDITS.md) and [license](LICENSE).
