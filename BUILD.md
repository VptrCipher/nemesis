# Current build • 3D campaign

Use [README.md](README.md) for the implemented controls, setup and proof. Read [STRATEGY.md](STRATEGY.md) before any entry decision. The PDF supersedes previous assumptions about eligible processors. The historical plans below are preserved for traceability. This is an AMD development prototype.

## 14 December 2026 • 3D decisions

- Restore the formation, diving and return loop with original 3D meshes. Reuse the 2D release's tested runtime, training pipeline, audio and UI.
- Keep nine waves, upgrades, Judge Mode, opt-in replay and local lab. Add predictive one-handed assistance and separate version 3 input logs.
- Keep the prior release online. Publish the prototype at /3d/ and mark the Windows package as a preview.
- The official Intel-only rule applies throughout development. No submission has been made.

---

# BUILD.md: NEMESIS

**Historical specification.** It is the single source of truth for what we are building. If this file and any other document disagree, this file wins. If something isn't specified here, choose the simplest option that fits these rules, and write it down in section 15 ("Decisions log").

---

## 1. What we're building, in one paragraph

**NEMESIS** is a browser 3D arcade shooter for the *Game for Good 2026* hackathon (Intel × CMRIT), Track 2: "AI Remake: Reinvent a Classic". It reimagines the **1981 formation shooter** loop in 3D: enemies assemble in a formation ahead of the player, peel off and dive at them. The twist: a small neural network (**DodgeNet**) predicts which way *this* player will dodge, using their recent movement and their dodge habits. Neural enemies aim at the predicted spot, and the game **shows the prediction for a split second** as a cyan cone so the player can outsmart it. A **commander** enemy plans each attack by querying the network 64 times in one batch. The same model runs in two places: in any browser (ONNX Runtime Web) and natively on **Intel OpenVINO** (CPU / GPU / NPU) in a downloadable Intel build. A Lab Mode shows measured performance; a locked benchmark compares the model against honest baselines.

**Deadline:** Tue 15 Dec 2026, 12:00 IST (submit by 10:00). **Deliverables:** live URL, Intel build (Windows zip), public GitHub repo, ~90 s video.

---

## 2. Hard rules (break none)

1. **No trademarks or copied content.** Never use the names, logos, sprites, sounds, music, enemy names or level layouts of any existing game (e.g. Galaga, Star Fox) anywhere in the game or its assets. All art and audio is original or CC0. The README may say once: *"Inspired by Galaga (Namco, 1981)."*
2. **Only measured numbers.** No latency, fps, accuracy or speed-up appears in the UI, README or video unless it comes from `benchmark/results.json` or a live measurement. Placeholders look like `[measured]`.
3. **The Intel gate.** Develop on any machine, but **everything judged is done on the team's Intel laptop** (i5-12450H, Intel UHD Graphics, no NPU): fps checks, OpenVINO conversion, INT8, `benchmark_app`, `results.json`, building/testing the exe, replay recordings, all video footage, the demo. `results.json` must record an Intel CPU; the benchmark script refuses to write otherwise.
4. **Honest labels.** The UI always says which runtime is active ("Browser · ONNX Runtime Web" or "Intel OpenVINO · CPU · INT8"). Fallbacks are labelled as fallbacks.
5. **Performance first:** 60 fps at 1080p on Intel UHD Graphics in Chrome/Edge. A feature that breaks this doesn't ship.
6. **Privacy:** play logs only with consent, random player codes, no personal data.

---

## 3. Tech stack (pin versions in the first hour; nobody upgrades after)

| Part | Choice |
|---|---|
| Game | TypeScript, **Vite**, **Three.js** (WebGL2). No game engine. |
| Browser inference | **onnxruntime-web** (WASM backend) in a **Web Worker** |
| Native inference | Python 3.11, **OpenVINO** (`import openvino as ov`; never the deprecated `openvino.runtime`) |
| Training | PyTorch (CPU or CUDA), scikit-learn for logistic regression, `onnx` |
| Quantisation | **NNCF** post-training INT8 (~300 calibration samples) |
| Native server | `aiohttp` (static files + WebSocket) inside **PyInstaller `--onedir`** → `nemesis_intel.exe` |
| Hosting | Vercel or GitHub Pages (static) |
| Audio | Web Audio API (procedural SFX) + one CC0 music loop |

---

## 4. Repository layout and owners

```
nemesis/
├─ BUILD.md                  ← this file
├─ index.html, vite.config.ts, package.json, tsconfig.json
├─ public/models/            dodgenet.onnx (+ small/large variants), ort wasm files
├─ src/
│  ├─ contracts.ts           shared types + constants (change only with 2 owners' OK)
│  ├─ main.ts                boot: title → game → debrief
│  ├─ engine/   (P1)         loop.ts (fixed step), camera.ts, ship.ts, input.ts, render.ts, juice.ts, rng.ts
│  ├─ replay/   (P1)         recorder.ts, player.ts, hash.ts
│  ├─ enemies/  (P2)         formation.ts, dive.ts, classicBrain.ts, neuralBrain.ts, commander.ts, captureBeam.ts
│  ├─ game/     (P2)         waves.ts, lives.ts, scoring.ts, threats.ts, habit.ts
│  ├─ ai/       (P3)         predictor.ts, wasmPredictor.ts, worker.ts, nativePredictor.ts, features.ts
│  ├─ ui/       (P4)         title.ts, hud.ts, cone.ts, labMode.ts, debrief.ts, judgeMode.ts, controlCard.ts
│  ├─ audio/    (P4)         sfx.ts, music.ts
│  └─ log/      (P4)         logger.ts, consent.ts
├─ ml/          (P3)         synth.py, dataset.py, baselines.py, train.py, export.py, quantize.py, evaluate.py
├─ native/      (P3)         server.py, build_exe.bat, requirements-native.txt
├─ benchmark/   (P3)         locked/ (hashed test sets), results.json, bench.py, benchmark_app/*.txt
├─ tests/                    determinism.test.ts, features.test.ts, contracts.test.ts
├─ README.md, LICENSE (MIT), CREDITS.md
```

---

## 5. World, units and the game loop

- **1 unit = 1 m.** The ship flies along **−Z** (Three.js forward) at a constant rail speed (start: 40 m/s).
- **Play plane:** the player moves in the rail rig's XY plane, **x ∈ [−10, 10], y ∈ [−6, 6]** (clamped).
  Normalised: `nx = x/10`, `ny = y/6`.
- **Fixed timestep:** gameplay runs at **60 Hz** (`DT = 1/60`) with an accumulator; rendering interpolates. Clamp real frame delta to **100 ms**. **Auto-pause** on `visibilitychange` / window blur.
- **Seeded RNG** (mulberry32) for all gameplay randomness. `Math.random()` is banned in gameplay code.
- **Input sampling:** each tick records `{tick, mx, my, fire, roll}` where `mx, my` is the target position in normalised plane coords (from mouse/touchpad position, or WASD/arrows moving a target point).
- **No per-frame allocation** in hot paths: pool vectors, bullets, particles.
- **Determinism test:** replaying one log twice must give the same final-state hash (`tests/determinism.test.ts`); run before every merge.

---

## 6. Gameplay spec

### 6.1 Controls
| Input | Action |
|---|---|
| Mouse / touchpad position, or WASD / arrows | Move the ship (smoothed, reaches 90% of target in ≤ 80 ms) |
| Left mouse, Space or J (hold) | Fire twin shots forward along −Z |
| Shift or K | Dodge roll: 0.3 s invulnerable, 1.0 s cooldown (arc under the ship) |
| V | Prediction vision on/off (on by default for a first run) |
| B | Brain toggle Classic ↔ Neural, **applies at the next wave**; HUD shows current and next |
| L | Lab Mode overlay |
| Esc / P | Pause |

`preventDefault` on all game keys. **No pointer lock.** A 5-second control card on first start.

### 6.2 Readability (mandatory)
- **Impact marker:** every committed diver projects a ring on the player plane where it will cross, shrinking until impact.
- **Two reticles** (near at 20 m, far at 60 m) along the firing line.
- Fog for depth; emissive enemies against a dark dusk sky.
- Hitboxes: enemies 1.5× visual size; player 0.6× ship size.

### 6.3 Enemies
| Enemy | Look | Behaviour |
|---|---|---|
| Scout | charcoal + red | Classic brain: dives at the player's position at commit |
| Hunter | gold | Neural brain: dives at the **predicted** position; homes up to 15° after commit |
| Commander | large, hex shield | Plans each attack with a batch of 64 predictions (6.6); capture beam (Tier 2) |

**Formation:** up to 4 × 8 slots, 60 m ahead of the player, drifting gently.
**Dive:** cubic curve from slot → impact point on the player plane. **Commit-to-impact time 0.8 s** (tunable 0.6–0.9 s; this decides whether prediction matters: tune at the first playtest).
**Shielded divers:** some stage-1 divers are invulnerable until they commit, so **stage 1 always produces ≥ 12 threats** (the habit vector must fill).

### 6.4 Run structure (~3 min)
| Stage | Content |
|---|---|
| 1 Formation (~50 s) | Scouts, classic dives. "NEMESIS is watching" meter fills **per real dodge recorded** (not a timer). |
| 2 Hunters (~60 s) | Hunters join with neural dives + cones. ORACLE lines name the player's real top habit (e.g. "It's learned you break left."). |
| 3 Commander (~60 s) | Commander with planned attacks; hunters escort. |
| Debrief | Score, rank, dodge profile, AI prediction accuracy against this player, OUTSMARTED count, Save log, Replay (Classic vs Neural). |

**Lives:** 3, extra life at 20,000. **Judge Mode** (title toggle, or URL `?judge=1`): unlimited lives, stage select (1/2/3/debrief), Lab Mode button visible.

### 6.5 The cone and OUTSMARTED (exact rules)
- **One prediction per dive.** Request it at **`T_commit − 27` ticks (0.45 s)**. Show the cone from **`T_commit − 21` ticks (0.35 s)** to commit. At commit the diver aims at **that same predicted point**. Never show one prediction and use another.
- Late result (not back by `T_commit`): dead-reckoning aim, **no cone**, log `late: true`.
- **OUTSMARTED** (+300, max once per diver): top-1 probability ≥ 0.60 **and** the player ended ≥ 3 m from the predicted point **and** the diver missed.
- **V off** multiplies score ×1.5.
- **Balance target:** with V on, hunters' hit rate ≥ scouts' hit rate in playtests. If not, shorten the cone window first.

### 6.6 Commander planning
At each attack: generate **64 candidate approach angles**, build 64 feature rows (each with that candidate as the threat), call `predict` **once with n = 64**, estimate hit chance per candidate from `dodge_probs` + `offset`, pick the best. HUD/Lab Mode can show "planned from 64 predictions in [ms]".

### 6.7 Scoring
Hit +100 · diving enemy +200 · OUTSMARTED +300 · rescue (Tier 2) +1000 · commander +2000. Combo ×1 → ×4 for consecutive hits without damage.

### 6.8 Art and audio
Stylised low-poly; dusk storm canyon (desaturated purple-orange sky, floating rocks); player ship white + orange; built from Three.js primitives or CC0 kits. Juice: muzzle flash, hit flash, **40 ms hitstop** on kills, small shake, particles, speed lines. Procedural Web Audio SFX (fire, hit, explosion, roll, cone tone, OUTSMARTED chime); create/resume the `AudioContext` on the PLAY click.

---

## 7. The AI

### 7.1 Feature set "small" (default, F = 35, float32)
| Index | Feature | Normalisation |
|---|---|---|
| 0–19 | last **5** player samples at 10 Hz, oldest first: `nx, ny, vx/20, vy/20` | velocities m/s ÷ 20 |
| 20 | rolling now | 0/1 |
| 21 | firing now | 0/1 |
| 22–24 | threat direction (unit vector, threat → player, rig frame) | −1..1 |
| 25 | threat distance | m ÷ 100, clip 0–2 |
| 26 | time to impact | s ÷ 2, clip 0–2 |
| 27–31 | habit: share of the player's last ≤ 20 dodges that were left, right, up, down, stay | 0–1 (all 0 before any) |
| 32 | habit: share of dodges using a roll | 0–1 |
| 33 | habit: threats seen ÷ 20 | clip 0–1 |
| 34 | habit: mean reaction time (s until first movement > 0.5 m) | clip 0–2 |

Missing history is padded by repeating the oldest available sample. The "large" set (F = 133, 20 samples × 6 values + the same threat/habit features) is optional and ships **only if it beats "small" on held-out players**. `src/ai/features.ts` and `ml/dataset.py` must produce **identical** vectors (tested in `tests/features.test.ts` with a shared fixture).

### 7.2 Outputs
- `dodge_probs [N, 5]`: softmax over **left, right, up, down, stay**.
- `offset [N, 2]`: predicted change in `(nx, ny)` from request time to impact.
Round probabilities to 3 decimals and offsets to 0.001 before gameplay uses them.

### 7.3 Labels (from logs)
Between the request tick and the impact tick: Δ = position change in metres. If |Δ| < 1 m → `stay`; else the axis with the largest |component| (x → left/right, y → up/down). `offset` label = Δ in normalised coords.

### 7.4 Data
1. **Synthetic pilots** (`ml/synth.py`): 6 archetypes with habit biases + noise; used for pipeline v0 and pre-training.
2. **Human logs** (section 9). **Train only on logs with `cones: false`** (cones-on players dodge away from the prediction, which would poison training). Cones-on logs are for playtest stats.
3. **Held-out evaluation logs:** cones off, classic brain, from players never used in training; **frozen and hashed at 19:00 Mon**.
4. Class-balance the loss ("stay" dominates).

### 7.5 Models and baselines
Baselines (all evaluated the same way): **classic** (current position) · **dead reckoning** (constant velocity) · **habit-only** (player's most common dodge) · **logistic regression**. Model: tiny MLP (~2–5K params) on the small set. Claim an improvement only where the 95% bootstrap CI vs **both** dead reckoning and habit-only excludes zero.

### 7.6 Export (on the Intel laptop)
`ml/export.py`: PyTorch → `public/models/dodgenet.onnx` (opset 17, input `x [N,35]`, outputs `dodge_probs`, `offset`, dynamic N). Then `ov.convert_model` → IR with **static** batch 1 and batch 64 (`dodgenet_b1.xml`, `dodgenet_b64.xml`), FP32 and NNCF INT8 (`_int8`). Static shapes are required for NPU.

---

## 8. Runtimes

### 8.1 Predictor interface (`src/ai/predictor.ts`)
```ts
export interface Predictor {
  runtime: "wasm" | "openvino";
  device: string;              // "WASM" | "CPU" | "GPU" | "NPU"
  precision: "FP32" | "INT8";
  ready: Promise<void>;
  predict(x: Float32Array, n: number): Promise<{ dodge: Float32Array; offset: Float32Array; ms: number }>;
}
```
- Selection at boot: if `GET /api/status` succeeds on the **same origin** → `nativePredictor` (OpenVINO); else `wasmPredictor`.
- `wasmPredictor` runs onnxruntime-web **in a Web Worker**; set `ort.env.wasm.wasmPaths`; **preload model + WASM on the title screen**; until ready, all enemies use the classic brain and the HUD says "AI loading".
- Never block a rendered frame on `predict`. The only exception: replay/benchmark mode, where the sim waits at `T_commit` for the result (keeps replays deterministic).

### 8.2 Intel build: `nemesis_intel.exe` (`native/server.py`)
- PyInstaller `--onedir`, built **on the Intel laptop** in a clean venv containing only `openvino`, `aiohttp`, `numpy` (no PyTorch, no CUDA). Zip target < 300 MB.
- On start: pick a free port, **bind to 127.0.0.1 only** (avoids Windows Firewall prompts), serve the built `dist/` at `/`, open the default browser, write logs and the model cache to `%LOCALAPPDATA%\NEMESIS`.
- Compile CPU models at start; compile **GPU/NPU in the background** with a status line; switch device only once compiled.
- `PERFORMANCE_HINT: LATENCY` for batch 1, `THROUGHPUT` for batch 64. E-cores: `hint.scheduling_core_type = ECORE_ONLY` in try/except; measure, never promise. NPU only if `core.available_devices` lists it.
- On any OpenVINO failure: the page falls back to WASM and the badge says so.

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/status` | — | `{"runtime":"openvino","ov_version","devices":[…],"device","precision","cpu_name","cpu_caps","core_hint","compiling":[…]}` |
| `POST /api/device` | `{"device","precision","core_hint"}` | status, or `{"error","reverted_to"}` |
| `WS /api/ws` | binary LE: `u32 id · u32 n · n×35 f32` | binary LE: `u32 id · f32 ms · n×5 f32 · n×2 f32` |
| `POST /api/bench` | `{"batch":64,"iters":500}` | `{"lat_ms_avg","lat_ms_p95","throughput"}` |

`ms` is server-side inference time; the client also measures round trip. Lab Mode shows both.

---

## 9. Play logs (`src/log/`)
Ask consent once (one line, yes/no). No consent → no log. One JSON per run, saved to localStorage and downloadable from the debrief.
```json
{
  "contract_version": 2, "session": "k3f9x2", "player": "P07", "consent": true,
  "build": "git sha", "input_device": "mouse|touchpad|keyboard", "seed": 12345,
  "cones": false, "judge_mode": false, "feature_set": "small",
  "brain_schedule": [[0, "classic"], [3000, "neural"]],
  "inputs": [[tick, mx, my, fire, roll]],
  "samples": [[t_s, nx, ny, vx, vy, rolling, firing]],
  "threats": [{"id": 17, "t_request": 40.75, "t_commit": 41.2, "t_impact": 42.0, "kind": "diver|shot|beam",
               "dir": [0,0,1], "dist": 38.5, "tti": 0.8, "brain": "neural",
               "pred": {"dodge": [0.1,0.6,0.1,0.1,0.1], "offset": [0.31,0.02], "late": false},
               "label": {"dodge": "left", "offset": [-0.28,0.01]}, "outcome": "miss", "outsmarted": true}]
}
```

---

## 10. Lab Mode (L)
- **Live:** runtime badge, device, precision, inference ms (avg/p95), round-trip ms, predictions/s, game fps, p95 frame time, commander "64 predictions in [ms]".
- **Measured (from `results.json`):** `benchmark_app` table (device × precision × batch), browser vs native, FP32 vs INT8 (speed + accuracy), CPU name + `OPTIMIZATION_CAPABILITIES`.
- **AI quality:** all baselines vs DodgeNet on held-out players, eval condition, n players / n threats, 95% CIs, and every case where a baseline wins.
- **Buttons (Intel build only):** device switch (CPU/GPU/NPU if present), INT8/FP32, run live benchmark.
- **Footer:** git commit + SHA-256 of the locked test sets.

## 11. `benchmark/results.json` (written only on an Intel CPU)
```json
{
  "schema": 2, "created_utc": "", "git_commit": "", "locked_sha256": {"synthetic": "", "human_eval": ""},
  "machine": {"cpu_name": "12th Gen Intel(R) Core(TM) i5-12450H", "gpu": "", "npu": null, "cpu_caps": "", "openvino": "", "browser": ""},
  "eval_condition": "cones_off_classic", "n_players": 0, "n_threats": 0, "feature_set": "small",
  "accuracy": {
    "dodge_dir_acc": {"classic": null, "dead_reckoning": 0, "habit_only": 0, "logreg": 0, "dodgenet": 0, "dodgenet_minus_dr_ci95": [0,0], "dodgenet_minus_habit_ci95": [0,0]},
    "offset_err_m":  {"classic": 0, "dead_reckoning": 0, "habit_only": 0, "logreg": 0, "dodgenet": 0, "dodgenet_minus_dr_ci95": [0,0]},
    "replay_hit_rate": {"classic": 0, "neural": 0, "diff_ci95": [0,0], "n_replays": 0}
  },
  "latency": [{"runtime": "openvino", "device": "CPU", "core_hint": "ANY_CORE", "precision": "INT8", "batch": 64, "ms_avg": 0, "ms_p95": 0, "throughput": 0}],
  "game": {"fps_avg": 0, "frame_ms_p95": 0, "resolution": "1920x1080", "pixel_ratio": 1.0},
  "notes": ["every case where a baseline wins"]
}
```

---

## 12. Performance budget (Intel UHD, Chrome/Edge, 1080p)
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))` (drop to 1.0 if needed).
- No shadow maps; one directional + one hemisphere light; fog. Post-processing: none, or half-res bloom only if fps allows.
- Instanced meshes for bullets, rocks, particles; ≤ 150 draw calls.
- Inference never on the main thread.
- Test at 1366×768, 1920×1080 and 150% Windows scaling, with mouse **and** touchpad.

---

## 13. Milestones and acceptance (IST)

| By | Done means |
|---|---|
| **Mon 13:00** | Repo + first deploy: ship follows cursor in a fogged corridor, 60 fps on the Intel laptop |
| **Mon 14:00** | Firing, formation, scout dives, impact markers, lives · synthetic data + baselines + model v0 → ONNX → OpenVINO + `benchmark_app` on Intel laptop · logger with consent · **playtest: 2 non-team players hit enemies within 20 s and can read dive timing (mouse and touchpad)** |
| **Mon 17:00** | WASM worker live on the URL · hunters + cone + B toggle · exe serves the game with OpenVINO by double-click · testers tell Classic from Neural without the HUD · hunters hit ≥ scouts with V on |
| **Mon 19:00** | Juice pass done · commander planner in-game · human eval logs (≥ 3 held-out players × 3 runs, cones off) frozen + hashed |
| **Mon 21:30** | **FEATURE FREEZE** · model v1 · INT8 · device measurements · Lab Mode · debrief · replay · Judge Mode · `results.json` · deploy + private-window check |
| **Tue 05:30** | Intel build passes: fresh unzip, path with spaces, Wi-Fi off, Defender on, non-admin, no firewall prompt |
| **Tue 10:00** | Submitted: live URL + GitHub Release (Intel build) + repo + video |

## 14. Cut order and never-cut
**Cut, in order:** 1. capture beam · 2. replay mode (→ two labelled live runs) · 3. dodge roll · 4. NPU button · 5. E-core experiment · 6. large feature set.
**Never cut:** formation → dive loop · impact markers · cone + B toggle · lives + Judge Mode · live URL · Intel build with OpenVINO · dead-reckoning and habit-only baselines · Lab Mode numbers · video.

## 15. Decisions log
Append one line per decision an agent or teammate makes that this file didn't specify: `date · who · decision · why`.
- 2026-12-14 · team · develop on any machine; judged work on the Intel laptop (rule 3) · rules don't restrict where we build.
- 2026-12-14 · team · feature set "small" (F = 35) is the default; prediction requested 0.45 s before commit · less data than the large model needs; cone and aim must use the same prediction.

- 2026-12-14 · user and Codex · The later direction replaces the rail shooter with an original side-view 2D campaign. README.md describes the shipped controls, progression and AI. Canvas 2D replaces WebGL for this pixel-art workload.
- 2026-12-14 · user and Codex · Build the entire game on the available AMD machine and validate later on Intel. Keep non-Intel measurements separate. Use scripted development footage and label it.
- 2026-12-14 · Codex · Seeded waves, shielded first volleys, fuel-cell blasts, six upgrades and a two-phase flagship create a complete run. A flight log encodes fire, thrust and brake as bits 0, 1 and 2. Target coordinates use the 640 by 360 simulation grid. The log is local and opt-in.
- 2026-12-14 · Codex · The initial game soundtrack is an original Web Audio loop. The video uses an original synth arrangement. The benchmark uses synthetic examples until consented human runs exist.
