import { timeline } from "./src/timeline.js";
import clips from "./src/audio.json" with { type: "json" };
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Cube } from "./src/engine/cube.js";
import { validate } from "./src/board.js";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({
  viewport: { width: 375, height: 740 },
  locale: "en-US",
});
const errors = [];
page.on("pageerror", (e) => {
  console.log(e);
  errors.push(e.message);
});
page.on("console", (e) => {
  if (e.type() === "error") console.log(e.text().slice(0, 150));
});
await page.route("http://localhost/**", (r) => {
  const path = new URL(r.request().url()).pathname;
  return path.endsWith("/")
    ? r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: readFileSync("web" + path + "index.html"),
      })
    : r.abort();
});
const goto = async (path) => {
  await page.goto("http://localhost" + path);
  await page.waitForTimeout(450);
};
const snap = async (id) => {
  const status = await page.evaluate(() => [
    document.body.scrollWidth,
    innerWidth,
    document.body.innerText
      .split("\n")
      .filter((l) => /[ぁ-ヺ一-龯]/.test(l))
      .map((x) => x.slice(0, 60))
      .slice(0, 6),
  ]);
  assert(status[0] <= status[1], id);
  if (page.url().includes("/en/")) assert.deepEqual(status[2], [], id);
  console.log(id, "passed");
};
const click = (id) => page.locator("#" + id).click({ timeout: 30000 });
try {
  await goto("/");
  await page.waitForURL("http://localhost/en/");
  await snap("start");
  await click("btnStartTrial");
  assert.equal(
    await page.textContent("#promptText"),
    "Which side is white on?",
  );
  await click("btnChooseLeft");
  assert.equal(
    await page.textContent("#choiceHintText"),
    "White is on the right.",
  );
  await goto("/en/learn/?scene=26&part=column");
  await snap("learn");
  assert.equal(
    await page.locator("[data-lang=ja]").evaluate((el) => el.href),
    "http://localhost/ja/learn/?scene=26&part=column",
  );
  // Compare the actual rendered labels with the screen axes in the overhead lesson.
  const compass = await page.evaluate(
    (time) => {
      const ctx = document.querySelector("canvas").getContext("2d");
      const original = ctx.fillText,
        labels = {};
      ctx.fillText = function (text, x, y, ...args) {
        labels[text] = [Math.round(x), Math.round(y)];
        return original.call(this, text, x, y, ...args);
      };
      const seek = document.querySelector("#seek");
      seek.value = String(time);
      seek.dispatchEvent(new Event("input"));
      ctx.fillText = original;
      return labels;
    },
    timeline(clips).find((s) => s.notes[0]?.follow).start + 0.5,
  );
  assert(compass.Left[0] < 0 && compass.Right[0] > 0);
  assert(compass.Front[1] > 0 && compass.Back[1] < 0);
  await goto("/en/practice/");
  await snap("practice");
  await click("new");
  await snap("menu");
  await page.click(".scanLink");
  await page.waitForURL("http://localhost/en/scan/");
  await snap("scan");
  await page.evaluate(() => {
    let seed = 42;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await page.click("#advanced summary");
  await click("btnOverlayStartSim");
  await click("btnSimScramble");
  if ((await page.textContent("#autoBtnText")).includes("ON"))
    await click("btnToggleAuto");
  await page.waitForTimeout(450);
  await click("btnManualCapture");
  await click("btnManualCapture");
  assert.equal(await page.getAttribute("#begin", "href"), null);
  await click("btnSimPose2");
  await page.waitForTimeout(600);
  await click("btnManualCapture");
  await page.waitForTimeout(500);
  await snap("scanned");
  console.log(
    await page.locator("#scanNote").textContent(),
    await page.locator("#simAccuracyBadge").textContent(),
  );
  assert.match(await page.textContent("#simAccuracyBadge"), /54\/54/);
  await page.waitForFunction(() => {
    const c = document.querySelector("#twinCanvas");
    return (
      c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data[3] >
      0
    );
  });
  const href = await page.getAttribute("#begin", "href");
  assert(href);
  const key = href.split("cube=")[1];
  assert.equal(
    await page.getAttribute("#scanQuest", "href"),
    "../quest/?cube=" + key,
  );
  validate(Cube.fromKey(key));
  await click("scanQuest");
  await page.waitForURL(/quest\/\?cube=/);
  assert.equal(new URL(page.url()).searchParams.get("cube"), key);
  await page.waitForSelector("#actions button");
  assert.deepEqual(errors, []);
  await goto("/ja/practice/?cube=" + key);
  await page.waitForURL(/practice\//);
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("miris.lesson.v1")).c,
    ),
    key,
  );
  await goto("/ja/");
  await click("btnStartTrial");
  for (const side of ["Right", "Left", "Right"]) {
    if (side !== "Right" || (await page.isVisible("#panelChoice"))) {
      await page.waitForSelector("#panelChoice");
      assert.equal(await page.textContent("#promptText"), "白は、どちら側？");
      const isRight = side === "Right";
      const label = isRight ? "右" : "左";
      assert.equal(
        (await page.textContent("#btnChoose" + side)).trim(),
        label + "側",
      );
      await click(isRight ? "btnChooseLeft" : "btnChooseRight");
      assert.equal(
        await page.textContent("#choiceHintText"),
        "手前の「" + label + "」に白があります",
      );
      await click("btnChoose" + side);
    }
    for (const lane of ["Top", side, "Top", side]) {
      await page.waitForSelector("#lane" + lane + ".pointer-events-auto", {
        timeout: 30000,
      });
      if (lane === side) await snap("lane" + side);
      await click("lane" + lane);
      await page.waitForTimeout(610);
    }
    await page.waitForTimeout(1600);
  }
  await click("btnAutoFinishSet");
  await page.waitForSelector("#panelComplete", { timeout: 30000 });
  await snap("complete");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
