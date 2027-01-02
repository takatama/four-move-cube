import { examples } from "../src/demonstration.js";
import { mirror } from "../src/engine/mirror.js";
import { direct } from "../src/direction.js";
import assert from "node:assert/strict";
import { compile, textbook, lint } from "../src/lesson.js";
import { scenes } from "../src/scenes.js";
import { scramble } from "../src/engine/scramble.js";
import { standard } from "../src/board.js";
import { turn } from "./oracle.js";
import { finalCornersDone, slotAt } from "../src/engine/conditions.js";
let previews = 0,
  blocked = 0;
const book = textbook();
assert.equal(book.length, 171);
assert.equal(scenes.length, 91);
assert.equal(new Set(scenes.map((s) => s.id)).size, 91);
let snap = book[0].before.snapshot();
for (const b of book) {
  snap = turn(snap, b.token);
  assert.deepEqual(b.after.snapshot(), snap);
}
assert(finalCornersDone(book[170].after));
for (const s of scenes) {
  const state = book[s.at]?.before || book[170].after;
  assert(s.pieces.every((p) => p.length === 1 || state.locate(p)));
  if (s.moves) assert.equal(book[s.at].scene, s.id);
}
assert.deepEqual(book[131].warning, { piece: "GOY", down: "BOY" });
assert.equal(book[132].landing.warning.piece, "GOY");
for (const compare of ["pair", "insert", "yellow"])
  for (const h of ["左", "右"])
    assert(book.some((b) => b.compare === compare && b.hand === h));
let warnings = 0,
  lessons = 0,
  wide = 0,
  risks = 0;
function check(plan) {
  const cues = direct(plan);
  assert.equal(cues.length, plan.length);
  assert(cues.at(-1).win);
  let hit = false;
  for (const [i, b] of plan.entries()) {
    const { before: c, after: e } = b;
    checkArc(b, plan[i + 1]);
    for (const s of b.spots)
      assert(s.piece.includes(s.color) && c.locate(s.piece));
    if (b.step === 2 && b.target.length) {
      const d = slotAt(c, b.slot);
      assert.deepEqual(b.target, [d.edge, d.corner]);
    }
    if (b.step === 2 && b.token.startsWith("Dw")) {
      assert.equal(e.piece("UF"), c.piece("UF"));
      assert.equal(e.center("F"), e.sticker("UF", "F"));
      wide++;
    }
    if (b.risk) {
      risks++;
      assert.equal(c.sticker("U" + b.risk[0], "U"), "W");
    }
    if (b.compare) {
      const side = b.hand === "右" ? "R" : "L";
      const active = side === "R" ? 1 : 0;
      for (const hand of [b.hand, active ? "Right" : "Left"]) {
        const demos = examples({ ...b, hand });
        assert.equal(demos[active][0].before.key, c.key);
        assert.equal(demos[1 - active][0].before.key, mirror(c).key);
        assert.equal(demos[active][3].after.key, plan[i + 3].after.key);
      }
      if (b.compare === "insert")
        assert.equal(c.sticker("UF" + side, "F"), "W");
      if (b.compare === "pair") assert(c.isSolved("DF" + side));
      if (b.compare === "yellow") assert.equal(c.sticker("F" + side, "F"), "Y");
    }
    if (b.chase && b.j === 3) {
      const different =
        e.sticker("DFR", "D") === "Y" && e.piece("DFR") !== b.chase;
      assert.equal(!!b.warning, different);
      if (different) {
        assert.equal(e.piece("UFR"), b.chase);
        assert.equal(plan[i + 1].landing.warning.down, e.piece("DFR"));
        assert.equal(plan[i + 1].chase, b.chase);
        warnings++;
        hit = true;
      }
    }
    if (b.goalColor && b.j === 3 && b.group === b.total)
      assert.equal(e.sticker("DFR", "D"), b.goalColor);
  }
  if (hit) lessons++;
}
for (let seed = 0; seed < 120; seed++)
  check(compile(standard.apply(scramble({ seed }).moves)));
console.log({ lessons, warnings, wide, risks });
assert.equal(lessons, 62);
assert.equal(warnings, 90);
assert(wide > 0 && risks > 0);
check(book);
book[131].warning = null;
assert.throws(() => lint(book[0].before, book), /別の角の見落とし/);
import { trace } from "../src/preview.js";
import { landing, moved } from "./oracle.js";
import { stickerGeometry } from "../src/engine/cube.js";
function checkArc(b, next) {
  const p = b.preview;
  if (!p) return;
  previews++;
  assert.equal(landing(p.from, p.token), p.to);
  assert.equal(moved(p.from, p.token)(p.face), p.targetFace);
  assert.equal(b.before.sticker(p.from, p.face), p.color);
  const samples = trace(p);
  for (const [pt, pos, face] of [
    [samples[0], p.from, p.face],
    [samples.at(-1), p.to, p.targetFace],
  ]) {
    const st = stickerGeometry.find(
      (s) => s.position === pos && s.face === face,
    );
    for (let i = 0; i < 3; i++)
      if (i !== 2 || p.token !== "F2")
        assert(Math.abs(pt.tip[i] - st.point[i] - 0.5 * st.normal[i]) < 1e-6);
  }
  if (p.kind === "space" || p.kind === "lift") {
    assert.equal(p.blocked, b.before.sticker(p.to, "U") === p.color);
    if (p.blocked) {
      blocked++;
      assert.equal(next.preview?.blocked, false);
      assert.equal(next.preview?.from, p.from);
      assert.equal(next.preview?.to, p.to);
    }
  }
}
assert(book.find((b) => b.scene === "8").preview.blocked);
assert(book.find((b) => b.scene === "53").preview.blocked);
console.log({ previews, blocked });
assert(blocked > 2);
