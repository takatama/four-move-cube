import { timeline } from "../src/timeline.js";
import clips from "../src/audio.json" with { type: "json" };
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Cube } from "../src/engine/cube.js";
import { validate } from "../src/board.js";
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
      .filter((l) =>
        /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(l),
      )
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
  assert.equal(await page.locator("#book, #reader, #scene").count(), 0);
  for (const index of [27, 32]) {
    await page.locator("#seek").evaluate((el, i) => {
      el.value = i;
      el.dispatchEvent(new Event("input"));
    }, index);
    await page.click("#prompt button:first-child");
    await snap("mirrored hands");
    assert.deepEqual(await page.locator(".panes strong").allTextContents(), [
      "Left four",
      "Right four",
    ]);
    await click("ack");
  }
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
  for (const id of [
    "deltaELabel",
    "liveOrientBadge",
    "btnToggleCubieSolver",
    "cubieSolverSummary",
    "labCanvas",
    "wbShiftLabel",
  ])
    assert.equal(await page.locator("#advanced #" + id).count(), 1);
  assert.doesNotMatch(await page.textContent("#scanner"), /[ぁ-ヺ一-龯\uFFFD]/);
  await click("btnOverlayStartSim");
  await click("btnSimScramble");
  if ((await page.textContent("#autoBtnText")).includes("ON"))
    await click("btnToggleAuto");
  await page.waitForTimeout(450);
  await click("btnManualCapture");
  assert.deepEqual(await page.locator("#nextCenters span").allTextContents(), [
    "Yellow",
    "Blue",
    "Orange",
  ]);
  await snap("second view");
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
  assert.equal(await page.isVisible("#scanCanvas"), false);
  for (const [width, height] of [
    [320, 510],
    [390, 720],
    [667, 320],
    [844, 390],
    [375, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await snap("scan result " + width);
    for (const id of ["begin", "scanQuest", "netContainer", "twinCanvas"]) {
      const box = await page.locator("#" + id).boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, id);
    }
  }
  const front = page.locator(".netFace").nth(2);
  const cell = front.locator("button").first();
  const original = await cell.getAttribute("data-color");
  const twin = () =>
    page.locator("#twinCanvas").evaluate((el) => el.toDataURL());
  const before = await twin();
  await page.click('#manualPalette button:not([data-col="' + original + '"])');
  await cell.click();
  assert.notEqual(await twin(), before);
  assert.equal(await page.getAttribute("#begin", "href"), null);
  await page.click('#manualPalette [data-col="' + original + '"]');
  await cell.click();
  assert.equal(await page.getAttribute("#begin", "href"), href);
  await click("scanQuest");
  await page.waitForURL("**/en/quest/");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("four.quest.v1")).cube,
    ),
    key,
  );
  await page.waitForSelector("#actions button");
  await click("grip");
  await page.waitForSelector("#cubeCheck[open]");
  await snap("cube net");
  await click("fixColors");
  await page.waitForURL("**/en/practice/?edit=1&cube=*");
  await page.waitForSelector("#paint");
  await snap("color editor");
  assert.deepEqual(errors, []);
  await goto("/ja/scan/");
  await page.click("#advanced summary");
  await click("btnOverlayStartSim");
  await page.waitForSelector("#scanner[data-step='2']");
  assert.deepEqual(await page.locator("#nextCenters span").allTextContents(), [
    "黄",
    "青",
    "オレンジ",
  ]);
  await click("btnSimPose2");
  await page.waitForSelector("#scanner[data-step='3']");
  await snap("Japanese auto capture");
  await click("btnRetakeStep2");
  assert.equal(await page.getAttribute("#begin", "href"), null);
  assert.equal(await page.isVisible("#scanCanvas"), true);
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
  const quest = page.locator('#panelComplete a[href="./quest/"]');
  await quest.click();
  await page.waitForURL("**/ja/quest/");
  await snap("quest entry");
  for (const [width, height] of [
    [320, 510],
    [360, 640],
    [375, 740],
    [390, 720],
    [667, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const lang of ["ja", "en"])
      for (const route of ["", "practice/", "learn/", "scan/", "quest/"]) {
        await goto("/" + lang + "/" + route);
        await snap(lang + "/" + route + " " + width + "×" + height);
        if (route === "quest/") continue;
        const bar = page.locator(".sitebar");
        const links = bar.locator(":scope > a");
        assert.deepEqual(
          await links.allTextContents(),
          lang === "ja"
            ? ["体験", "クエスト", "アニメ", "スキャン"]
            : ["Try", "Quest", "Learn", "Scan"],
        );
        assert.deepEqual(
          await links.evaluateAll((as) => as.map((a) => a.pathname)),
          ["", "quest/", "learn/", "scan/"].map((p) => "/" + lang + "/" + p),
        );
        assert(
          await bar.evaluate(
            (b) =>
              b.scrollWidth <= b.clientWidth &&
              b.getBoundingClientRect().right <= innerWidth,
          ),
          lang + route,
        );
        if (route === "learn/")
          assert.equal(
            await page.getAttribute("#study", "href"),
            "../practice/",
          );
      }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
