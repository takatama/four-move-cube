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
  await snap("goal3");
  await go();
  await snap("first3");
  await go();
  await click("#tools button");
  assert.match(await title(), /あと4手/);
  await go(4);
  await snap("won3");
  await go();
  await snap("find3");
  const box = await page.locator("#stage > canvas").boundingBox();
  const cam = projection(box.width, box.height, 0.58, 0.47);
  const [x, y] = cam.screen([0, 1.02, 1.51]);
  await page.mouse.click(box.x + x, box.y + y);
  assert.match(await title(), /あと8手/);
  await go(4);
  await snap("meet3");
  assert.match(await title(), /何が変わった/);
  await go(2);
  assert.match(await title(), /あと4手/);
  await snap("again3");
  await go(5);
  await page.waitForSelector("main[aria-busy=false]");
  await snap("twins3");
  await go();
  await click("#actions button:nth-child(2)");
  assert.match(await title(), /どちら/);
  await go(11);
  await snap("mirror3");
  await go();
  await snap("seekCorner3");
  const [cx, cy] = cam.screen([1.02, 1.02, 1.51]);
  await page.mouse.click(box.x + cx, box.y + cy);
  assert.match(await title(), /角を先に/);
  await go(4);
  await snap("corner3");
  await go(13);
  await snap("up3");
  await go(10);
  await snap("out3");
  await go();
  for (let i = 0; i < 150 && !/3か所、完成！/.test(await title()); i++) {
    await go();
    if (/どちらの角/.test(await title()) && (await page.innerText("#toast")))
      await click("#actions button:nth-child(2)");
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
    assert.match(await page.innerText("h1"), /あと8手|8 moves/);
  }
  assert.deepEqual(errors, []);
  console.log("Slot quests passed");
} finally {
  await browser.close();
}
