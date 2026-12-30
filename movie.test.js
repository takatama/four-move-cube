import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { timeline, frame } from "./src/timeline.js";
import clips from "./src/audio.json" with { type: "json" };
const scenes = timeline(clips);
assert.equal(scenes.length, 91);
const all = scenes.flatMap((s) => s.moves);
assert.equal(all.length, 171);
for (const s of scenes) {
  assert(s.end - s.start >= s.clip.duration + 0.3);
  for (const [i, b] of s.moves.entries()) {
    assert.equal(b.scene, s.id);
    assert.equal(
      frame(s, s.start + s.notes[i].start + 0.99 * s.notes[i].length).t,
      1,
    );
  }
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await page.route("http://localhost/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (["/ja/learn/", "/ja/practice/"].includes(path))
      return r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: readFileSync("dist" + path + "index.html"),
      });
    return r.abort();
  });
  await page.goto("http://localhost/ja/learn/");
  await page.waitForFunction(
    () => document.querySelector("audio").readyState >= 2,
  );
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1366, 850],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await page.screenshot({ path: "/tmp/view" + width + ".png" });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 360, height: 720 });
  for (const s of scenes) {
    await page.selectOption("#scene", String(s.index));
    assert.equal(await page.textContent("#title"), s.title);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (["7", "21-intro", "76", "90"].includes(s.id))
      await page.screenshot({ path: "/tmp/scene" + s.id + ".png" });
  }
  await page.selectOption("#scene", "0");
  await page.click("#play");
  await page.waitForFunction(
    () => document.querySelector("audio").currentTime > 0.25,
  );
  await page.click("#play");
  await page.click("#next");
  assert.equal(await page.inputValue("#scene"), "1");
  await page.click("#prev");
  assert.equal(await page.inputValue("#scene"), "0");
  await page.click("#sound");
  assert(await page.evaluate(() => document.querySelector("audio").muted));
  await page.selectOption("#rate", "1.5");
  assert.equal(
    await page.evaluate(() => document.querySelector("audio").playbackRate),
    1.5,
  );
  const example = scenes.find((s) => s.id === "76");
  await page.selectOption("#scene", String(example.index));
  await page.click("#study");
  // The shared stylesheet can delay the inline script that builds the scene list.
  await page.waitForURL("**/ja/practice/?scene=76", {
    waitUntil: "domcontentloaded",
  });
  assert.equal(await page.inputValue("#scene"), "76");
  assert.equal(await page.inputValue("#seek"), "132");
  await page.click("a.over");
  await page.waitForURL("**/ja/learn/?scene=76", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    (i) => document.getElementById("scene").value === String(i),
    example.index,
  );
  assert.equal(await page.textContent("#title"), example.title);
  assert.deepEqual(errors, []);
  console.log("movie controls, 91 scenes, 171 turns and four layouts passed");
} finally {
  await browser.close();
}
