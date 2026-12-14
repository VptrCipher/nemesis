# NEMESIS • Track 2 decision memo

14 December 2026 | Development prototype | Source reviewed — GFG_2026.pdf, pages 1–2, Department of Artificial Intelligence & Data Science

## Decision

**Keep the game. Stop the submission until platform eligibility is resolved.** The PDF names Intel-powered Windows PCs as mandatory for development, testing and the final demonstration. Rule g repeats this. The previous release and the 3D prototype were developed and tested on a Ryzen 5 4600G Windows machine. Running OpenVINO here is useful engineering evidence. It cannot satisfy that platform rule. An Intel re-test cannot change that history.

Ask the organizer in writing, “We developed and tested an early prototype on AMD Windows before verifying rule g. Is any part of that prototype eligible for reuse? If not, would an independent new implementation created and tested entirely on an Intel Windows PC qualify?” Retain their response. If reuse is denied, follow their restart conditions or withdraw. Do not present the AMD capture or measurements as Intel evidence.

The PDF requires a live URL, repository link and video by 15 December 2026 at 12 PM. It also requires registration via the designated group. Verify team registration, Track 2 selection, names and the four-person cap. Results are listed for 16 December and the finale for 17 December. No registration or entry form has been submitted by this build.

## Where an opponent would attack

| Assumption | How it fails and first warning | Response in the prototype | Remaining decision gate |
| --- | --- | --- | --- |
| A modern dogfight reads as a classic | A tester describes free flight but cannot name the old loop | The first wave forms ranks, breaks into individual dives and returns to formation. The player fires up the corridor and has limited lives. | Ask three people what classic mechanic they recognized before showing the pitch. Confirm the organizer accepts an original reinterpretation. |
| Perspective makes depth obvious | A player fires at a diver and says the hit felt arbitrary | Shots and dives travel in depth. The upper sight maps pointer position to formation range. The lower sight, closing impact rings and shield arcs explain distance and vulnerability. | First hit within 20 seconds and a correct explanation of the warning in two independent playtests. |
| AI is meaningful because there is a model file | Removing the model leaves identical attacks | Neural target offsets, the warning and close-pass slowdown depend on prediction. Classic aims at commitment. B switches at a wave boundary. | Compare matched replays with warnings both disabled and enabled. Record hits per resolved threat and late calls. |
| More inference equals more intelligence | All 64 queries yield the same plan | The flagship evaluates 64 distinct approach vectors, ranks them by confidence, likely escape axis and alignment, then sets spread orientation and origin. | Compare against a single fixed spread across held-out runs. No claim that 64 is optimal. |
| A better synthetic score means stronger opponents | A drifting pilot beats the prediction while a stationary pilot loses to Classic | Lab shows all baselines, zero human participants, and synthetic confidence intervals. Replay shows both outcomes. | Compare held-out players. Group uncertainty estimates by pilot, not by individual shot. |
| Assistance automatically earns impact points | A pilot cannot operate both mouse and keyboard, or never notices help | Flight Assist allows single-pointer play with automatic fire and a wider hit window. A predicted close pass slows the simulation. The debrief reports time in focus. | Test whether the intended users can actually finish and whether extra time helps. No clinical or accessibility benefit claimed. |
| Fast on a desktop means fast on the judge laptop | Stutter, missed warnings, forced fallback or tiny UI at 150% scale | Instanced scenery and shots, pooled effects, adaptive internal resolution, fixed simulation ticks, independent worker and local server. | Measure sustained play on the designated device. Record frame p95 and resolution together. Inspect readability at the lowest render scale. |
| OpenVINO proves Intel performance | A judge asks to see the CPU name and sees AMD | Lab reports the device and measured hardware. Native and browser paths are distinguished. | The organizer must clear eligibility. Only then use independent Intel measurements for judging. |
| Shipping a ZIP proves reliability | A fresh browser cannot start offline or a judge opens an old version | Pinned dependencies, loopback server, bundled WASM, fresh extraction test and release hashes. Separate 2D and 3D URLs. | Test the exact public links in a private profile on a second machine. Keep the ZIP intact. |

## Allocate demonstration time by evidence

Published scoring weights total 10. These are available points, never a predicted score.

| Criterion | Weight | What the judge can verify | Greatest remaining risk |
| --- | ---: | --- | --- |
| Creativity and gameplay innovation | 3 | Formation → dive → return in a real 3D volume. Feint away from the cyan forecast. Watch the same replay under two targeting policies. | A recognizable classic needs to come through during play. |
| Real-world relevance and potential impact | 2 | A one-handed pilot can steer without holding fire. A close prediction triggers focus. Debrief reports its use. | Human benefit remains unmeasured. |
| Meaningful Intel technology integration | 3 | Local OpenVINO CPU execution, per-session precision switch, device discovery, a real 64-row decision and inference timing apart from round trip. | Eligibility and target-device measurements are unresolved. |
| Technical execution and measurable demonstration | 2 | Show the live build, the standalone package, baseline error, identical-input replay and frame pacing. | Ensure the operator can do it twice without a reset or explaining away a blank screen. |

## Test impact without biasing the result

Recruit consenting pilots including people who prefer a single pointer. Keep uploaded data private. Counterbalance the order of assisted and standard runs on the fixed Judge seed. Use Ion Reach, the same input device and equal wall-clock exposure. Record whether the pilot can play independently, time to first hit, contacts per opportunity, progress per minute, focus time and a short comfort rating. Slow motion changes opportunities, so also compare matched wave completion. The assist bundles three interventions. A positive result for the bundle cannot isolate the AI contribution. A separate comparison holding auto-fire and aim tolerance constant would be needed for that.

For model evaluation use Classic eval with vision off. Keep each player entirely within one split. Record at least three runs per held-out player and report the player count. Treat a small pilot as exploratory. Do not train on the test pilots. Replay inputs are a counterfactual comparison. A real player can change behaviour when warnings are shown.

## Demo order

1. Start Ember Strait with standard controls. Point to the formation, shields and first diving pilot.
2. Enter Ion Reach. Show the prediction and deliberately break away. Enable Flight Assist on the title screen for a separate one-handed run.
3. End a recorded run and select Classic vs Neural. Compare hit counters without promising a winner.
4. Jump to Flagship. Let one volley launch, then open L for the batch timing, device and precision. Run the benchmark and scroll to the quality table.
5. End on the live URL. Identify the development machine, synthetic data and untested conditions.

If preparation time runs out, preserve the first wave, predictive warning, assistance, judge shortcuts and measured runtime comparison. Defer extra stages, visual effects and speculative NPU work. Hardware compliance comes before all of them.
