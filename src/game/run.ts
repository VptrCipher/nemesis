import { clamp, dirs, rng, type Answer, type Input } from "../contracts";
import { features } from "../ai/features";
export const perks = [
  ["Twin fang", "Fire two parallel rounds per shot."],
  ["Afterburner", "Increase thrust and halve evade cooldown."],
  ["Shatter", "Rounds explode on contact and damage nearby enemies."],
  ["Aegis", "Recharge a shield every 10 seconds."],
  ["Overdrive", "Double the cannon fire rate."],
  ["Vampire", "Repair one hull point every third kill."],
];
export const sectors = ["", "Ember Coast", "Ion Reach", "Black Meridian"];
export type Brain = {
  online: boolean;
  predict: (x: Float32Array, n: number) => Promise<Answer>;
};
type Point = { x: number; y: number };
type Target = Point & {
  guard: boolean;
  id: number;
  hp: number;
  max: number;
  kind: number;
  phase: number;
  next: number;
  a: number;
  flash: number;
  attack?: Attack;
};
type Attack = {
  age: number;
  x: number;
  y: number;
  u: number;
  v: number;
  tx: number;
  ty: number;
  roll: boolean;
  reaction: number;
  neural: boolean;
  angle: number;
  record: any;
  promise?: Promise<void>;
  source: Target;
  hit: boolean;
};
export type Shot = Point & {
  u: number;
  v: number;
  life: number;
  friend: boolean;
  attack?: Attack;
};
export type Log = {
  boss?: boolean;
  visionChanges?: number[];
  initialVision?: boolean;
  inputs: Input[];
  samples: number[][];
  threats: any[];
  brain_schedule: (string | number)[][];
  cones: boolean;
  upgrades: number[];
  start: number;
  seed: number;
  judge_mode: boolean;
};
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const round = (n: number) => Math.round(n * 1000) / 1000;
export class Run {
  tick = 0;
  wave = 1;
  sector = 1;
  wait = 0;
  x = 170;
  y = 160;
  u = 0;
  v = 0;
  a = 0;
  hp = 6;
  lives = 3;
  score = 0;
  combo = 1;
  extra = false;
  cool = 0;
  roll = 0;
  inv = 0;
  fire = 0;
  shield = false;
  thrust = false;
  enemies: Target[] = [];
  shots: Shot[] = [];
  attacks: Attack[] = [];
  terrain = new Int16Array(80);
  barrels: Point[] = [];
  history: number[][] = [];
  habits: number[][] = [];
  seen = 0;
  correct = 0;
  predicted = 0;
  outsmarted = 0;
  kills = 0;
  hits = 0;
  late = 0;
  perks: number[] = [];
  options: number[] = [];
  state: "play" | "upgrade" | "won" | "lost" = "play";
  vision = true;
  brain = false;
  next = true;
  forced = false;
  notice = "";
  ttl = 0;
  rand;
  id = 0;
  fx = (name: string, x: number, y: number) => {};
  constructor(
    public ai: Brain,
    public seed: number,
    public judge = false,
    start = 1,
    public log?: Log,
    public override?: boolean,
  ) {
    this.rand = rng(seed);
    if (log) log.initialVision = log.cones;
    this.sector = start;
    this.brain = start !== 1;
    this.prepare();
  }
  bossStart() {
    this.enemies = [];
    this.wave = 3;
    if (this.log) this.log.boss = true;
    this.spawn();
  }
  get nextBrain() {
    return this.forced || this.sector > 1 || this.wave === 3
      ? this.next
      : false;
  }
  get top() {
    let a = dirs.map((_, i) => this.habits.filter((h) => h[0] === i).length);
    return dirs[a.indexOf(Math.max(...a))];
  }
  say(s: string) {
    this.notice = s;
    this.ttl = 115;
  }
  prepare() {
    this.x = 150;
    this.y = 152;
    this.u = this.v = this.a = 0;
    this.inv = 95;
    this.hp = 6;
    this.barrels = [];
    this.history = [];
    for (let i = 0; i < 80; i++) {
      this.terrain[i] = Math.floor(
        330 - 10 * Math.cos(i * 0.25) - this.rand() * 13,
      );
      if (i % 11 === 4 || i % 22 === 6) {
        this.terrain[i] -= 22;
        this.barrels.push({ x: i * 8 + 4, y: this.terrain[i] - 5 });
      }
    }
    this.spawn();
  }
  spawn() {
    if (this.override !== undefined) this.brain = this.override;
    else if (this.forced || this.sector > 1) this.brain = this.next;
    this.log?.brain_schedule.push([
      this.tick,
      this.brain ? "neural" : "classic",
    ]);
    this.wait = 0;
    let boss = this.sector === 3 && this.wave === 3;
    for (
      let i = 0;
      i < (boss ? 3 : 2 + this.wave + Math.floor(this.sector / 2));
      i++
    ) {
      let kind = boss && i === 0 ? 3 : this.sector === 1 ? 0 : i % 2 ? 1 : 2;
      let hp = [3, 5, 8, 84][kind],
        phase = this.rand() * 6.28;
      this.enemies.push({
        guard: kind !== 3,
        x: 470 + this.rand() * 120,
        y: 55 + i * 42,
        hp,
        max: hp,
        kind,
        a: 3.14,
        phase,
        id: ++this.id,
        next: this.tick + 50 + i * (this.sector === 1 ? 54 : 34),
        flash: 0,
      });
    }
    this.say(
      boss
        ? "FLAGSHIP  /  ECLIPSE"
        : this.sector > 1 && this.seen
          ? "ORACLE  /  " +
            (this.top === "stay"
              ? "YOU HOLD POSITION"
              : "YOU BREAK " + this.top.toUpperCase())
          : sectors[this.sector].toUpperCase() + "  /  WAVE 0" + this.wave,
    );
  }
  pick(i: number) {
    if (this.state !== "upgrade" || !this.options.includes(i)) return;
    this.perks.push(i);
    this.log?.upgrades.push(i);
    this.state = "play";
    this.wave = 1;
    this.sector++;
    this.prepare();
  }
  toggle() {
    this.next = !this.nextBrain;
    this.forced = true;
  }
  points(n: number) {
    this.score += n * this.combo * (this.vision ? 1 : 1.5);
    if (this.score >= 20000 && !this.extra) {
      this.extra = true;
      this.lives++;
      this.say("EXTRA LIFE");
    }
  }
  hurt() {
    if (this.inv || this.roll) return;
    this.inv = 66;
    this.combo = 1;
    this.fx("hurt", this.x, this.y);
    if (this.shield) {
      this.shield = false;
      return;
    }
    if (--this.hp <= 0) {
      this.fx("boom", this.x, this.y);
      if (!this.judge && --this.lives <= 0) this.state = "lost";
      else {
        this.hp = 6;
        this.inv = 145;
        this.x = 180;
        this.y = 130;
        this.u = this.v = 0;
      }
    }
  }
  damage(e: Target, n = 1) {
    if (e.hp <= 0 || e.guard) return;
    if (e.kind === 3 && e.hp >= 42 && e.hp - n < 42)
      this.say("ECLIPSE  /  OVERDRIVE");
    e.hp -= n;
    e.flash = 4;
    this.fx("hit", e.x, e.y);
    this.points(100);
    if (e.hp <= 0) {
      this.kills++;
      this.fx("boom", e.x, e.y);
      this.points(e.kind === 3 ? 2000 : 200);
      this.combo = Math.min(4, this.combo + 1);
      if (this.perks.includes(5) && this.kills % 3 === 0)
        this.hp = Math.min(6, this.hp + 1);
      if (e.attack && e.attack.age < 27)
        e.attack.record.outcome = "interrupted";
    }
  }
  blast(x: number, y: number, r: number) {
    this.fx("blast", x, y);
    for (let i = 0; i < 80; i++) {
      let dx = i * 8 + 4 - x;
      if (Math.abs(dx) < r)
        this.terrain[i] = Math.min(
          354,
          Math.max(this.terrain[i], y + Math.sqrt(r * r - dx * dx)),
        );
    }
    for (let e of this.enemies)
      if (distance(e, { x, y }) < r + 10) this.damage(e, 3);
    for (let b of [...this.barrels])
      if (this.barrels.includes(b) && distance(b, { x, y }) < r + 8) {
        this.barrels.splice(this.barrels.indexOf(b), 1);
        this.blast(b.x, b.y, 88);
      }
  }
  request(e: Target, input: Input) {
    let neural = this.brain && this.ai.online,
      n = neural && e.kind === 3 ? 64 : 1;
    let d = Math.max(1, distance(e, this)),
      base = Math.atan2(this.y - e.y, this.x - e.x),
      data = new Float32Array(n * 35);
    for (let i = 0; i < n; i++) {
      let a = base + (n === 1 ? 0 : (i - 31.5) * 0.018);
      data.set(
        features(
          this.history,
          +!!this.roll,
          input[3] & 1,
          [Math.cos(a), -Math.sin(a), 0],
          d / 32,
          1.25,
          this.habits,
          this.seen,
        ),
        35 * i,
      );
    }
    let record: any = {
      id: this.id + "-" + this.tick,
      t_request: this.tick / 60,
      t_commit: (this.tick + 27) / 60,
      t_impact: (this.tick + 75) / 60,
      kind: "shot",
      dist: d / 32,
      tti: 1.25,
      brain: neural ? "neural" : "classic",
      features: Array.from(data.slice(0, 35)),
    };
    let q: Attack = {
      age: -1,
      x: this.x,
      y: this.y,
      u: this.u,
      v: this.v,
      tx: this.x,
      ty: this.y,
      angle: 0,
      roll: !!this.roll,
      reaction: 1.25,
      neural,
      record,
      source: e,
      hit: false,
    };
    this.log?.threats.push(record);
    this.attacks.push(q);
    e.attack = q;
    if (neural)
      q.promise = this.ai
        .predict(data, n)
        .then(({ dodge, offset }) => {
          if (q.age >= 27 || record.outcome) return;
          let best = -Infinity,
            j = 0;
          for (let i = 0; i < n; i++) {
            let angle = n === 1 ? 0 : (i - 31.5) * 0.018;
            let conf = Math.max(...dodge.subarray(i * 5, i * 5 + 5));
            let score =
              conf -
              0.15 *
                Math.abs(
                  Math.sin(base + angle) * offset[2 * i] * 1.67 +
                    Math.cos(base + angle) * offset[2 * i + 1],
                ) -
              0.04 * Math.abs(angle);
            if (score > best) {
              best = score;
              j = i;
              q.angle = angle;
            }
          }
          record.features = Array.from(data.slice(j * 35, j * 35 + 35));
          let o = Array.from(offset.slice(2 * j, 2 * j + 2), round);
          record.pred = {
            dodge: Array.from(dodge.slice(j * 5, j * 5 + 5), round),
            offset: o,
            late: false,
            batch: n,
          };
          q.tx = 320 + clamp(q.x + 320 * o[0] - 320, 310);
          q.ty = 180 + clamp(q.y - 180 * o[1] - 180, 165);
        })
        .catch(() => {});
  }
  attack(q: Attack) {
    let e = q.source,
      r = q.record,
      t = ++q.age;
    if (r.outcome === "interrupted") return false;
    if (this.roll) q.roll = true;
    if (distance(this, q) > 16 && q.reaction === 1.25) q.reaction = t / 60;
    if (t === 6 && r.pred && this.vision) this.fx("cone", q.x, q.y);
    if (t === 27) {
      e.guard = false;
      if (!q.neural) {
        q.tx = this.x;
        q.ty = this.y;
      } else if (!r.pred) {
        r.pred = { late: true };
        this.late++;
        q.tx = 320 + clamp(this.x + this.u * 48 - 320, 310);
        q.ty = 180 + clamp(this.y + this.v * 48 - 180, 166);
      }
      r.dir = r.features.slice(22, 25);
      let a = Math.atan2(q.ty - e.y, q.tx - e.x);
      for (let i of e.kind === 3
        ? e.hp < e.max / 2
          ? [-2, -1, 0, 1, 2]
          : [-1, 0, 1]
        : e.kind === 2
          ? [-0.65, 0, 0.65]
          : [0]) {
        let side = i * 40 + Math.sin(q.angle) * 48;
        let x = e.x - side * Math.sin(a),
          y = e.y + side * Math.cos(a);
        this.shots.push({
          x,
          y,
          u: (q.tx - x - i * 38 * Math.sin(a)) / 48,
          v: (q.ty - y + i * 38 * Math.cos(a)) / 48,
          friend: false,
          life: 48,
          attack: q,
        });
      }
      this.fx("enemy", e.x, e.y);
    }
    if (t < 75) return true;
    let x = this.x - q.x,
      y = q.y - this.y,
      i =
        Math.hypot(x, y) < 32
          ? 4
          : Math.abs(x) >= Math.abs(y)
            ? x < 0
              ? 0
              : 1
            : y > 0
              ? 2
              : 3;
    this.habits.push([i, +q.roll, q.reaction]);
    if (this.habits.length > 20) this.habits.shift();
    this.seen++;
    r.label = { dodge: dirs[i], offset: [x / 320, y / 180] };
    r.outcome = q.hit ? "hit" : "miss";
    if (q.hit) this.hits++;
    if (r.pred?.dodge) {
      this.predicted++;
      let p = Math.max(...r.pred.dodge);
      if (r.pred.dodge.indexOf(p) === i) this.correct++;
      r.outsmarted =
        !q.hit && p >= 0.6 && Math.hypot(this.x - q.tx, this.y - q.ty) >= 96;
      if (r.outsmarted) {
        this.outsmarted++;
        this.points(300);
        this.say("OUTSMARTED");
        this.fx("win", this.x, this.y);
      }
    }
    return false;
  }
  step(input: Input) {
    if (this.state !== "play") return;
    this.log?.inputs.push(input);
    this.tick++;
    this.ttl--;
    if (this.inv) this.inv--;
    if (this.cool) this.cool--;
    if (this.roll) this.roll--;
    if (this.fire) this.fire--;
    if (this.perks.includes(3) && this.tick % 600 === 0) this.shield = true;
    const [, mx, my, fire, roll] = input;
    let dx = mx - this.x,
      dy = my - this.y;
    let diff = Math.atan2(dy, dx) - this.a;
    this.a += clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), 0.165);
    let c = Math.cos(this.a),
      s = Math.sin(this.a),
      hot = this.perks.includes(1);
    if (roll && !this.cool) {
      this.roll = 18;
      this.cool = hot ? 30 : 60;
      this.u = c * 7;
      this.v = s * 7;
      this.fx("roll", this.x, this.y);
    }
    this.thrust = !!(fire & 2);
    let power = this.thrust ? (hot ? 0.275 : 0.19) : 0,
      drag = fire & 4 ? 0.82 : this.roll ? 0.986 : 0.964;
    this.u = this.u * drag + c * power;
    this.v = this.v * drag + s * power;
    this.x += this.u;
    this.y += this.v;
    if (this.x < 12 || this.x > 628) this.u *= -0.65;
    this.x = 320 + clamp(this.x - 320, 308);
    let floor = this.terrain[this.x >> 3] - 7;
    if (this.y < 24 || this.y > floor) {
      if (this.y > floor && this.v > 3) this.hurt();
      this.v *= -0.68;
    }
    this.y = Math.max(24, Math.min(floor, this.y));
    if (fire & 1 && !this.fire) {
      this.fire = this.perks.includes(4) ? 4 : 8;
      for (let k of this.perks.includes(0) ? [-4, 4] : [0])
        this.shots.push({
          x: this.x + c * 15 - s * k,
          y: this.y + s * 15 + c * k,
          u: c * 10,
          v: s * 10,
          life: 81,
          friend: true,
        });
      this.fx("fire", this.x, this.y);
    }
    if (!this.history.length || this.tick % 6 === 1) {
      let h = [
        this.x / 320 - 1,
        1 - this.y / 180,
        (this.u * 60) / 32,
        -this.v * 2,
      ];
      this.history.push(h);
      if (this.history.length > 5) this.history.shift();
      this.log?.samples.push([this.tick / 60, ...h, +!!this.roll, fire & 1]);
    }
    for (let e of this.enemies) {
      let b = e.kind === 3,
        t = this.tick * (b ? 0.009 : e.kind === 1 ? 0.024 : 0.014) + e.phase;
      if (e.flash) e.flash--;
      if (!e.attack || e.attack.age >= 27) {
        let x = 320 + Math.cos(t) * (b ? 166 : 249),
          y = 141 + Math.sin(t * 1.71) * (b ? 70 : 110);
        if (!e.guard && e.kind === 1 && Math.sin(t * 1.7) > 0.5) {
          x = this.x;
          y = this.y;
        }
        e.x += clamp((x - e.x) * 0.036, b ? 1.3 : 2.55);
        e.y += clamp((y - e.y) * 0.04, 1.9);
      }
      e.a = Math.atan2(this.y - e.y, this.x - e.x);
      if (this.tick >= e.next) {
        this.request(e, input);
        e.next =
          this.tick +
          (b ? (e.hp < e.max / 2 ? 79 : 106) : 180 - this.sector * 18) +
          Math.floor(this.rand() * 35);
      }
      if (distance(this, e) < (b ? 28 : 15)) {
        if (this.roll) {
          if (!e.flash) this.damage(e, 2);
        } else this.hurt();
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      let m = this.shots[i];
      m.x += m.u;
      m.y += m.v;
      m.life--;
      let terrain = m.x >= 0 && m.x < 640 && m.y >= this.terrain[m.x >> 3];
      if (m.friend) {
        let target = this.enemies.find(
          (e) => e.hp > 0 && distance(m, e) < (e.kind === 3 ? 33 : 15),
        );
        if (target) {
          this.damage(target);
          if (this.perks.includes(2)) this.blast(m.x, m.y, 20);
          m.life = 0;
        } else if (terrain || this.barrels.some((b) => distance(m, b) < 10)) {
          this.blast(m.x, m.y, 14);
          m.life = 0;
        }
      } else if (distance(this, m) < 10 && !this.roll) {
        this.hurt();
        m.attack!.hit = true;
        m.life = 0;
      }
      if (!m.life || terrain || m.x < 0 || m.x > 640 || m.y < 0)
        this.shots.splice(i, 1);
    }
    for (let i = this.attacks.length - 1; i >= 0; i--)
      if (!this.attack(this.attacks[i])) this.attacks.splice(i, 1);
    for (let i = this.enemies.length - 1; i >= 0; i--)
      if (this.enemies[i].hp <= 0) this.enemies.splice(i, 1);
    if (
      this.state === "play" &&
      !this.enemies.length &&
      !this.attacks.length &&
      ++this.wait >= 55
    ) {
      if (this.wave < 3) {
        this.wave++;
        this.spawn();
      } else if (this.sector === 3) this.state = "won";
      else {
        this.state = "upgrade";
        let a = perks.map((_, i) => i).filter((i) => !this.perks.includes(i));
        this.options = [];
        while (this.options.length < 3)
          this.options.push(a.splice(Math.floor(this.rand() * a.length), 1)[0]);
      }
    }
  }
}
