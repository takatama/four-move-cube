import { preview } from "./preview.js";
import { Cube, IS, MIRIS, pieceKey, operation } from "./engine/cube.js";
import { slotAt, U_EDGES, workSlots } from "./engine/conditions.js";
import { names } from "./board.js";
import { initial171, scenes } from "./scenes.js";
const say = (id) => [...id].map((k) => names[k]).join("と");
const petals = (c) => U_EDGES.filter((p) => c.sticker(p, "U") === "W").length;
const show = (piece, color) =>
  piece && piece.includes(color) ? { piece, color } : null;
const count = (c) => U_EDGES.filter((p) => c.isSolved(p)).length;
export function coach(beats) {
  let lastSlot = "",
    occ = { 右: 0, 左: 0 };
  for (const [i, b] of beats.entries()) {
    const { before: c, after: e, step: s, rule: r, hand: h, slot } = b;
    const next = beats[i + 1],
      prev = beats[i - 1];
    const start = h && b.j === 0,
      land = h && b.j === 3;
    const firstStep = s !== prev?.step;
    b.spots = [];
    b.target = [];
    b.built = [];
    b.voice = b.caption;
    if (h) {
      if (start) occ[h]++;
      b.repetition = occ[h];
      b.voice =
        occ[h] === 1
          ? b.caption
          : start
            ? (occ[h] === 2 ? "もう一度、" : "") + h + "の４手。"
            : "";
    }
    const spot = (piece, color) => {
      const x = show(piece, color);
      if (x) b.spots.push(x);
    };
    if (s === 0) {
      b.built = U_EDGES.filter((p) => c.sticker(p, "U") === "W");
      spot(b.focus[0], "W");
      if (
        b.token[0] === "U" &&
        next &&
        /^[FRL]/.test(next.token) &&
        c.sticker("U" + next.token[0], "U") === "W"
      ) {
        b.risk = next.token;
        b.why =
          "このまま回すと白い花びらが落ちます。上の段を先に動かして守りましょう。";
        b.target = ["U" + next.token[0]];
      } else if (!b.grip && b.focus[0] && petals(e) > petals(c)) {
        b.target = [e.locate(b.focus[0])];
        b.result = "花びらが" + petals(e) + "枚になりました。";
        if (!b.scene)
          b.why =
            "２色の部品が「辺」です。" +
            say(b.focus[0]) +
            "の辺の白を、黄色の中心の隣へ。";
      }
    }
    if (s === 1) {
      if (b.focus[0]) spot(b.focus[0], "W");
      if (b.token.startsWith("Dw") || b.token === "F2") {
        const side = c.sticker("UF", "F");
        b.centers = [side];
        b.target = b.token === "F2" ? ["DF"] : ["F"];
        b.why =
          b.token === "F2"
            ? names[side] + "の縦２枚がそろいました。半回転して下へ送ります。"
            : "花びらは動かさず、下の２段で" + names[side] + "の中心を手前へ。";
        if (b.token === "F2")
          b.result =
            "白が下を向き、横の" + names[side] + "も中心と合いました。";
      }
    }
    if (s === 2 && slot) {
      const dest = slotAt(c, slot),
        corner = pieceKey(slot + "W");
      b.built = workSlots(c)
        .filter((w) => w.solved && w.id !== slot)
        .flatMap((w) => [w.edge, w.corner]);
      if (!h || start) {
        b.target = [dest.edge, dest.corner];
        b.centers = [...slot];
      }
      if (slot !== lastSlot) {
        b.intro =
          say(slot) +
          "の中心の間が行き先です。白を含む３色の角と、２色の辺を探します。";
        lastSlot = slot;
      }
      if (b.focus.includes(corner) || b.focus.includes(slot)) spot(corner, "W");
      if (b.token.startsWith("Dw")) {
        b.why =
          "白十字と同じ合わせ方です。上の辺を止めて、下の２段で" +
          names[c.sticker("UF", "F")] +
          "の中心を合わせます。";
      }
      if (start) {
        const p = h === "右" ? "UFR" : "ULF";
        if (r.startsWith("pair-")) {
          b.why = "下の角は" + h + "。" + h + "の４手で、上の辺とつなげます。";
          b.compare = "pair";
        } else if (r.startsWith("insert-") && b.group <= 1) {
          b.why =
            c.sticker(p, "U") === "W"
              ? "白が上なので、右の４手を３組。１組ごとに同じ角を追いましょう。"
              : "手前の白は" +
                h +
                "です。" +
                h +
                "の４手で点線の場所に入れます。";
          if (c.sticker(p, "F") === "W") b.compare = "insert";
        }
      }
      if (land) {
        const d = slotAt(e, slot);
        if (d.solved) b.result = say(slot) + "のペアが入りました。";
        else if (r.startsWith("insert-corner") && e.isSolved(d.corner))
          b.result = "白が下を向き、角が入りました。";
        else if (r.startsWith("pair-"))
          b.result = "角と辺が上でつながりました。";
      }
    }
    if (s === 3) {
      const yellow = b.focus.find((id) => id.length === 2 && id.includes("Y"));
      spot(yellow, "Y");
      if (firstStep)
        b.intro = "３組を残し、最後の１か所を黄色の通り道にします。";
      if (!h && b.token[0] === "U" && next?.hand) {
        const p = next.hand === "右" ? "UR" : "UL";
        if (c.sticker(p, "U") === "Y") {
          b.target = [p];
          b.why = "真上はすでに黄色です。先によけて、十字を守ります。";
        }
      }
      if (start) {
        const edge = h === "右" ? "FR" : "LF";
        b.why =
          c.sticker(edge, "F") === "Y"
            ? "手前の黄色は" +
              h +
              "。真上が空いたので、" +
              h +
              "の４手で上げます。"
            : "中段に黄色がないので、横向きの黄色を中段に呼びます。";
        if (c.sticker(edge, "F") === "Y") b.compare = "yellow";
      }
    }
    if (s === 4) {
      if (!h || start) {
        b.matches = U_EDGES.filter((p) => c.isSolved(p));
        b.built = b.matches.flatMap((p) => [p, p[1]]);
        for (const p of b.matches) spot(c.piece(p), "Y");
      }
      if (b.first && r.startsWith("exchange"))
        b.intro =
          "今、中心と合う辺は" +
          count(c) +
          "枚。" +
          (r.includes("opposite")
            ? "上段を試しても、隣同士では合いません。"
            : "そろえられる２枚を左と奥に置きます。");
      if (
        !h &&
        prev?.j === 3 &&
        next?.hand &&
        prev.rule === r &&
        next.rule === r
      )
        b.why = "２組の間に上段を左へ１回。ここも大切な１手です。";
      if (!b.scene && b.first && b.matches?.length === 2)
        b.centers = b.matches.map((p) => c.center(p[1]));
      if (start && b.group === 2)
        b.why = "もう一度、右の４手。黄色の十字を戻します。";
      if (count(e) === 4 && next?.step !== s)
        b.result = "横の４色が中心と合いました。";
    }
    if (s === 5) {
      if (b.lock && !prev?.lock)
        b.intro =
          "ここからは持ち替えません。動かすのは下の段と右の４手だけです。";
      if (r === "fetch-yellow" && b.first)
        b.why =
          "右手前の上の角に白があります。下で両隣の辺と合わない角を右手前に呼び、上へ出します。";
      if (r.startsWith("place-yellow")) {
        const piece = b.focus[0],
          pair = piece.replace("Y", "");
        b.focus = [piece];
        spot(piece, "Y");
        b.chase = piece;
        if (!h) {
          b.target = ["DF", "DR"];
          b.why =
            "黄色以外の２色は" +
            say(pair) +
            "。下の段で、その２色の辺を右手前の両隣に呼びます。";
        } else if (start) {
          b.why =
            say(pair) +
            "の角の黄色を追います。" +
            (b.group > 1
              ? "あと" + (b.total - b.group + 1) + "組です。"
              : "右の４手を" + b.total + "組です。");
        }
        if (land) {
          const down = e.piece("DFR");
          if (e.sticker("DFR", "D") === "Y" && down !== piece) {
            b.warning = { piece, down };
            b.result =
              "下の黄色は" +
              say(down.replace("Y", "")) +
              "の角です。追うのは" +
              say(pair) +
              "の角。続けて右の４手です。";
          } else if (down === piece && e.sticker("DFR", "D") === "Y")
            b.result = say(pair) + "の角が入り、黄色が下を向きました。";
        }
      }
    }
    if (s === 6) {
      if (r === "diagonal-setup" || r === "undo-diagonal-setup") {
        const col = c.center(b.token[0]);
        b.centers = [col];
        b.why =
          r === "diagonal-setup"
            ? "２つの角は対角です。" +
              names[col] +
              "の面を半回転。最後にこの色の面を戻します。"
            : "準備で回した" + names[col] + "の面をもう一度、半回転します。";
      }
      if (b.goalColor) {
        spot(b.focus[0], b.goalColor);
        b.why =
          "この角は" +
          names[b.goalColor] +
          "を下に。" +
          (b.goalColor !== c.center("D")
            ? "準備で移したので、下の中心と違う色です。"
            : "右の４手を" + b.total + "組使います。");
        if (land && b.group === b.total)
          b.result = names[b.goalColor] + "が下を向きました。";
      }
    }
    if (h && b.j > 0 && !b.scene) {
      if (b.chase)
        b.why =
          say(b.chase.replace("Y", "")) +
          "の角を追います。４手をひと組ずつ続けましょう。";
      else if (!b.goalColor)
        b.why =
          b.j === 3
            ? "この１手で、ひと組の終わりです。"
            : "持ち方はそのまま、" + h + "の４手を続けます。";
    }
    if (start && b.compare)
      b.quiz =
        b.compare === "pair"
          ? "下の角は左右どちら？"
          : b.compare === "yellow"
            ? "手前の黄色は左右どちら？"
            : "手前の白は左右どちら？";
    b.preview = preview(b, next);
    if (b.result && next) {
      next.landing = {
        text: b.result,
        warning: b.warning,
        focus: b.focus,
        spots: b.spots,
        below: s === 1 || s >= 5 || r.startsWith("insert-"),
        left: h === "左",
      };
    }
  }
  return beats;
}
export function book(instruction) {
  let c = Cube.fromKey(initial171),
    cycle = 0,
    beats = [];
  for (const row of scenes) {
    if (row.at !== beats.length) throw Error("教科書の手数が違います");
    if (!row.moves) continue;
    const { id, step, pieces } = row;
    const tokens = row.moves.split(" ");
    let slot =
      step === 3 ? pieces.find((x) => x.length > 1)?.replace("W", "") : null;
    let rule = "scene-" + id;
    if (["30", "38", "44"].includes(id)) rule = "pair-hand";
    if (["26", "36", "42"].includes(id)) rule = "insert-corner-hand";
    if (["32", "40", "46"].includes(id)) rule = "insert-pair-hand";
    if (["71", "72", "73", "74", "75", "77"].includes(id))
      rule = "place-yellow";
    if (id === "82") rule = "diagonal-setup";
    if (id === "89") rule = "undo-diagonal-setup";
    const goalColor = id === "85" ? "W" : id === "87" ? "Y" : null;
    let focus = pieces.filter((p) => p.length > 1);
    if (rule === "place-yellow") focus = focus.filter((p) => p.length === 3);
    for (let i = 0; i < tokens.length;) {
      const pat = tokens.slice(i, i + 4).join(" ");
      const hand =
        pat === IS.join(" ") ? "右" : pat === MIRIS.join(" ") ? "左" : "";
      const group = hand
        ? { 74: 1, 75: 2, 77: 3 }[id] || Math.floor(i / 4) + 1
        : 0;
      const total = ["74", "75", "77"].includes(id)
        ? 3
        : Math.floor(tokens.length / 4);
      for (let j = 0; j < (hand ? 4 : 1); j++) {
        const token = tokens[i++],
          after = c.turn(token);
        const lock = step >= 6 && !!(hand || token[0] === "D");
        beats.push({
          scene: id,
          first: i === 1,
          token,
          before: c,
          after,
          hand,
          j,
          group: total > 1 ? group : 0,
          total,
          step: step - 1,
          rule,
          slot,
          lock,
          cycle,
          goalColor,
          caption: instruction(token),
          why: row.voice || row.title,
          focus,
          grip: operation(token).kind === "regrip",
        });
        if (lock && j === 3) cycle = (cycle + 1) % 6;
        c = after;
      }
    }
  }
  return coach(beats);
}
