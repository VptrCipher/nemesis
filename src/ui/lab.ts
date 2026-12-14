import type { AI } from "../ai/predictor";
export const $ = (id: string) => document.getElementById(id)!;
export const frames: number[] = [];
export const avg = (a: number[]) => a.reduce((s, b) => s + b, 0) / a.length;
const fmt = (x: number) => (Number.isFinite(x) ? x.toFixed(3) : "—");
const p95 = (a: number[]) =>
  a.slice().sort((a, b) => a - b)[Math.ceil(0.95 * a.length) - 1];
let report: any = null;
async function load() {
  for (let f of ["report"])
    try {
      let r = await fetch("./" + f + ".json");
      if (r.ok) {
        report = await r.json();
        return;
      }
    } catch {}
}
const data = load();
export function live(ai: AI) {
  const t = ai.times,
    ms = t.map((v) => v[0]),
    fps = 1000 / avg(frames);
  let rate = t
    .filter((v) => performance.now() - v[3] < 1000)
    .reduce((s, v) => s + v[2], 0);
  return (
    "<b>" +
    ai.badge +
    "</b><br>Inference avg / p95　" +
    fmt(avg(ms)) +
    " / " +
    fmt(p95(ms)) +
    " ms　 ·　 Round trip " +
    fmt(avg(t.map((v) => v[1]))) +
    " ms<br>Planner ×64　" +
    fmt(ai.planner || NaN) +
    " ms　 ·　 " +
    rate +
    " predictions/s<br>Last gameplay frames　" +
    (isFinite(fps) ? fps.toFixed(1) : "—") +
    " fps　 ·　 p95 " +
    fmt(p95(frames)) +
    " ms"
  );
}
export async function lab(ai: AI) {
  await data;
  if (!$("stats")) return;
  $("stats").innerHTML = live(ai);
  let native = ai.runtime === "openvino";
  if (native) {
    let s = await fetch("./api/status")
      .then((r) => r.json())
      .catch(() => null);
    if (!s || !$("switch")) return;
    $("switch").innerHTML =
      "<small>" +
      s.cpu_name +
      " · " +
      s.cpu_caps.join(" / ") +
      (s.compiling.length ? " · Compiling " + s.compiling : "") +
      '</small><div class="row">' +
      s.devices
        .map((d: string) =>
          ["FP32", "INT8"]
            .map(
              (p) =>
                '<button data-dev="' +
                d +
                '" data-prec="' +
                p +
                '">' +
                d +
                " " +
                p +
                "</button>",
            )
            .join(""),
        )
        .join("") +
      "</div>";
    document.querySelectorAll<HTMLButtonElement>("[data-dev]").forEach(
      (b) =>
        (b.onclick = async () => {
          try {
            let st = await post("device", {
              device: b.dataset.dev,
              precision: b.dataset.prec,
              core_hint: "ANY_CORE",
            });
            if (st.error) throw Error();
            await ai.native(st);
            $("stats").innerHTML = live(ai);
            $("reading").textContent = "Switched to " + ai.badge;
          } catch {
            if ($("reading"))
              $("reading").textContent =
                "Switch failed. Previous model retained.";
          }
        }),
    );
  }
  $("bench").onclick = async () => {
    let btn = $("bench") as HTMLButtonElement;
    btn.disabled = true;
    try {
      await ai.ready;
      if (!ai.online) throw Error();
      for (let n of [1, 64]) {
        let a: number[] = [];
        if (native) {
          let r = await post(
            "bench?device=" + ai.device + "&precision=" + ai.precision,
            { batch: n, iters: 500 },
          );
          a = [r.lat_ms_avg, r.lat_ms_p95];
        } else {
          let x = new Float32Array(n * 35);
          for (let i = 0; i < 110; i++) {
            let r = await ai.predict(x, n);
            if (i >= 10) a.push(r.ms);
          }
          a = [avg(a), p95(a)];
        }
        if (!btn.isConnected) return;
        $("reading").innerHTML =
          (n === 1 ? "" : $("reading").innerHTML) +
          "Batch " +
          n +
          " · mean " +
          fmt(a[0]) +
          " ms · p95 " +
          fmt(a[1]) +
          " ms<br>";
        $("stats").innerHTML = live(ai);
      }
    } catch {
      if (btn.isConnected) $("reading").textContent = "Benchmark unavailable";
    } finally {
      btn.disabled = false;
    }
  };
  let r = report;
  if (!r) return;
  let d = r.accuracy.dodge_dir_acc,
    m = r.accuracy.offset_err_m;
  $("quality").innerHTML =
    "<h3>Locked evaluation · " +
    r.eval_condition +
    "</h3>" +
    r.n_players +
    " players · " +
    r.n_threats +
    " threats<table><tr><th>Model</th><th>Direction</th><th>Error</th><th>Δ accuracy¹</th></tr>" +
    Object.entries({
      classic: "Classic",
      dead_reckoning: "Constant velocity",
      habit_only: "Habit only",
      logreg: "Logistic regression",
      dodgenet: "DodgeNet FP32",
      int8: "DodgeNet INT8",
    })
      .map(
        ([k, v]) =>
          "<tr><td>" +
          v +
          "</td><td>" +
          (d[k] == null ? "—" : (100 * d[k]).toFixed(1) + "%") +
          "</td><td>" +
          m[k].toFixed(2) +
          " m</td><td>" +
          (d["dodgenet_minus_" + k + "_ci95"]
            ?.map((x: number) => (100 * x).toFixed(1))
            .join(" to ") || "—") +
          "</td></tr>",
      )
      .join("") +
    "</table><small>¹ FP32 minus baseline, bootstrap 95% interval in percentage points. " +
    r.notes.join(" · ") +
    "</small><h3>OpenVINO · " +
    r.machine.cpu_name +
    "</h3>" +
    r.machine.cpu_caps.join(" / ") +
    "<table><tr><th>Device</th><th>Batch</th><th>Mean ms</th><th>p95 ms</th><th>App FPS²</th></tr>" +
    r.latency
      .map(
        (v: any) =>
          "<tr><td>" +
          v.device +
          " " +
          v.precision +
          "</td><td>" +
          v.batch +
          "</td><td>" +
          fmt(v.ms_avg) +
          "</td><td>" +
          fmt(v.ms_p95) +
          "</td><td>" +
          Math.round(v.app_fps) +
          "</td></tr>",
      )
      .join("") +
    "</table><small>² benchmark_app inference throughput. Game rendering is measured separately.<br>Build " +
    r.git_commit +
    " · SHA-256 " +
    Object.values(r.locked_sha256).join(" · ") +
    "</small>";
}
async function post(path: string, body: unknown) {
  return (
    await fetch("./api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  ).json();
}
