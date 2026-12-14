import * as ort from "onnxruntime-web/wasm";
let session: ort.InferenceSession;
self.onmessage = async ({ data: { url, id, x, n } }) => {
  try {
    if (url) {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = url;
      session = await ort.InferenceSession.create(url + "dodgenet.onnx", {
        executionProviders: ["wasm"],
      });
      self.postMessage({ id });
      return;
    }
    const start = performance.now(),
      out = await session.run({ x: new ort.Tensor("float32", x, [n, 35]) });
    self.postMessage({
      id,
      dodge: out.dodge_probs.data,
      offset: out.offset.data,
      ms: performance.now() - start,
    });
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
