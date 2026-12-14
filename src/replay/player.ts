import { Run, type Brain, type Log } from "../game/run";
import { View } from "../engine/render";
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
  draw(c: CanvasRenderingContext2D) {
    c.fillStyle = "#111027";
    c.fillRect(0, 0, 1280, 720);
    c.font = "24px monospace";
    c.textAlign = "center";
    for (let i = 0; i < 2; i++) {
      let g = this.pair[i];
      c.drawImage(this.views[i].draw(g), i * 640, 180);
      c.fillStyle = i ? "#69ffed" : "#ff995e";
      c.fillText(
        (i ? "NEURAL" : "CLASSIC") + "   /   " + g.hits + " HITS",
        320 + i * 640,
        146,
      );
    }
    c.fillStyle = "white";
    c.fillText(
      "SAME INPUTS    /    " +
        Math.floor(this.i / 60) +
        " s    /    ESC TO RETURN",
      640,
      600,
    );
  }
}
