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
try {
  await page.goto("http://localhost/ja/quest/");
  await click("#map");
  await page.getByText("03　3つのスロット", { exact: true }).first().click();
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
  await snap("skills4");
  await go();
  await snap("goal3");
  await go();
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
  await undo();
  await remaining(1);
  await left();
  await go();
  await snap("find3");
  const tapPiece = async (point) => {
    const box = await page.locator("#stage > canvas").boundingBox();
    const cam = projection(box.width, box.height, 0.58, 0.47);
    const [x, y] = cam.screen(point);
    await page.mouse.click(box.x + x, box.y + y);
  };
  await tapPiece([0, 1.02, 1.51]);
  await remaining(2);
  const finishPair = async () => {
    await right();
    assert.match(await title(), /何が変わった/);
    await go(2);
    await remaining(1);
    await left();
  };
  await right();
  await snap("meet3");
  await undo();
  await remaining(2);
  await finishPair();
  assert.match(await page.innerText("#actions"), /12手/);
  await go();
  await tapPiece([1.02, 1.02, 1.51]);
  await remaining(3);
  await snap("corner3");
  await right();
  assert.match(await title(), /8手前/);
  await go();
  await finishPair();
  assert.match(await page.innerText("#actions"), /16手/);
  await go();
  await remaining(4);
  assert.equal(await page.locator(".skill:enabled").count(), 2);
  await left();
  await remaining(4);
  assert.match(await page.innerText("#toast"), /右/);
  await right();
  await go();
  await right();
  await go();
  await finishPair();
  await snap("out3");
  await go();
  await right();
  await right();
  await right();
  await snap("up3");
  await go();
  await ready();
  await snap("twins3");
  await go();
  await remaining(2);
  await left();
  await go(2);
  await right();
  await snap("mirror3");
  await go();
  for (let i = 0; i < 100 && !/3か所、完成！/.test(await title()); i++) {
    await go();
    if ((await page.innerText("#toast")).includes("右の技")) await right();
  }
  assert.match(await title(), /3か所、完成/);
  await snap("end3");
  for (const lang of ["ja", "en"]) {
    await page.goto("http://localhost/" + lang + "/quest/");
    await click("#map");
    await page
      .locator("#list button")
      .filter({ hasText: /^03/ })
      .first()
      .click();
    await ready();
    await click("#map");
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
    const cam = projection(box.width, box.height, -0.58, 0.47);
    const [x, y] = cam.screen([-1.02, -1.02, 1.51]);
    await page.mouse.click(box.x + x, box.y + y);
    assert.match(await page.innerText("h1"), /あと2回|2 sets/);
  }
  assert.deepEqual(errors, []);
  console.log("Slot quests passed");
} finally {
  await browser.close();
}
