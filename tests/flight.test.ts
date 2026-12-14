import { test } from "node:test";
import assert from "node:assert/strict";
import { Run, wx, wy, type Brain } from "../src/game/run";
const idle: Brain = {
  online: false,
  predict: async () => {
    throw Error("offline");
  },
};
function tick(g: Run, n: number, fire = 0) {
  for (let i = 0; i < n; i++) g.step([g.tick, 320, 180, fire, 0]);
}
test("a round passing through the same lane still needs to reach the formation depth", () => {
  let g = new Run(idle, 8);
  tick(g, 45);
  let e = g.enemies[0];
  g.enemies = [e];
  e.slotX = 320 - 26 * Math.sin(46 * 0.021 + 1);
  e.slotY = 180 - 24 * Math.sin((46 * 0.021 + 1) * 0.65 + e.slotX * 0.006);
  e.guard = false;
  e.next = 2000;
  tick(g, 1, 1);
  assert.equal(e.hp, e.max);
  tick(g, 9);
  assert.equal(e.hp, e.max);
  tick(g, 6);
  assert.equal(e.hp, e.max - 1);
});
test("the diver crosses at the committed point and only damages at plane crossing", () => {
  let g = new Run(idle, 42);
  tick(g, 77);
  let a = g.attacks[0],
    e = a.source;
  assert.equal(e.guard, false);
  assert.equal(e.z, 27);
  assert.equal(a.tx, 320);
  tick(g, 47);
  assert.equal(g.hp, 6);
  assert.ok(e.z > 0);
  tick(g, 1);
  assert.equal(g.hp, 5);
  assert.equal(e.z, 0);
  assert.equal(wx(e.x, e.z), wx(a.tx, 0));
  assert.equal(wy(e.y, e.z), wy(a.ty, 0));
});
test("64 distinct approach vectors and predictive focus for a near miss", async () => {
  let size = 0,
    ai: Brain = {
      online: true,
      async predict(x, n) {
        let all = new Set<string>();
        for (let i = 0; i < n; i++)
          all.add(x.slice(i * 35 + 22, i * 35 + 25).join(","));
        size = all.size;
        const d = new Float32Array(n * 5);
        for (let i = 0; i < n; i++) d[i * 5 + 4] = 1;
        return { ms: 0, offset: new Float32Array(n * 2), dodge: d };
      },
    };
  let g = new Run(ai, 88, true, 3);
  g.bossStart();
  tick(g, 50);
  await Promise.resolve();
  assert.equal(size, 64);
  tick(g, 6);
  assert.ok(!g.focus);
  g.assist = true;
  assert.ok(g.focus);
  tick(g, 21);
  assert.equal(g.assistedTicks, 21);
  for (let i = 0; i < 24; i++) g.step([g.tick, 600, 180, 0, 0]);
  assert.ok(!g.focus);
});
test("unshielded enemies and a stationary pilot cannot stall a full sector", () => {
  let g = new Run(idle, 65);
  tick(g, 5000);
  assert.equal(g.state, "lost");
});
