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
  await goto("/en/learn/?scene=26&part=column");
  await snap("learn");
  assert.equal(
    await page.locator("[data-lang=ja]").evaluate((el) => el.href),
    "http://localhost/ja/learn/?scene=26&part=column",
  );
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
  const href = await page.getAttribute("#begin", "href");
  assert(href);
  const key = href.split("cube=")[1];
  validate(Cube.fromKey(key));
  await click("begin");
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
    if (side !== "Right" || (await page.isVisible("#panelChoice")))
      await click("btnChoose" + side);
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
