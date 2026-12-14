import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Run, type Log } from "../src/game/run";
import { features } from "../src/ai/features";
import fixture from "./features.json";
const brain = {
  online: true,
  async predict(x: Float32Array, n: number) {
    assert.equal(x.length, n * 35);
    return {
      dodge: new Float32Array(
        Array(n).fill([0.7, 0.1, 0.1, 0.05, 0.05]).flat(),
      ),
      offset: new Float32Array(Array(n).fill([-0.12, 0.02]).flat()),
      ms: 0,
    };
  },
};
test("features agree with Python through float32 rounding", () => {
  const a = fixture.args;
  assert.deepEqual(
    [
      ...features(
        a[0] as number[][],
        1,
        0,
        [0.6, 0.8, 0],
        14,
        1.25,
        [
          [2, 0, 0.6],
          [0, 1, 0.1],
        ],
        2,
      ),
    ],
    fixture.expected,
  );
});
test("fixed input replay has a repeatable final state", async () => {
  async function play() {
    let g = new Run(brain, 332, true, 2);
    for (let i = 0; i < 1800; i++) {
      g.step([
        i,
        310 + 270 * Math.cos(i / 27),
        165 + 140 * Math.sin(i / 29),
        2 + (i % 4 === 0 ? 1 : 0),
        +(i % 80 === 0),
      ]);
      await Promise.resolve();
    }
    assert.ok(g.predicted > 2);
    assert.equal(g.late, 0);
    return createHash("sha256")
      .update(
        JSON.stringify([
          g.x,
          g.y,
          g.hp,
          g.kills,
          g.score,
          g.habits,
          g.shots.length,
          g.terrain,
          g.seen,
        ]),
      )
      .digest("hex");
  }
  assert.equal(await play(), await play());
});
test("boss calls a single batch of 64, freezes the warning at commit and resolves after exactly 75 ticks", async () => {
  let calls: number[] = [];
  let g = new Run(
    {
      ...brain,
      predict(x, n) {
        calls.push(n);
        return brain.predict(x, n);
      },
    },
    92,
    true,
    3,
  );
  g.bossStart();
  const step = () => g.step([g.tick, 222, 150, 0, 0]);
  for (let i = 0; i < 50; i++) step();
  await Promise.resolve();
  assert.deepEqual(calls, [64]);
  let q = g.attacks[0],
    x = q.tx;
  assert.equal(q.age, 0);
  for (let i = 0; i < 27; i++) step();
  assert.equal(g.shots.length, 3);
  assert.equal(q.tx, x);
  for (let i = 0; i < 48; i++) step();
  assert.equal(g.seen, 1);
  assert.equal(q.age, 75);
});
test("late AI falls back once, and missing AI uses classic", () => {
  for (const online of [true, false]) {
    const g = new Run(
      { online, predict: () => new Promise(() => {}) },
      3,
      true,
      2,
    );
    for (let i = 0; i < 78; i++) g.step([i, 300, 160, 0, 0]);
    assert.equal(g.late, +online);
    assert.equal(g.log, undefined);
  }
});
test("a complete sortie, upgrades and score survive a range of seeds", async () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Run(brain, seed, false);
    while (g.tick < 18000) {
      if (g.state === "upgrade") g.pick(g.options[0]);
      if (g.state !== "play") break;
      let e = g.enemies[0];
      g.step([g.tick, e?.x ?? 360, e?.y ?? 150, 1, +(g.tick % 70 === 0)]);
      await Promise.resolve();
      assert.ok(Number.isFinite(g.x + g.y));
      assert.ok(g.shots.length < 60);
    }
    assert.equal(
      g.state,
      "won",
      "seed " + seed + " wave " + g.wave + " sector " + g.sector,
    );
    assert.ok(g.seen >= 30);
    assert.equal(g.perks.length, 2);
    assert.ok(g.extra);
    console.log(seed, g.tick, g.kills, g.seen, g.predicted, g.lives);
  }
});
test("ordinary pilots can lose, judge pilots survive, blast chains remove cells", () => {
  for (const judge of [true, false]) {
    let g = new Run(brain, 42, judge);
    let b = g.barrels[0],
      n = g.barrels.length;
    g.blast(b.x, b.y, 16);
    assert.ok(g.barrels.length < n - 1);
    for (let i = 0; i < 13000; i++) g.step([i, 400, 160, 0, 0]);
    assert.equal(g.state, judge ? "play" : "lost");
  }
});
