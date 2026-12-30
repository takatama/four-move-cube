import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const deviceScaleFactor of [2, 2.625, 3]) {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor,
      viewport: { width: 390, height: 720 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const file of ["learn", "practice"]) {
      await page.setContent(readFileSync("web/ja/" + file + "/index.html", "utf8"));
      for (const [width, height] of [
        [390, 720],
        [844, 390],
        [667, 320],
        [375, 610],
        [320, 510],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => {
          const c = document.querySelector("canvas");
          return (
            c.width === Math.round(c.clientWidth * devicePixelRatio) &&
            c.height === Math.round(c.clientHeight * devicePixelRatio)
          );
        });
        const result = await page.evaluate(() => {
          const c = document.querySelector("canvas"),
            r = c.getBoundingClientRect();
          const { width: w, height: h } = c;
          const ctx = c.getContext("2d");
          const pixels = ctx.getImageData(0, 0, w, h).data;
          let left = w,
            right = -1,
            top = h,
            bottom = -1;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              if (!pixels[(y * w + x) * 4 + 3]) continue;
              left = Math.min(left, x);
              right = Math.max(right, x);
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
            }
          return {
            inside:
              r.x >= 0 &&
              r.y >= 0 &&
              r.right <= innerWidth &&
              r.bottom <= innerHeight,
            visible:
              left > 0 &&
              right < w - 1 &&
              top > 0 &&
              bottom < h - 1 &&
              right - left > Math.min(w, h) * 0.5,
            centered:
              Math.abs(left + right - w) < w * 0.15 &&
              Math.abs(top + bottom - h) < h * 0.15,
            controls:
              (document
                .querySelector("#player .controls")
                ?.getBoundingClientRect().bottom || 0) <= innerHeight,
          };
        });
        assert.deepEqual(
          result,
          { inside: true, visible: true, centered: true, controls: true },
          JSON.stringify({ file, width, deviceScaleFactor, result }),
        );
      }
      await page.goto("about:blank");
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Mobile app and practice, DPR", deviceScaleFactor, "passed");
  }
} finally {
  await browser.close();
}
