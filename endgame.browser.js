import { freeMode } from "./free.browser.js";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox", ...(process.env.GPU ? [] : ["--disable-webgl"])],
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
import { example, endgame } from "./src/endgame.js";
import { promptFor } from "./src/endgame-copy.js";
import { stickerGeometry } from "./src/engine/cube.js";
import { standard, standardGrip } from "./src/board.js";
const go = () => click("#actions button");
const card = () => page.getAttribute("#stage", "data-card");
const map = async (n) => {
  await click("#map");
  await page
    .locator("#list button")
    .filter({ hasText: new RegExp("^0" + n) })
    .first()
    .click();
};
async function walk(n, c, lang) {
  const cards = endgame(c, n);
  assert.equal(await card(), "intro");
  await go();

  for (const a of cards) {
    assert.notEqual(await card(), "reset");
    assert.equal(await card(), a.kind);
    await snap(lang + n + a.kind);
    const p = promptFor(a, (x) => x, {});
    if (a.kind === "find" && a.common.length) {
      const question = await page.innerText("#message");
      await page.getByRole("button", { name: /^(ヒント|Hint)$/ }).click();
      assert.notEqual(await page.innerText("#message"), question);
    }
    if (a.fromTop)
      assert.match(await page.innerText("#message"), /元の上面|original top/);
    if (a.sets && a.kind !== "fetch-yellow") {
      for (let i = 0; i < a.sets; i++) {
        assert.equal(await page.locator("#actions button").count(), 1);
        await go();
        assert.equal(await card(), a.kind);
      }
      await snap(lang + n + a.kind + "fit");
      await go();
    } else if (p.options) {
      const b = page.locator("#actions button");
      await b.nth((p.correct + 1) % p.options.length).click();
      assert.equal(await card(), a.kind);
      await b.nth(p.correct).click();
      if (a.opposite) assert.equal(await card(), "swap");
    } else await go();
  }
  assert.equal(await card(), "complete");
  await snap(lang + n + "end");
  return cards.at(-1)?.after ?? c;
}
import { board } from "./src/quest-model.js";
async function through() {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://localhost/en/quest/?cube=" + board(14).key);
  await page.evaluate(() => {
    const spark = document.querySelector("#spark");
    function checkCelebration() {
      if (
        spark.getAnimations().length &&
        (document.body.scrollWidth > innerWidth ||
          document.body.scrollHeight > innerHeight)
      )
        window.celebrationOverflow = true;
      requestAnimationFrame(checkCelebration);
    }
    requestAnimationFrame(checkCelebration);
  });
  const seen = new Set();
  let previewed = false;
  let cross,
    resumed = false;
  for (let i = 0; i < 200; i++) {
    await page.waitForSelector(
      'main[aria-busy="false"],main:not([aria-busy])',
      { timeout: 30000 },
    );
    const state = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const tag = q("#tag").textContent;
      const title = q("h1").textContent;
      const card = q("#stage").dataset.card;
      const buttons = [...document.querySelectorAll("#actions button:enabled")];
      const tool =
        /0[12] \/ 08/.test(tag) &&
        [...document.querySelectorAll("#tools button")].find(
          (e) => e.textContent === "Hint",
        );
      const text = buttons.map((b) => b.textContent).join(" ");
      if (title === "All six sides!") return { title, tag, done: true };
      const cube = JSON.parse(localStorage["four.quest.v1"]).cube;
      if (q("[data-search]")) {
        if (/^[^0-9]*[24] \/ 4/.test(q("#meter").textContent))
          q("[data-confirm]").click();
        else buttons[0].click();
      } else if (buttons[1]?.textContent === "Done") {
        buttons[1].click();
        if (buttons[0].isConnected && q("main").ariaBusy !== "true")
          buttons[0].click();
      } else if (tool) tool.click();
      else if (buttons[0]?.classList.contains("decision")) {
        for (const b of buttons) {
          b.click();
          if (!b.isConnected || q("main").ariaBusy === "true") break;
        }
      } else if (q("#toast").textContent.includes("right set"))
        q("[data-side=right]")?.click();
      else buttons[0]?.click();
      return { title, card, tag, text, cube };
    });
    if (state.title === "White cross complete!") cross = state.cube;
    if (state.title === "Three steps to a slot") previewed = true;
    if (state.title === "Pick your first slot") {
      assert(previewed);
      assert(cross);
      assert.equal(state.cube, cross);
      resumed = true;
    }
    if (process.env.TRACE) console.log(i, state.title, state.text);
    await snap("full quest " + i);
    const num = state.tag.match(/0[1-8]/)?.[0];
    if (num) seen.add(num);
    if (state.done) {
      assert(resumed);
      assert.equal(seen.size, 8);
      assert.equal(
        await page.evaluate(() => Boolean(window.celebrationOverflow)),
        false,
      );
      return;
    }
  }
  throw Error("Full quest stuck");
}

try {
  await freeMode(page, click, snap);
  await page.setViewportSize({ width: 375, height: 740 });
  await through();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const lang of ["ja", "en"]) {
    await page.setViewportSize(
      lang === "ja" ? { width: 320, height: 510 } : { width: 667, height: 320 },
    );
    const url = "http://localhost/" + lang + "/quest/";
    await page.goto(url);
    await map(6);
    let c = example(6);
    for (const n of [6, 7, 8]) {
      if (n !== 6) await go();
      c = await walk(n, c, lang);
    }
    await click("#tools button");
    await walk(8, example(8, true), lang + "diag");
    await map(6);
    await walk(6, example(6), lang);
    await click("#tools button");
    const opposite = example(6, true);
    const oppositeCards = endgame(opposite, 6);
    const oppositePattern = oppositeCards.findIndex((a) => a.opposite);
    assert.equal(oppositeCards[oppositePattern - 1].kind, "match");
    await walk(6, opposite, lang + "opp");
    for (const n of [7, 8]) {
      for (const destination of [3, 4, 5]) {
        await map(n);
        if (n === 7) {
          await go();
          assert.equal(await card(), "white-up");
          await go();
        } else {
          assert.equal(example(8).center("U"), "W");
          await go();
        }
        const before = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("four.quest.v1")),
        );
        const currentCard = await card();
        await page.reload();
        assert.equal(await card(), currentCard);
        assert.equal(
          await page.evaluate(
            () => JSON.parse(localStorage.getItem("four.quest.v1")).cube,
          ),
          before.cube,
        );
        await map(destination);
        assert.match(
          await page.innerText("#tag"),
          new RegExp("0" + destination + " / 08"),
        );
        await snap(lang + "jump" + n + destination);
        if (destination === 5) {
          await page
            .getByRole("button", { name: /実践へ|Go to practice/ })
            .click();
          await snap(lang + "yellowAfter" + n);
        }
      }
    }
    for (const n of [6, 7, 8]) {
      await map(n);
      if (n === 7) {
        await click("#tools button");
        for (let i = 0; i < 7; i++) await go();
        await map(n);
      }
      await click("#tag button");
      assert.match(await page.innerText("#tag"), /PRACTICE/);
      await go();
      assert.notEqual(await card(), "complete");
      if (n === 8) {
        for (let i = 0; i < 10 && (await card()) !== "twist"; i++) await go();
        assert.equal(await card(), "twist");
        const finish = page.locator("#actions button").nth(1);
        await finish.click();
        assert.equal(await card(), "twist");
        for (let i = 0; i < 4 && (await card()) === "twist"; i++) {
          await go();
          await finish.click();
        }
        assert.notEqual(await card(), "twist");
      }
    }
    await page.goto(url + "?cube=" + standardGrip(example(6, true)).key);
    await go();
    await go();
    assert.equal(await card(), "match");
    await click("[data-confirm]");
    assert.equal(await card(), "match");
    await click("[data-search]");
    await click("[data-confirm]");
    await page.locator("#actions button").nth(1).click();
    await click("#tools [data-mode]");
    await go();
    assert.match(await page.innerText("#actions"), /2\/4/);
    await page.reload();
    assert.match(await page.innerText("#actions"), /2\/4/);
    await click("#tools [data-mode]");
    for (let i = 0; i < 3; i++) {
      assert.equal(
        await page.getAttribute("#actions button", "data-beat"),
        String(i),
      );
      assert.equal(await page.locator(".swap-beat").count(), 3);
      assert.equal(
        await page.locator(".swap-beat").nth(i).getAttribute("aria-current"),
        "step",
      );
      if (i === 1) assert.match(await page.innerText("#actions"), /←/);
      await go();
    }
    assert.equal(await card(), "match");
    await page.goto(url + "?cube=" + standardGrip(example(7)).key);
    for (let i = 0; i < 5; i++) await go();
    assert.equal(await card(), "place");
    const group = await page.getAttribute("#stage", "data-tracked");
    assert.deepEqual(
      group.split(",").map((x) => x.length),
      [3, 2, 2],
    );
    const finish = page.locator("#actions button").nth(1);
    await finish.click();
    assert.match(await page.innerText("#message"), /別の角|still on top/);
    await snap(lang + "trap");
    for (let i = 0; i < 4; i++) {
      await go();
      assert.equal(await page.getAttribute("#stage", "data-tracked"), group);
    }
    await finish.click();
    assert.equal(await card(), "place");
    await page.getByRole("button", { name: /^(戻る|Back)$/ }).click();
    await finish.click();
    assert.equal(await card(), "bring");
    await page.goto(url + "?cube=" + standard.key);
    await snap(lang + "earlySolve");
    await click("[data-example='8']");
    await go();
    assert.equal(await card(), "find");
    await page.goto(url + "?cube=" + standard.key);
    await go();
    assert.equal(await card(), "complete");
    await page.goto(url + "?cube=" + standard.turn("R").key);
    assert.match(await page.innerText("h1"), /デイジー|daisy/i);
    const wrong = [...standard.key];
    const first = stickerGeometry.findIndex(
      (s) => s.position === "UF" && s.face === "F",
    );
    const second = stickerGeometry.findIndex(
      (s) => s.position === "UR" && s.face === "R",
    );
    [wrong[first], wrong[second]] = [wrong[second], wrong[first]];
    await page.goto(url + "?cube=" + wrong.join(""));
    assert.match(await page.innerText("h1"), /盤面|Check/);
    await snap(lang + "invalid parity");
  }
  assert.deepEqual(errors, []);
  console.log("Steps 6–8, cycle, opposite, diagonal and scan entry passed");
} finally {
  await browser.close();
}
