import { clamp, dirs, rng, type Answer, type Input } from "../contracts";
import { features } from "../ai/features";
export const perks = [
  ["Twin fang", "Split each burst across two lanes."],
  ["Afterburner", "Increase response speed and halve roll cooldown."],
  ["Shatter", "Rounds explode on contact and damage nearby enemies."],
  ["Aegis", "Recharge a shield every 10 seconds."],
  ["Overdrive", "Double the cannon fire rate."],
  ["Vampire", "Repair one hull point every third kill."],
];
export const sectors = ["", "Ember Strait", "Ion Reach", "Black Meridian"];
export type Brain = {
  online: boolean;
  predict: (x: Float32Array, n: number) => Promise<Answer>;
};
type Point = { x: number; y: number };
export type Target = Point & {
  z: number;
  slotX: number;
  slotY: number;
  depth: number;
  bank: number;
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
export type Attack = {
  sx: number;
  sy: number;
  sz: number;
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
  z: number;
  dz: number;
  u: number;
  v: number;
  life: number;
  friend: boolean;
  attack?: Attack;
};
export type Log = {
  assist?: boolean;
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
// Lane coordinates index rays drawn through the rail volume. Depth increases into the screen.
export function wx(x: number, z: number) {
  return ((x - 320) / 32) * (1 + z / 26);
}
export function wy(y: number, z: number) {
  return ((180 - y) / 30) * (1 + z / 26) - 1.45 + z * 0.147;
}
export class Run {
  assist = false;
  assistedTicks = 0;
  flightZ = 0;
  waveStart = 0;
  dodged = 0;
  get focus() {
    return (
      this.assist &&
      this.attacks.some(
        (a) =>
          a.age >= 6 &&
          a.age < 75 &&
          (a.source.hp > 0 || a.source.kind === 3) &&
          a.record.pred?.dodge &&
          Math.hypot(a.tx - this.x, a.ty - this.y) < 88,
      )
    );
  }

  tick = 0;
  wave = 1;
  sector = 1;
  wait = 0;
  x = 320;
  y = 180;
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
  fx = (name: string, x: number, y: number, z = 0) => {};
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
    this.x = 320;
    this.y = 180;
    this.u = this.v = this.a = 0;
    this.inv = 65;
    this.hp = 6;
    this.history = [];
    this.shots = [];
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
    this.waveStart = this.tick;
    const boss = this.sector === 3 && this.wave === 3;
    const columns = 3 + this.wave,
      count = boss ? 5 : columns * 2;
    for (let i = 0; i < count; i++) {
      const kind =
        boss && i === 0 ? 3 : this.sector === 1 ? 0 : i % 3 === 0 ? 2 : 1;
      const hp = [2, 3, 5, 68][kind],
        phase = this.rand() * 6.28,
        row = Math.floor(i / columns);
      const lane = (i % columns) / (columns - 1) - 0.5;
      const slotX = boss ? [320, 93, 547, 155, 485][i] : 320 + lane * 444;
      const slotY = boss
        ? [137, 105, 105, 242, 242][i]
        : 97 + row * 109 + Math.abs(lane) * this.wave * 40;
      const depth = kind === 3 ? 32 : 36 - row * 9;
      // The front rank peels off before it loses its shields.
      const order = boss ? i : (i + columns) % count;
      this.enemies.push({
        guard: kind !== 3 && (row === 1 || boss),
        slotX,
        slotY,
        depth,
        z: depth + 36,
        bank: 0,
        x: slotX,
        y: slotY - 100,
        hp,
        max: hp,
        flash: 0,
        kind,
        a: 0,
        phase,
        id: ++this.id,
        next: this.tick + 50 + order * (this.sector === 1 ? 64 : 42),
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
        this.x = 320;
        this.y = 180;
        this.u = this.v = 0;
      }
    }
  }
  damage(e: Target, n = 1) {
    if (e.hp <= 0 || e.guard) return;
    if (e.kind === 3 && e.hp >= 34 && e.hp - n < 34)
      this.say("ECLIPSE  /  OVERDRIVE");
    e.hp -= n;
    e.flash = 4;
    this.fx("hit", e.x, e.y, e.z);
    this.points(100);
    if (e.hp <= 0) {
      this.kills++;
      this.fx("boom", e.x, e.y, e.z);
      this.points(e.kind === 3 ? 2000 : 200);
      this.combo = Math.min(4, this.combo + 1);
      if (this.perks.includes(5) && this.kills % 3 === 0)
        this.hp = Math.min(6, this.hp + 1);
      if (e.attack && e.attack.age < 27)
        e.attack.record.outcome = "interrupted";
    }
  }
  blast(x: number, y: number, z: number) {
    this.fx("blast", x, y, z);
    for (let e of this.enemies)
      if (Math.abs(e.z - z) < 7 && distance(e, { x, y }) < 90)
        this.damage(e, 1);
  }
  request(e: Target, input: Input) {
    let neural = this.brain && this.ai.online,
      n = neural && e.kind === 3 ? 64 : 1;
    const dx = wx(this.x, 0) - wx(e.x, e.z),
      dy = wy(this.y, 0) - wy(e.y, e.z);
    let d = Math.hypot(dx, dy, e.z),
      base = Math.atan2(-dy, dx),
      data = new Float32Array(n * 35);
    for (let i = 0; i < n; i++) {
      let a = n === 1 ? base : (i * Math.PI * 2) / 64;
      let span = n === 1 ? 0 : 5;
      let x = dx + span * Math.sin(a),
        y = dy + span * Math.cos(a),
        length = Math.hypot(x, y, e.z);
      data.set(
        features(
          this.history,
          +!!this.roll,
          input[3] & 1,
          [x / length, y / length, e.z / length],
          length,
          1.25,
          this.habits,
          this.seen,
        ),
        35 * i,
      );
    }
    let record: any = {
      id: e.id + "-" + this.tick,
      t_request: this.tick / 60,
      t_commit: (this.tick + 27) / 60,
      t_impact: (this.tick + 75) / 60,
      kind: e.kind === 3 ? "volley" : "dive",
      dist: d,
      tti: 1.25,
      brain: neural ? "neural" : "classic",
      features: Array.from(data.slice(0, 35)),
    };
    let q: Attack = {
      age: -1,
      sx: e.x,
      sy: e.y,
      sz: e.z,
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
            let angle = n === 1 ? 0 : (i * Math.PI * 2) / 64;
            let conf = round(Math.max(...dodge.subarray(i * 5, i * 5 + 5)));
            // Favour a spread that covers the likely escape axis. Aim still comes from this row.
            const horizontal = round(dodge[i * 5]) + round(dodge[i * 5 + 1]);
            const vertical = round(dodge[i * 5 + 2]) + round(dodge[i * 5 + 3]);
            const cover =
              horizontal * Math.abs(Math.sin(angle)) +
              vertical * Math.abs(Math.cos(angle));
            const alignment = Math.abs(
              -Math.sin(angle) * round(offset[i * 2]) * 1.67 -
                Math.cos(angle) * round(offset[i * 2 + 1]),
            );
            const score = conf + 0.23 * cover + 0.15 * alignment;
            if (score > best) {
              best = score;
              j = i;
              q.angle = angle;
            }
          }
          record.features = Array.from(data.slice(j * 35, j * 35 + 35));
          record.dist = record.features[25] * 100;
          record.approach = q.angle;
          let o = Array.from(offset.slice(2 * j, 2 * j + 2), round);
          record.pred = {
            dodge: Array.from(dodge.slice(j * 5, j * 5 + 5), round),
            offset: o,
            late: false,
            batch: n,
          };
          q.tx = 320 + clamp(q.x + 320 * o[0] - 320, 288);
          q.ty = 180 + clamp(q.y - 180 * o[1] - 180, 138);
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
        q.tx = 320 + clamp(this.x + this.u * 48 - 320, 288);
        q.ty = 180 + clamp(this.y + this.v * 48 - 180, 138);
      }
      r.dir = r.features.slice(22, 25);
      if (e.kind === 3) {
        let a =
          r.pred?.batch === 64 ? q.angle : Math.atan2(q.ty - e.y, q.tx - e.x);
        for (let i of e.hp < e.max / 2 ? [-2, -1, 0, 1, 2] : [-1, 0, 1]) {
          const ring = r.pred?.batch === 64 ? 5 : 0;
          const x =
            e.x - ((ring + i * 1.15) * Math.sin(a) * 32) / (1 + e.z / 26);
          const y =
            e.y + ((ring + i * 1.15) * Math.cos(a) * 30) / (1 + e.z / 26);
          this.shots.push({
            x,
            y,
            u: (q.tx - x - i * 38 * Math.sin(a)) / 48,
            v: (q.ty - y + i * 38 * Math.cos(a)) / 48,
            z: e.z,
            dz: -e.z / 48,
            friend: false,
            life: 48,
            attack: q,
          });
        }
      }
      this.fx("enemy", e.x, e.y, e.z);
    }
    if (t < 75) return true;
    if (e.kind !== 3 && e.hp > 0) {
      if (Math.hypot(this.x - q.tx, this.y - q.ty) < 35) {
        if (this.roll) this.damage(e, 8);
        else if (!this.inv) {
          this.hurt();
          q.hit = true;
        }
      }
    }
    if (!q.hit && distance(this, q) >= 32 && (e.hp > 0 || e.kind === 3))
      this.dodged++;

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
    r.outcome = q.hit
      ? "hit"
      : e.hp <= 0 && e.kind !== 3
        ? "intercepted"
        : "miss";
    if (q.hit) this.hits++;
    if (r.pred?.dodge) {
      this.predicted++;
      let p = Math.max(...r.pred.dodge);
      if (r.pred.dodge.indexOf(p) === i) this.correct++;
      r.outsmarted =
        !q.hit &&
        (e.hp > 0 || e.kind === 3) &&
        p >= 0.6 &&
        Math.hypot(this.x - q.tx, this.y - q.ty) >= 96;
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
    this.flightZ += 0.59;
    if (this.focus) this.assistedTicks++;
    const hot = this.perks.includes(1);
    if (roll && !this.cool) {
      this.roll = 18;
      this.cool = hot ? 30 : 60;
      this.fx("roll", this.x, this.y);
    }
    const limit = hot ? 10 : 7.4;
    this.u = clamp((320 + clamp(mx - 320, 288) - this.x) * 0.4, limit);
    this.v = clamp((180 + clamp(my - 180, 138) - this.y) * 0.4, limit);
    this.x += this.u;
    this.y += this.v;
    this.a += (this.u * 0.064 - this.a) * 0.23;
    if (fire & 1 && !this.fire) {
      this.fire = this.perks.includes(4) ? 4 : 8;
      for (let side of this.perks.includes(0) ? [-20, 20] : [0])
        this.shots.push({
          x: this.x + side,
          y: this.y,
          z: 0,
          dz: 2.35,
          u: 0,
          v: 0,
          life: 26,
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
      if (e.flash) e.flash--;
      const boss = e.kind === 3,
        age = this.tick - this.waveStart;
      const phase = age * 0.021 + this.wave;
      const x = e.slotX + Math.sin(phase) * (boss ? 100 : 26),
        y =
          e.slotY + Math.sin(phase * 0.65 + e.slotX * 0.006) * (boss ? 40 : 24);
      const q = e.attack;
      if (q && q.age < 75 && !boss) {
        const t = Math.max(0, (q.age + 1 - 27) / 48),
          blend = t * t * (3 - 2 * t);
        const arc = 4 * t * (1 - t);
        e.x = q.sx + (q.tx - q.sx) * blend + arc * (e.id % 2 ? 72 : -72);
        e.y = q.sy + (q.ty - q.sy) * blend - arc * 50;
        e.z = q.sz * (1 - t);
        e.bank = Math.sin(t * 6.28) * 0.85;
      } else if (q && !boss && e.z < 0.01) {
        e.z = 76;
        e.y = -65;
        e.x = x;
        e.bank = 0;
        e.attack = undefined;
      } else if (!q || q.age >= 27) {
        const ease = Math.min(1, age / 45);
        e.z =
          age <= 45
            ? e.depth + 36 * (1 - ease) ** 2
            : Math.max(e.depth, e.z - 1.4);
        e.x = x;
        e.y = y - Math.max(0, e.z - e.depth) * 3.4;
        e.bank = Math.cos(phase) * 0.18;
      }
      if (this.tick >= e.next) {
        this.request(e, input);
        e.next =
          this.tick +
          (boss ? (e.hp < 34 ? 82 : 104) : 235 - this.sector * 26) +
          Math.floor(this.rand() * 27);
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      let m = this.shots[i];
      m.x += m.u;
      m.y += m.v;
      m.z += m.dz;
      m.life--;
      if (m.friend) {
        const target = this.enemies.find(
          (e) =>
            e.hp > 0 &&
            Math.abs(e.z - m.z) < (e.kind === 3 ? 4 : 2.4) &&
            distance(m, e) < (e.kind === 3 ? 63 : this.assist ? 40 : 31),
        );
        if (target) {
          if (target.guard) this.fx("block", target.x, target.y, target.z);
          else {
            this.damage(target);
            if (this.perks.includes(2)) this.blast(m.x, m.y, m.z);
          }
          m.life = 0;
        }
      } else if (
        m.life === 0 &&
        distance(this, m) < 26 &&
        !this.roll &&
        !this.inv
      ) {
        this.hurt();
        m.attack!.hit = true;
      }
      if (!m.life) this.shots.splice(i, 1);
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
