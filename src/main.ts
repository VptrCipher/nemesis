import "./ui/style.css";
import { AI } from "./ai/predictor";
import { Run, perks, sectors, type Log } from "./game/run";
import { View } from "./engine/render";
import { cover, skyline } from "./engine/art";
import { audio, muted, sound } from "./audio/sound";
import { Replay } from "./replay/player";
import { $, lab, frames, avg } from "./ui/lab";
declare const __BUILD__: string;
const canvas = $("scene") as HTMLCanvasElement,
  c = canvas.getContext("2d", { alpha: false })!,
  pane = $("pane") as HTMLDialogElement;
const ai = new AI(),
  keys = new Set<string>(),
  params = new URLSearchParams(location.search);
let judge = params.get("judge") === "1",
  g: Run | undefined,
  view = new View(),
  replay: Replay | undefined;
let mx = 440,
  my = 135,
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
    return localStorage.getItem("nemesis." + k);
  } catch {
    return null;
  }
}
function save(k: string, v: string) {
  try {
    localStorage.setItem("nemesis." + k, v);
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
let bg: HTMLCanvasElement;
function resize() {
  canvas.width = replay
    ? 1280
    : g
      ? 640
      : Math.round(360 * Math.max(1.42, innerWidth / innerHeight));
  canvas.height = replay ? 720 : 360;
  c.imageSmoothingEnabled = false;
  if (!g) bg = skyline(canvas.width, 360);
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
}
function how() {
  show(
    "how",
    "Flight manual",
    "Clear three sectors and destroy the flagship. Your fighter turns toward the pointer and keeps drifting when you release thrust.<table>" +
      [
        ["Aim", "Mouse or A / D to turn"],
        ["Thrust", "W / ↑ / right click"],
        ["Brake", "S / ↓"],
        ["Fire", "Left click / Space / J"],
        ["Evade & ram", "Shift / K"],
        ["Prediction vision", "V · off gives ×1.5 points"],
        ["Change next wave", "B · Classic / Neural"],
        ["Pause / Lab", "Esc / L"],
        ["Sound / Fullscreen", "M / F"],
      ]
        .map(([a, b]) => "<tr><th>" + a + "</th><td>" + b + "</td></tr>")
        .join("") +
      '</table>Classic fires at your current position. Neural reads your last 20 dodges. Break away from the cyan cone before the ring closes. Enemy shields drop at first fire. Shoot fuel cells to trigger blasts.<div class="row"><button id="privacy">Local logs · ' +
      (consent === "yes" ? "on" : "off") +
      '</button><button id="go">Start run</button></div>' +
      (consent === "yes" && read("last")
        ? '<div class="row"><button id="last">Replay last flight</button><button id="deleteLog">Delete log</button></div>'
        : ""),
  );
  if ($("last")) {
    $("last").onclick = () => {
      let l = JSON.parse(read("last")!) as Log;
      judge = l.judge_mode;
      start(l.start);
      g!.log = undefined;
      replay = new Replay(ai, l);
      $("hint").textContent = $("notice").textContent = "";
      $("hud").hidden = true;
      resize();
    };
    $("deleteLog").onclick = () => {
      localStorage.removeItem("nemesis.last");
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
      "Unlimited lives · Select an entry point." +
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
  let seed = crypto.getRandomValues(new Uint32Array(1))[0],
    log: Log | undefined;
  if (consent === "yes") {
    let player = read("player") || code();
    save("player", player);
    log = Object.assign(
      {
        contract_version: 2,
        session: code(),
        player,
        consent: true,
        build: __BUILD__,
        input_device: "mouse",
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
  if (!r.judge && r.score > best) {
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
      " late predictions<table>" +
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
    "/20</span><span>" +
    (frames.length ? Math.round(1000 / avg(frames)) + " FPS" : "") +
    '</span><button id="labBtn">L　LAB</button><button id="pause">Ⅱ</button>';
  if ($("hud").innerHTML !== text) {
    $("hud").innerHTML = text;
    $("pause").onclick = pause;
    $("labBtn").onclick = openLab;
  }
  $("notice").textContent = r.ttl > 0 ? r.notice : "";
  $("hint").textContent =
    r.tick < 300
      ? "Mouse aim　 W thrust　 S brake　 Hold click to fire　 Shift evade"
      : r.sector === 1 && r.wave === 1 && r.tick < 540
        ? "Enemy shields drop when they fire. Dodge the red rounds."
        : r.sector === 3 && ai.planner
          ? "PLANNER　64 predictions in " + ai.planner.toFixed(3) + " ms"
          : "";
}
function point(e: PointerEvent) {
  let scale = Math.min(innerWidth / 640, innerHeight / 360);
  mx = (e.clientX - innerWidth / 2) / scale + 320;
  my = (e.clientY - innerHeight / 2) / scale + 180;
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
  if (replay) return;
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
  if (["a", "d", "arrowleft", "arrowright"].includes(k)) {
    keyboard = true;
    if (g.log) Object.assign(g.log, { input_device: "keyboard" });
  }
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
window.onblur = () => {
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
    let a = r.a + 0.095 * (+down("d", "arrowright") - +down("a", "arrowleft"));
    mx = r.x + 100 * Math.cos(a);
    my = r.y + 100 * Math.sin(a);
  }
  let input =
    +(!!(buttons & 1) || down(" ", "j")) +
    2 * +(!!(buttons & 2) || down("w", "arrowup")) +
    4 * +down("s", "arrowdown");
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
  last = now;
  if ($("runtime").textContent !== ai.badge)
    $("runtime").textContent = ai.badge;
  if (!g) {
    c.drawImage(bg, 0, 0);
    cover(c, now * 0.06);
  } else if (!pane.open) {
    if (delta > 0 && !replay) {
      frames.push(delta);
      if (frames.length > 180) frames.shift();
    }
    if (freeze > 0) freeze -= delta;
    else acc += delta;
    while (acc >= 1000 / 60 && !pane.open && freeze <= 0) {
      acc -= 1000 / 60;
      step();
    }
    if (replay) replay.draw(c);
    else c.drawImage(view.draw(g, mx, my), 0, 0);
  }
  requestAnimationFrame(loop);
}
home();
requestAnimationFrame(loop);
