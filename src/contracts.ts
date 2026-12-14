export const DT = 1 / 60,
  dirs = ["left", "right", "up", "down", "stay"],
  stages = ["", "Formation", "Hunters", "Commander"];
export type Input = [number, number, number, number, number];
export type Answer = { dodge: Float32Array; offset: Float32Array; ms: number };
export interface Predictor {
  runtime: "wasm" | "openvino";
  device: string;
  precision: "FP32" | "INT8";
  ready: Promise<void>;
  predict(x: Float32Array, n: number): Promise<Answer>;
}
export const clamp = (x: number, r = 1) => Math.max(-r, Math.min(r, x));
export function rng(a: number) {
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
