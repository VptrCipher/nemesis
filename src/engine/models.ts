import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
type V = [number, number, number];
const steel = 0x667498,
  ink = 0x181d34,
  white = 0xe6edf4,
  orange = 0xff4e13,
  ice = 0x56edff;
// Bake hard-edged panels into one draw per aircraft.
class Parts {
  parts: T.BufferGeometry[] = [];
  add(
    g: T.BufferGeometry,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    let a = g.index ? g.toNonIndexed() : g;
    a.deleteAttribute("uv");
    a.rotateX(rx);
    a.rotateY(ry);
    a.rotateZ(rz);
    a.translate(x, y, z);
    a.computeVertexNormals();
    let tint = new T.Color(color),
      colors = new Float32Array(a.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    a.setAttribute("color", new T.BufferAttribute(colors, 3));
    this.parts.push(a);
  }
  box(
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    ry = 0,
    rz = 0,
  ) {
    this.add(new T.BoxGeometry(w, h, l), col, x, y, z, 0, ry, rz);
  }
  tube(
    col: number,
    x: number,
    y: number,
    z: number,
    r: number,
    b: number,
    l: number,
  ) {
    this.add(new T.CylinderGeometry(r, b, l, 10), col, x, y, z, Math.PI / 2);
  }
  face(col: number, ...v: V[]) {
    const g = new T.BufferGeometry(),
      arr: number[] = [];
    for (let i = 1; i < v.length - 1; i++)
      arr.push(...v[0], ...v[i], ...v[i + 1]);
    g.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
    this.add(g, col);
  }
  loft(cols: number[], ...sections: number[][]) {
    const rings = sections.map(([z, w, h, y]) =>
      [
        [0, h],
        [-w * 0.76, h * 0.65],
        [-w, 0],
        [-w * 0.8, -h * 0.65],
        [0, -h],
        [w * 0.8, -h * 0.65],
        [w, 0],
        [w * 0.76, h * 0.65],
      ].map(([x, v]) => [x, v + y, z] as V),
    );
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < 8; j++) {
        let k = (j + 1) % 8;
        this.face(
          cols[j % cols.length],
          rings[i - 1][j],
          rings[i - 1][k],
          rings[i][k],
          rings[i][j],
        );
      }
    this.face(cols[0], ...rings.at(-1)!);
  }
  finish() {
    return mergeGeometries(this.parts);
  }
}
export function fighter() {
  let p = new Parts();
  p.loft(
    [white, white, steel, ink, ink, steel, white, white],
    [-3, 0.025, 0.03, 0],
    [-1.8, 0.29, 0.19, 0],
    [-0.55, 0.52, 0.34, 0],
    [0.8, 0.54, 0.39, 0],
    [1.7, 0.31, 0.23, 0.04],
  );
  p.loft(
    [0x8ffaff, 0x21839c, ink, ink, ink, ink, 0x16769f, 0x4ec4e6],
    [-1.82, 0.03, 0.03, 0.17],
    [-1.13, 0.25, 0.27, 0.27],
    [-0.68, 0.31, 0.32, 0.32],
    [-0.2, 0.32, 0.23, 0.33],
    [0.12, 0.15, 0.12, 0.33],
  );
  p.loft(
    [orange, orange, steel, ink, ink, steel, orange, orange],
    [0.08, 0.21, 0.13, 0.34],
    [0.32, 0.24, 0.15, 0.37],
    [1.6, 0.11, 0.07, 0.23],
  );
  for (let s of [-1, 1]) {
    let X = (x: number, y: number, z: number): V => [s * x, y, z];
    p.face(
      white,
      X(0.22, 0.09, -1.28),
      X(2.68, -0.08, 1.16),
      X(2.58, -0.1, 1.54),
      X(0.4, 0.01, 1.24),
    );
    p.face(
      steel,
      X(0.4, 0.03, 1.25),
      X(2.58, -0.09, 1.54),
      X(2.45, -0.14, 1.6),
      X(0.4, -0.13, 1.55),
    );
    p.face(
      ink,
      X(0.45, -0.12, 1.55),
      X(2.46, -0.13, 1.57),
      X(2.64, -0.11, 1.19),
      X(0.25, 0.06, -1.25),
    );
    p.face(
      orange,
      X(1.51, 0.028, 0.0),
      X(2.13, -0.01, 0.62),
      X(2.02, -0.038, 1.48),
      X(1.34, 0.005, 1.39),
    );
    p.face(
      ink,
      X(1.76, 0.031, 0.26),
      X(1.87, 0.026, 0.37),
      X(1.74, -0.015, 1.44),
      X(1.62, 0.0, 1.43),
    );
    p.face(
      orange,
      X(2.38, -0.035, 0.89),
      X(2.7, -0.05, 1.16),
      X(2.58, -0.06, 1.55),
      X(2.31, -0.064, 1.51),
    );
    p.box(ink, s * 2.59, -0.04, 1.29, 0.09, 0.1, 0.91);
    p.box(ice, s * 2.59, 0.02, 1.08, 0.06, 0.03, 0.32);
    p.tube(ink, s * 0.74, 0, 0.5, 0.35, 0.22, 2.3);
    p.tube(white, s * 0.74, 0, 0.5, 0.37, 0.24, 1.77);
    p.tube(orange, s * 0.74, 0, 1.35, 0.375, 0.37, 0.22);
    p.tube(steel, s * 0.74, 0, 1.56, 0.32, 0.38, 0.2);
    p.tube(ink, s * 0.74, 0, 1.74, 0.29, 0.33, 0.23);
    p.tube(0xff6621, s * 0.74, 0, 1.87, 0.245, 0.25, 0.04);
    p.tube(0xfffbd2, s * 0.74, 0, 1.9, 0.19, 0.19, 0.05);
    p.face(
      white,
      X(0.68, 0.29, 0.18),
      X(1.22, 1.18, 1.54),
      X(1.24, 1.18, 1.92),
      X(0.72, 0.29, 1.48),
    );
    p.face(
      orange,
      X(0.97, 0.75, 0.86),
      X(1.23, 1.19, 1.54),
      X(1.26, 1.19, 1.93),
      X(1, 0.75, 1.71),
    );
    p.face(
      ink,
      X(1.13, 1, 1.26),
      X(1.18, 1.09, 1.4),
      X(1.21, 1.09, 1.9),
      X(1.16, 1, 1.84),
    );
    p.face(
      orange,
      X(0.033, 0.041, -2.91),
      X(0.3, 0.056, -1.76),
      X(0.46, 0.1, -0.89),
      X(0.21, 0.21, -1.63),
    );
    p.box(steel, 0.43 * s, 0.245, 0.52, 0.16, 0.13, 1.29);
    for (let i = 0; i < 5; i++)
      p.box(ink, 0.74 * s, 0.34, 0.47 + 0.126 * i, 0.29, 0.042, 0.069);
  }
  return p.finish();
}
export function foe(kind: number) {
  let p = new Parts(),
    color = [0xff3051, 0xffb326, 0xcd6aff, 0xf73e14][kind],
    boss = kind === 3;
  p.loft(
    [color, steel, ink, color, color, ink, steel, color],
    [-0.9, 0.18, 0.12, 0],
    [-0.3, 0.55, 0.4, 0],
    [0.39, 0.67, 0.55, 0],
    [0.98, 0.18, 0.15, 0],
  );
  for (let s of [-1, 1]) {
    p.box(ink, s * 0.91, 0, 0, 1.26, 0.31, 0.52, s * 0.32);
    p.box(color, s * 1.14, 0, 0.39, 0.29, 0.42, 1.19, -s * 0.47);
    p.box(0xfffbbb, s * 1.39, 0, 0.92, 0.16, 0.18, 0.19);
    for (let j of [-1, 1]) {
      p.face(
        color,
        [s * 0.29, j * 0.1, 0.3],
        [s * 1.86, j * (kind === 1 ? 0.38 : 0.89), -0.1],
        [s * 1.25, j * 0.1, 0.56],
      );
      p.face(
        ink,
        [s * 0.4, j * 0.12, 0.15],
        [s * 1.8, j * 0.83, -0.16],
        [s * 1.16, j * 0.15, -0.46],
      );
      if (boss) {
        p.box(
          0x52506e,
          s * 1.2,
          j * 0.54,
          -0.27,
          1.27,
          0.51,
          1.4,
          s * 0.23,
          j * s * 0.32,
        );
        p.tube(ink, s * 1.42, j * 0.6, 0.32, 0.28, 0.38, 1.5);
        p.tube(orange, s * 1.42, j * 0.6, 1.1, 0.21, 0.23, 0.1);
        p.tube(0xffed78, s * 1.42, j * 0.6, 1.18, 0.14, 0.16, 0.06);
      }
    }
  }
  p.tube(ink, 0, 0, 0.79, 0.37, 0.5, 0.48);
  p.tube(color, 0, 0, 1.05, 0.29, 0.31, 0.06);
  p.tube(0xfff99a, 0, 0, 1.1, 0.17, 0.21, 0.07);
  return p.finish();
}
export function glowTexture() {
  let el = document.createElement("canvas");
  el.width = el.height = 64;
  let c = el.getContext("2d")!,
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.17, "#ffffffce");
  g.addColorStop(0.48, "#ffffff48");
  g.addColorStop(1, "#fff0");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(el);
}
