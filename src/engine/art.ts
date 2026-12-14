import { rng } from "../contracts";
type C = CanvasRenderingContext2D;
export function surface(w: number, h: number) {
  let el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el.getContext("2d")!;
}
export function box(
  c: C,
  col: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function poly(c: C, color: string, ...p: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}
export function skyline(w: number, h: number, level = 0) {
  const c = surface(w, h),
    r = rng(712 + level),
    sx = Math.round(w * (level ? 0.59 : 0.738)),
    sy = level ? 107 : 137,
    rad = level ? 45 : 67;
  const g = c.createLinearGradient(0, 0, 0, 280);
  let colors = [
    ["#141334", "#39256a", "#954171", "#f46a6c", "#ff984e", "#ffd477"],
    ["#17173e", "#403579", "#a65385", "#ed797a", "#ffc977", "#fff0ad"],
    ["#0c1836", "#183f66", "#236290", "#389bac", "#84d6cc", "#fff0bb"],
    ["#160f2c", "#4e1f55", "#972953", "#ed593e", "#ff9050", "#ffdf86"],
  ][level];
  colors.forEach((v, i) => g.addColorStop(i / 5, v));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 460; i++) {
    let x = r() * w,
      y = r() * 159;
    box(c, "#fff4da90", x, y, 1, 1);
    if (i % 39 === 1) {
      box(c, "#ffefe580", x - 1, y, 3, 1);
      box(c, "#ffefe580", x, y - 1, 1, 3);
    }
  }
  let halo = c.createRadialGradient(sx, sy, rad * 0.65, sx, sy, rad * 2.55);
  halo.addColorStop(0, "#ffde6a94");
  halo.addColorStop(1, "#ff744400");
  c.fillStyle = halo;
  c.fillRect(0, 0, w, 290);
  for (let y = -rad; y <= rad; y++) {
    let d = Math.round(Math.sqrt(rad * rad - y * y));
    if (y > 6 && y % 9 < Math.floor(y / 14)) continue;
    box(
      c,
      y < 0 ? "#fff5c1" : y < 14 ? "#ffeb9d" : y < 30 ? "#ffdb76" : "#ffc065",
      sx - d,
      sy + y,
      d * 2,
      1,
    );
  }
  for (let j = 0; j < 38; j++) {
    let x = r() * w,
      y = 46 + r() * 170;
    if (Math.abs(x - sx) < 60 && y < 158) continue;
    let size = 8 + r() * 37;
    for (let i = 0; i < 14; i++) {
      let t = r() * size * 2 - size,
        l = 3 + r() * size * 0.7,
        dy = r() * Math.max(1, size - Math.abs(t)) * 0.37;
      box(
        c,
        y < 100 ? "#c9669255" : "#ffbc8980",
        x + t - l,
        y - dy,
        l * 2,
        1 + dy,
      );
      box(
        c,
        y < 100 ? "#63357699" : "#bf537499",
        x + t - l,
        y - dy + 1,
        l * 2,
        1 + dy,
      );
    }
    box(c, "#ffd39488", x - size * 1.7, y + 3, size * 2, 1);
  }
  for (let k = 0; k < 3; k++) {
    let y = 200;
    for (let x = 0; x < w; x++) {
      let high =
        30 * Math.sin(x * 0.019 + k * 3) +
        12 * Math.sin(x * 0.049 + k) +
        7 * Math.sin(x * 0.144) +
        r() * 4;
      y = 184 + k * 26 + high + Math.max(0, 60 - Math.abs(x - sx)) * 0.65;
      box(c, ["#b05a78", "#834974", "#593966"][k], x, y, 1, 280 - y);
      if (x % 7 === 3) {
        let b = 4 + r() * 10,
          t = r() * 32;
        box(c, ["#b05a78", "#834974", "#593966"][k], x, y - t, b, t + 20);
      }
    }
  }
  for (let i = 0; i < w / 6; i++) {
    let x = r() * w,
      y = 210 + r() * 49,
      d = 4 + r() * 13;
    box(c, "#362852", x, y, d, 70);
    box(c, "#362852", x + 2, y - r() * 25, 1, 30);
    box(c, "#faaa80", x, y, 1, 30);
    for (let z = 0; z < 20; z++)
      box(
        c,
        r() < 0.5 ? "#fe9171" : "#95719a",
        x + Math.floor(r() * (d - 1)),
        y + Math.floor(r() * 12) * 3,
        1,
        1,
      );
  }
  let sea = c.createLinearGradient(0, 263, 0, 360);
  sea.addColorStop(0, "#aa5476");
  sea.addColorStop(1, "#271e46");
  c.fillStyle = sea;
  c.fillRect(0, 263, w, 98);
  for (let i = 0; i < 1650; i++) {
    let x = r() * w,
      y = r() * 97;
    box(
      c,
      Math.abs(x - sx) < r() * 86 ? "#ffb16e99" : "#4e2e6399",
      x,
      y + 263,
      2 + r() * (4 + y / 6),
      1,
    );
  }
  for (let k = 0; k < 2; k++)
    for (let x = 0; x < w; x++) {
      let y =
        310 +
        42 * k -
        135 * Math.pow(Math.abs(x / w - 0.55) * 1.9, 3) +
        12 * Math.sin(x * 0.04 + k) +
        r() * 6;
      box(c, k ? "#12112a" : "#211940", x, y, 1, 360 - y);
      if (r() < 0.13) {
        box(c, k ? "#12112a" : "#211940", x, y - r() * 18, 3 + r() * 10, 45);
        box(c, "#fa7051", x, y, 2, 1);
      }
    }
  function tower(x: number, y: number) {
    for (let i = 0; i < 115; i++) {
      let a = Math.floor(i * 0.075);
      box(c, "#19152e", x - a, y + i, 2, 1);
      box(c, "#19152e", x + a, y + i, 2, 1);
      if (i % 9 === 1) box(c, "#19152e", x - a - 3, y + i, 2 * a + 7, 2);
    }
    box(c, "#19152e", x, y - 23, 1, 38);
    box(c, "#ff6548", x - 1, y - 23, 3, 2);
    box(c, "#19152e", x - 8, y + 22, 17, 5);
  }
  tower(w - 32, 177);
  tower(34, 204);
  tower(w - 56, 243);
  if (level) {
    box(c, "#14112e66", 0, 0, w, h);
  } else {
    let shade = c.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "#0e0e29dc");
    shade.addColorStop(0.37, "#18113499");
    shade.addColorStop(0.65, "#28154200");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
  return c.canvas;
}
// Hand-cut fuselage, swept stabilisers and a two-tone canopy.
export function jet(
  c: C,
  x: number,
  y: number,
  a: number,
  z: number,
  t: number,
  paint = "#ff5026",
  boost = true,
) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(z, Math.cos(a) < 0 ? -z : z);
  const ink = "#161831",
    shadow = "#48486b",
    steel = "#8992ac",
    rim = "#fff6d6",
    white = "#e5e9ed";
  function p(col: string, ...v: number[]) {
    poly(c, col, ...v);
  }
  if (boost)
    for (let j of [-4, 4]) {
      let l = 33 + 4 * Math.sin(t * 0.38 + j);
      p("#ff3925", -30, j - 3, -42 - l, j, -30, j + 3);
      p("#ff9b35", -30, j - 2, -35 - l * 0.89, j, -30, j + 2);
      p("#fff8c6", -30, j - 1.6, -34 - l * 0.57, j, -30, j + 1.6);
    }
  p(ink, -22, -2, -36, -26, -25, -26, 6, -5, 0, 0);
  p(steel, -21, -4, -33, -25, -26, -25, 0, -5);
  p(paint, -30, -19, -33, -25, -26, -25, -17, -19);
  p(ink, -31, -6, -43, -18, -34, -18, -14, -5, -12, 3, -34, 4);
  p(paint, -30, -5, -40, -17, -34, -17, -18, -5);
  p(
    ink,
    -35,
    -8,
    6,
    -8,
    13,
    -13,
    23,
    -13,
    36,
    -6,
    59,
    -1,
    55,
    2,
    18,
    8,
    -15,
    11,
    -34,
    7,
  );
  p(shadow, -34, -6, 9, -6, 55, 0, 21, 6, -15, 9, -34, 6);
  p(white, -29, -7, 5, -7, 14, -12, 22, -12, 35, -5, 56, -1, 27, 1, -18, 3);
  p(rim, 5, -7, 14, -12, 22, -12, 36, -5, 55, -1, 35, -3, 22, -10, 14, -10);
  p(ink, 7, -6, 15, -12, 22, -12, 33, -5, 18, -4);
  p("#0e668b", 12, -7, 17, -11, 22, -11, 30, -6, 19, -6);
  p("#63f4ff", 17, -11, 22, -11, 27, -8, 19, -9);
  p(paint, 24, 1, 42, -3, 55, -1, 39, 2, 18, 4);
  p(steel, -21, -4, 7, -5, 15, -1, 8, 2, -20, 3);
  p(ink, -35, -6, -11, -6, -3, 2, -16, 6, -36, 5);
  p(white, -29, -5, -13, -5, -8, 0, -25, 0);
  p(paint, -32, -5, -25, -5, -20, 1, -33, 1);
  for (let j of [-4, 4]) {
    box(c, ink, -36, j - 3, 6, 6);
    box(c, "#ff8441", -36, j - 2, 2, 4);
    box(c, "#fff8cc", -37, j - 1, 2, 2);
  }
  p(ink, -16, 1, 16, 1, -13, 24, -33, 24);
  p(steel, -16, 2, 10, 2, -14, 22, -30, 22);
  p(white, -12, 2, 10, 2, -14, 19, -26, 19);
  p(paint, -19, 10, 0, 10, -7, 15, -23, 15);
  p(paint, -27, 19, -13, 19, -15, 22, -30, 22);
  p(ink, -33, 21, -13, 21, -8, 22, -15, 23, -34, 23);
  box(c, rim, -29, 21, 13, 1);
  box(c, "#ff5b26", -33, 21, 3, 2);
  for (let i = 0; i < 4; i++) box(c, ink, -15 + i * 3, -4, 1, 3);
  box(c, paint, 4, -4, 3, 3);
  box(c, rim, 5, -4, 1, 3);
  c.restore();
}
export function cover(c: C, t: number) {
  let w = c.canvas.width,
    x = w * 0.713,
    y = 162 + Math.sin(t / 53) * 3,
    z = Math.min(1.79, w / 370),
    a = -0.255;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(z, z);
  for (let j of [-4, 4]) {
    poly(c, "#ff855b72", -39, j - 2, -320, j + 6, -40, j + 2);
    poly(c, "#ffb869", -48, j - 1, -182, j + 1, -50, j + 1);
  }
  for (let i = 0; i < 34; i++) {
    let u = (i * 67 + t * 0.85) % 160;
    box(
      c,
      i % 3 ? "#ffaf51" : "#fff2a6",
      -40 - u,
      Math.sin(i * 27) * (0.11 * u + 6),
      1 + (i % 6),
      1,
    );
  }
  c.restore();
  jet(c, x, y, a, z, t);
  for (let i = 0; i < 3; i++) {
    let u = w * (0.64 + 0.064 * i),
      v = 63 - i * 12 + Math.sin(i + t / 70) * 2;
    poly(c, "#ffc99888", u, v, u - 75, v + 20, u - 5, v);
    jet(c, u, v, -0.25, i === 1 ? 0.24 : 0.17, t, "#ea674e", false);
  }
  for (let i = 0; i < 36; i++) {
    let u = w - ((i * 113 + t * ((i % 4) + 1) * 0.37) % w),
      v = (i * 61 - u * 0.25 + 720) % 360;
    box(c, i % 3 ? "#ffd390aa" : "#ff7545", u, v, 1 + (i % 3), 1);
  }
}
