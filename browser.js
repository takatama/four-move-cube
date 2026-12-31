import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { standard, grids, faces, colors } from "./src/board.js";
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(readFileSync("dist/ja/practice/index.html"));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  const click = (id) => page.locator("#" + id).click({ timeout: 12000 });
  const seek = (i) =>
    page.locator("#seek").evaluate((el, i) => {
      el.value = i;
      el.dispatchEvent(new Event("input"));
    }, i);
  const index = () => page.locator("#seek").inputValue();
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 850 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await click("next");
  await page.waitForFunction(
    () => document.querySelector("#seek").value === "1",
    null,
    { timeout: 20000 },
  );
  await page.reload();
  assert.equal(await index(), "1");
  await click("back");
  assert.equal(await index(), "0");
  await click("play");
  await page.waitForFunction(
    () => Number(document.querySelector("#seek").value) > 0,
    null,
    { timeout: 20000 },
  );
  await click("play");
  assert(+(await index()) > 0);
  await seek(1000);
  assert.equal(await page.innerText("#title"), "６面完成！");
  await click("next");
  await click("lh");
  await seek(24);
  assert.equal(await page.innerText("#title"), "練習終了");
  await click("new");
  await click("input");
  const c = standard.apply("F2 R U' L");
  await page.evaluate(
    ({ faces, grids, colors, key }) => {
      for (const [i, f] of faces.entries()) {
        document.querySelector("#tabs").children[i].click();
        grids[f].forEach((n, j) => {
          if (j === 4) return;
          document
            .querySelector("#palette")
            .children[Object.keys(colors).indexOf(key[n])].click();
          document.querySelector("#paint").children[j].click();
        });
      }
    },
    { faces, grids, colors, key: c.key },
  );
  await click("more");
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage["miris.lesson.v1"]).c),
    c.key,
  );
  await click("net");
  await click("fix");
  await click("more");
  await seek(1000);
  assert.equal(await page.innerText("#title"), "６面完成！");
  await seek(3);
  const saved = () => page.evaluate(() => localStorage["miris.lesson.v1"]);
  const checkpoint = await saved();
  await click("book");
  assert.equal(await page.locator("#scene option").count(), 91);
  for (const [scene, blocked] of [
    ["8", true],
    ["9", false],
    ["53", true],
    ["54", false],
  ]) {
    await page.selectOption("#scene", scene);
    assert.equal((await page.innerText("#routeText")).includes("×"), blocked);
    assert(await page.isVisible("#switchPath"));
    if (!blocked) {
      assert.match(await page.innerText("#routeText"), /矢印/);
      await click("switchPath");
      assert.match(await page.innerText("#routeText"), /行き先|真上/);
      assert.equal(await page.innerText("#switchPath"), "矢印に戻す");
    }
    await click("switchPath");
    assert.match(await page.innerText("#routeText"), /矢印/);
  }
  await page.selectOption("#scene", "21");
  assert.equal(await index(), "16");
  await page.getByText("行き先を見る", { exact: true }).click();
  assert.equal(await page.locator(".panes canvas").count(), 2);
  await click("ack");
  await page.selectOption("#scene", "30");
  await page.getByText("左右の違い", { exact: true }).click();
  await page.getByText("両方を４手ずつ再生", { exact: true }).click();
  await page
    .getByText("もう一度再生", { exact: true })
    .waitFor({ timeout: 20000 });
  await click("ack");
  await page.selectOption("#speed", "2");
  await page.selectOption("#scene", "75");
  await click("group");
  await page.locator("#modal[open]").waitFor({ timeout: 20000 });
  assert.equal(await index(), "132");
  assert.match(await page.innerText("#dialogtitle"), /別の角/);
  await click("ack");
  await seek(134);
  assert.equal(await page.innerText("#group"), "残り2手");
  await click("group");
  await page.waitForFunction(
    () => document.querySelector("#seek").value === "136",
    null,
    { timeout: 20000 },
  );
  await page.waitForTimeout(400);
  assert.equal(await index(), "136");
  await seek(171);
  assert.equal(await page.innerText("#title"), "６面完成！");
  assert.equal(await saved(), checkpoint);
  await click("book");
  assert.equal(await index(), "3");
  await click("new");
  await page.getByText("左右クイズをオンにする", { exact: true }).click();
  await click("new");
  await click("demo");
  await page.locator("#steps button").nth(2).click();
  for (let i = 0; i < 35 && !(await page.locator(".question").count()); i++)
    await seek(1 + Number(await index()));
  assert(await page.locator("#next").isDisabled());
  await page.getByText("答え", { exact: true }).click();
  assert(await page.locator("#next").isEnabled());
  assert.deepEqual(errors, []);
  console.log("Chromium smoke tests OK");
} finally {
  await browser.close();
  server.close();
}
