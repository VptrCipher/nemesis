import subprocess, json, datetime, hashlib, sys, time
from pathlib import Path
import numpy as np, openvino as ov

sys.path.insert(0, "ml")
from dataset import human

core = ov.Core()
cpu = core.get_property("CPU", "FULL_DEVICE_NAME")
intel = "intel" in cpu.lower()


def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


test = "benchmark/locked/synthetic.npz"
rows = human("logs/eval", True)
train = {a[3] for a in human("logs/train")}
if any(a[3] in train for a in rows):
    raise ValueError("contaminated evaluation")
sets = {"synthetic": digest(test)}
if rows:
    x, y, o, players = map(np.array, zip(*rows))
    sets["human_eval"] = hashlib.sha256(
        json.dumps(rows, sort_keys=True).encode()
    ).hexdigest()
else:
    x, y, o = np.load(test).values()
    players = []
x = x.astype("f")


def label(a):
    u, v = (a * [10, 6]).T
    return np.where(np.hypot(u, v) < 1, 4, np.stack([-u, u, v, -v]).argmax(0))


w, b, offset = np.load("ml/baseline.npz").values()
dr = np.clip(x[:, 16:18] + x[:, 18:20] * [2.5, 25 / 6], -1, 1) - x[:, 16:18]
h = np.where(x[:, 33] > 0, x[:, 27:32].argmax(1), 4)
l = (x @ w.T + b).argmax(1)
preds = dict(
    classic=(None, np.zeros_like(o)),
    dead_reckoning=(label(dr), dr),
    habit_only=(h, offset[h]),
    logreg=(l, offset[l]),
)
lat = []
out = Path("benchmark/benchmark_app")
out.mkdir(exist_ok=True)
for dev in core.available_devices:
    for prec in ["FP32", "INT8"]:
        for n in [1, 64]:
            file = f"native/dodgenet_b{n}{'_int8' if prec == 'INT8' else ''}.xml"
            try:
                hint = "latency" if n == 1 else "throughput"
                m = core.compile_model(file, dev, {"PERFORMANCE_HINT": hint.upper()})
                if dev == "CPU" and n == 1:
                    ans = [m(a[None]) for a in x]
                    preds["dodgenet" if prec == "FP32" else "int8"] = (
                        np.concatenate([a[0] for a in ans]).argmax(1),
                        np.concatenate([a[1] for a in ans]),
                    )
                times = []
                for i in range(520):
                    t = time.perf_counter()
                    m(x[:n] if len(x) >= n else np.zeros((n, 35), "f"))
                    times.append((time.perf_counter() - t) * 1000)
                times = times[20:]
                record = dict(
                    runtime="openvino",
                    device=dev,
                    precision=prec,
                    batch=n,
                    core_hint="ANY_CORE",
                    ms_avg=np.mean(times),
                    ms_p95=np.percentile(times, 95),
                    throughput=n * 1000 / np.mean(times),
                )
                exe = Path(sys.executable).with_name("benchmark_app.exe")
                run = subprocess.run(
                    [str(exe), "-m", file, "-d", dev, "-hint", hint, "-t", "5"],
                    capture_output=True,
                    text=True,
                )
                (out / f"{dev}_{prec}_{n}.txt").write_text(
                    (run.stdout + run.stderr).replace(str(Path.cwd()), "."),
                    encoding="utf8",
                )
                import re

                fps = re.search(r"Throughput:\s+([\d.]+)", run.stdout)
                if fps:
                    record["app_fps"] = float(fps[1])
                lat.append(record)
            except Exception as err:
                print(str(err)[:150])
acc = {}
notes = []
for key in ["dodge_dir_acc", "offset_err_m"]:
    scores = {
        k: ((d == y).astype(float) if d is not None else None)
        if key == "dodge_dir_acc"
        else np.linalg.norm((z - o) * [10, 6], axis=1)
        for k, (d, z) in preds.items()
    }
    stats = acc[key] = {
        k: np.mean(v) if v is not None else None for k, v in scores.items()
    }
    r = np.random.default_rng(9)
    for k in ("classic", "dead_reckoning", "habit_only", "logreg"):
        if scores[k] is None:
            continue
        delta = scores["dodgenet"] - scores[k]
        if np.mean(delta) * (1 if key == "dodge_dir_acc" else -1) < 0:
            notes.append(k + " wins " + key)
        if rows:
            delta = np.array([delta[players == p].mean() for p in set(players)])
        stats["dodgenet_minus_" + k + "_ci95"] = np.percentile(
            [r.choice(delta, len(delta)).mean() for _ in range(1500)], [2.5, 97.5]
        ).tolist()
result = dict(
    schema=2,
    created_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
    git_commit=subprocess.check_output(
        ["git", "rev-parse", "--short", "HEAD"], text=True
    ).strip(),
    locked_sha256=sets,
    machine=dict(
        cpu_name=cpu,
        cpu_caps=core.get_property("CPU", "OPTIMIZATION_CAPABILITIES"),
        openvino=ov.__version__,
        devices=core.available_devices,
    ),
    eval_condition="cones_off_classic" if rows else "synthetic only",
    n_players=len(set(players)),
    n_threats=len(y),
    feature_set="small",
    accuracy=acc,
    latency=lat,
    notes=notes,
)
name = "results" if intel else "development"
Path("benchmark/" + name + ".json").write_text(json.dumps(result, indent=2))
print(name, notes, lat)
