import { jet, box, poly, skyline, surface } from "./art";
import { Run } from "../game/run";
import { rng } from "../contracts";
type C = CanvasRenderingContext2D;
const skies = new Map<number, HTMLCanvasElement>();
function circle(c: C, x: number, y: number, r: number, col: string, arc = 1) {
  c.strokeStyle = col;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI * (2 * arc - 0.5));
  c.stroke();
}
export class View {
  c = surface(640, 360);
  random = rng(51);
  shake = 0;
  index = 0;
  sparks = Array.from({ length: 420 }, () => ({
    x: 0,
    y: 0,
    u: 0,
    v: 0,
    t: 0,
    col: "",
  }));
  burst(name: string, x: number, y: number) {
    let big = name === "boom" || name === "hurt";
    if (big) this.shake = 5;
    let n = big
      ? 46
      : name === "blast"
        ? 13
        : name === "hit"
          ? 7
          : name === "trail"
            ? 1
            : 0;
    for (let i = 0; i < n; i++) {
      let p = this.sparks[this.index++ % 420],
        a = this.random() * 6.28,
        d = this.random() * 3;
      p.x = x;
      p.y = y;
      p.u = Math.cos(a) * d;
      p.v = Math.sin(a) * d;
      p.t = 6 + this.random() * (big ? 23 : 7);
      p.col = i % 3 === 0 ? "#fff9bd" : i % 2 ? "#ff5534" : "#ffb934";
    }
  }
  step(g: Run) {
    this.shake *= 0.78;
    if (g.thrust || g.roll)
      this.burst("trail", g.x - Math.cos(g.a) * 12, g.y - Math.sin(g.a) * 12);
    for (let p of this.sparks)
      if (p.t > 0) {
        p.t--;
        p.x += p.u;
        p.y += p.v;
        p.v += 0.035;
      }
  }
  draw(g: Run, mx = -50, my = -50) {
    const c = this.c;
    if (!skies.has(g.sector)) skies.set(g.sector, skyline(640, 360, g.sector));
    c.drawImage(skies.get(g.sector)!, 0, 0);
    c.save();
    c.translate(
      Math.round(this.shake * Math.sin(g.tick * 4)),
      Math.round(this.shake * Math.cos(g.tick)),
    );
    for (let i = 0; i < 80; i++) {
      let y = g.terrain[i],
        x = 8 * i;
      box(c, "#121126", x, y, 8, 370 - y);
      box(c, "#59355b", x, y, 8, 3);
      box(c, "#c15e66", x, y, 7, 1);
      if (i % 3 === 1) box(c, "#f29561", x + 2, y + 6, 3, 1);
    }
    for (let b of g.barrels) {
      box(c, "#191225", b.x - 5, b.y - 6, 10, 12);
      box(c, "#ef4429", b.x - 4, b.y - 5, 8, 10);
      box(c, "#ffe998", b.x - 4, b.y - 1, 8, 2);
    }
    for (let q of g.attacks) {
      let e = q.source,
        n = q.record.pred?.dodge && g.vision;
      if (q.age < 27) {
        if (n && q.age >= 6) {
          let a = Math.atan2(q.ty - e.y, q.tx - e.x),
            u = Math.sin(a) * 15,
            v = Math.cos(a) * 15;
          poly(
            c,
            "#20ecff66",
            e.x,
            e.y,
            q.tx - u,
            q.ty + v,
            q.tx + u,
            q.ty - v,
          );
          circle(c, q.tx, q.ty, 14, "#6cffff");
        } else circle(c, e.x, e.y, 27 - q.age * 0.42, "#ff8f68");
      } else if (!q.hit)
        circle(
          c,
          q.tx,
          q.ty,
          3 + (75 - q.age) * 0.42,
          n ? "#65faff" : "#ff7454",
        );
    }
    for (let e of g.enemies) {
      let b = e.kind === 3,
        col = ["#f84451", "#ffb12d", "#c58aff", "#ff6929"][e.kind];
      c.save();
      c.translate(Math.round(e.x), Math.round(e.y));
      c.rotate(e.a);
      let size = b ? 2.9 : e.kind === 2 ? 1.25 : 1;
      c.scale(size, size);
      if (e.flash) col = "#fff";
      if (b) {
        let core = e.hp < 42 ? "#ff275c" : "#ff9d45";
        for (let j of [-1, 1]) {
          poly(
            c,
            "#211832",
            -13,
            13 * j,
            -4,
            13 * j,
            8,
            9 * j,
            14,
            5 * j,
            1,
            5 * j,
            -10,
            8 * j,
          );
          poly(c, "#b05352", -12, 12 * j, -3, 12 * j, 9, 7 * j, 4, 6 * j);
          poly(c, "#fff3ab", -7, 11 * j, -4, 11 * j, 4, 8 * j);
          box(c, core, -15, j * 7 - 1, 8, 2);
          box(c, "#ffe094", -18, j * 7, 6, 1);
        }
      }
      poly(
        c,
        "#160f27",
        -13,
        -12,
        7,
        -8,
        4,
        -4,
        15,
        0,
        4,
        5,
        7,
        9,
        -13,
        12,
        -7,
        0,
      );
      for (let s of [-1, 1]) {
        poly(c, col, -12, 11 * s, 5, 8 * s, -2, 4 * s, -8, 6 * s);
        box(c, "#fff3bf", -9, 6 * s, 5, 1);
        if (b) {
          box(c, "#46406a", -6, s * 7 - 2, 16, 4);
          box(c, "#ff533d", 7, s * 7 - 1, 4, 2);
        }
      }
      poly(c, col, -9, 0, 2, -4, 13, 0, 2, 4);
      box(c, "#fff6c1", 3, -1, 5, 2);
      box(c, "#ff4732", -11, -1, 5, 2);
      if (b) {
        poly(c, "#422444", -11, 0, -4, -5, 4, -4, 11, 0, 4, 4, -4, 5);
        poly(c, "#9d4857", -10, 0, -2, -4, 5, -3, 9, 0, 4, 3, -2, 4);
        poly(c, "#231833", -6, 0, 0, -3, 7, 0, 0, 3);
        box(c, "#ff432d", -3, -1, 7, 2);
        box(c, "#fffabc", 0, -1, 3, 2);
        for (let j of [-1, 1]) {
          box(c, "#d69291", -3, j * 7 - 1, 10, 1);
          box(c, "#fff3c7", 8, j * 7 - 1, 1, 2);
        }
      }
      c.restore();
      if (e.guard) {
        circle(c, e.x, e.y, 18, "#9ddfffaa");
        circle(c, e.x, e.y, 19, "#e7faff", 0.22);
      }
      if (b || e.hp < e.max) {
        let w = b ? 68 : 19;
        box(c, "#211633", e.x - w / 2, e.y - (b ? 39 : 17), w, 2);
        box(c, col, e.x - w / 2, e.y - (b ? 39 : 17), (w * e.hp) / e.max, 2);
      }
    }
    for (let p of this.sparks)
      if (p.t > 0) box(c, p.col, p.x, p.y, p.t > 13 ? 3 : 1, 2);
    for (let s of g.shots) {
      if (s.friend) {
        c.strokeStyle = "#fffaa9";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(s.x, s.y);
        c.lineTo(s.x - s.u, s.y - s.v);
        c.stroke();
        c.lineWidth = 1;
      } else {
        box(c, "#ff253d", s.x - 4, s.y - 4, 8, 8);
        box(c, "#fff0a8", s.x - 2, s.y - 2, 4, 4);
      }
    }
    if (g.roll || g.shield) circle(c, g.x, g.y, 19, "#69ffff");
    if (g.cool)
      circle(
        c,
        g.x,
        g.y,
        17,
        "#ffac44",
        1 - g.cool / (g.perks.includes(1) ? 30 : 60),
      );
    if (g.inv && g.tick % 6 < 3) c.globalAlpha = 0.5;
    jet(c, g.x, g.y, g.a, 0.325, g.tick, "#ff5520", g.thrust || !!g.roll);
    c.globalAlpha = 1;
    circle(c, mx, my, 6, "#fff");
    box(c, "white", mx - 10, my, 6, 1);
    box(c, "white", mx + 5, my, 6, 1);
    box(c, "white", mx, my - 10, 1, 6);
    box(c, "white", mx, my + 5, 1, 6);
    c.restore();
    return c.canvas;
  }
}
