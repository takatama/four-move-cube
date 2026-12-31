import { IS } from "./engine/cube.js";
import {
  STEPS,
  SIDE_FACES,
  workSlots,
  isPetal,
  yellowUp,
} from "./engine/conditions.js";

const exchange = [...IS, "U", ...IS];
const wins = [
  "デイジー完成",
  "白十字完成",
  "３つのペア完成",
  "黄色十字完成",
  "４辺の色が一致",
  "角の位置が決定",
  "６面完成！",
];

export function sideChecks(cube) {
  return SIDE_FACES.map((face) => {
    const edge = cube.sticker("U" + face, face),
      center = cube.center(face);
    return { face, edge, center, matched: edge === center };
  });
}

// Operate on verified individual moves, independent of the voice clip boundaries.
export function direct(beats) {
  const seen = new Set(),
    slots = new Set();
  const notes = beats.map(() => ({}));
  for (const [i, b] of beats.entries()) {
    const n = notes[i],
      next = beats[i + 1];
    if (
      b.step === 4 &&
      exchange.every(
        (token, j) => beats[i + j]?.step === 4 && beats[i + j].token === token,
      )
    ) {
      const setup = beats[i - 1];
      if (
        setup?.step === 4 &&
        setup.token.startsWith("U") &&
        notes[i - 1].exchange == null
      ) {
        const matches = sideChecks(setup.before).filter((x) => x.matched);
        if (matches.length === 2)
          notes[i - 1].follow = matches.map((x) => x.edge);
      }
      exchange.forEach((_, j) => (notes[i + j].exchange = j));
    }
    if (b.hand && b.j === 0 && !seen.has(b.hand)) {
      seen.add(b.hand);
      for (let j = 0; j < 4; j++) notes[i + j].count = true;
    }
    if (b.compare && !seen.has(b.compare)) {
      seen.add(b.compare);
      notes[i + 3].column = { kind: b.compare, hand: b.hand };
    }
    const after = workSlots(b.after);
    if (b.step === 2 && (!b.hand || b.j === 3)) {
      const before = workSlots(b.before);
      for (const slot of after) {
        if (
          slot.solved &&
          !slots.has(slot.id) &&
          !before.some((a) => a.id === slot.id && a.solved)
        ) {
          slots.add(slot.id);
          n.slot = { id: slot.id, count: after.filter((x) => x.solved).length };
        }
      }
    }
    if (next?.step !== b.step) {
      const work = after.find((x) => !x.solved)?.id || after[0]?.id;
      if (!STEPS[b.step].end(b.after, work))
        throw Error("未達のステップ " + (b.step + 1));
      n.win = wins[b.step];
    }
  }
  return notes;
}

// A single clock schedules both the mechanical snap and the last animation frame.
export function schedule(notes, lead, tick) {
  let cursor = lead;
  return notes.map((note, i) => {
    const phase = note.exchange;
    if (i && (phase === 4 || phase === 5)) cursor += phase === 5 ? 0.78 : 0.48;
    const length = phase == null ? tick : phase === 4 ? 0.68 : 0.5;
    const start = cursor;
    cursor += length;
    return { ...note, start, length, land: start + 0.93 * length };
  });
}

// Identity is a color set, so it survives a turn and a regrip.
export function attention(b) {
  if (b.destination) return { mode: "destination" };
  if (b.clean) return { mode: "plain" };
  if (b.goal) return { mode: "goal" };
  if (b.overhead > 0.55) return { mode: "top" };
  if (b.step === 4) return { mode: "sides" };
  const focus = b.focus || [];
  const ids = b.preview?.blocked
    ? b.effects && b.preview.to
      ? [b.preview.id, b.before.piece(b.preview.to)]
      : [b.preview.id]
    : b.step === 0
      ? [
          b.preview?.id || focus.find((x) => x.length === 2 && x.includes("W")),
        ].filter(Boolean)
      : b.step === 3 && !b.demo
        ? [focus.find((x) => x.includes("Y")) || focus[0]].filter(Boolean)
        : focus;
  const centers = b.step === 1 || !ids.length ? b.centers || [] : [];
  // Progress stays visible without becoming a selectable or pulsing piece.
  const daisy = (b.progress === "daisy" || b.step === 0) && yellowUp(b.before);
  return ids.length || centers.length || daisy
    ? { mode: "pieces", ids, centers, daisy, id: ids[0] }
    : { mode: "plain" };
}
export function lit(f, b, s) {
  if (f.mode === "pieces")
    return (
      (f.daisy &&
        s.face === "U" &&
        (s.position === "U" || isPetal(b.before, s.position))) ||
      f.ids.includes(b.before.piece(s.position)) ||
      (s.position.length === 1 && f.centers.includes(b.before.center(s.face)))
    );
  if (f.mode === "destination")
    return (
      b.target.includes(s.position) ||
      (s.position.length === 1 && b.centers?.includes(b.before.center(s.face)))
    );
  if (f.mode === "goal") {
    if ([1, 4].includes(b.goal))
      return s.face === "U" && s.position.length <= 2;
    if (b.goal === 2)
      return (
        (s.position.includes("D") && s.position.length <= 2) ||
        (s.position.length === 1 && s.position !== "U")
      );
    if (b.goal === 3)
      return b.built.includes(s.position) || s.position.length === 1;
    if (b.goal === 5)
      return (
        s.position.length === 1 ||
        (s.position.startsWith("U") && s.position.length === 2)
      );
    if (b.goal === 6) return s.position.length === 3 || s.position.length === 1;
    return true;
  }
  if (f.mode === "top")
    return (
      s.position === "U" ||
      (s.position.startsWith("U") && s.position.length === 2)
    );
  if (f.mode === "sides")
    return (
      "FRBL".includes(s.face) &&
      (s.position === s.face || s.position === "U" + s.face)
    );
  return true;
}

export function leftHand(b) {
  return !!b && (b.hand === "左" || b.hand === "Left");
}
export function isPair(b) {
  return b?.rule?.startsWith("pair-") || b?.compare === "pair";
}
