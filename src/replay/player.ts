import { Run, type Brain, type Log } from "../game/run";
import { View, resetReplay } from "../engine/render";
export class Replay {
  pair: Run[];
  views = [new View(), new View()];
  i = 0;
  waiting = false;
  constructor(
    ai: Brain,
    public log: Log,
  ) {
    this.pair = [false, true].map((b, i) => {
      let g = new Run(ai, log.seed, log.judge_mode, log.start, undefined, b);
      g.assist = !!log.assist;
      if (log.boss) g.bossStart();
      g.vision = log.initialVision ?? log.cones;
      g.fx = (...args) => this.views[i].burst(...args);
      return g;
    });
  }
  step() {
    if (this.waiting || this.i >= this.log.inputs.length) return;
    for (let g of this.pair)
      for (let a of g.attacks)
        if (a.age === 26 && a.promise) {
          this.waiting = true;
          a.promise.finally(() => {
            a.promise = undefined;
            this.waiting = false;
          });
          return;
        }
    for (let [j, g] of this.pair.entries()) {
      if (g.state === "upgrade")
        g.pick(this.log.upgrades[g.sector - this.log.start] ?? g.options[0]);
      if (this.log.visionChanges?.includes(this.i)) g.vision = !g.vision;
      g.step(this.log.inputs[this.i]);
      this.views[j].step(g);
    }
    this.i++;
  }
  draw(c: CanvasRenderingContext2D, paused = false) {
    resetReplay();
    c.font = "bold 28px monospace";
    c.textAlign = "center";
    for (let [i, g] of this.pair.entries()) {
      this.views[i].draw(c, g, i);
      c.fillStyle = i ? "#66ffff" : "#ff995e";
      c.fillText(
        (i ? "NEURAL" : "CLASSIC") + "   /   " + g.hits + " HITS",
        400 + i * 800,
        185,
      );
    }
    c.fillStyle = "#ffffff";
    c.fillText(
      (paused
        ? "PAUSED • P TO RESUME"
        : this.i >= this.log.inputs.length
          ? "REPLAY COMPLETE"
          : "SAME INPUTS") +
        "   /   " +
        Math.floor(this.i / 60) +
        " s   /   ESC TO RETURN",
      800,
      762,
    );
  }
}
