import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  let p = await b.newPage();
  await p.goto(process.argv[2]);
  let result = await p.evaluate(async () => {
    const worker = new Worker(
      [...performance.getEntriesByType("resource")].find((e) =>
        e.name.includes("/worker-"),
      )?.name ||
        (await (async () => {
          const code = await fetch(
            document.querySelector("script[type=module]").src,
          ).then((r) => r.text());
          return new URL(
            code.match(/worker-[\w-]+\.js/)[0],
            document.querySelector("script[type=module]").src,
          ).href;
        })()),
      { type: "module" },
    );
    const send = (data) =>
      new Promise((yes, no) => {
        worker.onmessage = (e) =>
          e.data.error ? no(e.data.error) : yes(e.data);
        worker.onerror = no;
        worker.postMessage(data);
      });
    await send({ url: new URL("models/", location.href).href, id: 0 });
    let ws = new WebSocket("ws://" + location.host + "/api/ws");
    ws.binaryType = "arraybuffer";
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = no;
    });
    let values = [];
    for (let n of [1, 64]) {
      let x = Float32Array.from({ length: n * 35 }, (_, i) =>
        Math.sin(i * 1.625),
      );
      let msg = new Uint32Array(2 + x.length);
      msg.set([n, n]);
      new Float32Array(msg.buffer, 8).set(x);
      let reply = await new Promise((ok) => {
        ws.onmessage = (e) => ok(new Float32Array(e.data, 8));
        ws.send(msg);
      });
      let a = await send({ id: n, x, n });
      values.push(
        Math.max(
          ...[...a.dodge, ...a.offset].map((x, i) => Math.abs(x - reply[i])),
        ),
      );
    }
    ws.close();
    worker.terminate();
    return values;
  });
  console.log("FP32 absolute differences for batches 1 and 64", result);
  assert.ok(result.every((v) => v < 0.0001));
} finally {
  await b.close();
}
