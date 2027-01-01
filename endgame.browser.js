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
import { standard } from "./src/board.js";
const go = () => click("#actions button");
const card = () => page.getAttribute("#stage", "data-card");
const map = async (n) => {
  await click("#map");
  await page
    .locator("#list button")
    .filter({ hasText: new RegExp("^0" + n) })
    .click();
};
async function walk(n, c, lang) {
  const cards = endgame(c, n);
  assert.equal(await card(), "intro");
  await go();

  for (const a of cards) {
    assert.equal(await card(), a.kind);
    await snap(lang + n + a.kind);
    const p = promptFor(a, (x) => x, {});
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
    } else await go();
  }
  assert.equal(await card(), "complete");
  await snap(lang + n + "end");
  return cards.at(-1)?.after ?? c;
}
import { board } from "./src/quest-model.js";
async function through() {
  await page.goto("http://localhost/ja/quest/?cube=" + board(14).key);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    await page.waitForSelector(
      'main[aria-busy="false"],main:not([aria-busy])',
      { timeout: 4000 },
    );
    const state = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const tag = q("#tag").textContent;
      const title = q("h1").textContent;
      const card = q("#stage").dataset.card;
      const buttons = [...document.querySelectorAll("#actions button:enabled")];
      const tool = [...document.querySelectorAll("#tools button")].find(
        (e) => e.textContent === "一手ヒント",
      );
      const text = buttons.map((b) => b.textContent).join(" ");
      if (title === "6面完成！") return { title, tag, done: true };
      if (tool) tool.click();
      else if (buttons[0]?.classList.contains("decision")) {
        for (const b of buttons) {
          b.click();
          if (!b.isConnected || q("main").ariaBusy === "true") break;
        }
      } else if (q("#toast").textContent.includes("右の技"))
        q("[data-side=right]")?.click();
      else buttons[0]?.click();
      return { title, card, tag, text };
    });
    if (process.env.TRACE) console.log(i, state.title, state.text);
    const num = state.tag.match(/0[1-8]/)?.[0];
    if (num) seen.add(num);
    if (state.done) {
      assert.equal(seen.size, 8);
      return;
    }
  }
  throw Error("Full quest stuck");
}

try {
  await through();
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
    await walk(6, example(6, true), lang + "opp");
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
    await page.goto(url + "?cube=" + standard.key);
    await go();
    assert.equal(await card(), "complete");
    await page.goto(url + "?cube=" + standard.turn("R").key);
    assert.match(await page.innerText("h1"), /デイジー|daisy/i);
    await page.goto(url + "?cube=bad");
    assert.match(await page.innerText("h1"), /盤面|Check/);
  }
  assert.deepEqual(errors, []);
  console.log("Steps 6–8, cycle, opposite, diagonal and scan entry passed");
} finally {
  await browser.close();
}
