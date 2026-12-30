import { coach, book } from "./coach.js";
import { solve } from "./engine/solver.js";
import {
  STEPS,
  U_EDGES,
  finalCornersDone,
  slotAt,
} from "./engine/conditions.js";
import { IS, MIRIS, operation } from "./engine/cube.js";
import { names } from "./board.js";
export const titles = [
  "デイジー",
  "白十字",
  "３つのペア",
  "黄色十字",
  "横の色合わせ",
  "角の位置",
  "角の向き",
];
export const goals = [
  "黄色の中心のまわりに、白い花びらを４枚集めます。",
  "白い花びらの横の色を中心に合わせてから、下へ送ります。",
  "２色の辺と３色の角を組にして、下の２段に３組そろえます。",
  "残した１か所を通り道にして、黄色の辺を上に集めます。",
  "黄色の十字を保ちながら、横の４色を中心に合わせます。",
  "白を上に持ち替えたら、右の４手と下段回しで角を入れます。",
  "残る２つの角を同じ下面に集めて、向きを直します。",
];
const labels = {
  U: ["上の段", "左", "右"],
  D: ["下の段", "右", "左"],
  Dw: ["下の２段", "右", "左"],
  R: ["右の列", "上", "下"],
  L: ["左の列", "下", "上"],
  F: ["手前の面", "時計回り", "反時計回り"],
  B: ["奥の面", "奥から見て時計回り", "奥から見て反時計回り"],
  y: ["全体", "左", "右"],
  x: ["全体", "奥へ倒す", "手前へ倒す"],
  z: ["全体", "時計回り", "反時計回り"],
};
export function instruction(token) {
  const [what, a, b] = labels[token.replace(/[2']/, "")];
  const dir = token.endsWith("'") ? b : a;
  const angle = token.endsWith("2") ? "半回転" : "90°";
  if (dir.endsWith("倒す")) return what + "を" + dir.slice(0, -2) + angle;
  return what + "を" + dir + "に" + angle;
}
const match = (a, b) => a.join(" ") == b.join(" ");
const check = (cond, msg) => {
  if (!cond) throw Error("検証エラー " + msg);
};
const petals = (c) => U_EDGES.filter((p) => c.sticker(p, "U") === "W").length;
function verifyAction(c, end, a, m) {
  const r = a.rule;
  const right =
    r.startsWith("extract-") ||
    r.startsWith("place-") ||
    r === "fetch-yellow" ||
    r.startsWith("twist-") ||
    r === "restore-top" ||
    r.startsWith("feed-non") ||
    (r.endsWith("-up") && r.startsWith("insert-")) ||
    (/-right/.test(r) && r !== "right-work-slot");
  const left = r.includes("-left");
  if (r.startsWith("exchange-")) {
    check(match(m.slice(-9), [...IS, "U", ...IS]), r);
    check(
      U_EDGES.every((p) => end.sticker(p, "U") === "Y"),
      r,
    );
  }
  if (left || right) {
    let n = Number(
      r.match(/-(\d)$/)?.[1] || (r === "insert-corner-up" ? 3 : 1),
    );
    if (r === "restore-top") n = Math.floor(m.length / 4);
    const setup = m.slice(0, m.length - n * 4),
      ready = c.apply(setup);
    check(
      match(
        m.slice(setup.length),
        Array(n)
          .fill(left ? MIRIS : IS)
          .flat(),
      ),
      r,
    );
    if (r.startsWith("insert-")) {
      const p = left ? "ULF" : "UFR";
      check(
        ready.sticker(p, n === 3 ? "U" : "F") === "W" &&
          end.isSolved(slotAt(end, a.workSlot).corner),
        r,
      );
      if (r.startsWith("insert-pair")) check(slotAt(end, a.workSlot).solved, r);
    }
    if (r.startsWith("pair-"))
      check(
        ready.sticker("UF", "F") === ready.center("F") &&
          ready.isSolved(left ? "DLF" : "DFR"),
        r,
      );
    if (r.startsWith("feed-"))
      check(ready.sticker(left ? "UL" : "UR", "U") !== "Y", r);
    if (r.startsWith("place-"))
      check(
        ready.sticker("UFR", { 1: "F", 3: "U", 5: "R" }[n]) === "Y" &&
          end.sticker("DFR", "D") === "Y",
        r,
      );
  }
  if (a.step === "daisy") check(petals(end) >= petals(c), r);
  if (r === "match-and-drop") check(end.isSolved("DF"), r);
  if (
    ["three-more-corners", "final-corners"].includes(a.step) &&
    ![
      "white-up",
      "corners-down",
      "diagonal-setup",
      "undo-diagonal-setup",
    ].includes(r)
  ) {
    for (let i = 0; i < m.length;) {
      if (m[i][0] === "D") i++;
      else {
        check(match(m.slice(i, i + 4), IS), r);
        i += 4;
      }
    }
  }
}
function explain(c, a, m, end) {
  const r = a.rule;
  if (r === "direct-lift" && m.length > 1)
    return "上の白をよけたら、下の白を半回転で上げます。";
  if (r === "match-and-drop")
    return (
      names[c.sticker("UF", "F")] +
      "の中心と花びらの横の色をそろえて、白を下へ送ります。"
    );
  if (r.startsWith("lift"))
    return (
      (m.length > 1 ? "上の花びらをよけてから、" : "") +
      "中段の白い辺を黄色の中心の隣へ運びます。"
    );
  if (r.startsWith("place-yellow"))
    return (
      "黄色が" +
      { 1: "手前", 3: "上", 5: "右" }[r.at(-1)] +
      "を向いています。右の４手を" +
      r.at(-1) +
      "組使って下へ入れます。"
    );
  if (r === "white-up")
    return (
      "白を上にし、" +
      [...end.piece("UFR")].map((k) => names[k]).join("・") +
      "の角を右手前の上に置きます。"
    );
  if (r === "extract-edge")
    return "必要な２色の辺が中段にあります。右手前から４手で取り出します。";
  if (r === "extract-corner")
    return "必要な白い角が下段にあります。右手前から４手で取り出します。";
  if (r.startsWith("twist-"))
    return (
      names[end.sticker("DFR", "D")] +
      "を下に向けます。右の４手を" +
      r.at(-1) +
      "組、持ち替えずに続けます。"
    );
  if (r.startsWith("pair-"))
    return "辺の横の色を中心に合わせ、下の角を迎えに行きます。";
  if (r === "restore-top")
    return "右手前の角以外を元に戻します。途中の崩れはそのままで大丈夫です。";
  return a.reason
    .replaceAll("エッジ", "辺")
    .replaceAll("コーナー", "角")
    .replaceAll("スロット", "枠")
    .replaceAll("シール", "色");
}
export function compile(initial, result = solve(initial)) {
  const beats = [];
  let c = initial,
    cycle = 0;
  for (const a of result.history) {
    const m = a.operations.map((o) => o.token),
      end = c.apply(m);
    const step = Math.max(
      0,
      STEPS.findIndex((s) => s.id === a.step),
    );
    verifyAction(c, end, a, m);
    const why = explain(c, a, m, end);
    let focus = a.focus.map((x) => x.piece).filter((x) => x.length > 1);
    if (a.rule === "white-up") focus = [end.piece("UFR")];
    if (a.rule === "choose-petal") focus = [end.piece("UF")];
    if (a.rule.startsWith("feed-non"))
      focus = [end.piece(slotAt(end, a.workSlot).edge)];
    if (a.rule === "match-and-drop") focus = [c.piece("UF")];
    for (let i = 0; i < m.length;) {
      const hand = match(m.slice(i, i + 4), IS)
        ? "右"
        : match(m.slice(i, i + 4), MIRIS)
          ? "左"
          : "";
      const size = hand ? 4 : 1;
      const first = i === 0;
      const group = hand && m.length >= 8 ? 1 + Math.floor(i / 4) : 0;
      const lock =
        step >= 5 &&
        (hand !== "" || (m[i][0] === "D" && !a.rule.includes("diagonal")));
      for (let j = 0; j < size; j++) {
        const token = m[i++],
          after = c.turn(token);
        const beforeCycle = cycle;
        if (lock && hand && j === 3) cycle = (cycle + 1) % 6;
        beats.push({
          first: first && j === 0,
          group,
          total: Math.floor(m.length / 4),
          step,
          token,
          hand,
          j,
          why,
          rule: a.rule,
          slot: a.workSlot,
          goalColor: a.rule.startsWith("twist-")
            ? end.sticker("DFR", "D")
            : null,
          lock,
          cycle: beforeCycle,
          focus,
          before: c,
          after,
          caption: instruction(token),
          grip: operation(token).kind === "regrip",
        });
        c = after;
      }
    }
  }
  check(
    c.key === result.cube.key && finalCornersDone(c),
    "６面がそろっていません",
  );
  coach(beats);
  lint(initial, beats);
  return beats;
}
export function lint(initial, beats) {
  let c = initial;
  for (const [i, b] of beats.entries()) {
    check(
      b.before.key === c.key && b.caption === instruction(b.token),
      "案内 " + i,
    );
    check(!/(?<!未)完成/.test(b.caption + b.why), "早すぎる完成表示");
    check(
      b.focus.every((piece) => c.locate(piece)),
      "注目位置 " + i,
    );
    for (const mark of b.spots || []) {
      check(
        c.locate(mark.piece) && mark.piece.includes(mark.color),
        "注目色 " + i,
      );
    }
    if (b.chase && b.j === 3) {
      const lower = b.after.piece("DFR");
      const other = b.after.sticker("DFR", "D") === "Y" && lower !== b.chase;
      check(!!b.warning === other, "別の角の見落とし " + i);
      if (other)
        check(
          b.warning.down === lower &&
            b.warning.piece === b.chase &&
            beats[i + 1]?.landing?.warning?.piece === b.chase,
          "角の追跡 " + i,
        );
    }
    if (b.goalColor && b.j === 3 && b.group === b.total)
      check(b.after.sticker("DFR", "D") === b.goalColor, "角の目標色 " + i);
    if (b.hand) {
      check(
        b.j >= 0 && b.j <= 3 && ["右", "左"].includes(b.hand),
        "４手の位置",
      );
      check(
        b.j === 0 ||
          (beats[i - 1]?.j === b.j - 1 && beats[i - 1].hand === b.hand),
        "４手の順番",
      );
      check(
        b.j === 3 ||
          (beats[i + 1]?.j === b.j + 1 && beats[i + 1].hand === b.hand),
        "４手の欠落",
      );
    }
    if (b.hand)
      check((b.hand === "右" ? IS : MIRIS)[b.j] === b.token, "４手 " + i);
    if (b.lock) check(b.hand === "右" || b.token.startsWith("D"), "固定 " + i);
    c = c.turn(b.token);
    check(c.key === b.after.key, "盤面 " + i);
  }
  check(finalCornersDone(c), "完成判定");
}

export function textbook() {
  const b = book(instruction);
  lint(b[0].before, b);
  return b;
}
