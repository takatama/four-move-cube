import assert from "node:assert/strict";
import { IS, MIRIS, inverse } from "../src/engine/cube.js";
import { standard } from "../src/board.js";
import { board, guide } from "../src/quest-model.js";
import { scramble } from "../src/engine/scramble.js";
import { projection } from "../src/quest-touch.js";

export async function freeMode(page, click, snap) {
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage["four.quest.v1"]));
  const check = async (c) => assert.equal((await state()).cube, c.key);
  const turn = (token) => click('[data-move="' + token + '"]');
  const toggle = () => click("#guideToggle");
  const undo = () => click("#soloUndo");
  let cross = board(14);
  for (const phase of [false, true])
    cross = cross.apply(guide(cross, phase).map((m) => m.token));
  await page.goto("http://localhost/ja/quest/?cube=" + cross.key);
  await check(cross);
  await toggle();
  await check(cross);
  assert((await state()).session.free);
  await click("[data-side=right]");
  await check(cross.apply(IS));
  await turn("y");
  await check(cross.apply(IS).turn("y"));
  await undo();
  await undo();
  await check(cross);
  for (const [token, face] of [
    ["x2", "U"],
    ["x", "B"],
    ["x'", "F"],
    ["z", "R"],
    ["z'", "L"],
  ]) {
    await click("#tiltCube");
    await turn(token);
    await check(cross.turn(token));
    assert.equal(cross.turn(token).center("D"), cross.center(face));
    await undo();
    await check(cross);
  }
  await click("#palette");
  await turn("F");
  await check(cross.turn("F"));
  assert(await page.isVisible("#restoreCheckpoint"));
  for (const lang of ["ja", "en"]) {
    if (lang === "en") {
      await click("#map");
      await click("footer [data-lang=en]");
      await page.waitForURL("**/en/quest/");
      await check(cross.turn("F"));
      assert((await state()).session.free);
    }
    for (const [width, height] of [
      [320, 510],
      [375, 740],
      [390, 720],
      [667, 320],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await snap(lang + "palette" + width);
      await click("#tiltCube");
      await snap(lang + "tilt" + width);
      assert(
        await page
          .locator("#tilt")
          .evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.scrollHeight <= el.clientHeight,
          ),
      );
      await click("#tilt form button");
      await click("#soloHint");
      await snap(lang + "hint" + width);
      await click("#soloHint");
      await click("#map");
      const map = page.locator("#questMap");
      const layout = await map.evaluate((el) => {
        const bounds = el.getBoundingClientRect();
        const grid = [...el.querySelectorAll("#steps button")].map((button) =>
          button.getBoundingClientRect(),
        );
        return {
          fits:
            bounds.left >= 0 &&
            bounds.right <= innerWidth &&
            bounds.top >= 0 &&
            bounds.bottom <= innerHeight &&
            el.scrollWidth <= el.clientWidth,
          steps:
            grid.length === 8 &&
            new Set(grid.map((r) => r.x)).size === 2 &&
            new Set(grid.map((r) => r.y)).size === 4,
          footerVisible: el.scrollHeight <= el.clientHeight,
        };
      });
      assert(
        layout.fits && layout.steps,
        lang + " map " + width + "×" + height,
      );
      if (width >= 375) assert(layout.footerVisible, lang + " map " + width);
      assert.equal(
        await map.locator("#steps .current[aria-current=step]").count(),
        1,
      );
      if (lang === "en")
        assert.doesNotMatch(
          await map.innerText(),
          /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
        );
      for (const [selector, href] of [
        ["#mapTools a", "../scan/"],
        ["#mapLinks a:first-child", "../"],
        ["#mapLinks a:nth-child(2)", "../learn/"],
        ["#mapLinks a:nth-child(3)", "../practice/"],
      ])
        assert.equal(await map.locator(selector).getAttribute("href"), href);
      assert.equal(
        await page.locator("#drills").evaluate((el) => el.open),
        false,
      );
      await snap(lang + "menu" + width);
      await click("#questMap form button");
    }
  }
  await click("#map");
  await click("#showStatus");
  assert(!(await page.isVisible("#mapProgress")));
  await click("#questMap form button");
  assert(!(await page.isVisible("#restoreCheckpoint")));
  await page.reload();
  assert(!(await page.isVisible("#restoreCheckpoint")));
  await click("#map");
  await click("#showStatus");
  await click("#questMap form button");
  await toggle();
  assert.equal((await state()).level, 9);
  await check(cross.turn("F"));
  await toggle();
  await page.reload();
  await click("#restoreCheckpoint");
  await check(cross);
  await turn("U");
  await toggle();
  assert(!(await state()).session.free);
  await check(cross.turn("U"));
  await toggle();
  await undo();
  await check(cross);
  const box = await page.locator("#stage > canvas").boundingBox();
  const [x, y] = projection(box.width, box.height, 0.38, 0.36).screen([
    1, 0, 1.51,
  ]);
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.down();
  await page.mouse.move(box.x + x, box.y + y - 45);
  await page.mouse.up();
  await check(cross.turn("R"));
  await undo();
  await click("#map");
  await click("#newFree");
  assert.notEqual((await state()).cube, cross.key);
  await snap("newFree");
  const fresh = (await state()).cube;
  await click("#map");
  await click("#modes [aria-haspopup=dialog]");
  assert(await page.isVisible("#cubeCheck"));
  assert.match(
    await page.getAttribute("#fixColors", "href"),
    /practice\/\?edit=1&cube=[A-Z]{54}$/,
  );
  assert.equal((await state()).cube, fresh);
  await click("#cubeCheck form button");
  await click("#map");
  await click("#continueGuided");
  assert(!(await state()).session.free);
  assert.equal((await state()).cube, fresh);
  await click("#map");
  await click("#newGuided");
  assert(!(await state()).session.free);
  assert.notEqual((await state()).cube, fresh);
  await toggle();
  await click("[data-side=left]");
  const scrambled = standard.apply(inverse([...MIRIS, ...IS, "U", "F2"]));
  await page.goto("http://localhost/en/quest/?cube=" + scrambled.key);
  await click("#map");
  await click("#continueFree");
  await check(scrambled);
  await click("[data-side=left]");
  await check(scrambled.apply(MIRIS));
  await click("[data-side=right]");
  await turn("U");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await turn("F2");
  await page.waitForSelector('main[aria-busy="false"]');
  await check(standard);
  await snap("freeSolved");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("#replay");
  assert((await state()).session.free);
  assert.notEqual((await state()).cube, standard.key);
  // Two twisted corners one above the other on the right. Tilt the
  // whole cube, then work on the bottom without disturbing the other faces.
  const tilted = standard.turn("z");
  const pair = tilted.apply(
    inverse([...IS, ...IS, "D", ...Array(4).fill(IS).flat(), "D'"]),
  );
  await page.goto("http://localhost/en/quest/?cube=" + pair.turn("z'").key);
  await toggle();
  await click("#tiltCube");
  await turn("z");
  await page.reload();
  await check(pair);
  await toggle();
  await check(pair);
  assert.equal((await state()).late.n, 8);
  await toggle();
  const sets = async (n) => {
    for (let i = 0; i < n; i++) await click("[data-side=right]");
  };
  await sets(2);
  await click("#palette");
  await turn("D");
  await click("#palette");
  await sets(4);
  await click("#palette");
  await turn("D'");
  await check(tilted);
  assert(await page.isVisible("#replay"));
  // A complete scramble using only single turns, without guidance.
  const { moves } = scramble({ seed: 77 });
  await page.goto(
    "http://localhost/en/quest/?cube=" + standard.apply(moves).key,
  );
  await toggle();
  await click("#palette");
  for (const token of inverse(moves)) {
    if (token.endsWith("2")) {
      await turn(token[0]);
      await turn(token[0]);
    } else await turn(token);
  }
  await check(standard);
  assert.equal((await state()).session.checkpoints.at(-1).rank, 9);
  assert(await page.isVisible("#replay"));
  console.log(
    "Free mode, gestures, checkpoint, guide, language and finish passed",
  );
}
