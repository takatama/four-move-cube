import { Cube, IS, MIRIS, stickerGeometry } from "./engine/cube.js";
import { slotPlan, slotYaw } from "./slot-lessons.js";
import { yellowPlan } from "./yellow-lessons.js";

export function ruleFor(move) {
  const r = move?.rule ?? "";
  if (r.startsWith("feed-")) return move.lift ? "lift" : "feed";
  if (r.startsWith("insert-pair")) return "insert";
  if (r.startsWith("pair-")) return "pair";
  if (r === "insert-corner-up") return "up";
  if (r.startsWith("insert-corner")) return "corner";
  if (r === "extract-edge") return "edge";
  if (r === "extract-corner") return "extract";
}
export function handRules(t) {
  const rule = (name, setup, what, left, right, result) => ({
    name,
    setup,
    what,
    left,
    right,
    result,
  });
  const white = t("白が左上", "White at top left"),
    whiteR = t("白が右上", "White at top right");
  const under = t("角が左下", "Corner below left"),
    underR = t("角が右下", "Corner below right");
  const watch = t(
    "白が左上なら左の4手、右上なら右の4手。",
    "White at top left? Left set. Top right? Right set.",
  );
  const space = t(
    "手前に黄色を向け、使う側の上の辺が黄色なら先によけます。",
    "Face yellow toward you. Move any top yellow edge on that side out of the way.",
  );
  return {
    corner: rule(
      t("角を入れる", "Place corner"),
      t(
        "ペアのときと同じです。角を真上に置き、白を手前にします。",
        "As with a pair, put the corner over its slot, white facing you.",
      ),
      watch,
      white,
      whiteR,
      t("角が下に入りました。", "The corner is in place."),
    ),
    pair: rule(
      t("ペアを作る", "Make pair"),
      t(
        "下の角の白以外の2色を見て、同じ2色の上の辺を探します。横色を正面のセンターに合わせます。",
        "Find the top edge with the two nonwhite colors of the bottom corner. Match its side to the front center.",
      ),
      t(
        "正面のセンターから見て、角が左下なら左の4手、右下なら右の4手。",
        "Use the left set if the corner is below left of the front center, the right set if below right.",
      ),
      under,
      underR,
      t("上で同じ色が並びました。", "The colors now match on top."),
    ),
    insert: rule(
      t("ペアを入れる", "Insert pair"),
      t(
        "上で並んだペアの白が見える面を正面にします。",
        "Look at the face showing white on the pair.",
      ),
      watch,
      white,
      whiteR,
      t("角と辺が一緒に入りました。", "Both pieces went in together."),
    ),
    extract: rule(
      t("角を出す", "Free corner"),
      t(
        "取り出したい角を手前の下に置きます。",
        "Bring the trapped corner to the lower front.",
      ),
      t(
        "正面のセンターから見て、角が左下なら左の4手、右下なら右の4手。",
        "Use the left or right set according to which side of the front center the trapped corner is on.",
      ),
      under,
      underR,
      t("角が上段に出ました。", "The corner moved to the top."),
    ),
    edge: rule(
      t("辺を出す", "Free edge"),
      t(
        "取り出したい辺を手前の中段に置きます。",
        "Bring the trapped edge to the middle in front.",
      ),
      t(
        "正面のセンターより辺が左なら左の4手、右なら右の4手。",
        "Find the edge beside the front center. Use the set on that side.",
      ),
      t("辺が左", "Edge on left"),
      t("辺が右", "Edge on right"),
      t("辺が上段に出ました。", "The edge moved to the top."),
    ),
    up: rule(
      t("白が真上", "White on top"),
      t(
        "白が上なら、角を入れる場所の真上に置きます。",
        "Put the corner directly above its slot, white up.",
      ),
      t(
        "1回目で下へ、2回目で上へ。3回目で白が下を向きます。",
        "Use the same side three times. Down, up, then white faces down.",
      ),
      t("左の枠に3回", "Left slot ×3"),
      t("右の枠に3回", "Right slot ×3"),
      t("3回で白が下を向きました。", "White faces down after three sets."),
    ),
    lift: rule(
      t("黄色を上げる", "Lift yellow"),
      space,
      t(
        "中段の黄色が左なら左の4手、右なら右の4手。",
        "Yellow on the middle left? Left set. On the right? Right set.",
      ),
      t("黄色が左", "Yellow on left"),
      t("黄色が右", "Yellow on right"),
      t("上向きの黄色が1つ増えました。", "One more yellow edge faces up."),
    ),
    feed: rule(
      t("黄色を呼ぶ", "Bring yellow down"),
      t(
        "中段に黄色がなければ、作業場所の上に横向きの黄色を置きます。",
        "No yellow in the slot? Put a sideways yellow edge above it.",
      ),
      t(
        "作業場所が左なら左の4手、右なら右の4手。",
        "Left slot? Left set. Right slot? Right set.",
      ),
      t("左の枠へ", "Into left slot"),
      t("右の枠へ", "Into right slot"),
      t(
        "黄色が中段へ。次は上げる番です。",
        "Yellow is in the middle, ready to lift.",
      ),
    ),
  };
}

// Reflect both coordinates and the two lateral colors to keep a legal cube.
function mirror(c) {
  const flip = (f) => (f === "R" ? "L" : f === "L" ? "R" : f);
  const swap = (id) =>
    id === c.center("R")
      ? c.center("L")
      : id === c.center("L")
        ? c.center("R")
        : id;
  return Cube.fromKey(
    stickerGeometry
      .map(({ position, face }) =>
        swap(c.sticker([...position].map(flip).join(""), flip(face))),
      )
      .join(""),
  );
}
export function examplesFor(key) {
  const plan =
    key === "lift" || key === "feed"
      ? yellowPlan(key === "lift" ? "liftYellow" : "bringYellow")
      : slotPlan(key);
  const move = plan.moves[0],
    c = plan.initial;
  const ids = key === "pair" || key === "insert" ? move.focus : [move.focus[0]];
  return ["left", "right"].map((side) => {
    const initial = side === move.side ? c : mirror(c);
    const focus = ids.map((id) =>
      initial.piece(
        side === move.side
          ? c.locate(id)
          : c.locate(id).replace(/[LR]/g, (x) => (x === "L" ? "R" : "L")),
      ),
    );
    return {
      initial,
      side,
      focus: [...focus, initial.center("F")],
      tokens: Array(key === "up" ? 3 : 1)
        .fill(side === "left" ? MIRIS : IS)
        .flat(),
    };
  });
}

// Describe the observation separately from the motion for both lesson and reference.
export function comparisonCue(key, initial, side) {
  const left = side === "left";
  const positions = {
    insert: left ? "ULF" : "UFR",
    corner: left ? "ULF" : "UFR",
    up: left ? "ULF" : "UFR",
    pair: left ? "DLF" : "DFR",
    extract: left ? "DLF" : "DFR",
    edge: left ? "LF" : "FR",
    lift: left ? "LF" : "FR",
    feed: left ? "LF" : "FR",
  };
  return {
    center: initial.center("F"),
    piece: initial.piece(positions[key]),
    yaw: ["lift", "feed"].includes(key)
      ? left
        ? -0.48
        : 0.48
      : slotYaw({ side }),
  };
}
