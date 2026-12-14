# NEMESIS • Adaptive Dogfights

[Play in your browser](https://vptrcipher.github.io/nemesis/) · [Judge Mode](https://vptrcipher.github.io/nemesis/?judge=1) · [Windows x64](https://github.com/VptrCipher/nemesis/releases/download/v1.0.0/nemesis_intel.zip) · [90-second demo](https://github.com/VptrCipher/nemesis/releases/download/v1.0.0/NEMESIS.mp4)

A 2D arcade flight game for Game for Good 2026, Track 2. Break a squadron's firing solution by changing how you fly. Clear nine waves across Ember Coast, Ion Reach and Black Meridian. Choose upgrades between sectors and take down Eclipse before the flagship overwhelms you.

![Title screen](docs/title.png)

## Judge walkthrough

1. Start a run with the recorder enabled. Choose Ion Reach in Judge Mode for instant neural combat and unlimited lives.
2. Aim with the pointer. Thrust, coast and brake. Fire when the enemy shield drops. The cyan wedge shows a predicted destination. Change direction before the shrinking ring closes. An accurate read of your own opponent earns OUTSMARTED when a confident shot misses and you finish at least three game metres away.
3. Press B to change targeting on the next wave. V hides prediction warnings and multiplies points by 1.5. Escape → End run → Classic vs Neural replays one control stream side by side. Hit counts can favour either strategy. The two simulations can diverge after damage or a different kill.
4. Choose Flagship for a 64-candidate neural volley. Press L for live telemetry and the locked evaluation. Run a live benchmark to compare the current device with the development report.

| Action | Controls |
| --- | --- |
| Aim / rotate | Pointer or A / D or left / right |
| Thrust / brake | W or right mouse / S or up / down arrows |
| Fire | Left mouse, J or Space |
| Evade and ram | Shift or K |
| Vision / next wave brain | V / B |
| Pause / lab | P or Esc / L |
| Mute / fullscreen | M / F |

Shoot fuel cells for terrain blasts. A roll protects you for 18 simulation ticks. Kills raise the combo up to ×4. Damage resets it. Gain one extra life at 20,000. Judge scores do not update local high scores.

## Windows

Extract the entire ZIP and run nemesis_intel.exe. Leave its console open while playing. Close it to stop the loopback server. This is an unsigned development build. It needs a modern browser but no separate Python install. Assets, WASM and models ship locally. Cache and server diagnostics live under %LOCALAPPDATA%/NEMESIS. The server uses an ephemeral loopback port, so browser storage can be isolated between launches. Download logs before closing.

CPU FP32 is the default. Available accelerators compile in the background. Reopen the lab to refresh the available devices. Select INT8 or FP32 per tab. Failed switching retains the previous selection. If the native socket closes the client attempts browser inference. During loading or total inference failure the game uses Classic targeting.

## What adapts

DodgeNet is a fixed 35 → 48 → 32 → 7 network with five direction probabilities and two displacement outputs. It sees five movement samples, action flags, approach geometry, and a rolling profile of up to 20 dodges. Only the inputs change in play. The model weights were learned offline from six synthetic pilot profiles. The game stores no remote pilot profile. Play logs require opt-in, use random IDs, and are held locally. How to Play provides controls for the latest saved run. A new recorded debrief replaces the previous local replay.

The simulation runs at 60 Hz. A request is sent 27 ticks before firing. The warning appears during the final 21 ticks when the prediction is available. The same displacement sets the aim point for a 48-tick flight. A late result falls back to constant velocity. Classic targets position at fire time. Eclipse scores 64 approach directions in one batch and shifts the launch position using the selected angle. Inference runs in an ONNX Runtime Web worker or through a binary WebSocket to OpenVINO.

## Evidence and limits

The [development report](benchmark/development.json) covers 2,400 held-out synthetic examples, zero human players, AMD Ryzen 5 4600G, OpenVINO 2025.1. It is not an Intel performance result. The video uses scripted controls. One development replay favoured Classic, and the demo capture shows another outcome. These observations cannot establish a human hit-rate advantage.

| Predictor | Direction | Mean displacement error |
| --- | ---: | ---: |
| Current position | — | 3.90 m |
| Constant velocity | 59.4% | 3.03 m |
| Habit only | 35.0% | 4.26 m |
| Logistic regression | 59.5% | 3.00 m |
| DodgeNet FP32 | 63.3% | 2.54 m |
| DodgeNet INT8 | 62.3% | 2.57 m |

Paired synthetic bootstrap 95% intervals for FP32 direction accuracy gains were 2.1–5.8 points over constant velocity and 25.4–30.9 over habit only. Generalisation to human players remains unmeasured. This is a small demonstration of local input personalisation. Claims about accessibility or training benefits would require independent user studies.

| CPU model | Batch | Mean ms | p95 ms | benchmark_app samples/s |
| --- | ---: | ---: | ---: | ---: |
| FP32 | 1 | 0.102 | 0.253 | 15,922 |
| FP32 | 64 | 0.080 | 0.124 | 30,528 |
| INT8 | 1 | 0.089 | 0.146 | 15,591 |
| INT8 | 64 | 0.229 | 0.526 | 25,018 |

The first two measurements use synchronous calls after warmup. [benchmark_app](benchmark/benchmark_app) uses a separate run and throughput configuration for batch 64. INT8 was slower for that batch on this machine.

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

The benchmark reserves benchmark/results.json for Intel CPUs and writes benchmark/development.json elsewhere. The build prefers Intel results if present. Verify model and fixture provenance before publishing a new report. The initial report records the parent commit at measurement time. The corresponding trained files are in the first 2D campaign commit.

## Verification

Run npm test for feature parity, deterministic state, prediction timing, fallback, campaign completion, defeat and chain reactions. With Chrome and Edge installed, run node tests/smoke.mjs https://vptrcipher.github.io/nemesis/ for the deployed site. For the native server substitute its printed URL with a trailing slash and append --native. Run node tests/parity.mjs with the same native URL to compare FP32 browser and native outputs. The native smoke test blocks nonlocal page requests.

Before judging, validate actual Intel hardware, sustained frame times, GPU availability, touchpad feel and Windows scaling. Collect consented human runs before replacing the synthetic evaluation. See [credits](CREDITS.md) and [license](LICENSE).
