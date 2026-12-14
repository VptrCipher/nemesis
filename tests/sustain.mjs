import { chromium } from "playwright";
import fs from "node:fs";
let b = await chromium.launch({ channel: "chrome" });
try {
  let p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(process.argv[2] + "?judge=1");
  await p.locator("#runtime").filter({ hasText: "OpenVINO" }).waitFor();
  for (let id of ["play", "no", "boss"]) await p.click("#" + id);
  await p.waitForTimeout(3000);
  let v = await p.evaluate(async () => {
    let canvas = document.querySelector("#world"),
      gl = canvas.getContext("webgl2"),
      a = [],
      w = new Set();
    // Timestamp only frames that issue a 3D draw. Chrome can schedule multiple callbacks between draws.
    let drew = false;
    const draw = gl.drawElementsInstanced.bind(gl);
    gl.drawElementsInstanced = (...args) => {
      drew = true;
      return draw(...args);
    };
    let last = await new Promise((r) => requestAnimationFrame(r)),
      start = last;
    while (last - start < 30000) {
      let now = await new Promise((r) => requestAnimationFrame(r));
      if (now-start>40000)throw Error("No active 3D draw loop");if (!drew) continue;
      drew = false;
      a.push(now - last);
      last = now;
      w.add(canvas.width + "x" + canvas.height);
      let s = (last - start) / 1000;
      document
        .querySelector("#scene")
        .dispatchEvent(
          new PointerEvent("pointermove", {
            clientX: 960 + 620 * Math.cos(s * 1.6),
            clientY: 454 + 230 * Math.sin(s * 2),
            buttons: s % 5 < 0.8 ? 1 : 0,
          }),
        );
    }
    a.sort((a, b) => a - b);
    return {
      renderer: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
      runtime: document.querySelector("#runtime").textContent,
      durationMs: last - start,
      frames: a.length,
      fps: (1000 * a.length) / (last - start),
      p95: a[Math.ceil(0.95 * a.length) - 1],
      p99: a[Math.ceil(0.99 * a.length) - 1],
      over33ms: a.filter((x) => x > 33.34).length,
      buffers: [...w],
      endHUD: document.querySelector("#hud").innerText,
    };
  });
  v.browser = b.version();
  v.cpu = (await import("node:os")).cpus()[0].model;
  v.conditions =
    "Headless Chrome, Windows, scripted Judge flagship, 3s warmup, 30s sampling of frames with instanced draw calls, 1920x1080";
  console.log(v);
  fs.writeFileSync(
    "benchmark/flight-development.json",
    JSON.stringify(v, null, 2),
  );
} finally {
  await b.close();
}
