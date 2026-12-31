import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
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
  await snap("start");
  await click("#actions button");
  await click("#tools button");
  assert.match(await page.innerText("h1"), /あと4手/);
  for (let i = 0; i < 10; i++) {
    await snap(i);
    if ([5, 6, 8, 9].includes(i)) {
      await click("#meter button");
      assert.match(await page.innerText("h1"), /見本/);
      await click("#actions button");
    }
    if (i === 3) await click("#actions button");
    if ([3, 4, 7].includes(i)) {
      await click("#actions button");
      await click("#actions button:nth-child(2)");
    } else {
      let n = 0;
      while (
        !(await page.innerText("#toast").then((x) => x.includes("達成")))
      ) {
        assert(++n < 45);
        if (i >= 8) await click("#tools button:nth-child(2)");
        await click("#actions button");
      }
    }
    await snap(i + "end");
    await click("#actions button");
  }
  await click("#map");
  await snap("map");
  await page.goto("http://localhost/en/quest/");
  assert.match(await page.innerText("h1"), /4 moves/);
  for (const [width, height] of [
    [320, 510],
    [667, 320],
    [844, 390],
    [390, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await snap(width);
  }
  assert.deepEqual(errors, []);
  console.log("Quest browser walkthrough passed");
} finally {
  await browser.close();
}
