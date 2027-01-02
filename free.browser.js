import assert from "node:assert/strict";
import { IS, MIRIS, inverse } from "./src/engine/cube.js";
import { standard } from "./src/board.js";
import { board, guide } from "./src/quest-model.js";
import { scramble } from "./src/engine/scramble.js";
import { projection } from "./src/quest-touch.js";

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
      assert.equal(await page.locator("#steps button").count(), 8);
      assert.equal(
        await page.locator("#drills").evaluate((el) => el.open),
        false,
      );
      await snap(lang + "menu" + width);
      await click("dialog[open] form button");
    }
  }
  await click("#map");
  await click("#showStatus");
  await click("dialog[open] form button");
  assert(!(await page.isVisible("#restoreCheckpoint")));
  await page.reload();
  assert(!(await page.isVisible("#restoreCheckpoint")));
  await click("#map");
  await click("#showStatus");
  await click("dialog[open] form button");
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
  await click("#soloRun [data-start=new]");
  assert.notEqual((await state()).cube, cross.key);
  await snap("newFree");
  await click("#map");
  await click("#guidedRun [data-start=current]");
  assert(!(await state()).session.free);
  await toggle();
  await click("[data-side=left]");
  const scrambled = standard.apply(inverse([...MIRIS, ...IS, "U", "F2"]));
  await page.goto("http://localhost/en/quest/?cube=" + scrambled.key);
  await click("#map");
  await click("#soloRun [data-start=current]");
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
