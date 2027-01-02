import assert from "node:assert/strict";
import { fromScan, scanSlot } from "../src/scan-bridge.js";
import { standard, grids } from "../src/board.js";
import { scramble } from "../src/engine/scramble.js";
import { IS, MIRIS } from "../src/engine/cube.js";
const solved = [..."WRGYOB"].map((c) => c.repeat(9)).join("");
assert.equal(fromScan(solved).key, standard.key);
for (let seed = 0; seed < 120; seed++) {
  const cube = standard.apply(scramble({ seed }).moves);
  const scan = cube.turn("x2");
  const input = [..."URFDLB"].flatMap((f) => grids[f].map((i) => scan.key[i]));
  assert.equal(fromScan(input).key, cube.key);
  for (const [face, indices] of Object.entries(grids))
    indices.forEach((index, k) =>
      assert.equal(input[scanSlot(face, k)], cube.key[index]),
    );
}
assert.throws(() => fromScan(solved, "japanese"));
assert.throws(() => fromScan(solved.slice(1)));
const flip = [...solved];
[flip[7], flip[19]] = [flip[19], flip[7]];
assert.throws(() => fromScan(flip));
console.log("Scan bridge verified");
import { demoHands, setup, steps } from "../src/try-moves.js";
for (const [name, hand] of Object.entries(demoHands)) {
  const c = standard.apply(setup(name));
  assert.equal(c.apply(steps(name).map((x) => x.move)).key, standard.key);
  if (name !== "final")
    assert.equal(c.sticker(name === "right" ? "UFR" : "ULF", "F"), "W");
}
assert.deepEqual(
  steps("right").map((s) => s.move),
  IS,
);
assert.deepEqual(
  steps("left").map((s) => s.move),
  MIRIS,
);
import { turnEase } from "../src/motion.js";
for (const half of [false, true]) {
  assert.equal(turnEase(0, false, half), 0);
  assert.equal(turnEase(1, false, half), 1);
  const max = Math.max(
    ...Array.from({ length: 1001 }, (_, i) => turnEase(i / 1000, false, half)),
  );
  assert(Math.abs((max - 1) * (half ? 180 : 90) - 1.8) < 0.001);
}
assert.equal(turnEase(0.5, true), 0.5);
import { script } from "../src/script.js";
import { lessons, englishPlan } from "../src/i18n/en.js";
import { textbook } from "../src/lesson.js";
for (const { id } of script)
  assert(lessons[id]?.every((text) => text && !/[ぁ-ヺ一-龯]/.test(text)));
for (const b of englishPlan(textbook()))
  assert(b.caption && b.why && !/[ぁ-ヺ一-龯]/.test(b.caption + b.why));
