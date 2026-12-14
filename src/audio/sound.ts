let ac: AudioContext | undefined,
  master: GainNode,
  beat = 0;
export let muted = false;
export function audio(toggle = false) {
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain();
    master.connect(ac.destination);
    setInterval(() => {
      if (!ac || muted || document.hidden || ac.state !== "running") return;
      let n = beat++ % 32,
        base = [110, 87.31, 130.81, 98][n >> 3];
      tone(base * (n % 2 ? 0.5 : 1), 0.18, 0.064, "triangle", 0.98);
      if (n % 4 === 0) tone(145, 0.15, 0.084, "sine", 0.28);
      if (n % 2)
        tone(base * [2, 3, 4, 6][(n >> 1) % 4], 0.15, 0.019, "square", 1);
    }, 162);
  }
  if (toggle) muted = !muted;
  master.gain.value = muted ? 0 : 0.62;
  ac.resume().catch(() => {});
}
function tone(
  hz: number,
  d: number,
  vol: number,
  type: OscillatorType,
  ratio: number,
) {
  if (!ac || muted) return;
  let t = ac.currentTime,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(hz * ratio, t + d);
  o.connect(g);
  g.connect(master);
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.start();
  o.stop(t + d);
}
export function sound(s: string) {
  if (s === "fire") tone(670, 0.09, 0.072, "square", 0.25);
  else if (s === "hit") tone(245, 0.09, 0.09, "sawtooth", 0.2);
  else if (s === "enemy") tone(265, 0.21, 0.065, "triangle", 0.4);
  else if (s === "boom" || s === "hurt" || s === "blast") {
    tone(115, 0.49, 0.23, "sawtooth", 0.13);
    tone(165, 0.31, 0.11, "square", 0.19);
  } else if (s === "roll") tone(120, 0.27, 0.12, "triangle", 6);
  else if (s === "cone") tone(970, 0.17, 0.07, "sine", 1.2);
  else if (s === "win") {
    tone(660, 0.4, 0.105, "triangle", 2);
    tone(990, 0.45, 0.065, "sine", 2);
  }
}
