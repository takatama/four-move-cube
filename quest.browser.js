import { Cube } from "./src/engine/cube.js";
import { projection } from "./src/quest-touch.js";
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
try {
  await page.goto("http://localhost/ja/quest/");
  await snap("start");
  const swipe = async (x, y, dx, dy) => {
    const box = await page.locator("#stage > canvas").boundingBox();
    const a = box.x + x * box.width,
      b = box.y + y * box.height;
    await page.mouse.move(a, b);
    await page.mouse.down();
    await page.mouse.move(a + dx, b + dy);
    await page.mouse.up();
  };
  await swipe(0.5, 0.4, 50, 0);
  assert.match(await page.innerText("h1"), /あと4手/);
  await swipe(0.5, 0.4, -50, 0);
  assert.match(await page.innerText("h1"), /あと3手/);
  await click("#tools button");
  assert.match(await page.innerText("h1"), /あと4手/);
  for (const i of [0, 1, 2, 3, 4, 5, 8, 6, 9]) {
    await snap(i);
    if ([5, 6, 8, 9].includes(i)) {
      assert.match(await page.innerText("h1"), /デイジー|白十字/);
      if (i === 8 || i === 9) {
        assert.match(await page.innerText("#tag"), /練習モード/);
        assert.match(await page.innerText("h1"), /練習/);
        assert.match(await page.innerText("#message"), /クリア/);
      }
      await click("#actions button");
      if (i === 6) {
        // The learner's own daisy can have no matching side at all.
        const first = await page.getAttribute("#stage", "data-turn");
        assert.match(first, /^(F2|Dw[2']?)$/);
        assert.match(
          await page.innerText("#message"),
          first === "F2" ? /同じ色/ : /違うので/,
        );
      }
      if (i === 5) {
        const stage = page.locator("#stage");
        const mode = () => stage.getAttribute("data-mode");
        const tapAt = async (yaw, pitch, point) => {
          const rect = await page.locator("#stage > canvas").boundingBox();
          const [x, y] = projection(rect.width, rect.height, yaw, pitch).screen(
            point,
          );
          await page.mouse.click(rect.x + x, rect.y + y);
          assert.equal(await mode(), "turn");
          assert(await page.locator("#tools button").first().isDisabled());
        };
        // Drag on the cube, release, then tap the formerly hidden white
        // sticker of UL. A spring return would hit a different piece.
        await swipe(0.42, 0.5, 137, 0);
        assert.equal(await mode(), "explore");
        await snap("left-search");
        await tapAt(0.48 - 137 * 0.015, 0.48, [-1.51, 1, 0]);
        assert.match(await page.innerText("h1"), /緑/);
        assert.match(await page.innerText("#message"), /中段/);
        await click(".grip-control.left");
        await click(".grip-control.right");
        assert.equal(await mode(), "turn");
        assert(await page.locator("#tools button").first().isDisabled());
        await page.getByText("やり直す", { exact: true }).click();
        await click("#actions button");
        await swipe(0.5, 0.55, 0, -150);
        await snap("underside");
        await tapAt(0.48, -1.57, [1, -1.51, 0]);
        assert.match(await page.innerText("h1"), /青/);
        await snap("blue-working");
        await page.getByText("選び直す", { exact: true }).click();
        assert.equal(await mode(), "explore");
        await click('[data-color="O"]');
        for (let step = 0; step < 7 && (await mode()) === "turn"; step++) {
          assert(!/^F/.test(await stage.getAttribute("data-turn")));
          await click("#actions .turn");
        }
        assert.equal(await mode(), "explore");
        await click("#tools button");
        assert.equal(await mode(), "explore");
      }
      if (i === 8 || i === 9) {
        const state = () =>
          page.evaluate(() => JSON.parse(localStorage["four.quest.v1"]));
        const before = await state();
        if (i === 8) {
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await page.evaluate(() => {
            document.querySelector(".grip-control.left").click();
            document.querySelector(".grip-control.right").click();
          });
          await page.waitForSelector('main[aria-busy="false"]');
          assert.equal((await state()).cube, before.cube);
          await page.emulateMedia({ reducedMotion: "reduce" });
        }
        await click(".grip-control.left");
        assert.equal(
          (await state()).cube,
          Cube.fromKey(before.cube).turn("y").key,
        );
        await click(".grip-control.right");
        assert.equal((await state()).cube, before.cube);
        assert.deepEqual((await state()).tokens, before.tokens);
      }
      if (i === 8) {
        await click(".swatch");
        await swipe(0.5, 0.4, -50, 0);
        assert(await page.locator("#tools button").first().isEnabled());
        await click("#tools button");
      }
      await click("#meter button");
      assert.match(await page.innerText("h1"), /見本/);
      await click("#actions button");
    }
    if (i === 3) {
      await click("#actions button");
      await snap("axis");
      await swipe(0.5, 0.5, 100, 70);
      await snap("axis2");
      await click(".center-color[data-color=R]");
      assert.match(await page.innerText("#message"), /軸/);
      await click(".center-color[data-color=G]");
      assert.match(await page.innerText("h1"), /緑/);
      await page.reload();
      assert.match(await page.innerText("h1"), /緑/);
      await click("#actions button");
      await snap("ghost");
      await swipe(0.5, 0.4, -50, 0);
      await click("#actions .primary");
      await snap("blue");
    }
    if (i === 4) {
      assert.match(await page.innerText("h1"), /角/);
      await click("#actions button:nth-child(3)");
      await click("#actions button");
      assert.match(await page.innerText("#message"), /両端/);
      const rect = await page.locator("#stage > canvas").boundingBox();
      const [x, y] = projection(rect.width, rect.height, 0.48, 0.48).screen([
        0, 1, 1.51,
      ]);
      await page.mouse.click(rect.x + x, rect.y + y);
      assert.match(await page.innerText("#message"), /両端.*角.*1個/);
      await click("#actions button:nth-child(2)");
      assert.match(await page.innerText("h1"), /角は3色、辺は2色/);
    } else if (i === 3) {
      await click("#actions button");
      await click("#actions button:nth-child(2)");
    } else {
      let n = 0;
      while (
        !(await page.innerText("#toast").then((x) => x.includes("達成")))
      ) {
        assert(++n < 45);
        if (await page.locator(".swatch").count()) {
          await snap("pick" + i);
          await click(".swatch");
        }
        if (i === 8 || i === 9)
          await page.getByText("一手ヒント", { exact: true }).click();
        await click("#actions button");
      }
    }
    if (i === 3) {
      const view = await page.evaluate(() =>
        JSON.parse(localStorage["four.quest.v1"]),
      );
      assert(view.yaw > 0.4 && view.pitch > 0.4);
    }
    await snap(i + "end");
    await click("#actions button");
  }
  assert.match(await page.innerText("#message"), /2×2×2/);
  await click("#map");
  assert.match(await page.innerText("#tag"), /03 \/ 08/);
  await snap("map");
  await page.evaluate(() => localStorage.removeItem("four.quest.v1"));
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
  for (const lang of ["ja", "en"]) {
    await page.evaluate(() => localStorage.removeItem("four.quest.v1"));
    await page.goto("http://localhost/" + lang + "/quest/");
    await click("#map");
    await click("#drills summary");
    await page
      .getByRole("button", { name: /練習 · 白十字|Practice · White cross/ })
      .click();
    await click("#actions button");
    assert(await page.locator("#grip").isVisible());
    await click("#grip");
    assert.equal(await page.locator("#cubeNet [role=img]").count(), 54);
    assert.equal(await page.getAttribute("#rescan", "href"), "../scan/");
    assert.match(
      await page.getAttribute("#fixColors", "href"),
      /^..\/practice\/\?edit=1&cube=[WYROGB]{54}$/,
    );
    await page.keyboard.press("Escape");
    await click("#actions .toggle");
    const sizes = [
      [320, 510],
      [375, 740],
      [390, 720],
      [667, 320],
      [844, 390],
    ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      assert(await page.locator("#message").isVisible());
      await snap(lang + width + "crossControls");
    }
    await click('[data-move="F2"]');
    await click('[data-move="y"]');
    assert(await page.locator('[data-move="L2"]').isVisible());
    assert.match(await page.innerText("#message"), /外れた白|loose edge/);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      assert(await page.locator("#message").isVisible());
      await snap(lang + width + "crossRescue");
    }
    await click('[data-move="L2"]');
    assert.equal(await page.locator('[data-move="L2"]').count(), 0);
    await click("#tools button");
    await page.getByRole("button", { name: /一手ヒント|^Hint$/ }).click();
    assert.equal(await page.getAttribute("#stage", "data-turn"), "L2");
    const box = await page.locator("#stage > canvas").boundingBox();
    const [x, y] = projection(box.width, box.height, 0.48, 0.48).screen([
      -1, 0, 1.51,
    ]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await swipe(x / box.width, y / box.height, 0, -50);
    await page.waitForSelector('main[aria-busy="false"]', { timeout: 3000 });
    assert.equal(await page.getAttribute("#stage", "data-turn"), "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (lang === "en")
      assert.doesNotMatch(
        await page.locator("body").innerText(),
        /[ぁ-ヺ一-龯]/,
      );
  }
  // Watching the tour is optional, even with full animation.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await click("#map");
  await page.locator("#list button").filter({ hasText: /^02/ }).first().click();
  assert.equal(await page.getAttribute("main", "aria-busy"), "false");
  await click("#actions button");
  assert.equal(await page.getAttribute("#stage", "data-turn"), "F2");
  await snap("skipCrossTour");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (
    let i = 0;
    i < 16 && !/3 \/ 4/.test(await page.innerText("#meter"));
    i++
  ) {
    await click("#actions button");
  }
  while ((await page.getAttribute("#stage", "data-turn")) !== "F2") {
    assert.match(await page.innerText("#meter"), /3 \/ 4/);
    await click("#actions button");
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await click("#actions button");
  await page.waitForSelector('body[data-scene="won"]');
  assert.equal(await page.getAttribute("main", "aria-busy"), "false");
  await click("#actions button");
  await snap("skipCompletedCross");
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A settled move, including its Undo, crosses both a reload and locale change.
  await page.evaluate(() => localStorage.removeItem("four.quest.v1"));
  await page.goto("http://localhost/ja/quest/");
  await click("#actions button");
  const progress = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("four.quest.v1")));
  const saved = await progress();
  await page.reload();
  assert.deepEqual(await progress(), saved);
  await click("#map");
  await click('footer [data-lang="en"]');
  await page.waitForURL("**/en/quest/");
  assert.deepEqual(await progress(), saved);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  assert.notEqual((await progress()).cube, saved.cube);
  await click("#map");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset progress" }).click();
  assert.equal(await progress(), null);
  await click("#map");
  await page.locator("#list button").filter({ hasText: /^03/ }).first().click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const name of ["base", "pair", "slot", "right"]) {
    await click("#actions button");
    await page.waitForSelector('main[aria-busy="false"]');
    await snap("intro-" + name);
  }
  await click("#actions button");
  await page.waitForSelector('main[aria-busy="false"]');
  assert.match(await page.innerText("#meter"), /1 \/ 4/);
  await page.reload();
  assert.match(await page.innerText("#meter"), /1 \/ 4/);
  await click("#tag .hand-help");
  await click("#handGuide .replay");
  await page.getByRole("button", { name: "Replay", exact: true }).waitFor();
  await click("#handGuide .back");
  await page.waitForSelector('main[aria-busy="false"]');

  await click("#tag button");
  await click('[data-lesson="recap"]');
  await snap("previewSteps");
  await click("#actions button");
  await page.waitForSelector('main[aria-busy="false"]');
  assert.match(await page.innerText("#actions"), /Rewind four/);
  await click("#actions button");
  await page.waitForSelector('main[aria-busy="true"]');
  assert.match(await page.innerText("#title"), /Rewinding/);
  assert(await page.locator("#meter .rewind-icon").isVisible());
  assert.doesNotMatch(await page.innerText("#meter"), /↶/);
  await page.waitForSelector('main[aria-busy="false"]');
  await snap("afterRewind");
  const canvasContent = () =>
    page.locator("#stage > canvas").evaluate((c) => c.toDataURL());
  const initialImage = await canvasContent();
  await page.waitForFunction(
    (image) => document.querySelector("#stage > canvas").toDataURL() !== image,
    initialImage,
    { timeout: 5000 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  const still = await canvasContent();
  await page.waitForTimeout(260);
  assert.equal(still === (await canvasContent()), true);
  await click("#tag button");
  await click('[data-lesson="pair"]');
  for (const [width, height] of [
    [320, 510],
    [375, 740],
    [390, 720],
    [667, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await snap("pair-step-" + width);
    assert(
      await page
        .locator("#slotSteps")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  assert.deepEqual(errors, []);
  console.log("Quest browser walkthrough passed");
} finally {
  await browser.close();
}
