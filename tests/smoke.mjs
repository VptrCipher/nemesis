import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://127.0.0.1:5194/",
  native = process.argv.includes("--native");
for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({
      viewport:
        channel === "chrome"
          ? { width: 1920, height: 1080 }
          : { width: 1366, height: 768 },
    });
    const issues = [];
    p.setDefaultTimeout(60000);
    p.on("pageerror", (e) => issues.push(String(e)));
    if (native)
      await p.route("**/*", (r) =>
        r.request().url().startsWith(url) ? r.continue() : r.abort(),
      );
    await p.goto(url + "?judge=1", { waitUntil: "domcontentloaded" });
    const click = (s) => p.click("#" + s);
    await p
      .locator("#runtime")
      .filter({ hasText: native ? "OpenVINO" : "ONNX Runtime Web" })
      .waitFor();
    await click("how");
    await p.keyboard.press("Escape");
    await click("play");
    await click("no");
    await click("boss");
    await p.waitForTimeout(2300);
    await p.keyboard.press("b");
    await p.keyboard.press("v");
    await p.keyboard.down("w");
    await p.mouse.move(791, 344);
    await p.mouse.down();
    await p.waitForTimeout(600);
    await p.mouse.up();
    await p.keyboard.up("w");
    await p.keyboard.press("l");
    await p.locator("#quality table").first().waitFor();
    console.log(channel, await p.locator("#stats").innerText());
    assert.match(await p.locator("#stats").innerText(), /×64\s+[0-9]/);
    if (native) {
      await p.click('[data-prec="INT8"]');
      await p.getByText(/Switched to .*INT8/).waitFor();
    }
    await click("bench");
    await p.locator("#reading").filter({ hasText: "Batch 64" }).waitFor();
    console.log(await p.locator("#reading").innerText());
    await p.keyboard.press("Escape");
    await p.keyboard.press("p");
    await click("quit");
    assert.equal(await p.locator("#save").count(), 0);
    assert.equal(
      await p.evaluate(() => localStorage.getItem("nemesis3.last")),
      null,
    );
    await click("home");
    await click("how");
    await click("privacy");
    await click("yes");
    await click("go");
    await click("s2");
    await p.waitForTimeout(2400);
    await p.keyboard.press("p");
    await click("quit");
    let log = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("nemesis3.last")),
    );
    assert.ok(log.inputs.length > 75);
    assert.equal(log.threats[0].features.length, 35);
    assert.ok(log.threats[0].pred.dodge.length === 5);
    await click("replay");
    await p.waitForTimeout(2100);
    await p.keyboard.press("Escape");
    await click("home");
    await p.setViewportSize({ width: 910, height: 512 });
    await click("play");
    await click("s1");
    await p.keyboard.press("p");
    await click("quit");
    assert.deepEqual(issues, []);
    console.log(channel, "passed");
  } finally {
    await browser.close();
  }
}
