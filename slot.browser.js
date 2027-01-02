import { yellowPlan } from "./src/yellow-lessons.js";
import { slotPitch, slotYaw } from "./src/slot-lessons.js";
import { projection } from "./src/quest-touch.js";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-webgl"],
});
const page = await browser.newPage({
  viewport: { width: 375, height: 740 },
  locale: "en-US",
  reducedMotion: "reduce",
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
await page.route("https://**/*", (r) =>
  r.fulfill({ contentType: "text/css", body: "" }),
);
const click = async (selector) =>
  page.locator(selector).first().click({ timeout: 15000 });
const snap = async (name) => {
  if (page.url().includes("/en/quest/"))
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /[ぁ-ヺ一-龯]/,
      name,
    );
  if (process.env.QUEST_SHOTS)
    await page.screenshot({ path: "/tmp/q" + name + ".png" });
  assert(
    await page.evaluate(
      () =>
        document.body.scrollWidth <= innerWidth &&
        document.body.scrollHeight <= innerHeight,
    ),
    name,
  );
};
async function compare(key) {
  await page.waitForSelector("#handGuide[open]");
  assert.equal(
    await page
      .locator("#handGuide [aria-pressed=true]")
      .getAttribute("data-rule"),
    key,
  );
  await snap("column" + key);
  await click("#handGuide .replay");
  await click("#handGuide .back");
}
async function checkYellowFeed(lang) {
  const message = await page.innerText("#message");
  assert.match(
    message,
    lang === "ja"
      ? /センターの真上にある横向きの黄色い辺/
      : /sideways yellow edge directly above the .+ center/,
  );
  assert.match(
    message,
    lang === "ja" ? /作業場所は左右どちら/ : /Which side of the front center/,
  );
  assert.doesNotMatch(message, /右の4手|left set|right set/i);
  assert.equal(await page.locator("[data-side]:enabled").count(), 2);
}
async function yellowWalkthrough(lang) {
  const main = () => click("#actions button");
  const check = async (name) => {
    assert.match(await page.innerText("#tag"), /05 \/ 08/);
    await snap(lang + "yellow" + name);
  };
  const won = async () =>
    assert.match(await page.innerText("h1"), /完成|complete/i);
  const left = () => click("[data-side=left]"),
    right = () => click("[data-side=right]");
  await check("goal");
  await main();
  await check("lift");
  assert(await page.locator("[data-side=right]").isDisabled());
  await left();
  await won();
  await check("lifted");
  await click("#tools button");
  await left();
  await won();
  await main();
  await compare("lift");
  await check("space");
  await main();
  await right();
  await won();
  await main();
  await check("feed");
  await checkYellowFeed(lang);
  await left();
  assert.match(await page.innerText("#toast"), /右|right/);
  await right();
  await check("middle");
  await main();
  await check("avoid");
  await main();
  await left();
  await won();
  await main();
  await compare("feed");
  await check("live");
  for (
    let i = 0;
    i < 24 && !/05 達成|05 complete/.test(await page.innerText("#meter"));
    i++
  ) {
    await main();
    if (/右の技|right set/.test(await page.innerText("#toast"))) await right();
  }
  await won();
  await check("done");
  assert.match(await page.innerText("#meter"), /05 達成|05 complete/);
  await click("#tools button");
  await check("fresh");
  assert.doesNotMatch(await page.innerText("#meter"), /05 達成|05 complete/);
}

try {
  await page.goto("http://localhost/ja/quest/");
  await click("#map");
  await page.getByText("03　最初のスロット", { exact: true }).first().click();
  const title = () => page.innerText("h1");
  const go = async (n = 1) => {
    for (let i = 0; i < n; i++) await click("#actions button");
  };
  const hand = (side) => click('[data-side="' + side + '"]');
  const right = () => hand("right"),
    left = () => hand("left");
  const toggle = () => click("#tools [data-mode]");
  const undo = () => click("#tools button");
  const remaining = async (n) =>
    assert.match(await title(), new RegExp("あと" + n + "回"));
  const ready = () => page.waitForSelector('main[aria-busy="false"]');
  await ready();
  await snap("goal3");
  assert.match(await page.innerText("#message"), /2×2×2/);
  await go();
  await snap("base3");
  await go();
  await snap("pairBlock");
  for (const [width, height] of [
    [320, 510],
    [375, 740],
    [390, 720],
    [667, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await snap("block" + width);
    const margin = await page
      .locator("#stage > canvas")
      .evaluate(async (canvas) => {
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        const { width: w, height: h } = canvas;
        const px = canvas.getContext("2d").getImageData(0, 0, w, h).data;
        let left = w,
          right = 0,
          top = h,
          bottom = 0;
        for (let i = 3; i < px.length; i += 4)
          if (px[i] > 20) {
            const x = (i >> 2) % w,
              y = Math.floor((i >> 2) / w);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        return Math.min(left, w - right, top, h - bottom) / Math.min(w, h);
      });
    assert(margin > 0.04 && margin < 0.4, width + " block margin " + margin);
  }
  await page.setViewportSize({ width: 375, height: 740 });
  await page.reload();
  assert.match(await title(), /角と辺/);
  await click("#tools button");
  assert.match(await title(), /土台/);
  await go(2);
  assert.match(await title(), /スロット/);
  await go();
  for (const side of ["右", "左"]) {
    assert.match(await title(), new RegExp(side));
    await go(2);
    assert.match(await page.innerText("#message"), /崩れた/);
    await undo();
    assert.match(await page.innerText("#meter"), /1 \/ 4/);
    await go(3);
    assert.match(await title(), /白十字が戻った/);
    await snap("practice" + side);
    await go();
  }
  await ready();
  assert(await page.locator("#twins").isVisible());
  assert.match(await page.innerText("#toast"), /4手でひとつ/);
  await snap("skills4");
  await go();
  const step = async (start, current) => {
    assert.equal(await page.locator("#slotSteps span").count(), 3);
    for (const [index, attr] of [
      [start, "data-start"],
      [current, "aria-current"],
    ])
      assert(
        await page
          .locator("#slotSteps span")
          .nth(index - 1)
          .evaluate((el, key) => el.hasAttribute(key), attr),
      );
  };
  assert.match(await title(), /3ステップ/);
  await go();
  assert.match(await title(), /角を入れる/);
  await go();
  assert.match(await title(), /ペアを作る/);
  await go();
  assert.match(await page.innerText("#message"), /巻き戻/);
  await page.reload();
  assert(await page.locator("#actions .rewind-icon").isVisible());
  await go();
  await step(3, 3);
  await snap("first3");
  await remaining(1);
  assert(await page.locator('[data-side="right"]').isDisabled());
  await toggle();
  await go();
  assert.equal(await page.locator("#meter .done").count(), 1);
  await undo();
  assert.equal(await page.locator("#meter .done").count(), 0);
  await go(4);
  await undo();
  assert.equal(await page.locator("#meter .done").count(), 3);
  await click("#tools button:last-child");
  await toggle();
  await left();
  await snap("won3");
  assert(await page.locator("#actions .rewind-icon").isVisible());
  await click(".hand-help");
  await compare("insert");
  assert.match(await title(), /入りました/);

  await undo();
  await remaining(1);
  await left();
  await go();
  assert(await page.locator("#handGuide").isHidden());
  await step(2, 2);
  await snap("find3");
  const tapPiece = async (point) => {
    const box = await page.locator("#stage > canvas").boundingBox();
    const cam = projection(
      box.width,
      box.height,
      slotYaw({ side: "right" }),
      slotPitch,
    );
    const [x, y] = cam.screen(point);
    await page.mouse.click(box.x + x, box.y + y);
  };
  await tapPiece([0, 1.02, 1.51]);
  await snap("partner");
  assert.match(await title(), /ペアになる角/);
  await tapPiece([0, 1.02, 1.51]);
  assert.match(await page.innerText("#toast"), /白/);
  await tapPiece([1.02, -1.02, 1.51]);
  await remaining(2);
  const finishPair = async (intro = false) => {
    await right();
    if (intro) {
      assert.match(await title(), /何が変わった/);
      const stage = page.locator("#stage > canvas");
      const bounds = await stage.boundingBox();
      await go();
      await snap("afterPairConfirm");
      assert.deepEqual(await stage.boundingBox(), bounds);
    } else assert.equal(await page.locator(".skill:enabled").count(), 2);
    await remaining(1);
    await left();
  };
  await right();
  await step(2, 3);
  await snap("meet3");
  assert.match(await page.innerText("#toast"), /手前/);
  const startTitle = await title();
  await click(".hand-help");
  for (const key of [
    "insert",
    "corner",
    "pair",
    "edge",
    "extract",
    "up",
    "lift",
    "feed",
  ]) {
    await click('#handGuide [data-rule="' + key + '"]');
    await click("#handGuide .replay");
    if (key === "up") {
      await click("#handGuide .replay");
      await click("#handGuide .replay");
    }
    if (key === "feed") await snap("handGuide");
  }
  await click("#handGuide .back");
  assert.equal(await title(), startTitle);
  await undo();
  await remaining(2);
  await finishPair(true);
  assert.match(await page.innerText("#actions"), /12手/);
  await go();
  assert(await page.locator("#handGuide").isHidden());
  await step(1, 1);
  await snap("pause12");
  assert.match(await page.innerText("#actions"), /角を探す/);
  await go();
  await tapPiece([1.02, 1.02, 1.51]);
  await remaining(3);
  await snap("corner3");
  await right();
  assert.match(await title(), /8手前/);
  await go();
  await finishPair();
  await go();
  assert(await page.locator("#twins").isHidden());
  assert.equal(
    (await page.evaluate(() => JSON.parse(localStorage["four.quest.v1"]))).slot
      .kind,
    "mirror",
  );
  await snap("mirrorChoice");
  await remaining(2);
  await left();
  await remaining(1);
  assert.equal(await page.locator(".skill:enabled").count(), 2);
  await snap("mirrorPaired");
  await undo();
  await remaining(2);
  await left();
  await right();
  await snap("mirror3");
  await go();
  assert.match(await title(), /埋まって/);
  await go();
  await remaining(4);
  assert.equal(await page.locator(".skill:enabled").count(), 2);
  await left();
  await remaining(4);
  assert.match(await page.innerText("#toast"), /右/);
  assert(await page.locator(".hand-help.suggested").isVisible());
  await right();
  await go();
  await right();
  await go();
  await finishPair();
  await snap("out3");
  await go();
  assert(await page.locator("#handGuide").isHidden());
  await right();
  await right();
  await right();
  await snap("up3");
  await go();
  assert(await page.locator("#handGuide").isHidden());
  await snap("middleEdge");
  await left();
  assert.match(await title(), /辺が上/);
  assert.match(await page.innerText("#message"), /下の角.*センター/);
  await go();
  assert.match(await title(), /合流/);
  await undo();
  assert.match(await title(), /辺が上/);
  await go(2);
  assert(await page.locator("#handGuide").isHidden());
  await click("#tag button");
  await snap("lessons");
  await click('[data-lesson="pair"]');
  await click("#tools button:last-child");
  await click("#tools button:last-child");
  await right();
  await ready();
  await remaining(1);
  assert.equal(await page.locator(".skill:enabled").count(), 2);
  await undo();
  await remaining(2);
  await right();
  await left();
  await click("#tag button");
  await click('[data-lesson="first"]');
  const solveUntil = async (re) => {
    for (let i = 0; i < 100 && !re.test(await title()); i++) {
      await go();
      if ((await page.innerText("#toast")).includes("右の技")) await right();
    }
    assert.match(await title(), re);
  };
  await snap("pickSlot");
  const open = page.locator("[data-slot]");
  assert.equal(await open.count(), 4);

  const startBox = await page.locator("#stage > canvas").boundingBox();
  const [sx, sy] = projection(
    startBox.width,
    startBox.height,
    0.58,
    0.24,
  ).screen([1.02, 0, 1.51]);
  await page.mouse.click(startBox.x + sx, startBox.y + sy);
  assert.equal(await open.count(), 0);
  await solveUntil(/ひと組、完成/);
  await snap("firstWon");
  await page.getByText("もう一度練習", { exact: true }).click();
  assert.equal(await open.count(), 4);
  await open.last().click();
  await solveUntil(/ひと組、完成/);
  await go();
  assert.match(await page.innerText("#tag"), /04 . 08/);
  // Solving the chosen pair can complete a second slot incidentally.
  const completed = Number(
    (await page.innerText("#meter")).match(/([1-4])か所完成/)[1],
  );
  assert(
    (await page.innerText("#meter")).includes(
      "あと" + Math.max(0, 3 - completed) + "か所",
    ),
  );
  assert.match(await page.innerText("#message"), /3か所/);
  await snap("extend");
  await go();
  for (const [index, answer] of [false, true, false, true].entries()) {
    assert.match(await page.innerText("#actions"), /クリア！/);
    await snap("check" + index);
    await click('[data-answer="' + answer + '"]');
    assert.match(await page.innerText("#toast"), /正解/);
    if (index === 2) await snap("reverseEdge");
    await go();
  }
  assert.equal(await open.count(), completed >= 3 ? 0 : 4 - completed);
  await solveUntil(/[34]か所、完成/);
  await snap("end4");
  await go();
  await snap("beforeYellow");
  await go();
  await snap("afterYellow");
  assert.match(await page.innerText("#actions"), /黄色十字/);
  await page.getByText("自分の盤面へ", { exact: true }).click();
  assert.match(await title(), /[34]か所、完成/);
  await page.getByText("黄色十字へ", { exact: true }).click();
  await yellowWalkthrough("ja");
  await page.evaluate(() => localStorage.removeItem("four.quest.v1"));
  await page.goto("http://localhost/en/quest/");
  await page.setViewportSize({ width: 320, height: 510 });
  await click("#map");
  await page.locator("#list button").filter({ hasText: /^05/ }).click();
  await yellowWalkthrough("en");
  await page.setViewportSize({ width: 667, height: 320 });
  await snap("landscapeYellow");
  await page.setViewportSize({ width: 375, height: 740 });
  for (const lang of ["ja", "en"]) {
    await page.evaluate(() => localStorage.removeItem("four.quest.v1"));
    await page.goto("http://localhost/" + lang + "/quest/");
    await click("#map");
    await page
      .locator("#list button")
      .filter({ hasText: /^03/ })
      .first()
      .click();
    await ready();
    await click("#tag button");
    await page
      .locator("#list button")
      .filter({ hasText: /反対側でやってみよう|Try the other side/ })
      .click();
    for (const [width, height] of [
      [320, 510],
      [667, 320],
      [390, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await snap(lang + width + "mirror3");
      const [l, r] = await page
        .locator("#actions button")
        .evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().toJSON()));
      assert(l.x < r.x && l.y === r.y);
    }
    const box = await page.locator("#stage > canvas").boundingBox();
    const cam = projection(
      box.width,
      box.height,
      slotYaw({ side: "left" }),
      slotPitch,
    );
    const [x, y] = cam.screen([-1.02, -1.02, 1.51]);
    await page.mouse.click(box.x + x, box.y + y);
    assert.match(await page.innerText("h1"), /あと2回|2 sets/);
    for (const step of ["03", "04"]) {
      await click("#map");
      await page
        .locator("#list button")
        .filter({ hasText: new RegExp("^" + step) })
        .first()
        .click();
      await ready();
      assert((await page.innerText("#tag")).includes(step + " / 08"));
      if (step === "03") await go();
      await click(
        step === "03" ? "#tools button:last-child" : "#actions button",
      );
      await ready();
      for (const [width, height] of [
        [320, 510],
        [667, 320],
      ]) {
        await page.setViewportSize({ width, height });
        await snap(lang + width + "step" + step);
      }
      await page.setViewportSize({ width: 390, height: 720 });
    }
  }
  for (const lang of ["ja", "en"]) {
    const { initial } = yellowPlan("bringYellow");
    await page.goto("http://localhost/" + lang + "/quest/?cube=" + initial.key);
    assert.match(await page.innerText("#tag"), /05 \/ 08/);
    await checkYellowFeed(lang);
    await snap(lang + "liveFeed");
  }
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("four.quest.v1")));
  await click("[data-side=right]");
  const saved = await state();
  assert(saved.slot.history.length > 0);
  await page.reload();
  assert.deepEqual(await state(), saved);
  const setup = yellowPlan("makeSpace").initial;
  await page.goto("http://localhost/en/quest/?cube=" + setup.key);
  assert.equal(await page.getAttribute("#stage", "data-warning"), "space");
  await click('[data-mode="setup"]');
  assert.equal(await page.getAttribute("#stage", "data-warning"), null);
  await click('[data-top="U\'"]');
  await click("[data-help]");
  assert.match(await page.innerText("#message"), /center/);
  await click("[data-help]");
  assert.match(await page.innerText("#message"), /Top/);
  await click("#tools button");
  assert.equal((await state()).cube, setup.key);
  await click('[data-top="U"]');
  await click('[data-side="left"]');
  await click(".hand-help.suggested");
  assert.equal(
    await page.getAttribute("#handGuide [aria-pressed=true]", "data-rule"),
    "lift",
  );
  await click("#handGuide .back");
  await click('[data-side="right"]');
  assert.match(await page.innerText("h1"), /complete/i);
  assert.deepEqual(errors, []);
  console.log("Slot quests passed");
} finally {
  await browser.close();
}
