import json, numpy as np
from pathlib import Path


def features(history, roll, fire, direction, distance, tti, habits, seen):
    h = history[-5:]
    h = [h[0]] * (5 - len(h)) + h
    a = habits[-20:]
    return np.array(
        [v for x, y, vx, vy in h for v in (x, y, vx / 20, vy / 20)]
        + [roll, fire, *direction, min(distance / 100, 2), min(tti / 2, 2)]
        + [sum(r[0] == i for r in a) / max(1, len(a)) for i in range(5)]
        + [
            sum(r[1] for r in a) / max(1, len(a)),
            min(seen / 20, 1),
            min(2, sum(r[2] for r in a) / max(1, len(a))),
        ],
        np.float32,
    )


def human(folder, eval_only=False):
    rows = []
    for p in Path(folder).glob("*.json"):
        log = json.loads(p.read_text())
        if not log.get("consent") or log["cones"] or log["contract_version"] != 3:
            continue
        if eval_only and any(b != "classic" for _, b in log["brain_schedule"]):
            continue
        for t in log["threats"]:
            if t.get("label") and len(t["features"]) == 35:
                rows.append(
                    (
                        t["features"],
                        ["left", "right", "up", "down", "stay"].index(
                            t["label"]["dodge"]
                        ),
                        t["label"]["offset"],
                        log["player"],
                    )
                )
    return rows


def synth(seed, n):
    r = np.random.default_rng(seed)
    X = []
    Y = []
    O = []
    for i in range(n):
        bias = np.ones(5)
        k = i % 6
        if k < 5:
            bias[k] = 10
        a = r.dirichlet(bias * 2)
        seen = int(r.integers(0, 35))
        habits = [
            (v, r.random() < 0.18, r.random() * 0.6)
            for v in r.choice(5, min(20, seen), p=a)
        ]
        x, y = r.uniform(-0.92, 0.92, 2)
        v = np.clip(r.normal(0, 5.2, 2), -13, 13)
        h = [
            [np.clip(x - j * v[0] / 100, -1, 1), np.clip(y - j * v[1] / 60, -1, 1), *v]
            for j in reversed(range(5))
        ]
        depth = r.uniform(24, 40)
        d = np.array([x * 10, y * 6 - 1.5, depth]) - r.uniform(
            [-19, -8, 0], [19, 13, 0]
        )
        dist = np.linalg.norm(d)
        d /= dist
        X.append(
            features(
                h,
                r.random() < 0.1,
                r.random() < 0.7,
                d,
                dist,
                1.25,
                habits,
                seen,
            )
        )
        p = a.copy()
        if np.linalg.norm(v) > 2:
            p[np.argmax([-v[0], v[0], v[1], -v[1]])] += 1.35
        move = (
            np.array([[-1, 0], [1, 0], [0, 1], [0, -1], [0, 0]])[
                r.choice(5, p=p / p.sum())
            ]
            * r.uniform(2, 6)
            + v * 0.21
            + r.normal(0, 0.32, 2)
        )
        o = np.clip([x, y] + move / [10, 6], -1, 1) - [x, y]
        u, w = o * [10, 6]
        Y.append(4 if np.hypot(u, w) < 1 else np.argmax([-u, u, w, -w]))
        O.append(o)
    return np.array(X), np.array(Y), np.array(O, np.float32)
