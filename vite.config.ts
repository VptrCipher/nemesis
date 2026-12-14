import { defineConfig } from "vite";
import { execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
let sha = "local";
try {
  sha = execSync("git rev-parse --short HEAD").toString().trim();
} catch {}
for (let ext of ["mjs", "wasm"]) {
  let file = "ort-wasm-simd-threaded." + ext;
  copyFileSync(
    "node_modules/onnxruntime-web/dist/" + file,
    "public/models/" + file,
  );
}
let report = existsSync("benchmark/results.json") ? "results" : "development";
if (existsSync("benchmark/" + report + ".json"))
  copyFileSync("benchmark/" + report + ".json", "public/report.json");
export default defineConfig({
  base: "./",
  define: { __BUILD__: JSON.stringify(sha) },
  worker: { format: "es" },
});
