import * as T from "three";
import { fighter, foe, glowTexture } from "./models";
import { landscape, sky } from "./sky";
import { Run, wx, wy } from "../game/run";
import { rng } from "../contracts";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(53, 16 / 9, 0.1, 300);
camera.position.z = 16;
const world = document.createElement("canvas");
world.id = "world";
document.body.prepend(world);
const ctx = world.getContext("webgl2", {
  alpha: false,
  antialias: true,
  powerPreference: "high-performance",
});
if (!ctx) {
  document.body.textContent = "";
  const error = document.createElement("p");
  error.style.cssText =
    "max-width:40em;margin:20vh auto;padding:2em;font-size:1.25em;line-height:2";
  error.textContent =
    "NEMESIS needs WebGL 2. Enable hardware acceleration, restart Chrome or Edge and reload this page.";
  document.body.append(error);
  throw Error("WebGL 2 unavailable");
}
world.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  window.dispatchEvent(new Event("blur"));
  document.getElementById("hint")!.textContent =
    "Graphics interrupted · waiting for recovery";
});
world.addEventListener("webglcontextrestored", () => {
  document.getElementById("hint")!.textContent =
    "Graphics restored · resume flight";
});
const web = new T.WebGLRenderer({
  context: ctx,
  canvas: world,
  alpha: false,
  antialias: true,
  powerPreference: "high-performance",
});
web.autoClear = true;
const fog = (scene.fog = new T.Fog(0xda7976, 45, 160));
const hemi = new T.HemisphereLight(0xfff7ff, 0xa9a0ff, 1.57);
scene.add(hemi);
const key = new T.DirectionalLight(0xffdfb7, 2.45);
key.position.set(6, 12, 4);
scene.add(key);
const rim = new T.DirectionalLight(0x77deff, 2.37);
rim.position.set(-8, 2, -5);
scene.add(rim);
const terrain = landscape(scene);
const maps: T.Texture[] = [sky(0)];
const glow = glowTexture();
const jet = new T.Group();
const body = new T.Mesh(
  fighter(),
  new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
    metalness: 0.11,
    roughness: 0.47,
  }),
);
jet.add(body);
scene.add(jet);
const engines: T.Sprite[] = [];
for (let side of [-1, 1]) {
  let plume = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xff5420,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plume.position.set(side * 0.74, 0, 2.11);
  engines.push(plume);
  jet.add(plume);
  for (let k of [0, 1]) {
    let flame = new T.Mesh(
      new T.ConeGeometry(k ? 0.135 : 0.215, k ? 1.86 : 3.39, 8),
      new T.MeshBasicMaterial({
        color: k ? 0xfff4ae : 0xff6128,
        transparent: true,
        opacity: k ? 0.96 : 0.58,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    flame.rotation.x = Math.PI * 0.5;
    flame.position.set(side * 0.74, 0, k ? 2.8 : 3.57);
    jet.add(flame);
  }
}
const shapes = [0, 1, 2, 3].map(foe);
const craft = Array.from({ length: 16 }, () => {
  const m = new T.Mesh(
    shapes[0],
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      flatShading: true,
      emissive: 0x320a14,
    }),
  );
  scene.add(m);
  return m;
});
const lasers = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial(),
  180,
);
lasers.frustumCulled = false;
scene.add(lasers);
const temp = new T.Object3D(),
  color = new T.Color();
let ratio = 1,
  count = 0,
  slow = 0,
  fast = 0;
const factor = 1 / Math.tan((53 * Math.PI) / 360);
let W = 0,
  H = 0;
export function size() {
  let width = Math.min(innerWidth, (innerHeight * 16) / 9),
    height = (width * 9) / 16;
  W = Math.round(width);
  H = Math.round(height);
  let scale = Math.min(devicePixelRatio, 1.25, 1920 / W) * ratio;
  web.setSize(Math.round(W * scale), Math.round(H * scale), false);
}
export function quality(ms: number) {
  if (ms > 20) slow++;
  else if (ms < 17.5) fast++;
  if (++count === 90) {
    let next =
      slow > 22
        ? Math.max(0.55, ratio - 0.15)
        : fast > 85
          ? Math.min(1, ratio + 0.05)
          : ratio;
    if (next !== ratio) {
      ratio = next;
      size();
    }
    slow = fast = count = 0;
  }
}
export const resolution = () => world.width + " × " + world.height;
function scenery(level: number, travel: number) {
  maps[level] ??= sky(level);
  scene.background = maps[level];
  fog.color.set(level === 2 ? 0x467e9b : level === 3 ? 0xae494f : 0xc36876);
  terrain(travel, level);
}
function ship(x: number, y: number, z: number, scale: number, time: number) {
  jet.position.set(x, y, z);
  jet.scale.setScalar(scale);
  for (let m of engines) m.scale.setScalar(2.23 + 0.22 * Math.cos(time * 0.5));
}
export function title(t: number) {
  scenery(0, t * 0.049);
  ship(6, 0.06 + 0.16 * Math.cos(t * 0.017), 0.1, 2.1, t);
  jet.rotation.set(
    0.36 + 0.052 * Math.sin(t * 0.018),
    -1.08 + 0.1 * Math.sin(t * 0.008),
    -0.24 + 0.07 * Math.cos(t * 0.012),
    "YXZ",
  );
  body.material.emissive.set(0);
  for (let [i, m] of craft.entries()) {
    m.visible = i < 3;
    if (i < 3) {
      m.geometry = body.geometry;
      m.material.emissive.set(0x21172d);
      m.scale.setScalar(0.57);
      m.rotation.copy(jet.rotation);
      m.position.set(
        9 + i * 4,
        8 + Math.sin(i * 3 + t * 0.015) * 0.8,
        -11 - i * 2,
      );
    }
  }
  lasers.count = 0;
  web.setScissorTest(false);
  web.setViewport(0, 0, world.width, world.height);
  web.render(scene, camera);
}
const cyan = "#63fff7",
  red = "#ff5639",
  gold = "#ffc473";
export class View {
  random = rng(26);
  shake = 0;
  index = 0;
  sparks = Array.from({ length: 320 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    u: 0,
    v: 0,
    w: 0,
    t: 0,
    col: "",
  }));
  burst(name: string, x: number, y: number, z = 0) {
    const big = name === "boom" || name === "hurt";
    if (big) this.shake = 4;
    let n = big
      ? 44
      : name === "blast"
        ? 16
        : name === "hit" || name === "block"
          ? 7
          : 0;
    for (let i = 0; i < n; i++) {
      let p = this.sparks[this.index++ % 320],
        a = this.random() * 6.28,
        d = this.random() * 0.25;
      p.x = wx(x, z);
      p.y = wy(y, z);
      p.z = z;
      p.u = Math.cos(a) * d;
      p.v = Math.sin(a) * d;
      p.w = this.random() - 0.65;
      p.t = 6 + this.random() * (big ? 24 : 7);
      p.col =
        name === "block"
          ? cyan
          : i % 3 === 0
            ? "#fff9bd"
            : i % 2
              ? "#ff5534"
              : "#ffb934";
    }
  }
  step(_g: Run) {
    this.shake *= 0.72;
    for (let p of this.sparks)
      if (p.t > 0) {
        p.t--;
        p.x += p.u;
        p.y += p.v;
        p.z += p.w;
        p.v -= 0.004;
      }
  }
  draw(c: CanvasRenderingContext2D, g: Run, split = -1) {
    const w = split < 0 ? 1600 : 800,
      h = (w * 9) / 16;
    const sw = world.width,
      sh = world.height;
    c.save();
    if (split >= 0) {
      web.setViewport((split * sw) / 2, sh / 4, sw / 2, sh / 2);
      web.setScissor((split * sw) / 2, sh / 4, sw / 2, sh / 2);
      web.setScissorTest(true);
      c.translate(split * 800, 225);
    } else {
      web.setViewport(0, 0, sw, sh);
      web.setScissorTest(false);
    }
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    scenery(g.sector, g.flightZ);
    let t = g.tick,
      x = g.x,
      y = g.y;
    ship(wx(x, 0), wy(y, 0), 0, 0.435, t);
    jet.rotation.set(
      0.17 + g.v * 0.014,
      -g.a * 0.16,
      -g.a + (g.roll ? (Math.PI * 2 * g.roll) / 18 : 0),
      "YXZ",
    );
    body.material.emissive.set(g.inv && t % 7 < 3 ? 0x5b7999 : 0);
    let f = h * 0.5 * factor;
    function sx(x: number, z: number) {
      return w * 0.5 + (wx(x, z) * f) / (16 + z);
    }
    function sy(y: number, z: number) {
      return h * 0.5 - (wy(y, z) * f) / (16 + z);
    }
    function ring(
      x: number,
      y: number,
      r: number,
      col: string,
      arc = 1,
      start = -Math.PI * 0.5,
    ) {
      c.lineWidth = split < 0 ? 2.5 : 1.5;
      c.strokeStyle = col;
      c.beginPath();
      c.arc(x, y, r, start, start + Math.PI * 2 * arc);
      c.stroke();
    }
    function line(
      x: number,
      y: number,
      u: number,
      v: number,
      col: string,
      l = 2,
    ) {
      c.strokeStyle = col;
      c.lineWidth = l;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    }
    for (let i = 0; i < craft.length; i++) {
      let e = g.enemies[i],
        m = craft[i];
      m.visible = !!e;
      if (!e) continue;
      m.geometry = shapes[e.kind];
      m.scale.setScalar(
        e.kind === 3 ? 3.11 : e.z > 20 ? 1.18 : 0.68 + e.z * 0.025,
      );
      m.position.set(wx(e.x, e.z), wy(e.y, e.z), -e.z);
      m.rotation.set(-0.1, Math.sin(t * 0.022 + e.phase) * 0.27, e.bank);
      m.material.emissive.set(
        e.flash ? 0xffb997 : [0x580816, 0x6c3100, 0x3c0a61, 0x38082a][e.kind],
      );
      let u = sx(e.x, e.z),
        v = sy(e.y, e.z),
        r = (f / (16 + e.z)) * (e.kind === 3 ? 6.4 : 2.45);
      if (e.guard) {
        ring(u, v, r, "#a6e4ff96", 0.38, 0.4);
        ring(u, v, r, "#a6e4ff96", 0.38, 3.54);
      }
      if (e.hp < e.max || e.kind === 3) {
        line(u - r, v - r, u + r, v - r, "#170f27", 6);
        line(
          u - r,
          v - r,
          u - r + (2 * r * e.hp) / e.max,
          v - r,
          e.kind === 3 ? gold : red,
          4,
        );
      }
    }
    let n = 0;
    for (let m of g.shots) {
      for (let i of m.friend ? [-1, 1] : [0]) {
        let d = m.z;
        temp.position.set(wx(m.x, d) + i * 0.34, wy(m.y, d), -d);
        temp.scale.set(
          m.friend ? 0.075 : 0.34,
          m.friend ? 0.072 : 0.34,
          m.friend ? 2.45 : 0.78,
        );
        temp.rotation.set(
          m.friend ? 0.147 + (180 - m.y) / 780 : 0,
          m.friend ? (320 - m.x) / 832 : 0,
          0,
        );
        temp.updateMatrix();
        lasers.setMatrixAt(n, temp.matrix);
        lasers.setColorAt(n++, color.set(m.friend ? 0xa4ffff : 0xff6324));
        if (!m.friend) {
          let u = sx(m.x, d),
            v = sy(m.y, d);
          ring(u, v, Math.max(5, 12 - d * 0.16), red);
          ring(u, v, 3, "#fff9a0");
        }
      }
    }
    lasers.count = n;
    lasers.instanceMatrix.needsUpdate = true;
    if (lasers.instanceColor) lasers.instanceColor.needsUpdate = true;
    camera.position.x = Math.sin(t * 2) * this.shake * 0.013;
    camera.position.y = Math.cos(t) * this.shake * 0.01;
    web.render(scene, camera);
    camera.position.x = camera.position.y = 0;
    for (let p of this.sparks)
      if (p.t > 0 && p.z > -12) {
        const u = w * 0.5 + (p.x * f) / (16 + p.z),
          v = h * 0.5 - (p.y * f) / (16 + p.z);
        line(u, v, u - p.u * 55, v + p.v * 55, p.col, Math.min(5, p.t * 0.45));
      }
    for (let q of g.attacks) {
      const e = q.source,
        a = q.age,
        seen = g.vision && q.record.pred?.dodge;
      if (e.hp <= 0 && e.kind !== 3) continue;
      let u = sx(e.x, e.z),
        v = sy(e.y, e.z),
        toX = sx(q.tx, 0),
        toY = sy(q.ty, 0);
      if (a < 27) {
        ring(
          u,
          v,
          Math.max(25, ((e.kind === 3 ? 6 : 2.4) * f) / (16 + e.z)) + 6,
          red,
          (27 - a) / 27,
        );
        if (seen && a >= 6) {
          const angle = Math.atan2(toY - v, toX - u),
            dx = Math.sin(angle) * w * 0.027,
            dy = -Math.cos(angle) * w * 0.027;
          c.fillStyle = "#00f5ff49";
          c.beginPath();
          c.moveTo(u, v);
          c.lineTo(toX + dx, toY + dy);
          c.lineTo(toX - dx, toY - dy);
          c.fill();
          line(u, v, toX + dx, toY + dy, cyan);
          line(u, v, toX - dx, toY - dy, cyan);
          ring(toX, toY, w * 0.027, cyan);
        }
      } else if (a < 75) {
        let r = (0.015 + (75 - a) * 0.001) * w,
          col = seen ? cyan : red;
        ring(toX, toY, r, "#1a1029ab");
        ring(toX, toY, r, col, (75 - a) / 48);
        for (let i of [-1, 1]) {
          line(toX + i * r, toY, toX + i * (r + 9), toY, col, 3);
          line(toX, toY + i * r, toX, toY + i * (r + 9), col, 3);
        }
      }
    }
    let u = sx(x, 0),
      v = sy(y, 0);
    if (g.focus) {
      c.strokeStyle = "#6effeb99";
      c.lineWidth = 8;
      c.strokeRect(0, 0, w, h);
    }
    if (g.cool)
      ring(
        u,
        v,
        w * 0.042,
        gold,
        1 - g.cool / (g.perks.includes(1) ? 30 : 60),
        Math.PI * 0.5,
      );
    if (g.shield || g.roll) ring(u, v, w * 0.046, cyan);
    for (let z of [12, 33]) {
      let a = sx(x, z),
        b = sy(y, z),
        r = w * (z === 33 ? 0.011 : 0.015);
      const hit = g.enemies.some(
        (e) =>
          !e.guard &&
          Math.hypot(x - e.x, y - e.y) <
            (e.kind === 3 ? 63 : g.assist ? 40 : 31),
      );
      let col = hit ? cyan : z === 33 ? "#ffffff" : "#ffdea899";
      ring(a, b, r, "#1913279a");
      for (let i = 0; i < 4; i++)
        ring(a, b, r, col, 0.17, 0.23 + (i * Math.PI) / 2);
      if (z === 33) {
        ring(a, b, 2, col);
        if (hit) {
          line(a - 8, b, a + 8, b, col);
          line(a, b - 8, a, b + 8, col);
        }
      }
    }
    c.restore();
  }
}
export function resetReplay() {
  web.setScissorTest(false);
  web.setClearColor(0x0b0a1b);
  web.clear();
}
