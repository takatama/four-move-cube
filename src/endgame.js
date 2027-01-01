import { IS, CORNERS } from "./engine/cube.js";
import {
  STEPS,
  U_EDGES,
  whiteCrossDone,
  daisyDone,
} from "./engine/conditions.js";
import { planStep, solve } from "./engine/solver.js";
import { board } from "./quest-model.js";
import { slotProgress } from "./slot-progress.js";

export const matchFaces = (c) =>
  U_EDGES.filter((p) => c.isSolved(p)).map((p) => p[1]);
export const badCorners = (c) => CORNERS.filter((p) => !c.isSolved(p));
export function entry(c) {
  if (STEPS[5].end(c)) return 8;
  if (!whiteCrossDone(c)) return daisyDone(c) ? 2 : 1;
  const { count, work } = slotProgress(c);
  if (count < 3) return count ? 4 : 3;
  for (const n of [5, 6, 7, 8]) if (!STEPS[n - 2].end(c, work)) return n;
  return 8;
}
export function example(n, variant = false) {
  const c = board(n === 6 && variant ? 25 : n === 8 && variant ? 4 : 1);
  const { history } = solve(c);
  const stop = history.findIndex((a) => a.step === STEPS[n - 2].id);
  if (stop < 0) throw Error("Missing endgame example");
  return c.apply(
    history.slice(0, stop).flatMap((a) => a.operations.map((o) => o.token)),
  );
}
// Practice starts at a verified milestone of a freshly scrambled cube.
export function practiceStage(n, previous) {
  for (let i = 0; i < 40; i++) {
    const c = board();
    const h = solve(c).history;
    const stop = h.findIndex((a) => a.step === STEPS[n - 2].id);
    if (stop < 0) continue;
    const initial = c.apply(
      h.slice(0, stop).flatMap((a) => a.operations.map((o) => o.token)),
    );
    if (initial.key !== previous.key) return initial;
  }
  return example(n, true);
}
const offsets = ["", "U", "U2", "U'"];
const shift = (c, i) => (i ? c.turn(offsets[i]) : c);
// Split solver actions into the decisions the learner can see.
export function endgame(initial, n, searches = {}) {
  const cards = [];
  let c = initial,
    cycle = 0;
  function add(kind, tokens = [], data = {}) {
    const before = c;
    c = c.apply(tokens);
    cards.push({ kind, tokens, before, after: c, cycle, ...data });
    cycle = (cycle + (data.sets || 0)) % 6;
  }
  const work = slotProgress(c).work;
  function find(ids) {
    const bad = ids ? ids.map((id) => c.locate(id)) : badCorners(c);
    const common = [...bad[0]].filter((f) => bad[1].includes(f));
    add("find", [], { common, focus: bad.map((p) => c.piece(p)) });
  }
  if (n === 8 && !STEPS[6].end(c)) find();
  const step = STEPS[n - 2];
  let actions = planStep(c, step.id, work);
  while (actions.length) {
    const a = actions.shift();
    const tokens = a.operations.map((o) => o.token);
    const focus = a.focus.map((f) => f.piece);
    const rule = a.rule;
    if (rule.startsWith("exchange-")) {
      const opposite = rule.endsWith("opposite");
      const k =
        searches[cards.length] ??
        offsets.findIndex((_, i) => {
          const next = shift(c, i);
          const matches = matchFaces(next);
          return (
            matches.length === 2 &&
            (opposite ||
              matches.every((f) => focus.includes(next.piece("U" + f))))
          );
        });
      if (k < 0) throw Error("Missing matching edges");
      if (k || cards.length in searches) add("match", k ? [offsets[k]] : []);
      const faces = matchFaces(c);
      const pair = faces.map((f) => c.piece("U" + f));
      add("pattern", [], { opposite, faces, focus: pair });
      if (!opposite) {
        const setup = tokens.length > 9 ? tokens[0] : "";
        const j = (offsets.indexOf(setup) - k + 4) % 4;
        if (j) add("park", [offsets[j]], { focus: pair });
      }
      add("swap", tokens.slice(-9), {
        opposite,
        focus: ["UF", "UR"].map((p) => c.piece(p)),
      });
      if (opposite) actions = planStep(c, step.id, work);
    } else if (/^(fetch-yellow|place-yellow|restore-top|twist-)/.test(rule)) {
      if (tokens[0]?.startsWith("D"))
        add("bring", [tokens.shift()], { focus, rule });
      if (!tokens.length) continue;
      const sets = tokens.length / 4;
      if (tokens.join(" ") !== Array(sets).fill(IS).flat().join(" "))
        throw Error("Invalid four-set");
      if (rule.startsWith("twist")) {
        const color = c.apply(tokens).sticker("DFR", "D");
        const face = [..."FR"].find((f) => c.sticker("DFR", f) === color);
        add("twist", tokens, {
          sets,
          color,
          face,
          focus: [c.piece("DFR")],
          fromTop: cards.some(
            (card) =>
              card.kind === "diagonal-setup" &&
              card.before.locate(c.piece("DFR")).includes("U"),
          ),
        });
      } else if (rule.startsWith("place")) {
        const face = [..."FUR"].find((f) => c.sticker("UFR", f) === "Y");
        add("place", tokens, {
          sets,
          face,
          focus: [c.piece("UFR"), c.piece("DF"), c.piece("DR")],
        });
      } else add(rule, tokens, { sets, focus });
    } else {
      add(rule, tokens, { focus });
      if (rule === "diagonal-setup") find(focus);
    }
  }
  if (!step.end(c, work) || cycle)
    throw Error("Unfinished stage " + n + " cycle " + cycle);
  // Follow the same three physical pieces during setup, extraction and placement.
  // The two lower edges travel with D, unlike the fixed face centers.
  if (n === 7) {
    let target;
    for (const card of cards.slice().reverse()) {
      if (card.kind === "place") target = card.focus;
      else if (!["bring", "fetch-yellow"].includes(card.kind))
        target = undefined;
      if (target) card.tracked = target;
    }
  }
  return cards;
}

// A second valid opposite pair changes the board for the rest of the stage.
export function confirmSearch(late, cube) {
  const card = late.cards[late.index];
  const matches = matchFaces(cube).length;
  if (card.kind === "align-top") return matches === 4;
  if (matches !== 2) return false;
  const offset = offsets.findIndex(
    (_, i) => shift(card.before, i).key === cube.key,
  );
  if (offset < 0) return false;
  const earlier = Object.entries(late.searches ?? {}).filter(
    ([i]) => +i < late.index,
  );
  late.searches = { ...Object.fromEntries(earlier), [late.index]: offset };
  late.cards = endgame(late.c, 6, late.searches);
  return true;
}

export function wrongYellowCorner(a, cube) {
  return (
    a.kind === "place" &&
    cube.sticker("DFR", "D") === "Y" &&
    cube.piece("UFR") === a.before.piece("UFR") &&
    ["F", "R"].some(
      (side) => cube.sticker("DFR", side) !== cube.sticker("D" + side, side),
    )
  );
}
