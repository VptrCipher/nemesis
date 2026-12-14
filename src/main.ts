import "./ui/style.css";
import { AI } from "./ai/predictor";
import { Run, perks, sectors, type Log } from "./game/run";
import { View, title, size, quality, resolution } from "./engine/render";

import { audio, muted, sound } from "./audio/sound";
import { Replay } from "./replay/player";
import { $, lab, frames, avg } from "./ui/lab";
declare const __BUILD__: string;
const canvas = $("scene") as HTMLCanvasElement,
  c = canvas.getContext("2d", { alpha: true })!,
  pane = $("pane") as HTMLDialogElement;
const ai = new AI(),
  keys = new Set<string>(),
  params = new URLSearchParams(location.search);
let judge = params.get("judge") === "1",
  g: Run | undefined,
  view = new View(),
  replay: Replay | undefined;
let mx = 320,
  my = 180,
  buttons = 0,
  roll = false,
  keyboard = false,
  freeze = 0,
  acc = 0,
  last = 0,
  screen = "",
  best = Number(read("best")) || 0,
  consent = read("log"),
  initial = 1,
  vision = true;
function read(k: string) {
  try {
    return localStorage.getItem("nemesis3." + k);
  } catch {
    return null;
  }
}
function save(k: string, v: string) {
  try {
    localStorage.setItem("nemesis3." + k, v);
    return true;
  } catch {
    return false;
  }
}
function code() {
  return crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
}
const digits = (n: number) => String(n).padStart(6, "0");
const glyphs: Record<string, string> = {
  N: "M0 35V0H9L20 19V0H28V35H19L8 16V35Z",
  E: "M0 0H28V8H9V14H24V21H9V27H28V35H0Z",
  M: "M0 35V0H9L16 14L23 0H32V35H24V15L18 27H14L8 15V35Z",
  S: "M4 0H28V8H9V13H24L28 17V31L24 35H0V27H19V21H4L0 17V4Z",
  I: "M0 0H22V8H16V27H22V35H0V27H6V8H0Z",
};
let left = 0;
$("logo").innerHTML =
  '<defs><linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fffde7"/><stop offset=".56" stop-color="#fff4d5"/><stop offset=".57" stop-color="#ffdea3"/><stop offset="1" stop-color="#ffb260"/></linearGradient></defs>' +
  [..."NEMESIS"]
    .map((l) => {
      let x = left;
      left += l === "M" ? 35 : l === "I" ? 25 : 31;
      return (
        '<path fill="url(#chrome)" transform="translate(' +
        x +
        ')" d="' +
        glyphs[l] +
        '"/>'
      );
    })
    .join("");
let assist = read("assist") === "on",
  replayPaused = false;
function assistUI() {
  $("tips").hidden = !assist;
  $("assist").setAttribute("aria-checked", String(assist));
  $("assist").title =
    "Auto-fire, generous aim and extra time when DodgeNet predicts a close pass";
}
$("assist").onclick = () => {
  assist = !assist;
  save("assist", assist ? "on" : "off");
  assistUI();
};
assistUI();
function resize() {
  canvas.width = 1600;
  canvas.height = 900;
  size();
  replayPaused = false;
}
window.onresize = resize;
function clear() {
  buttons = 0;
  keys.clear();
  roll = false;
  acc = 0;
}
function close() {
  pane.close();
  screen = "";
  clear();
  last = performance.now();
}
function home() {
  vision = true;
  assist = read("assist") === "on";
  assistUI();
  close();
  g = undefined;
  replay = undefined;
  document.body.className = "";
  $("hud").hidden = true;
  $("hint").textContent = $("notice").textContent = "";
  $("record").textContent = digits(best);
  $("judge").setAttribute("aria-checked", String(judge));
  resize();
}
function show(id: string, title: string, body: string, can = true) {
  clear();
  screen = id;
  pane.className = id;
  pane.innerHTML =
    (can
      ? '<button class="close" aria-label="Close" id="close">×</button>'
      : "") +
    "<h2>" +
    title +
    "</h2>" +
    body;
  if (can) $("close").onclick = back;
  if (!pane.open) pane.showModal();
  pane.scrollTop = 0;
}
function back() {
  if (replay) {
    replay = undefined;
    if (!g?.log) {
      home();
      return;
    }
    resize();
    debrief();
    return;
  }
  if (screen === "upgrade") return;
  if (screen === "debrief") {
    home();
    return;
  }
  if (screen === "lab" && g) {
    close();
    return;
  }
  if (pane.open) close();
  else if (g) pause();
}
pane.oncancel = (e) => {
  e.preventDefault();
  back();
};
function pause() {
  if (!g || g.state !== "play" || replay) return;
  show(
    "pause",
    "Paused",
    "<p>" +
      sectors[g.sector] +
      " · Wave " +
      g.wave +
      " / 3 · " +
      (g.perks.map((i) => perks[i][0]).join(" + ") || "Standard fighter") +
      '</p><button class="primary wide" id="resume">RESUME</button><div class="row"><button id="statsBtn">AI Lab</button><button id="retry">Restart</button><button id="quit">End run</button></div>',
  );
  $("resume").onclick = close;
  $("retry").onclick = () => start(initial);
  $("quit").onclick = debrief;
  $("statsBtn").onclick = openLab;
}
function openLab() {
  show(
    "lab",
    "AI Lab",
    '<div id="stats">Loading runtime…</div><div id="switch"></div><div class="row"><button id="bench">Run live benchmark</button></div><p id="reading"></p><div id="quality"></div>',
  );
  lab(ai).catch(console.error);
  $("stats").insertAdjacentHTML(
    "beforebegin",
    "<small>3D buffer　" +
      resolution() +
      " · " +
      (g?.assist ? "Flight Assist" : "Standard flight") +
      "</small><br>",
  );
}
function how() {
  show(
    "how",
    "Flight manual",
    "Clear three sectors and destroy the flagship. Steer through a 3D canyon. Line up the upper sight with a target. When the sight turns cyan, fire.<table>" +
      [
        ["Fly and aim", "Pointer / WASD / arrows"],
        ["Flight assist", "Auto-fire, wider aim, predictive slow motion"],

        ["Fire", "Left click / Space / J"],
        ["Roll & ram", "Shift / K"],
        ["Prediction vision", "V · off gives ×1.5 points"],
        ["Change next wave", "B · Classic / Neural"],
        ["Pause / Lab", "Esc / L"],
        ["Sound / Fullscreen", "M / F"],
      ]
        .map(([a, b]) => "<tr><th>" + a + "</th><td>" + b + "</td></tr>")
        .join("") +
      '</table>Front shields drop when a dive begins. Escape the shrinking ring or roll through it. Classic aims where you are. Neural reads up to 20 dodges. Change course when the cyan cone appears. Enable Flight Assist on the main menu for one-handed play.<div class="row"><button id="privacy">Local logs · ' +
      (consent === "yes" ? "on" : "off") +
      '</button><button id="go">Start run</button></div>' +
      (consent === "yes" && read("last")
        ? '<div class="row"><button id="last">Replay last flight</button><button id="deleteLog">Delete log</button></div>'
        : ""),
  );
  if ($("last")) {
    $("last").onclick = () => {
      let l: Log;
      try {
        l = JSON.parse(read("last")!) as Log;
        if (!Array.isArray(l.inputs) || ![1, 2, 3].includes(l.start))
          throw Error();
      } catch {
        $("last").textContent = "Replay unavailable";
        return;
      }
      judge = l.judge_mode;
      start(l.start);
      g!.log = undefined;
      replay = new Replay(ai, l);
      $("hint").textContent = $("notice").textContent = "";
      $("hud").hidden = true;
      resize();
    };
    $("deleteLog").onclick = () => {
      localStorage.removeItem("nemesis3.last");
      how();
    };
  }
  $("go").onclick = launch;
  $("privacy").onclick = () => privacy(how);
}
function privacy(done: () => void) {
  show(
    "privacy",
    "Flight recorder",
    'Save anonymous controls and dodge history on this device for replay and export? Nothing is uploaded.<div class="row"><button id="no">No thanks</button><button id="yes">Enable replay</button></div>',
  );
  for (let k of ["yes", "no"])
    $(k).onclick = () => {
      consent = k;
      save("log", k);
      done();
    };
}
function launch() {
  if (g) home();
  audio();
  sound("win");
  if (!consent) {
    privacy(launch);
    return;
  }
  if (judge) {
    show(
      "select",
      "Judge Mode",
      "Unlimited lives · Fixed seed · Select an entry point." +
        sectors
          .slice(1)
          .map(
            (s, i) =>
              '<button class="wide" id="s' +
              i +
              '">0' +
              (i + 1) +
              "　" +
              s +
              "</button>",
          )
          .join("") +
        '<div class="row"><button id="boss">Flagship</button><button id="debr">Debrief</button><button id="eval">Classic eval</button><button id="vis">Vision ' +
        (vision ? "on" : "off") +
        "</button></div>",
    );
    for (let i = 0; i < 3; i++) $("s" + i).onclick = () => start(i + 1);
    $("boss").onclick = () => {
      start(3);
      g!.bossStart();
    };
    $("eval").onclick = () => {
      vision = false;
      assist = false;
      assistUI();
      start(1);
      g!.forced = true;
      g!.next = false;
    };
    $("debr").onclick = () => {
      start(1);
      debrief();
    };
    $("vis").onclick = () => {
      vision = !vision;
      launch();
    };
  } else start(1);
}
function start(stage: number) {
  close();
  audio();
  freeze = 0;
  initial = stage;
  keyboard = false;
  let seed = judge ? 1981 : crypto.getRandomValues(new Uint32Array(1))[0],
    log: Log | undefined;
  if (consent === "yes") {
    let player = read("player") || code();
    save("player", player);
    log = Object.assign(
      {
        contract_version: 3,
        session: code(),
        player,
        consent: true,
        build: __BUILD__,
        input_device: "pointer",
        feature_set: "small",
      },
      {
        inputs: [],
        samples: [],
        brain_schedule: [],
        threats: [],
        upgrades: [],
        cones: vision,
        judge_mode: judge,
        seed,
        start: stage,
      },
    );
  }
  g = new Run(ai, seed, judge, stage, log);
  g.vision = vision;
  g.assist = assist;
  if (log) log.assist = assist;
  mx = 320;
  my = 180;
  view = new View();
  g.fx = (name, x, y) => {
    sound(name);
    view.burst(name, x, y);
    if (name === "boom") freeze = 40;
  };
  document.body.className = "play";
  $("hud").hidden = false;
  resize();
  frames.length = 0;
  hud();
}
function upgrade() {
  let run = g!;
  sound("win");
  show(
    "upgrade",
    "Sector clear",
    "Choose one permanent upgrade for this run. Hull repaired." +
      run.options
        .map(
          (i) =>
            '<button class="wide" id="p' +
            i +
            '"><b>' +
            perks[i][0] +
            "</b> " +
            perks[i][1] +
            "</button>",
        )
        .join(""),
    false,
  );
  for (let i of run.options)
    $("p" + i).onclick = () => {
      run.pick(i);
      close();
      sound("win");
    };
}
function debrief() {
  let r = g!,
    log = r.log;
  if (!r.judge && !r.assist && r.score > best) {
    best = r.score;
    save("best", String(best));
  }
  let saved = log && log.inputs.length && save("last", JSON.stringify(log));
  $("hint").textContent = $("notice").textContent = "";
  show(
    "debrief",
    r.state === "won"
      ? "Sky secured"
      : r.state === "lost"
        ? "Flight lost"
        : "Debrief",
    "<b>" +
      digits(r.score) +
      " PTS · RANK " +
      (r.score >= 40000
        ? "S"
        : r.score >= 20000
          ? "A"
          : r.score >= 9000
            ? "B"
            : "C") +
      "</b><p>" +
      r.kills +
      " kills · " +
      r.seen +
      " resolved attacks · " +
      r.outsmarted +
      " outsmarted</p>Prediction accuracy　" +
      (r.predicted
        ? ((100 * r.correct) / r.predicted).toFixed(1) + "% of " + r.predicted
        : "No neural samples") +
      "<br>Top habit　" +
      (r.seen ? r.top : "—") +
      " · " +
      r.late +
      " late predictions<br>Flight assist　" +
      (r.assist
        ? (r.assistedTicks / 60).toFixed(1) + " simulation seconds in focus"
        : "off") +
      "<br>Approaches with movement and no hit　" +
      r.dodged +
      " / " +
      r.seen +
      "<table>" +
      ["Left", "Right", "Up", "Down", "Stay"]
        .map(
          (s, i) =>
            "<tr><td>" +
            s +
            "</td><td><b>" +
            "▰".repeat(r.habits.filter((h) => h[0] === i).length) +
            "</b></td></tr>",
        )
        .join("") +
      "</table>" +
      (log?.inputs.length
        ? "<small>" +
          (saved
            ? "Latest replay saved locally."
            : "Storage full. Download before leaving.") +
          '</small><div class="row"><button id="save">Save log</button><button id="replay">Classic vs Neural</button></div>'
        : "") +
      '<div class="row"><button class="primary" id="again">FLY AGAIN</button><button id="home">Main menu</button></div>',
  );
  $("again").onclick = launch;
  $("home").onclick = home;
  if (log?.inputs.length) {
    $("save").onclick = () => {
      let a = document.createElement("a");
      a.download = "flight-" + code() + ".json";
      a.href = URL.createObjectURL(new Blob([JSON.stringify(log)]));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $("replay").onclick = () => {
      replay = new Replay(ai, log);
      close();
      $("hud").hidden = true;
      resize();
    };
  }
}

function hud() {
  const r = g!;
  let text =
    "<span><em>" +
    "▰".repeat(Math.max(0, r.hp)) +
    "</em>" +
    "▱".repeat(6 - Math.max(0, r.hp)) +
    "　✈ " +
    (r.judge ? "∞" : r.lives) +
    "</span><span>" +
    digits(r.score) +
    " ×" +
    r.combo +
    "</span><span>" +
    sectors[r.sector] +
    "　" +
    r.wave +
    "/3</span><span>B　<b>" +
    (r.brain && ai.online ? "Neural" : "Classic") +
    "</b> → " +
    (r.nextBrain ? "Neural" : "Classic") +
    "</span><span>V " +
    (r.vision ? "ON" : "OFF") +
    " · " +
    Math.min(r.seen, 20) +
    "/20" +
    (r.assist ? " · ASSIST" : "") +
    "</span><span>" +
    (frames.length ? Math.round(1000 / avg(frames)) + " FPS" : "") +
    '</span><button id="labBtn">L　LAB</button><button id="pause">Ⅱ</button>';
  if ($("hud").innerHTML !== text) {
    $("hud").innerHTML = text;
    $("pause").onclick = pause;
    $("labBtn").onclick = openLab;
  }
  $("notice").textContent = r.ttl > 0 ? r.notice : "";
  $("hint").textContent = r.focus
    ? "FOCUS  /  Predicted danger · time slowed"
    : r.tick < 220
      ? r.assist
        ? "ASSIST ON　 Steer to aim · Automatic fire"
        : "Move with pointer or WASD　 Hold click to fire　 Shift to roll"
      : r.sector === 1 && r.wave === 1 && r.tick < 540
        ? "Front shields drop at dive start. Escape the ring or roll through."
        : r.sector === 3 && ai.planner
          ? "PLANNER　64 predictions in " + ai.planner.toFixed(3) + " ms"
          : "";
}
function point(e: PointerEvent) {
  let scale = Math.min(innerWidth / 640, innerHeight / 360);
  // Invert the perspective projection at the far sight (33 metres).
  const focal = 180 / Math.tan((53 * Math.PI) / 360),
    depth = 33;
  const screen = (16 + depth) / focal;
  mx = Math.min(
    608,
    Math.max(
      32,
      320 +
        (((e.clientX - innerWidth / 2) / scale) * screen * 32) /
          (1 + depth / 26),
    ),
  );
  my = Math.min(
    318,
    Math.max(
      42,
      180 +
        ((((e.clientY - innerHeight / 2) / scale) * screen -
          1.45 +
          depth * 0.147) *
          30) /
          (1 + depth / 26),
    ),
  );
  keyboard = false;
}
canvas.onpointermove = (e) => {
  if (!pane.open && g) {
    point(e);
    buttons = e.buttons;
  }
};
canvas.onpointerdown = (e) => {
  if (g && !pane.open) {
    audio();
    point(e);
    buttons = e.buttons;
    canvas.setPointerCapture(e.pointerId);
  }
};
window.onpointerup = () => (buttons = 0);
canvas.oncontextmenu = (e) => e.preventDefault();
$("audio").onclick = () => {
  audio(true);
  $("waves").setAttribute(
    "d",
    muted ? "M15 9L21 15 M21 9L15 15" : "M15 8Q19 12 15 16 M18 5Q25 12 18 19",
  );
};
$("full").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
$("play").onclick = launch;
$("how").onclick = how;
$("lab").onclick = openLab;
$("judge").onclick = () => {
  judge = !judge;
  vision = true;
  home();
};
window.onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (k === "h" && !pane.open && !g) {
    if (!e.repeat) $("assist").click();
    return;
  }
  if (k === "escape") {
    e.preventDefault();
    if (!e.repeat) back();
    return;
  }
  if (k === "m" || k === "f") {
    if (!e.repeat) $(k === "m" ? "audio" : "full").click();
    return;
  }
  if (k === "l" && (!pane.open || screen === "lab") && !replay) {
    if (!e.repeat) screen === "lab" ? back() : openLab();
    return;
  }
  if (pane.open) {
    if (k === "p" && screen === "pause" && !e.repeat) close();
    return;
  }
  if (!g) {
    if (e.key === "Enter" && document.activeElement === document.body) launch();
    return;
  }
  if (replay) {
    if (k === "p" && !e.repeat) replayPaused = !replayPaused;
    return;
  }
  if (
    ![
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
      "a",
      "s",
      "d",
      "w",
      "j",
      "k",
      "shift",
      " ",
      "v",
      "b",
      "p",
    ].includes(k)
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === "p") pause();
  if (k === "b") {
    g.toggle();
    g.say("NEXT WAVE  /  " + (g.nextBrain ? "NEURAL" : "CLASSIC"));
  }
  if (k === "v") {
    g.vision = !g.vision;
    g.say(g.vision ? "VISION ON" : "VISION OFF  /  SCORE ×1.5");
    if (g.log) {
      g.log.cones = true;
      (g.log.visionChanges ??= []).push(g.tick);
    }
  }
  if (k === "k" || k === "shift") roll = true;
  if (
    [
      "a",
      "d",
      "w",
      "s",
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
    ].includes(k)
  ) {
    keyboard = true;
    if (g.log) Object.assign(g.log, { input_device: "keyboard" });
  }
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
window.onblur = () => {
  if (replay) replayPaused = true;
  clear();
  if (g && !pane.open) pause();
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    clear();
    if (g && !pane.open) pause();
  }
};
const down = (...names: string[]) => names.some((k) => keys.has(k));
function step() {
  if (replay) {
    replay.step();
    return;
  }
  const r = g!;
  if (keyboard) {
    mx = Math.min(
      608,
      Math.max(
        32,
        mx + 6 * (+down("d", "arrowright") - +down("a", "arrowleft")),
      ),
    );
    my = Math.min(
      318,
      Math.max(42, my + 6 * (+down("s", "arrowdown") - +down("w", "arrowup"))),
    );
  }
  const input = +(r.assist || !!(buttons & 1) || down(" ", "j"));
  r.step([r.tick, mx, my, input, +roll]);
  roll = false;
  view.step(r);
  if (r.tick % 12 === 0) hud();
  if (r.state === "upgrade") upgrade();
  else if (r.state !== "play") debrief();
}
function loop(now: number) {
  if (now - last < 1000 / 125) {
    requestAnimationFrame(loop);
    return;
  }
  let delta = Math.min(100, Math.max(0, now - last));
  let prevFrame = last;
  last = now;
  if ($("runtime").textContent !== ai.badge)
    $("runtime").textContent = ai.badge;
  if (!g) {
    title(now * 0.06);
  } else if (!pane.open) {
    if (delta > 0 && !replay) {
      quality(delta);
      frames.push(now - prevFrame);
      if (frames.length > 180) frames.shift();
    }
    if (freeze > 0) freeze -= delta;
    else if (!replayPaused) acc += delta * (g.focus && !replay ? 0.65 : 1);
    while (acc >= 1000 / 60 && !pane.open && freeze <= 0) {
      acc -= 1000 / 60;
      step();
    }
    c.clearRect(0, 0, 1600, 900);
    if (replay) replay.draw(c, replayPaused);
    else view.draw(c, g);
  }
  requestAnimationFrame(loop);
}
home();
requestAnimationFrame(loop);
