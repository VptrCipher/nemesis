import * as T from "three";
import { rng } from "../contracts";
export function sky(level: number) {
  let el = document.createElement("canvas");
  el.width = 1920;
  el.height = 1080;
  let c = el.getContext("2d")!,
    r = rng(281 + level),
    sun = level === 0 ? 1420 : 1110,
    sy = level ? 467 : 422,
    rad = level ? 107 : 207;
  let hues = [
    ["#0d102a", "#372260", "#a54678", "#ff7a4e", "#ffcf72"],
    ["#13152f", "#432654", "#c45161", "#ff8740", "#ffd47f"],
    ["#06162e", "#102e51", "#205f85", "#53baba", "#bcfff4"],
    ["#0e0a26", "#2e1740", "#81244a", "#f44636", "#ff993b"],
  ][level];
  let grad = c.createLinearGradient(0, 0, 0, 604);
  hues.forEach((x, i) => grad.addColorStop(i / 4, x));
  c.fillStyle = grad;
  c.fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 1600; i++) {
    let x = r() * 1920,
      y = r() * 520,
      l = 0.6 + r() * 1.6;
    c.fillStyle = "rgba(255,229,190," + r() + ")";
    c.fillRect(x, y, l, l);
    if (i % 84 === 1) {
      c.fillRect(x - 4, y, 9, 1);
      c.fillRect(x, y - 4, 1, 9);
    }
  }
  let halo = c.createRadialGradient(sun, sy, rad * 0.6, sun, sy, rad * 2.64);
  halo.addColorStop(0, "#ffe487db");
  halo.addColorStop(0.52, "#ff752858");
  halo.addColorStop(1, "#ff350000");
  c.fillStyle = halo;
  c.fillRect(0, 0, 1920, 900);
  let glow = c.createLinearGradient(0, sy - rad, 0, sy + rad);
  glow.addColorStop(0, "#fffde1");
  glow.addColorStop(0.53, "#ffdc78");
  glow.addColorStop(1, "#ff8957");
  c.save();
  c.beginPath();
  c.arc(sun, sy, rad, 0, 7);
  c.clip();
  c.fillStyle = glow;
  c.fillRect(0, 0, 1920, 800);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = "#f57553";
    c.fillRect(sun - rad, sy + 4 + i * rad * 0.105, rad * 2, 1 + i * 0.9);
  }
  c.restore();
  for (let i = 0; i < 60; i++) {
    let x = r() * 2100,
      y = 120 + r() * 444;
    if (Math.abs(x - sun) < rad * 0.74 && y < sy + 20) continue;
    c.fillStyle = y < 340 ? "#db7dc225" : "#ffad803d";
    for (let j = 0; j < 13; j++) {
      let w = 27 + r() * 163;
      c.beginPath();
      c.ellipse(
        x - r() * 320,
        y + r() * 10,
        w,
        r() * 5,
        -0.024,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  for (let k = 0; k < 4; k++) {
    c.fillStyle = (
      level === 2
        ? ["#3d8fa0", "#275475", "#18334c", "#0d1a35"]
        : ["#b25a72", "#7b4069", "#492956", "#281c42"]
    )[k];
    c.beginPath();
    c.moveTo(0, 1050);
    for (let x = 0; x < 2070; x += 18 + r() * 77) {
      let y =
        570 +
        k * 56 -
        135 * Math.pow(Math.abs(x - 960) / 960, 1.9) +
        Math.sin(x * 0.009 + k * 5) * 37 +
        r() * 76;
      c.lineTo(x, y);
      c.lineTo(x + 8, y + 9);
    }
    c.lineTo(2080, 1080);
    c.fill();
  }
  if (!level) {
    let shade = c.createLinearGradient(0, 0, 1320, 0);
    shade.addColorStop(0, "#060a23e6");
    shade.addColorStop(0.5, "#12102b9c");
    shade.addColorStop(1, "#26112d00");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1920, 1080);
  } else {
    c.fillStyle = "#11092d42";
    c.fillRect(0, 0, 1920, 1080);
  }
  let map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  return map;
}
export function landscape(scene: T.Scene) {
  const r = rng(8192),
    temp = new T.Object3D();
  const geom = new T.CylinderGeometry(0.53, 1, 1, 5, 2).toNonIndexed();
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i);
    pos.setY(i, y + (x * 0.08 + z * 0.13) * (y + 0.6));
    pos.setX(i, x + y * 0.21);
  }
  geom.computeVertexNormals();
  const cliffs = new T.InstancedMesh(
    geom,
    new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }),
    110,
  );
  const lights = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0xff8546 }),
    110,
  );
  const strips = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      color: 0x98ddff,
      transparent: true,
      opacity: 0.5,
    }),
    82,
  );
  for (let m of [cliffs, lights, strips]) {
    m.frustumCulled = false;
    scene.add(m);
  }
  let rocks = Array.from({ length: 110 }, (_, i) => {
    let side = i % 2 ? 1 : -1,
      x = side * (16 + Math.pow(r(), 1.5) * 54),
      h = 10 + r() * 20 + (Math.abs(x) - 12) * 0.36,
      w = 3 + r() * 7;
    cliffs.setColorAt(
      i,
      new T.Color([0x2c2041, 0x372049, 0x4c3355, 0x38224d, 0x251b37][i % 5]),
    );
    return { x, h, w, z: r() * 192, angle: r() * 6.28 };
  });
  const trails = Array.from({ length: 82 }, () => ({
    x: (r() - 0.5) * 68,
    y: r() * 28 - 12,
    z: r() * 116,
  }));
  let sea = new T.Mesh(
    new T.PlaneGeometry(450, 450),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, tint: { value: new T.Color() } },
      vertexShader:
        "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: `uniform float clock;uniform vec3 tint;varying vec3 p;
 void main(){
 float d=abs(p.z);float u=p.z+clock;
 float n=fract(sin(floor(u*4.)*14.3+floor(p.x*1.9)*53.1)*4972.);
 float line=smoothstep(.965,.993,fract(u*.079));
 float spec=exp(-abs(p.x-2.+p.z*.072)/(2.+d*.135));
 vec3 col=mix(vec3(.03,.015,.07),tint,.035+spec*(.13+.35*n*n*n)+line*.08);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -10;
  scene.add(sea);
  return (travel: number, level: number) => {
    sea.material.uniforms.clock.value = travel;
    sea.material.uniforms.tint.value.set(level === 2 ? 0x38dedd : 0xff624d);
    for (let i = 0; i < rocks.length; i++) {
      let o = rocks[i],
        z = ((o.z + travel) % 192) - 171;
      temp.rotation.set(0, o.angle, 0);
      temp.scale.set(o.w, o.h, o.w);
      temp.position.set(
        o.x +
          Math.sign(o.x) *
            (level === 0 ? 13 : 1 + Math.max(0, Math.min(1, -z / 30)) * 12),
        o.h * 0.5 - 22,
        z,
      );
      temp.updateMatrix();
      cliffs.setMatrixAt(i, temp.matrix);
      temp.position.y += o.h * 0.53;
      temp.scale.set(0.13, 0.5, 0.13);
      temp.updateMatrix();
      lights.setMatrixAt(i, temp.matrix);
    }
    temp.rotation.set(0, 0, 0);
    for (let i = 0; i < trails.length; i++) {
      let o = trails[i];
      temp.position.set(o.x, o.y, ((o.z + travel * 1.7) % 116) - 102);
      temp.scale.set(0.017, 0.016, 1.4 + (i % 4));
      temp.updateMatrix();
      strips.setMatrixAt(i, temp.matrix);
    }
    for (let m of [cliffs, lights, strips]) m.instanceMatrix.needsUpdate = true;
  };
}
