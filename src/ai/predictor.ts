import type { Answer, Predictor } from "../contracts";
export class AI implements Predictor {
  runtime: "wasm" | "openvino" = "wasm";
  precision: "FP32" | "INT8" = "FP32";
  device = "WASM";
  badge = "AI loading";
  online = false;
  status: any;
  worker?: Worker;
  socket?: WebSocket;
  id = 0;
  pending = new Map<number, { ok: (v: Answer) => void; fail: () => void }>();
  times: number[][] = [];
  planner = 0;
  ready = this.boot();
  async boot() {
    let native = false;
    try {
      if (!["127.0.0.1", "localhost"].includes(location.hostname))
        throw Error();
      native = location.hostname === "127.0.0.1" && !import.meta.env.DEV;
      let r = await fetch("./api/status", {
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) throw Error();
      let s = await r.json();
      native = true;
      if (s.runtime !== "openvino") throw Error();
      await this.native(s);
    } catch {
      await this.browser(native);
    }
  }
  async native(s: any) {
    let ws = new WebSocket(
      "ws://" +
        location.host +
        "/api/ws?" +
        new URLSearchParams({
          device: s.device,
          precision: s.precision,
          core_hint: s.core_hint,
        }),
    );
    ws.binaryType = "arraybuffer";
    await new Promise((ok, no) => {
      const timer = setTimeout(() => {
        ws.close();
        no(new Error("Connection timeout"));
      }, 6000);
      ws.onopen = () => {
        clearTimeout(timer);
        ok(true);
      };
      ws.onerror = () => {
        clearTimeout(timer);
        no(new Error("Native socket unavailable"));
      };
    });
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
    }
    this.socket = ws;
    ws.onmessage = ({ data }) => {
      let id = new Uint32Array(data)[0],
        v = new Float32Array(data),
        n = (v.length - 2) / 7;
      this.resolve({
        id,
        ms: v[1],
        dodge: v.slice(2, 2 + 5 * n),
        offset: v.slice(2 + 5 * n),
      });
    };
    ws.onclose = () => this.browser(true);
    this.status = s;
    this.runtime = "openvino";
    this.device = s.device;
    this.precision = s.precision;
    this.online = true;
    this.times = [];
    this.planner = 0;
    this.badge = "Intel OpenVINO · " + s.device + " · " + s.precision;
  }
  async browser(fallback: boolean) {
    this.online = false;
    this.runtime = "wasm";
    this.device = "WASM";
    this.precision = "FP32";
    this.times = [];
    this.planner = 0;
    let w = (this.worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    }));
    this.badge = "AI loading";
    w.onmessage = ({ data }) => this.resolve(data);
    try {
      await new Promise<Answer>((ok, fail) => {
        this.pending.set(0, { ok, fail: () => fail() });
        w.onerror = () => fail();
        w.postMessage({ id: 0, url: new URL("./models/", location.href).href });
      });
      this.online = true;
      this.badge =
        (fallback ? "Fallback · " : "") + "Browser · ONNX Runtime Web";
    } catch {
      this.badge = "Classic fallback · AI unavailable";
    }
  }
  resolve(a: Answer & { id: number; error?: string }) {
    let p = this.pending.get(a.id);
    if (a.error) {
      console.error(a.error);
      p?.fail();
    } else p?.ok(a);
    this.pending.delete(a.id);
  }
  async predict(x: Float32Array, n: number) {
    const id = ++this.id,
      start = performance.now();
    const a = await new Promise<Answer>((ok, no) => {
      let timer = setTimeout(() => {
        this.pending.delete(id);
        no(Error("timeout"));
        if (this.runtime === "openvino") this.socket?.close();
      }, 3000);
      this.pending.set(id, {
        ok: (v) => {
          clearTimeout(timer);
          ok(v);
        },
        fail: () => {
          clearTimeout(timer);
          no(Error());
        },
      });
      if (this.runtime === "wasm") this.worker!.postMessage({ x, n, id });
      else {
        let b = new Uint32Array(2 + x.length);
        b.set([id, n]);
        new Float32Array(b.buffer, 8).set(x);
        this.socket!.send(b);
      }
    });
    this.times.push([a.ms, performance.now() - start, n, performance.now()]);
    if (this.times.length > 200) this.times.shift();
    if (n === 64) this.planner = a.ms;
    return a;
  }
}
