import {
  entry,
  endgame,
  example,
  practiceStage,
  matchFaces,
  confirmSearch,
  wrongYellowCorner,
} from "./endgame.js";
import { promptFor } from "./endgame-copy.js";
import { colors as swatches, grids, standardGrip, validate } from "./board.js";
import { createHandGuide } from "./hand-guide.js";
import { ruleFor, comparisonCue } from "./hand-rules.js";
import {
  yellowLessons,
  yellowPlan,
  freshThree,
  yellowFocus,
  yellowHint,
} from "./yellow-lessons.js";
import { renderSlotPanel } from "./slot-panels.js";
import {
  nextCross,
  withFirstSlot,
  stepFour,
  slotAtPoint,
  slotProgress,
  slotPage,
  yellowExample,
} from "./slot-progress.js";
import {
  lessons,
  slotPlan,
  slotPitch,
  slotYaw,
  crossPieces,
  slotReferences,
  countSlots,
  rebaseYaw,
  rewindTo,
  setsLeft,
  actionLength,
  tryTopTurn,
} from "./slot-lessons.js";
import { preview as riskPreview } from "./preview.js";
import { CUBIE_SPACING } from "./studio.js";
import { draw } from "./view.js";
import { unlock, playSnap, playShimmer } from "./sfx.js";
import { muted, setMuted } from "./sound.js";
import {
  Attempt,
  candidates,
  workingGrip,
  lift,
  crossMove,
  needsCrossRecovery,
  board,
  practiceBoard,
  guide,
  petals,
  matches,
  trials,
  trialBoard,
} from "./quest-model.js";
import {
  daisyDone,
  finalCornersDone,
  whiteCrossDone,
  workSlots,
  yellowUp,
} from "./engine/conditions.js";
import { projection } from "./quest-touch.js";
import { createEffects } from "./quest-effects.js";
import {
  journey,
  recordBoard,
  progressAt,
  guidedStep,
} from "./quest-journey.js";
import { Cube, IS, MIRIS, stickerGeometry, inverse } from "./engine/cube.js";

const $ = (s) => document.querySelector(s);
const en = document.documentElement.lang === "en";
const t = (ja, eng) => (en ? eng : ja);
const names = t(
  [
    "4手で完成",
    "今度は左",
    "8手で完成",
    "センターの秘密",
    "角と辺の秘密",
    "デイジー",
    "白十字",
    null,
    "練習 · デイジー",
    "練習 · 白十字",
    null,
    "最初のスロット",
    "3つのスロット",
    "黄色十字",
  ],
  [
    "Four moves",
    "Mirror it",
    "Eight moves",
    "The centers",
    "Corners and edges",
    "Daisy",
    "White cross",
    null,
    "Practice · Daisy",
    "Practice · White cross",
    null,
    "First slot",
    "Three slots",
    "Yellow cross",
  ],
);
const milestones = t(
  [
    "デイジー",
    "白十字",
    "最初のスロット",
    "3つのスロット",
    "黄色十字",
    "辺の位置合わせ",
    "角の位置合わせ",
    "6面完成",
  ],
  [
    "Daisy",
    "White cross",
    "First slot",
    "Three slots",
    "Yellow cross",
    "Align edges",
    "Place corners",
    "Finish",
  ],
);
const labels = t(
  {
    U: "上段 ←",
    "U'": "上段 →",
    U2: "上段 半回転",
    D: "下段 →",
    "D'": "下段 ←",
    R: "右列 ↑",
    "R'": "右列 ↓",
    L: "左列 ↓",
    "L'": "左列 ↑",
    F: "手前 ↻",
    "F'": "手前 ↺",
    F2: "手前 半回転",
    R2: "右列 半回転",
    L2: "左列 半回転",
    B: "奥 ↻",
    "B'": "奥 ↺",
    B2: "奥 半回転",
    y: "全体 ←",
    "y'": "全体 →",
    y2: "全体 半回転",
    Dw: "下二段 →",
    "Dw'": "下二段 ←",
    Dw2: "下二段 半回転",
  },
  {
    U: "Top ←",
    "U'": "Top →",
    U2: "Top 180°",
    D: "Bottom →",
    "D'": "Bottom ←",
    R: "Right ↑",
    "R'": "Right ↓",
    L: "Left ↓",
    "L'": "Left ↑",
    F: "Front ↻",
    "F'": "Front ↺",
    F2: "Front 180°",
    R2: "Right 180°",
    L2: "Left 180°",
    B: "Back ↻",
    "B'": "Back ↺",
    B2: "Back 180°",
    y: "Whole ←",
    "y'": "Whole →",
    y2: "Whole 180°",
    Dw: "Lower two →",
    "Dw'": "Lower two ←",
    Dw2: "Lower two 180°",
  },
);
const colors = t(
  { R: "赤", O: "オレンジ", G: "緑", B: "青" },
  { R: "red", O: "orange", G: "green", B: "blue" },
);
const right = t("右の4手", "Right"),
  left = t("左の4手", "Left");
const canvas = $("canvas"),
  dialog = $("#lessonMenu");
const storageKey = "four.quest.v1";
let hideStatus = false;
let saving = true,
  session = journey();
const achieved = new Set();
const effects = createEffects();
let spread = 0,
  ghost = 1,
  party = 0,
  chapter = 0,
  buttonsOpen = false;
let level,
  run,
  plan,
  done,
  hint,
  busy = false,
  wrong = "",
  toast = "",
  yaw = 0.52,
  pitch = 0.46,
  frame,
  preview,
  assists = 0;
const order = [0, 1, 2, 3, 4, 5, 8, 6, 9, 11, 12, 13];
let selected, warningTimer;
const free = () => level === 8 || level === 9;
const daisy = () => level === 5 || level === 8;
const completedLessons = new Set();
let slot,
  savedCross,
  yellowBoard,
  singleTurns = false;
// Slot lessons use a yellow-up reference frame. Late corner cards can leave
// white up or tip the cube sideways. Keep a valid earlier board for the map.
function yellowTop(c) {
  return c?.center("D") === "Y" ? c.turn("x2") : c;
}
function crossBoard(c) {
  const oriented = yellowTop(c);
  return oriented && yellowUp(oriented) && whiteCrossDone(oriented)
    ? oriented
    : undefined;
}
const isSplit = () => slot?.kind === "skills";
const rehearsing = () =>
  slot?.kind === "rightPractice" || slot?.kind === "leftPractice";
const usesSkill = () =>
  !rehearsing() &&
  slot &&
  !singleTurns &&
  ["turn", "choose"].includes(slot.phase) &&
  !plan[run.count]?.setup;
const picking = () =>
  (level === 4 && chapter === 1 && !done) ||
  ["pick", "select", "quiz", "explain"].includes(slot?.phase) ||
  (daisy() && !selected && !done && !preview);
async function selectEdge(id) {
  if (!candidates(run.cube).includes(id)) {
    $("#toast").textContent = t(
      "まだ上を向いていない白い辺を選ぼう",
      "Choose a white edge that is not a petal yet",
    );
    return;
  }
  setBusy(true);
  selected = id;
  toast = "";
  hint = buttonsOpen = false;
  const token = workingGrip(run.cube, id);
  const target = token ? run.cube.turn(token) : run.cube;
  const homeYaw = target.locate(id).includes("L") ? -0.48 : 0.48;
  // Animate in the old frame and switch coordinates only on landing.
  const destination =
    homeYaw + (["", "y", "y2", "y'"].indexOf(token) * Math.PI) / 2;
  const from = yaw,
    tilt = pitch,
    delta = Math.atan2(
      Math.sin(destination - from),
      Math.cos(destination - from),
    );
  $("#message").textContent = t(
    "選んだ白い辺を、左右の列で動かせる位置へ。",
    "Bring this edge to a side column.",
  );
  $("#toast").textContent = "";
  const b = beat();
  await animate(280, (k) => paint({ ...b, pulse: Math.sin(Math.PI * k) }));
  await animate(520 + Math.abs(delta) * 120, (k) => {
    yaw = from + delta * k;
    pitch = tilt + (0.48 - tilt) * k;
    paint({ ...b, pulse: 0 });
  });
  run.regrip(token);
  yaw = homeYaw;
  pitch = 0.48;
  setBusy(false);
  render();
}
const cross = () => level === 6 || level === 9;
const recovering = () => cross() && needsCrossRecovery(run.cube);
let crossHintBoard, cachedCrossHint;
function crossHint() {
  if (run.cube !== crossHintBoard) {
    crossHintBoard = run.cube;
    cachedCrossHint = crossMove(crossHintBoard);
  }
  return cachedCrossHint;
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const handGuide = createHandGuide(t, reduced, playSnap);
const compared = new Set();
function compareThen(key, after) {
  if (compared.has(key)) {
    after();
    return;
  }
  handGuide.open(key, () => {
    compared.add(key);
    after();
  });
}
const isTurn = () =>
  slot?.phase === "turn" || level < 3 || [5, 6, 8, 9].includes(level);
function start(i, c, lesson = "goal", persist = true) {
  saving = persist;
  if (!c) {
    through = false;
    session = journey();
  }
  preview = null;
  late = null;
  delete $("#stage").dataset.card;
  level = i;
  slot = null;
  $("#stage").classList.remove("split");
  selected = null;
  buttonsOpen = false;
  chapter = spread = party = 0;
  ghost = 1;
  done = false;
  hint = false;
  wrong = toast = "";
  assists = 0;
  const sample = board(14);
  const daisy = () => sample.apply(guide(sample, false).map((a) => a.token));
  if (i === 13) {
    const saved = crossBoard(savedCross);
    if (saved && slotProgress(saved).ready) yellowBoard = saved;
    return beginSlot("yellowGoal");
  }
  if (i === 11 || i === 12) {
    savedCross = crossBoard(c) ?? crossBoard(savedCross);
    if (!savedCross) {
      const d = daisy();
      savedCross = d.apply(guide(d, true).map((a) => a.token));
    }
    if (i === 12) {
      savedCross = withFirstSlot(savedCross);
      return beginSlot("extend");
    }
    return beginSlot(lesson);
  }
  const initial =
    c ??
    (i < 3
      ? trialBoard(i)
      : i === 3
        ? sample.turn("U'")
        : i === 6
          ? daisy()
          : i === 8
            ? practiceBoard()
            : i === 9
              ? daisy()
              : sample);
  // Start the lesson facing a matching petal, without adding a move.
  const first = i === 6 && crossMove(initial);
  run = new Attempt(
    first?.rule === "matched-regrip" ? initial.turn(first.token) : initial,
  );
  plan =
    i < 3
      ? trials[i].map((token, k) => ({
          token,
          hand: i === 1 || k >= 4 ? left : right,
        }))
      : [];
  yaw = i === 1 ? -0.48 : 0.48;
  pitch = 0.48;
  if ([5, 6, 8, 9].includes(i)) introduce();
  else render();
}
let tour;
function setBusy(value) {
  if (value) tour?.abort();
  busy = value;
  document.querySelector("main").setAttribute("aria-busy", String(value));
  $("#dock").inert = value;
  $("#meter").inert = value;
  $("#map").disabled = value;
  $("#guideToggle").disabled = value;
  $("#grip").disabled = value;
  if (!value) {
    saveProgress();
    if (frame?.[0].breathe && !frame[1]) paint(...frame);
  }
}
function button(parent, text, fn, style = "") {
  const el = document.createElement("button");
  el.textContent = text;
  el.className = style;
  el.onclick = () => {
    if (!busy) {
      unlock();
      fn();
    }
  };
  $(parent).append(el);
  return el;
}
const action = (text, fn, style = "primary") =>
  button("#actions", text, fn, style);
const tool = (text, fn) => button("#tools", text, fn);
function nextMove() {
  if (done || preview || picking()) return;
  if (slot) {
    if (slot.phase !== "turn") return;
    const current = plan[run.count];
    if (!manualSetup(current)) return current;
    if (slot.help === 2)
      return {
        ...current,
        token: current.token === "U2" ? "U" : current.token,
      };
    return;
  }
  if (free() && !hint) return;
  if (daisy()) return lift(run.cube, selected);
  if (cross()) return crossHint();
  return plan[run.count];
}
function beat(a) {
  if (late) return lateBeat();
  // Keep the finished illustration separate from the learner's real board.
  if (level === 3 && done)
    return { before: centerExample, demo: true, focus: [] };
  if (preview)
    return {
      before: preview.cube,
      goal: cross() ? 2 : 1,
      focus: [],
      demo: true,
    };
  const b = {
    before: run.cube,
    focus: [],
    demo: true,
    token: a?.token,
    grip: a?.token.startsWith("y"),
    hand: a?.hand,
    j: run.count % 4,
  };
  if (slot) return slotBeat(b, a);
  if (level === 3 && chapter === 3 && !done) b.centers = [run.cube.center("F")];
  if (level === 3 && [1, 2, 4].includes(chapter) && !done)
    b.centers = [..."WYBROG"];
  if (level === 4) {
    const positions = done
      ? ["UFR", "UF"]
      : [["UFR"], ["ULF", "UFR"], ["UF"]][chapter];
    b.focus = positions.map((p) => run.cube.piece(p));
    b.pulseGroup = true;
    b.pulse = 0.95;
  }
  if (daisy() && !done) {
    b.progress = "daisy";
    b.focus = selected ? [selected] : candidates(run.cube);
    b.pulse = selected ? 0.62 : 0;
  }
  if (a?.id && (!b.grip || a.rule === "matched-regrip")) {
    b.focus = [a.id];
    if (cross()) b.step = 1;
    b.pulse = 0.52;
    b.centers = [cross() && !a.recover ? run.cube.sticker("UF", "F") : "Y"];
    if (a.rule === "matched-regrip") b.centers = [a.id.replace("W", "")];
    if (a.token.startsWith("Dw")) b.centers.push(run.cube.center("F"));
  }
  if (done && (cross() || daisy())) b.goal = cross() ? 2 : 1;
  return b;
}
let drag, nudge;
const camera = () =>
  projection(canvas.clientWidth, canvas.clientHeight, yaw, pitch);
const exploring = () => level === 3 && !done && chapter === 2;
function showGesture() {
  clearTimeout(nudge);
  const hand = $("#finger");
  hand.hidden = true;
  if (usesSkill() || !nextMove() || preview || done || reduced.matches) return;
  nudge = setTimeout(() => {
    if (!nextMove()) return;
    if (busy) {
      showGesture();
      return;
    }
    const [a, , b] = camera().arrow(nextMove().token);
    hand.style.left = a[0] + "px";
    hand.style.top = a[1] + "px";
    hand.style.setProperty("--dx", b[0] - a[0] + "px");
    hand.style.setProperty("--dy", b[1] - a[1] + "px");
    hand.hidden = false;
  }, 3700);
}
canvas.onpointerdown = (e) => {
  if (busy || isSplit() || !e.isPrimary) return;
  unlock();
  $("#finger").hidden = true;
  const rect = canvas.getBoundingClientRect(),
    x = e.clientX - rect.left,
    y = e.clientY - rect.top;
  const cam = camera(),
    p = cam.hit(x, y),
    token = nextMove()?.token;
  const near =
    token &&
    (cam.hasArrow(p, token) ||
      cam
        .arrow(token)
        .some(
          ([a, b]) =>
            Math.hypot(a - x, b - y) <
            Math.max(24, Math.min(rect.width, rect.height) * 0.095),
        ));
  const inspect = session.free
    ? !p || done
    : usesSkill() ||
      picking() ||
      preview ||
      done ||
      (manualSetup(plan[run.count]) && slot.help !== 2) ||
      (!isTurn() && !exploring()) ||
      (!p && !near);
  setBusy(true);
  drag = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    yaw,
    pitch,
    p,
    token,
    cam,
    near,
    inspect,
  };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== drag?.id || !drag.inspect) return;
  const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
  if ((picking() || slot?.phase === "choose") && !drag.moved && distance < 7)
    return;
  drag.moved = true;
  yaw = drag.yaw + (drag.x - e.clientX) * 0.015;
  pitch = Math.max(
    -1.57,
    Math.min(1.57, drag.pitch + (e.clientY - drag.y) * 0.015),
  );
  paint();
};
async function release(e) {
  if (e.pointerId !== drag?.id) return;
  const d = drag;
  drag = null;
  const dx = e.clientX - d.x,
    dy = e.clientY - d.y,
    swipe = Math.hypot(dx, dy) >= 14;
  if (session.free) {
    setBusy(false);
    if (!d.inspect && swipe && e.type === "pointerup") {
      const token = d.cam.choose(d.p, dx, dy, "explore");
      if (token) return soloTurn([token]);
    }
    return;
  }
  if (picking()) {
    setBusy(false);
    if (e.type !== "pointerup" || d.moved || swipe || !d.p) return;
    const [x, y, z] = d.p.map((v) => Math.round(v / CUBIE_SPACING));
    const pos =
      (x > 0 ? "R" : x < 0 ? "L" : "") +
      (y > 0 ? "U" : y < 0 ? "D" : "") +
      (z > 0 ? "F" : z < 0 ? "B" : "");
    if (level === 4) return chooseEdge(x === 0 && y === 1 && z === 1);
    if (slot?.phase === "select")
      return selectTarget(slotAtPoint(run.cube, pos));
    if (slot?.kind === "check") return;
    if (slot)
      return pickPartner(
        pos.length === (seekingCorner() ? 3 : 2) ? run.cube.piece(pos) : "",
      );
    if (pos.length === 2) return selectEdge(run.cube.piece(pos));
    $("#toast").textContent = t("白を含む辺をタップ", "Tap an edge with white");
    return;
  }
  if (slot?.phase === "choose" && !d.moved && d.p && e.type === "pointerup") {
    const [x, y, z] = d.p.map((v) => Math.round(v / CUBIE_SPACING));
    const side = plan[run.count].side === "left" ? -1 : 1;
    setBusy(false);
    if (y === -1 && z === 1 && x === side) {
      slot.phase = "turn";
      render();
    } else
      $("#toast").textContent = t(
        "明るい下の角をタップ",
        "Tap the bright bottom corner",
      );
    return;
  }
  if (d.inspect) {
    const keepsView =
      (level === 3 && chapter === 1) ||
      exploring() ||
      (daisy() && free() && !d.token);
    if (
      !keepsView &&
      Math.abs(yaw - d.yaw) + Math.abs(pitch - d.pitch) > 0.005
    ) {
      const a = yaw,
        b = pitch;
      await animate(540, (_, x = 1) => {
        const k = x === 1 ? 1 : 1 - Math.exp(-5 * x) * Math.cos(6 * x);
        yaw = a + (d.yaw - a) * k;
        pitch = b + (d.pitch - b) * k;
        paint();
      });
    }
    setBusy(false);
    showGesture();
    return;
  }
  setBusy(false);
  if (e.type !== "pointerup") return;
  let token;
  const recovery = recovering() ? crossHint() : null;
  if (
    swipe &&
    d.p &&
    recovery &&
    d.cam.matchesSwipe(d.p, recovery.token, dx, dy)
  )
    token = recovery.token;
  else if (d.token) {
    const [a, , b] = d.cam.arrow(d.token);
    const dot =
      ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) /
      (Math.hypot(dx, dy) * Math.hypot(b[0] - a[0], b[1] - a[1]));
    const actual =
      d.p &&
      d.cam.choose(
        d.p,
        dx,
        dy,
        recovering() ? "recover" : cross() ? "cross" : "daisy",
      );
    const correct =
      actual === d.token ||
      (d.near &&
        (dot > 0.55 || (d.p && d.cam.score(d.p, d.token, dx, dy) > 0.67)));
    if (swipe ? correct || (d.token.endsWith("2") && dot < -0.55) : d.near)
      token = d.token;
  } else if (swipe && d.p)
    token = d.cam.choose(
      d.p,
      dx,
      dy,
      exploring()
        ? "explore"
        : recovering()
          ? "recover"
          : cross()
            ? "cross"
            : "daisy",
    );
  if (token) return move(token);
  $("#toast").textContent = d.token
    ? t("矢印をタップしてみよう", "Tap the arrows")
    : t("端の列を指でなぞろう", "Swipe an outer row");
  if (!reduced.matches)
    canvas.animate(
      [
        { transform: "translateX(-3px)" },
        { transform: "translateX(3px)" },
        { transform: "none" },
      ],
      180,
    );
  showGesture();
}
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    release;
// Project the visible boundaries onto the same canvas in both renderers.
function outlineBlock() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.beginPath();
  for (const [first, ...rest] of camera().blockFaces()) {
    ctx.moveTo(...first);
    for (const point of rest) ctx.lineTo(...point);
    ctx.closePath();
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#15120fad";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = "#f1cd88";
  ctx.stroke();
  ctx.restore();
}
let breathingFrame;
function paint(b = beat(nextMove()), progress = 0) {
  cancelAnimationFrame(breathingFrame);
  frame = [b, progress];
  if (b.breathe && !progress && !busy) {
    const pulse = reduced.matches
      ? 0.68
      : 0.56 - 0.32 * Math.cos((performance.now() * Math.PI) / 1000);
    b = { ...b, pulseGroup: true, pulse };
    if (!reduced.matches)
      breathingFrame = requestAnimationFrame(() => {
        if (!busy && !document.querySelector("dialog[open]")) paint(...frame);
      });
  }
  b = { ...b, effects, spread, ghost, party };
  draw(canvas, b, yaw, pitch, progress, !session.free);
  if (slot?.kind === "goal" && !b.separation) outlineBlock();
  compass(b, progress);
}
document.addEventListener(
  "close",
  () => {
    if (frame?.[0].breathe && !busy) paint(...frame);
  },
  true,
);
reduced.addEventListener("change", () => {
  if (frame?.[0].breathe) paint(...frame);
});
new ResizeObserver(() => {
  if (frame) paint(...frame);
}).observe(canvas);
async function animate(ms, fn, signal) {
  if (signal?.aborted) return;
  if (reduced.matches) {
    fn(1);
    return;
  }
  await new Promise((resolve) => {
    let begin;
    function tick(now) {
      if (signal?.aborted) return resolve();
      begin ??= now;
      const x = Math.min(1, (now - begin) / ms);
      fn(x * x * (3 - 2 * x), x);
      if (x < 1) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}
async function look(y, p, signal) {
  const a = yaw,
    b = pitch;
  if (Math.abs(y - a) + Math.abs(p - b) < 0.01) return;
  await animate(
    510,
    (k) => {
      yaw = a + (y - a) * k;
      pitch = b + (p - b) * k;
      paint();
    },
    signal,
  );
}
function celebrate() {
  playShimmer(!done);
  if (!reduced.matches)
    $("#spark").animate(
      [
        { opacity: 0, backgroundSize: "40% 40%" },
        { opacity: 1, offset: 0.36 },
        { opacity: 0, backgroundSize: "115% 115%" },
      ],
      900,
    );
}
async function move(token, undo = false) {
  if (slot)
    return slotTurn(
      undo,
      !undo && manualSetup(plan[run.count]) ? token : undefined,
    );
  if (busy) return;
  setBusy(true);
  wrong = toast = "";
  const b = beat({ ...(!undo && nextMove()), token });
  const score = cross() ? matches : petals,
    previous = score(run.cube);
  clearTimeout(warningTimer);
  clearTimeout(nudge);
  $("#finger").hidden = true;
  const ms = b.grip ? 340 : token.endsWith("2") ? 620 : 390;
  playSnap(b, reduced.matches ? 0 : ms * 0.94);
  await animate(ms, (k) => paint(b, k));
  if (undo) run.undo();
  else if ((daisy() || cross()) && token.startsWith("y")) run.regrip(token);
  else run.move(token);
  if (daisy() && (undo || !candidates(run.cube).includes(selected)))
    selected = null;
  hint = false;
  done =
    level < 3
      ? run.count === plan.length
      : isTurn() && (cross() ? whiteCrossDone(run.cube) : daisyDone(run.cube));
  const gain = isTurn() && level >= 5 && score(run.cube) > previous;
  if (!undo && (done || gain)) {
    toast = done
      ? t("達成！", "Complete!")
      : cross()
        ? t("一つ揃った！", "Edge matched!")
        : t("花びらが増えた！", "Petal added!");
    celebrate();
  }
  render();
  if (done && daisy()) {
    await look(0.06, 1.35);
    await animate(2000, (k) => {
      party = k;
      paint();
    });
    party = 0;
  } else if (done && level < 3) await victory();
  else if (done && cross()) {
    setBusy(false);
    return crossTour();
  } else if (daisy() && selected && token.startsWith("y")) {
    const p = run.cube.locate(selected);
    if (/[LR]/.test(p)) await look(p.includes("L") ? -0.48 : 0.48, 0.48);
  } else if (undo && isTurn() && !daisy())
    await look(
      level === 1 || (level === 2 && run.count >= 4) ? -0.48 : 0.48,
      0.48,
    );
  else if (level === 2 && run.count === 4) await look(-0.48, 0.48);
  setBusy(false);
}
function meter(n, label, cls = "") {
  const group = document.createElement("span");
  group.className = cls;
  group.textContent = label;
  for (let i = 0; i < 4; i++) {
    const mark = document.createElement("i");
    mark.className = i < n ? "done" : i === n ? "next" : "";
    group.append(mark);
  }
  $("#meter").append(group);
}
function recoveryMessage(a) {
  if (!a)
    return t(
      "揃った白を守るには、一手戻してみよう。",
      "Undo a move to keep the matched whites safe.",
    );
  if (a.rule === "lift-with-space")
    return t(
      "花びらをよけて、上に空きを作ろう。",
      "Move a petal aside to make room.",
    );
  return t(
    "揃った白はそのまま。外れた白い辺を上段へ。",
    "Keep the matched whites in place. Bring the loose edge to the top.",
  );
}
function explain(a) {
  const { token, rule, recover } = a;
  if (recover) return recoveryMessage(a);
  if (rule === "matched-regrip")
    return t(
      "すでに同じ色の組があります。全体を持ち替えて手前へ。手数には入りません。",
      "A pair already matches. Turn the whole cube to face it. This counts as zero moves.",
    );
  if (token.startsWith("y"))
    return t(
      "白い辺を左右の列で動かせるように持ち替えます。",
      "Turn the cube to use a side column.",
    );
  if (cross()) {
    if (rule === "choose-petal")
      return t(
        "次の花びらを手前に呼びます。",
        "Bring another petal to the front.",
      );
    const col = colors[run.cube.sticker("UF", "F")];
    return token === "F2"
      ? t(
          col + "の下も" + col + "。同じ色なので、そのまま手前を半回転。",
          "Both are " + col + ". Turn halfway to send white down.",
        )
      : t(
          "花びらの横は" +
            col +
            "。下のセンターと違うので、下二段を回して" +
            col +
            "を合わせよう。",
          "The petal’s side is " +
            col +
            ". Bring its matching center underneath.",
        );
  }
  if (token.startsWith("U"))
    return t(
      "上にはもう白があります。先によけて、花びらを守ろう。",
      "A petal is in the way. Move it aside to keep it safe.",
    );
  if (rule === "raise-from-bottom")
    return t(
      "下の白を一度中段へ上げます。",
      "Lift the white edge to the middle first.",
    );
  if (rule === "lower-flipped-top")
    return t(
      "上にあるのに白が横向き。いったん中段に下ろすと、白を上に向けられます。",
      "White faces sideways. Lower it to the middle so you can lift it with white facing up.",
    );
  return t(
    "黄色の真ん中を囲むように、白い辺を上へ。",
    "Lift the white edge beside the yellow center.",
  );
}
function showGoal(intro = false) {
  const initial = run.initial;
  preview = {
    intro,
    cube: initial.apply(guide(initial, cross()).map((a) => a.token)),
    yaw,
    pitch,
  };
  if (!intro) pitch = cross() ? -0.93 : 1.06;
  yaw = 0.45;
  render();
}
function goalCard() {
  $("#title").textContent = cross()
    ? t("白十字の見本", "White cross goal")
    : t("デイジーの見本", "Daisy goal");
  $("#message").textContent = cross()
    ? t(
        "花びらの横と、その下のセンターを見比べよう。同じ色ならそのまま半回転。違えば合わせてから。",
        "Compare the petal’s side with the center below. If they match, turn halfway. If not, match them first.",
      )
    : t(
        "上の黄色を花の中心にして、その隣の4つの辺が白い花びらです。",
        "Look for four white petals around the yellow center on top.",
      );
  if (preview.intro) {
    if (free() && !through) {
      $("#title").textContent = cross()
        ? t("白十字の練習", "White cross practice")
        : t("デイジーの練習", "Daisy practice");
      $("#message").textContent = t(
        "学び方はクリア！ 別の配置で自分で試そう。迷ったら一手ヒントを使えます。",
        "Lesson complete! Try a new board on your own. Use Hint whenever you need it.",
      );
    } else
      $("#title").textContent = cross()
        ? t("白十字を作ろう", "Make a white cross")
        : t("デイジーを咲かせよう", "Make a daisy");
  }
  action(
    preview.intro
      ? free() && !through
        ? t("練習を始める", "Start practice")
        : t("やってみる", "Try it")
      : t("練習に戻る", "Back to my cube"),
    () => {
      yaw = preview.yaw;
      pitch = preview.pitch;
      preview = null;
      render();
    },
  );
  paint();
}
// Keep one follow-up tap while the previous regrip is landing.
let turningCube = false,
  queuedGrip;
async function turnCube(token) {
  turningCube = true;
  try {
    do {
      queuedGrip = null;
      await move(token);
      token = queuedGrip;
    } while (token);
  } finally {
    turningCube = false;
  }
}
function gripControls(a) {
  // y sends the front center left, y' sends it right. y2 animates via the left.
  for (const side of ["left", "right"]) {
    const token = side === "left" ? (a?.token === "y2" ? "y2" : "y") : "y'";
    const btn = button(
      "#stage",
      "",
      () => (session.free ? soloTurn([token]) : turnCube(token)),
      "grip-control " + side,
    );
    if (daisy() || free()) {
      btn.addEventListener(
        "click",
        () => {
          if (turningCube) queuedGrip = token;
        },
        { capture: true },
      );
    }
    btn.innerHTML =
      '<svg viewBox="0 0 32 25" width="32" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14V7L16 2l10 5v7M6 7l10 5 10-5M16 12v5" opacity=".65"/><path d="M30 16Q17 24 2 16l6-2M2 16l3 6"/></svg>';
    btn.append(token === "y2" ? "180°" : t("全体", "Cube"));
    btn.ariaLabel = labels[token];
    btn.dataset.move = token;
    btn.disabled = !daisy() && !free() && !!a && a.token !== token;
    if (a?.token === token) btn.classList.add("guided");
  }
}
function guided() {
  const n = run.count,
    a = nextMove();
  if (level < 3) {
    if (level !== 1) meter(n, right);
    if (level > 0) meter(n - (level === 2 ? 4 : 0), left, "left");
    $("#title").textContent = t(
      "あと" + (plan.length - n) + "手で、6面完成。",
      plan.length - n + " moves to a solved cube",
    ).replace("1 moves", "1 move");
    $("#message").textContent =
      level === 2
        ? t(
            "新しい問題です。右の4手、続けて左の4手。",
            "A new puzzle. One set on the right, then one on the left.",
          )
        : level === 1
          ? t(
              "今度は左の4手。反対側でも、4回でひと組です。",
              "Now try the left side. Four turns make one set.",
            )
          : t(
              "矢印をタップ、または指でなぞろう。\n4回でひとつの技です。",
              "Tap or swipe along the arrows.\nFour moves make one skill.",
            );
  } else {
    const number = cross() ? matches(run.cube) : petals(run.cube);
    meter(number, number + " / 4");
    button("#meter", t("ゴールを見る", "See goal"), showGoal);
    $("#title").textContent = cross()
      ? t("そろったら、半回転。", "Match, then turn halfway.")
      : t("黄色の周りに、白を4つ。", "Four petals around yellow.");
    $("#message").textContent = a
      ? explain(a)
      : recovering()
        ? recoveryMessage(crossHint())
        : cross()
          ? t(
              "花びらの横と下のセンターが同じ色なら半回転。違えば下二段を回して合わせよう。",
              "Compare the petal’s side with the center below. Same? Turn halfway. Different? Turn the lower two rows to match.",
            )
          : t(
              "端の列をスワイプ。黄色の隣に白い辺を集めよう。",
              "Swipe an outer row to lift white edges beside yellow.",
            );
  }
  $("#stage").dataset.turn = a?.token || "";
  if (free() || daisy() || a?.token.startsWith("y")) gripControls(a);
  if (picking()) {
    $("#title").textContent = t("白い辺を選ぼう", "Choose a white edge");
    $("#message").textContent = t(
      "ドラッグで裏や下も見て、両面が明るい辺をタップ。下の色からも選べます。",
      "Drag to look around. Tap an edge with two bright sides or its color below.",
    );
    $("#actions").className = "choices";
    for (const id of candidates(run.cube)) {
      const col = id.replace("W", "");
      const el = action(colors[col], () => selectEdge(id), "swatch");
      el.dataset.color = col;
    }
    return;
  }
  if (daisy()) {
    $("#title").textContent = t(
      "白と" + colors[selected.replace("W", "")] + "の辺",
      "White + " + colors[selected.replace("W", "")],
    );
    tool(t("選び直す", "Reselect"), () => {
      selected = null;
      toast = "";
      hint = false;
      render();
    });
    if (!a && run.cube.locate(selected).includes("U"))
      $("#message").textContent = t(
        "白が横向きなら、まず中段へ。白を手前に持ち替えてから上げよう。",
        "If white faces sideways, lower it to the middle. Face white toward you, then lift it.",
      );
    else if (!a)
      $("#message").textContent = t(
        "上段は横、左右の列は縦にスワイプ。外の矢印で持ち替えます。",
        "Swipe the top sideways or a side column vertically. Use the outer arrows to regrip.",
      );
  }
  if (a) action(labels[a.token], () => move(a.token), "turn");
  else {
    const pad = buttonsOpen;
    $("#actions").className = pad ? "free" : "compact";
    const tokens = pad
      ? cross()
        ? ["U", "U'", "F2", "Dw'", "Dw"]
        : ["U", "U'", "L'", "R", "L", "R'"]
      : cross()
        ? ["F2"]
        : [];
    const rescue = recovering() && crossHint();
    const extra =
      rescue && !tokens.includes(rescue.token) ? rescue.token : null;
    if (extra) tokens.splice(tokens.indexOf("F2") + 1, 0, extra);
    for (const tok of tokens) {
      const el = action(labels[tok], () => move(tok), "");
      el.dataset.move = tok;
      if (tok === extra) el.dataset.recovery = "";
    }
    action(
      pad ? t("閉じる", "Hide") : t("全操作", "All moves"),
      () => {
        buttonsOpen = !pad;
        render();
      },
      "toggle",
    );
  }
  if (free() && (!recovering() || crossHint()))
    tool(hint ? t("自分で試す", "Hide hint") : t("一手ヒント", "Hint"), () => {
      hint = !hint;
      if (hint) assists++;
      render();
    });
  if (!free()) tool(t("お手本", "Show me"), demo);
}
async function demo() {
  setBusy(true);
  const b = beat(nextMove());
  await animate(940, (k) => paint(b, k));
  await new Promise((resolve) => setTimeout(resolve, 650));
  paint();
  setBusy(false);
}
// A tour only moves the camera. Leave the actions live, and stop painting
// immediately on a new screen, an undo or a manual camera gesture.
async function crossTour(intro = false) {
  tour = new AbortController();
  const { signal } = tour;
  if (intro) {
    await look(0.5, -1.13, signal);
    await animate(
      2800,
      (k) => {
        yaw = 0.5 + Math.PI * 2 * k;
        pitch = -1.13 + 0.45 * Math.min(1, k * 4);
        paint();
      },
      signal,
    );
  } else {
    await look(0, -1.38, signal);
    await animate(480, () => {}, signal);
    for (const [i, face] of [..."FRBL"].entries()) {
      if (signal.aborted) return;
      await look((i * Math.PI) / 2, -0.36, signal);
      await animate(
        560,
        (k) =>
          paint({
            before: run.cube,
            demo: true,
            focus: [run.cube.piece("D" + face), run.cube.center(face)],
            pulse: 0.52 * Math.sin(Math.PI * k),
          }),
        signal,
      );
    }
    await look(2 * Math.PI + 0.46, -0.65, signal);
  }
  if (signal.aborted) return;
  tour = undefined;
  yaw = intro ? 0.5 : 0.46;
  paint();
}
async function introduce() {
  setBusy(true);
  showGoal(true);
  if (cross()) {
    setBusy(false);
    return crossTour(true);
  }
  await look(0.06, 1.4);
  setBusy(false);
}
const centerExample = new Cube().turn("x2");
function discovery() {
  const title = $("#title"),
    msg = $("#message");
  const scenes = [
    [
      t("どこから揃えよう？", "Where would you start?"),
      t(
        "バラバラに見えても、もう揃っているところがあります。",
        "Even in this jumble, some pieces are already in place.",
      ),
      t("中をのぞく", "Look inside"),
    ],
    [
      t("青の反対は何色？", "What’s opposite blue?"),
      t(
        "白の反対は黄色。ドラッグで青の軸を反対側までたどって、色を選ぼう。",
        "White is opposite yellow. Drag to follow the shaft from blue to its other end.",
      ),
    ],
    [
      t("動かないのはどこ？", "What stays put?"),
      t(
        "キューブの端をスワイプ。何度回しても、6つの中心の位置関係は同じです。",
        "Swipe an outer row. Even after many turns, the six centers stay in place relative to each other.",
      ),
      t("面を回してみる", "Turn a face"),
    ],
    [
      t("完成すると、この面は何色？", "What color will this face be?"),
      t(
        "今は色がバラバラ。完成したら、この面の9マスは全部何色になる？",
        "Which color will cover all nine squares on this face?",
      ),
    ],
    [
      t("青の反対は緑！", "Green is opposite blue!"),
      t(
        "青と緑は同じ軸の両端。ほかのパーツを戻して、面を回してみよう。",
        "Blue and green share a shaft. Put the pieces back and try a turn.",
      ),
      t("パーツを戻して試す", "Put the pieces back"),
    ],
  ];
  const [heading, text, label] = scenes[chapter];
  title.textContent = heading;
  msg.textContent = wrong || text;
  if (chapter === 1) {
    $("#actions").className = "choices";
    for (const id of ["R", "G", "O"]) {
      action(
        colors[id],
        () => {
          if (id === run.cube.center("B")) {
            chapter = 4;
            wrong = "";
            playShimmer(true);
          } else {
            wrong = t(
              "青からまっすぐ伸びる軸を見よう。横にある色は隣の面です。",
              "Follow the shaft straight through from blue. The colors to the sides are neighbors.",
            );
          }
          render();
        },
        "swatch center-color",
      ).dataset.color = id;
    }
    return;
  }
  if (chapter === 3) {
    for (const [id, name] of [
      ["R", colors.R],
      ["B", colors.B],
      ["G", colors.G],
    ])
      action(
        name,
        async () => {
          if (id !== run.cube.center("F")) {
            wrong = t(
              "手前の真ん中は青。ここは青を集める面です。",
              "The front center is blue. Blue pieces belong here.",
            );
            render();
            return;
          }
          setBusy(true);
          wrong = "";
          const original = run.cube;
          const blue = Cube.fromKey(
            [...original.key]
              .map((v, i) => (stickerGeometry[i].face === "F" ? "B" : v))
              .join(""),
          );
          title.textContent = t("青の周りに、青。", "Blue around blue.");
          msg.textContent = t(
            "ほかの面も、真ん中と同じ色になります。",
            "The other faces follow their centers, too.",
          );
          // Reveal the other faces before filling them in, then show the back and underside.
          await animate(950, (k) => {
            yaw = 0.57 * k;
            pitch = 0.5 * k;
            paint({ before: blue, demo: true, focus: [] });
          });
          done = true;
          await animate(2450, (k) => {
            yaw = 0.57 + 2 * Math.PI * k;
            pitch = 0.5 - 1.15 * Math.sin(Math.PI * k);
            paint();
          });
          yaw = 0.57;
          celebrate();
          render();
          setBusy(false);
        },
        "",
      );
    return;
  }
  if (chapter === 2)
    action(t("次へ　色を予想する →", "Next · Predict the color"), async () => {
      setBusy(true);
      ghost = 1;
      await look(0, 0);
      await animate(580, (k) =>
        paint({
          before: run.cube,
          demo: true,
          focus: [run.cube.center("F")],
          pulse: Math.sin(Math.PI * k),
        }),
      );
      setBusy(false);
      chapter = 3;
      ghost = 1;
      render();
    });
  action(label, async () => {
    if (chapter === 2) return move(["U", "R", "F'", "L"][run.count % 4]);
    setBusy(true);
    if (chapter === 0) {
      const y = yaw;
      await animate(1550, (k) => {
        yaw = y + Math.PI * 2 * k;
        spread = k;
        paint();
      });
      chapter = 1;
    } else {
      await look(0.48, 0.48);
      await animate(1000, (k) => {
        spread = 1 - k;
        ghost = 1 - 0.69 * k;
        paint();
      });
      chapter = 2;
      for (const token of ["U", "R", "F'"]) {
        const b = beat({ token });
        b.noArrow = true;
        playSnap(b, reduced.matches ? 0 : 386);
        await animate(410, (k) => paint(b, k));
        run.move(token);
      }
      run = new Attempt(run.cube);
    }
    render();
    setBusy(false);
  });
  if (chapter === 2) {
    tool(t("一手戻す", "Undo"), () =>
      move(inverse([run.tokens.at(-1)])[0], true),
    ).disabled = !run.count;
    $("#actions").lastElementChild.className = "turn";
    $("#actions").className = "explore";
  }
}
async function victory() {
  const base = yaw;
  await animate(2650, (k, elapsed = 1) => {
    yaw = base + 2 * Math.PI * k;
    pitch = 0.48 - 0.99 * Math.sin(Math.PI * k);
    party = elapsed;
    paint();
  });
  party = 0;
  yaw = base;
  pitch = 0.48;
  paint();
}
function chooseEdge(correct) {
  if (correct) {
    chapter = 2;
    wrong = "";
    yaw = pitch = 0.48;
    playShimmer(true);
  } else
    wrong = t(
      "光っている両端は角。その間の1個を選んでみよう。",
      "The bright ends are corners. Pick the one piece between them.",
    );
  render();
}
function question() {
  if (chapter === 1) {
    $("#title").textContent = t(
      "角には3色。では、その間は？",
      "Three colors. What’s between?",
    );
    $("#message").textContent =
      wrong ||
      t(
        "手前の上段で、光る角と角の間にある1個をタップ。下のボタンでも選べます。",
        "Tap the piece between the two bright corners in the front top row, or choose below.",
      );
    t(["左端", "真ん中", "右端"], ["Left", "Middle", "Right"]).forEach(
      (label, i) => action(label, () => chooseEdge(i === 1), ""),
    );
    return;
  }
  const corner = chapter === 0;
  $("#title").textContent = corner
    ? t("角は一つに何色？", "Colors on one corner?")
    : t("光る1個に何色ある？", "How many colors?");
  $("#message").textContent =
    wrong ||
    (corner
      ? t(
          "光っている右上の1個が「角」。上・手前・右から見て、色を数えよう。",
          "The bright piece is a corner. Count its colors on the top, front and right.",
        )
      : t(
          "手前の上段を見よう。両端が「角」。その間の1個だけを「辺」と呼びます。",
          "Look at the front top row. The ends are corners. Only the piece between them is an edge.",
        ));
  const choices = t(["1色", "2色", "3色"], ["One", "Two", "Three"]);
  choices.forEach((label, i) =>
    action(
      label,
      () => {
        if (i !== (corner ? 2 : 1)) {
          wrong = corner
            ? t(
                "右上の角を見よう。上・手前・右に1色ずつあります。",
                "Look at the top front right corner. Count each face.",
              )
            : t(
                "光る1個の上と手前を見よう。色のついた面はいくつ？",
                "Look at the top and front of the bright piece. Count its stickers.",
              );
          render();
          return;
        }
        wrong = "";
        if (corner) chapter = 1;
        else done = true;
        celebrate();
        render();
        if (done && !reduced.matches) {
          const summary = beat();
          const spotlight = (pos) =>
            paint({ ...summary, focus: [run.cube.piece(pos)] });
          spotlight("UFR");
          warningTimer = setTimeout(() => {
            spotlight("UF");
            warningTimer = setTimeout(() => paint(), 900);
          }, 900);
        }
      },
      "",
    ),
  );
}
function success() {
  const title = $("#title"),
    message = $("#message");
  title.textContent =
    level < 3
      ? t("6面完成！", "All six sides!")
      : level === 3
        ? t("中心が面の色を決める。", "Centers set the colors.")
        : level === 4
          ? t("角は3色、辺は2色。", "Corners have 3, edges have 2.")
          : names[cross() ? 6 : 5] + t("、完成！", " complete!");
  message.textContent = [
    t(
      "右の4手で揃いました。次は左側でも試してみよう。",
      "One set on the right. Try its mirror on the left.",
    ),
    t(
      "左右は鏡写し。次は2組をつなぐ新しい問題です。",
      "The two sets mirror each other. Now try them together.",
    ),
    t(
      "3回揃いました！ 次はバラバラから始める8つのステップへ。",
      "Three solves! Explore eight steps from a scrambled cube.",
    ),
    t(
      "ドラッグで見回そう。どの面も真ん中と同じ色です。",
      "Drag to look around. Each face matches its center.",
    ),
    t(
      "角と辺を見比べよう。次は、2色のうち1色が白い辺を探します。",
      "Compare the corner and edge. Next, look for edges with one white sticker.",
    ),
    t(
      "学び方はクリア！ 次は別の配置でデイジーを練習します。",
      "Lesson complete! Next, practice the daisy on a new board.",
    ),
    t(
      "横の4色も一致！ 次は別の配置で白十字を練習します。",
      "All four sides match! Next, practice the cross on a new board.",
    ),
    null,
    t("同じキューブで白十字に挑戦しよう。", "Try the cross on this same cube."),
    t(
      "2つのゴールを達成しました。実物でも花びらから試してみよう。",
      "Two milestones reached. Try a daisy on your own cube.",
    ),
  ][level];
  if (free())
    message.textContent += t(" ヒント " + assists + "回", " Hints: " + assists);
  if (level === 9 || level === 6) savedCross = run.cube;
  if (level === 2) {
    $("#meter").textContent = t(
      "地図で8つのゴールを確認できます",
      "See all eight goals on the map",
    );
  }
  if (through && free()) {
    message.textContent =
      level === 8
        ? t(
            "同じ盤面で白十字を作ろう。",
            "Keep this cube and make the white cross.",
          )
        : t(
            "白十字が完成。今の盤面の続きから進みます。",
            "Cross complete. Continue from here.",
          );
    if (level === 9 && entry(run.cube) === 3) {
      message.textContent = t(
        "白十字を保存しました。実物はそのままにして、画面で次のゴールと4手を試そう。",
        "Cross saved. Leave your cube as it is while you try the next goal and four moves on screen.",
      );
      action(t("次へ　最初のスロット", "Next · First slot"), () =>
        start(11, run.cube),
      );
      tool(t("実践へ", "Practice slot"), () => fullQuest(run.cube));
      return;
    }
    action(t("次へ　", "Next · ") + milestones[entry(run.cube) - 1], () =>
      fullQuest(run.cube),
    );
    return;
  }
  const next = order[order.indexOf(level) + 1];
  action(t("次へ　", "Next · ") + names[next], () =>
    start(next, [4, 8, 9].includes(level) ? run.cube : undefined),
  );
  if (level === 8)
    tool(t("白十字の実践", "Cross practice"), () => start(9, run.cube));
  if (level === 9)
    tool(t("実践へ", "Practice slot"), () => fullQuest(run.cube));
  if (level === 9) tool(t("別の配置", "New board"), () => start(8));
  if (level === 5) tool(t("白十字へ", "Cross"), () => start(6, run.cube));
  if ([5, 6, 8, 9].includes(level))
    tool(t("横を見る", "See sides"), async () => {
      setBusy(true);
      await look(yaw + Math.PI / 2, pitch);
      setBusy(false);
    });
}
function render() {
  cancelAnimationFrame(breathingFrame);
  $("#slotSteps").hidden = true;
  tour?.abort();
  if (through && !onScreenLesson() && !late?.demo) {
    recordBoard(session, run.cube);
    for (const { rank } of session.checkpoints)
      achieved.add(rank <= 3 ? rank : rank === 4 ? 3 : rank - 1);
  }
  if (done && !through) {
    if (daisy()) achieved.add(1);
    if (cross()) achieved.add(2);
    if (isLive(slot?.kind)) achieved.add(level === 11 ? 3 : 4);
    if (slot?.kind === "yellowLive") achieved.add(5);
    if (late) achieved.add(late.n);
  }
  const toggle = $("#guideToggle");
  toggle.hidden = !through;
  toggle.textContent = t("ガイド: ", "Guide: ") + (session.free ? "OFF" : "ON");
  toggle.setAttribute("aria-pressed", String(!session.free));
  renderGrip();
  if (!busy) saveProgress();
  document.querySelectorAll(".grip-control").forEach((el) => el.remove());
  clearTimeout(warningTimer);
  delete $("#stage").dataset.warning;
  delete $("#stage").dataset.tracked;
  document.body.dataset.scene = preview
    ? "goal"
    : [3, 4].includes(level)
      ? "column"
      : done
        ? "won"
        : "work";
  clearTimeout(nudge);
  $("#finger").hidden = true;
  $("#stage").dataset.turn = "";
  $("#stage").dataset.mode = picking()
    ? "explore"
    : daisy() && selected && !preview
      ? "turn"
      : "other";
  $("#actions").replaceChildren();
  $("#tools").replaceChildren();
  $("#meter").replaceChildren();
  $("#actions").className = "";
  $("#toast").textContent =
    toast ||
    (free() && !done && !picking()
      ? t("外側をドラッグして裏を見る", "Drag outside to inspect")
      : "");
  $("#tag").classList.toggle("practice", free() && !through);
  $("#tag").textContent =
    level < 3
      ? "TRY  ·  0" + (level + 1) + " / 03"
      : level < 5
        ? "DISCOVER  ·  0" + (level - 2)
        : (free()
            ? through
              ? t("通しクエスト", "FULL QUEST")
              : t("練習モード", "PRACTICE")
            : "STEP") +
          "  ·  0" +
          (cross() ? 2 : 1) +
          " / 08";
  if (session.free) return renderSolo();
  if (late) return renderLate();
  if (preview) {
    $("#toast").textContent = preview.intro
      ? t("今回のゴール", "Your goal")
      : t("見本 · ドラッグで確認", "Goal · Drag to inspect");
    goalCard();
    return;
  }
  if (slot) return renderSlot();
  if (isTurn())
    tool(t("一手戻す", "Undo"), () =>
      move(inverse([run.tokens.at(-1)])[0], true),
    ).disabled = !run.count;
  if (done) success();
  else if (isTurn()) guided();
  else if (level === 3) discovery();
  else question();
  tool(t("やり直す", "Restart"), () => start(level, run.initial));
  paint();
  showGesture();
  const a = nextMove();
  if (a?.risk) {
    showRisk(
      a,
      riskPreview({
        before: run.cube,
        step: 0,
        token: a.token,
        risk: a.risk,
      }),
    );
  }
}
function showRisk(a, path) {
  if (path?.blocked) {
    const display = (stage) => {
      if (busy) {
        warningTimer = setTimeout(() => display(stage), 100);
        return;
      }
      $("#stage").dataset.warning = path.kind;
      paint({ ...beat(a), preview: path, showPath: true, pathStage: stage });
      if (stage < 4) warningTimer = setTimeout(() => display(stage + 1), 370);
      else
        warningTimer = setTimeout(() => {
          delete $("#stage").dataset.warning;
          paint();
        }, 1050);
    };
    display(reduced.matches ? 4 : 1);
  }
}
$("#brand").textContent = t("4手メソッド", "Four Moves");
const mapDialog = $("#questMap");
$("#map").textContent = t("地図 ☰", "Map ☰");
$("#questMapTitle").textContent = t("クエストの地図", "Quest map");
$("#questMap form button").ariaLabel = t("地図を閉じる", "Close map");
$("#continueTitle").textContent = t("今のキューブで続ける", "Keep this cube");
$("#stepsTitle").textContent = t("ステップ別に学ぶ", "Learn by step");
$("#newTitle").textContent = t(
  "新しく始める・他ページ",
  "New cube or other pages",
);
$("#drills summary").textContent = t(
  "はじめの発見・基礎練習",
  "Introductions and drills",
);

function mapProgress() {
  const { c, rank } = progressAt(journeyCube());
  if (rank === 9) return milestones[7] + " ✓";
  if (rank >= 2)
    return (
      milestones[1] +
      " ✓ · " +
      t("スロット ", "Slots ") +
      Math.min(3, slotProgress(c).count) +
      "/3" +
      (rank >= 6 ? " · " + rankName(rank) + " ✓" : "")
    );
  if (rank === 1) return milestones[0] + " ✓";
  return milestones[0] + " · " + t("花びら ", "Petals ") + petals(c) + "/4";
}

$("#map").onclick = () => {
  if (busy) return;
  for (const id of [
    "modes",
    "steps",
    "drillChoices",
    "mapTools",
    "mapLinks",
    "mapReset",
  ])
    $("#" + id).replaceChildren();
  const leave = (fn) => () => {
    mapDialog.close();
    fn();
  };
  const showMapProgress = () => {
    const progress = $("#mapProgress");
    progress.hidden = session.free && hideStatus;
    progress.textContent = mapProgress();
  };
  showMapProgress();
  for (const [id, off, label] of [
    ["continueGuided", false, t("ガイド付きで続ける", "Continue with guide")],
    [
      "continueFree",
      true,
      t("自由モード（ガイドなし）で続ける", "Continue in free mode (no guide)"),
    ],
  ]) {
    button(
      "#modes",
      label,
      leave(() => {
        if (!through || session.free !== off) switchGuide(off);
      }),
      "continue",
    ).id = id;
  }
  button(
    "#modes",
    t("展開図・持ち方を確認", "Check cube net and grip"),
    leave(showCubeCheck),
  ).setAttribute("aria-haspopup", "dialog");
  const settings = document.createElement("label");
  const status = document.createElement("input");
  status.type = "checkbox";
  status.id = "showStatus";
  status.checked = !hideStatus;
  settings.append(
    status,
    t("自由モードで達成状況を表示", "Show progress in free mode"),
  );
  $("#modes").append(settings);
  status.onchange = () => {
    hideStatus = !status.checked;
    showMapProgress();
    if (session.free) render();
    else saveProgress();
  };

  const levels = [5, 6, 11, 12, 13];
  const current =
    through && session.free
      ? progressAt(run.cube).step
      : (late?.n ?? levels.indexOf(level) + 1);
  milestones.forEach((name, k) => {
    const n = k + 1;
    const i = levels[k];
    const number = "0" + n;
    const btn = button(
      "#steps",
      "",
      leave(() => {
        if (i === 13 && slot?.kind === "challenge" && done)
          savedCross = run.cube;
        through = false;
        session = journey();
        if (i) start(i);
        else launch(n);
      }),
      current === n || (level === k + 8 && k < 2) ? "current" : "",
    );
    const badge = document.createElement("span");
    badge.className = "step-number";
    badge.textContent = number;
    btn.append(badge, " " + name);
    btn.dataset.step = n;
    if (btn.classList.contains("current"))
      btn.setAttribute("aria-current", "step");
    if (achieved.has(n)) {
      const check = document.createElement("span");
      check.className = "step-check";
      check.textContent = "✓";
      check.setAttribute("aria-hidden", "true");
      btn.append(check);
      btn.ariaLabel = number + " " + name + t(" 達成済み", " completed");
    }
  });
  $("#drills").open = false;
  for (const i of [0, 1, 2, 3, 4, 8, 9])
    button(
      "#drillChoices",
      names[i],
      leave(() => start(i)),
      i === level ? "current" : "",
    );
  button(
    "#drillChoices",
    t("実践 · 最初のスロット", "Practice · First slot"),
    leave(() => start(11, undefined, "first")),
  );

  button(
    "#mapTools",
    t("新しく混ぜて自由モード", "Shuffle for free mode"),
    leave(() => newJourney(true)),
  ).id = "newFree";
  button(
    "#mapTools",
    t("新しく混ぜて通しクエスト", "Shuffle for guided quest"),
    leave(() => newJourney(false)),
  ).id = "newGuided";
  const addLink = (parent, path, text) => {
    const a = document.createElement("a");
    a.textContent = text;
    a.href = "../" + path;
    $(parent).append(a);
  };
  addLink("#mapTools", "scan/", t("カメラでスキャン", "Scan with camera"));
  addLink("#mapLinks", "", t("体験", "Try"));
  addLink("#mapLinks", "learn/", t("アニメ", "Learn"));
  addLink("#mapLinks", "practice/", t("手順ナビ", "Practice"));
  button(
    "#mapReset",
    t("進捗リセット", "Reset progress"),
    () => {
      if (
        !window.confirm(
          t(
            "保存したクエストの進捗を消して、最初から始めますか？",
            "Clear saved quest progress and start over?",
          ),
        )
      )
        return;
      mapDialog.close();
      savedCross = yellowBoard = undefined;
      completedLessons.clear();
      achieved.clear();
      hideStatus = false;
      compared.clear();
      singleTurns = false;
      start(0);
      try {
        localStorage.removeItem(storageKey);
      } catch {}
    },
    "reset-progress",
  );
  mapDialog.showModal();
  mapDialog.scrollTop = 0;
};
function soundLabel() {
  $("#sound").textContent = t("音 ", "Sound ") + (muted() ? "OFF" : "ON");
}
$("#sound").onclick = () => {
  setMuted(!muted());
  unlock();
  soundLabel();
};
soundLabel();
const slotNames = {
  skills: t("白十字を守る、魔法の4手", "Four moves protect the cross"),
  goal: t("小さな立方体を作ろう", "Build a small cube"),
  rightPractice: t("魔法の4手・右", "Right set, step by step"),
  leftPractice: t("魔法の4手・左", "Left set, step by step"),
  insert: t("あと4手で、ひと組", "One pair in four moves"),
  pair: t("8手前からの挑戦", "Eight moves back"),
  recap: t("基本は3ステップ", "Three steps to a slot"),
  exceptions: t("角や辺が埋まっていたら？", "When pieces get stuck"),
  edge: t("中段の辺を取り出す", "Lift a middle edge"),
  mirror: t("反対側でやってみよう", "Try the other side"),
  corner: t("12手前 · 角を入れる", "12 moves back"),
  up: t("白が上を向いたら？", "White on top?"),
  extract: t("16手前 · 角を出す", "16 moves back"),
  first: t("実践 · 最初のスロット", "Practice · First slot"),
  extend: t("3つのスロット", "Three slots"),
  check: t("このステップはクリア？", "Step complete?"),
  yellowGoal: t("黄色十字", "Yellow cross"),
  liftYellow: t("中段の黄色を上へ", "Lift yellow to the top"),
  makeSpace: t("黄色をよけてから上げる", "Make room first"),
  bringYellow: t("横向きの黄色を中段へ", "Bring yellow down"),
  yellowLive: t("実践 · 黄色十字", "Practice · Yellow cross"),
  yellowDemo: t("残した場所の使い方", "The working slot"),
  challenge: t("実践 · 3つのスロット", "Practice · Three slots"),
};
function addLessonLinks() {
  const groups =
    level === 13
      ? [[t("黄色十字", "Yellow cross"), yellowLessons]]
      : level === 11
        ? [
            [t("基本", "Basics"), lessons.slice(0, 8)],
            [t("復習", "Review"), ["mirror"]],
            [t("応用", "Variations"), lessons.slice(9, -1)],
            [t("実践", "Practice"), ["first"]],
          ]
        : [
            [
              t("見分けと実践", "Check and practice"),
              ["extend", "check", "challenge"],
            ],
          ];
  for (const [label, kinds] of groups) {
    const heading = document.createElement("strong");
    heading.textContent = label;
    $("#list").append(heading);
    for (const kind of kinds) {
      const link = button(
        "#list",
        (completedLessons.has(kind) ? "✓ " : "") + slotNames[kind],
        () => {
          dialog.close();
          beginSlot(kind);
        },
        kind === slot.kind ? "current" : "",
      );
      link.dataset.lesson = kind;
    }
  }
}
function lessonMenu() {
  if (busy) return;
  $("#lessonMenuTitle").textContent = names[level];
  $("#list").replaceChildren();
  addLessonLinks();
  dialog.showModal();
  $("#list .current")?.focus();
}
const seekingCorner = () => slot.kind === "corner" || slot.foundEdge;
const insertingPair = (a) =>
  a?.rule?.startsWith("insert-pair-") && !a.setup && a.j === 0;
const sideYaw = (a) =>
  slot?.yellow || !a || rehearsing()
    ? a?.side === "left"
      ? -0.58
      : 0.58
    : slotYaw(a);
const workPitch = () => (slot.yellow ? 0.47 : slotPitch);
function isLive(kind) {
  return kind === "first" || kind === "challenge";
}
function beginSlot(
  kind,
  { index = 0, target, save = false, keep = false } = {},
) {
  if (save) savedCross = crossBoard(run.cube) ?? savedCross;
  const yellow = yellowLessons.includes(kind);
  if (yellow) {
    const source = crossBoard(level === 13 ? yellowBoard : savedCross);
    const previous = crossBoard(yellowBoard);
    yellowBoard =
      source && slotProgress(source).ready
        ? source
        : previous && slotProgress(previous).ready
          ? previous
          : freshThree();
  }
  level = yellow ? 13 : stepFour.includes(kind) ? 12 : 11;
  $("#twin0 + span").textContent = left;
  $("#twin1 + span").textContent = right;
  const panel = yellow
    ? yellowPlan(kind, yellowBoard)
    : !target &&
        (isLive(kind) || ["extend", "check", "yellowDemo"].includes(kind))
      ? slotPage(kind, savedCross, index)
      : null;
  const { initial, moves = [] } = panel ?? slotPlan(kind, savedCross, target);
  run = new Attempt(initial);
  plan = moves;
  done = panel?.phase === "won";
  slot = {
    kind,
    yellow,
    index,
    target,
    repeat: completedLessons.has(kind),
    phase:
      panel?.phase ??
      (kind === "corner"
        ? "beforePick"
        : kind === "pair"
          ? "pick"
          : kind === "mirror"
            ? "choose"
            : ["goal", "skills", "recap", "exceptions"].includes(kind)
              ? "intro"
              : "turn"),
    score: countSlots(initial),
    history: [],
  };
  toast = "";
  if (!keep) {
    yaw = ["goal", "exceptions"].includes(kind) ? -0.58 : sideYaw(plan[0]);
    pitch = panel?.phase === "select" ? 0.24 : workPitch();
  }
  if (kind === "goal") {
    yaw = -0.72;
    pitch = -0.59;
  }
  if (rehearsing()) pitch = -0.58;
  if (yellow && (done || kind === "yellowGoal")) pitch = 1.13;
  $("#stage").classList.toggle("split", isSplit());
  if (
    isLive(kind) &&
    moves.length &&
    plan[0].rule.startsWith("pair-") &&
    !plan[0].setup
  ) {
    slot.phase = "choose";
  }
  render();
  if (isSplit()) playComparison();
}
function slotBeat(b, a) {
  if (slot.kind === "goal") {
    const pair = ["LF", "DLF"];
    const base = ["D", "F", "L", "DF", "DL"];
    b.focus = (
      slot.index === 1 ? base : slot.index === 2 ? pair : [...base, ...pair]
    ).map((p) => run.cube.piece(p));
    b.separation = slot.index === 1 || slot.index === 2 ? 1 : 0;
    return b;
  }
  if (rehearsing()) {
    b.focus = crossPieces(run.initial);
    b.hand = slot.kind === "leftPractice" ? left : right;
    b.pulseGroup = done;
    b.pulse = done ? 0.55 : 0;
    return b;
  }
  if (slot.kind === "recap" && slot.example) b.before = slot.example;
  if (slot.yellow) {
    const active = a ?? (done ? null : plan[run.count]);
    b.focus = yellowFocus(b.before, active);
    if (slot.phase === "received" && !a)
      b.focus = yellowFocus(b.before, {
        ...active,
        focus: [active.focus.at(-1)],
      });
    if (a) {
      b.j = a.j;
      b.hand = a.setup ? undefined : a.side === "left" ? left : right;
      if (usesSkill()) b.noArrow = true;
    }
    return b;
  }
  b.reference = slotReferences(b.before);
  if (
    slot.kind === "check" ||
    slot.phase === "select" ||
    slot.phase === "extend"
  ) {
    b.clean = true;
    if (slot.phase === "explain" && slot.index === 2) {
      b.clean = false;
      b.focus = [run.cube.piece("FR"), run.cube.piece("DFR")];
    }
  } else if (slot.kind === "yellowDemo") {
    b.focus = [yellowExample.piece("FR")];
  } else if (done && isLive(slot.kind)) {
    b.goal = 3;
    b.built = workSlots(run.cube)
      .filter((s) => s.solved)
      .flatMap((s) => [s.edge, s.corner]);
  } else if (picking()) {
    b.focus = slot.kind === "pair" ? ["BR", "BRW"] : ["BRW"];
  } else if (slot.kind === "exceptions") {
    b.focus = ["BRW", "BR"];
  } else if (slot.phase === "choose" && !a) {
    b.focus = plan[run.count].focus;
    b.centers = [run.cube.center("F")];
    b.step = 1;
  } else {
    const current =
      a ??
      (manualSetup(plan[run.count]) ? plan[run.count] : plan[run.count - 1]) ??
      plan[0];
    b.focus = current?.focus ?? [];
    if (a) {
      if (
        insertingPair(a) ||
        (a.rule.startsWith("pair-") && !a.setup && a.j === 0)
      ) {
        b.step = 1;
        b.centers = [run.cube.center("F")];
      }
      if (usesSkill()) b.noArrow = true;
      b.j = a.j;
      b.hand = a.setup ? undefined : a.side === "left" ? left : right;
    }
  }
  const waiting = plan[run.count];
  if (
    !done &&
    waiting &&
    !slot.yellow &&
    (["pick", "beforePick", "choose", "ready", "paired", "lifted"].includes(
      slot.phase,
    ) ||
      (slot.phase === "turn" && (waiting.setup || waiting.j === 0)))
  ) {
    b.breathe = true;
    b.pulse = 0;
    b.step = 1;
    b.centers = [run.cube.center("F")];
    if (waiting.rule.startsWith("pair-")) {
      b.focus = waiting.focus;
      b.reference = b.reference.filter(
        (id) => id.length !== 2 || !b.before.locate(id).includes("U"),
      );
    } else if (waiting.rule.startsWith("extract-"))
      b.focus = [waiting.focus[0]];
  }
  return b;
}
async function pickPartner(id) {
  if (seekingCorner()) {
    if (id !== "BRW") {
      $("#toast").textContent = t(
        "白・青・赤が集まる角を探そう",
        "Find white, blue and red together",
      );
      return;
    }
  } else if (id !== "BR") {
    $("#toast").textContent = !id
      ? t("2色の辺をタップ", "Tap a two-color edge")
      : id.includes("B")
        ? t("青と、もう一色は赤です", "Blue and red together")
        : t("青を含む辺を探そう", "Find an edge with blue");
    return;
  }
  if (!seekingCorner()) {
    slot.foundEdge = true;
    render();
    return;
  }
  setBusy(true);
  slot.phase = "turn";
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  await look(slotYaw(plan[0]), slotPitch);
  setBusy(false);
  render();
}
function rewindIcon() {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 18");
  icon.setAttribute("aria-hidden", "true");
  icon.classList.add("rewind-icon");
  icon.innerHTML =
    '<path fill="currentColor" d="M12 2v14L2 9zM23 2v14L13 9z"/>';
  return icon;
}
function rewindButton(label, fn) {
  action(label, fn).prepend(rewindIcon());
}
async function rewind(kind) {
  const from = slot.example ?? run.cube;
  const { tokens, turns } = rewindTo(from, kind);
  setBusy(true);
  $("#actions").replaceChildren();
  $("#tools").replaceChildren();
  $("#title").textContent = t(
    "巻き戻し中 · " + turns + "手前へ",
    "Rewinding " + turns + " moves",
  );
  $("#message").textContent = t(
    "完成から逆再生しています。4手で1ステップ戻ります。",
    "Watch the solution in reverse. Every four moves take you back one step.",
  );
  $("#toast").textContent = t("逆再生", "Reverse");
  const counter = document.createElement("span");
  counter.textContent = "0 / " + turns;
  counter.prepend(rewindIcon());
  $("#meter").replaceChildren(counter);
  await look(slotYaw(slotPlan("insert").moves[0]), slotPitch);
  let c = from,
    n = 0;
  for (const token of tokens) {
    if (token.startsWith("y")) {
      yaw = rebaseYaw(yaw, token);
      c = c.turn(token);
      const fromYaw = yaw;
      await animate(400, (k) => {
        yaw = fromYaw + (slotYaw({ side: "right" }) - fromYaw) * k;
        paint({ before: c, focus: ["BRW", "BR"], demo: true });
      });
      continue;
    }
    const b = {
      before: c,
      focus: ["BRW", "BR"],
      reference: slotReferences(c),
      demo: true,
      token,
      noArrow: true,
    };
    counter.lastChild.textContent = ++n + " / " + turns;
    if (turns <= 12) showSteps(3 - turns / 4, 2 - Math.floor((n - 1) / 4));
    await animate(n <= turns - 4 ? 165 : 360, (k) => paint(b, k));
    c = c.turn(token);
    if (n === turns - 4) {
      await animate(850, () => {});
      $("#toast").textContent = t(
        "あと1ステップ巻き戻します",
        "Rewinding one more step",
      );
    }
  }
  setBusy(false);
  beginSlot(kind);
}
const recapCaptions = [
  t("角を入れる", "Place the corner"),
  t("ペアを作る", "Make the pair"),
  t("ペアを入れる", "Insert the pair"),
];
function showSteps(start, current, complete = false) {
  const el = $("#slotSteps");
  el.hidden = false;
  el.replaceChildren();
  recapCaptions.forEach((text, i) => {
    const tag = document.createElement("span");
    tag.textContent =
      "①②③"[i] + " " + t(text, ["Place corner", "Pair up", "Insert pair"][i]);
    if (i === start) {
      tag.dataset.start = "";
      tag.setAttribute(
        "aria-label",
        t("ここから開始 · ", "Start here · ") + text,
      );
    }
    if (i === current && !complete) tag.setAttribute("aria-current", "step");
    if (i < current || complete) tag.classList.add("past");
    el.append(tag);
  });
}
function drillSteps() {
  const start = ["corner", "pair", "insert"].indexOf(slot.kind);
  if (start < 0) return;
  showSteps(start, Math.min(2, start + Math.floor(run.count / 4)), done);
}
async function playRecap() {
  setBusy(true);
  const start =
    reduced.matches && slot.checkpoint < plan.length ? slot.checkpoint : 0;
  let c = start ? slot.example : run.cube;
  if (!start) yaw = sideYaw(plan[0]);
  pitch = slotPitch;
  let index = start / 4;
  for (const a of plan.slice(start)) {
    showSteps(0, index);
    $("#title").textContent = index + 1 + " / 3　" + recapCaptions[index];
    $("#message").textContent = t(
      "白十字から完成へ。光る角と辺を追ってみよう。",
      "From cross to slot. Follow the bright corner and edge.",
    );
    if (a.sharedFrame) {
      yaw = rebaseYaw(yaw, a.token);
      c = c.turn(a.token);
      const fromYaw = yaw;
      await animate(440, (k) => {
        yaw = fromYaw + (slotYaw(a) - fromYaw) * k;
        paint({ before: c, focus: a.focus, demo: true });
      });
      continue;
    }
    const b = {
      before: c,
      reference: slotReferences(c),
      focus: a.focus,
      token: a.token,
      demo: true,
      noArrow: true,
    };
    if (!reduced.matches) playSnap(b, 330);
    await animate(360, (k) => paint(b, k));
    c = c.turn(a.token);
    if (a.j === 3) {
      index++;
      if (reduced.matches) break;
      await animate(1000, () => {});
    }
  }
  slot.example = c;
  slot.checkpoint = index === 3 ? plan.length : index * 4;
  slot.caption = recapCaptions[index - 1];
  if (index === 3) completedLessons.add("recap");
  setBusy(false);
  render();
}
async function playComparison() {
  setBusy(true);
  const tilt = -0.78;
  const initialCross = crossBoard(savedCross) ?? run.cube;
  const focus = crossPieces(initialCross);
  const twins = ["left", "right"].map((side, i) => ({
    initial: initialCross,
    moves: trials[1 - i].map((token) => ({ token, side, focus })),
    surface: $("#twin" + i),
  }));
  for (const { surface, initial, moves } of twins)
    draw(
      surface,
      { before: initial, demo: true, focus: moves[0].focus },
      sideYaw(moves[0]),
      tilt,
    );
  await animate(750, () => {});
  for (let j = 0; j < 4; j++) {
    $("#toast").textContent = j + 1 + " / 4";
    if (!reduced.matches || j === 3)
      playSnap(
        { token: twins[1].moves[j].token, j },
        reduced.matches ? 0 : 435,
      );
    await animate(460, (k) =>
      twins.forEach(({ surface, initial, moves }, i) => {
        const { token, focus } = moves[j];
        draw(
          surface,
          {
            before: initial,
            focus,
            token,
            j,
            demo: true,
            hand: i ? right : left,
          },
          sideYaw(moves[j]),
          tilt,
          k,
        );
      }),
    );
    for (const twin of twins)
      twin.initial = twin.initial.turn(twin.moves[j].token);
  }
  for (const { surface, initial, moves } of twins)
    draw(
      surface,
      { before: initial, demo: true, focus: moves[0].focus },
      sideYaw(moves[0]),
      tilt,
    );
  completedLessons.add(slot.kind);
  playShimmer(true);
  $("#toast").textContent = t("4手でひとつの技", "Four moves, one skill");
  setBusy(false);
}
function manualSetup(a) {
  return slot?.manual && a?.setup && a.token.startsWith("U");
}
async function slotTurn(undo = false, topTurn) {
  if (busy || (undo && !slot.history.length)) return;
  const batch = undo
    ? slot.history.pop()
    : {
        size: actionLength(plan, run.count, rehearsing() || singleTurns),
        phase: slot.phase,
        yaw,
        pitch,
        single: singleTurns,
      };
  clearTimeout(warningTimer);
  if (topTurn) batch.adjustment = tryTopTurn(plan, run.count, topTurn);
  slot.help = 0;
  if (!undo) slot.history.push(batch);
  setBusy(true);
  clearTimeout(nudge);
  $("#finger").hidden = true;
  $("#toast").textContent = "";
  // The frame belongs to the action that made the pair, never a separate tap.
  if (undo && batch.sharedFrame) {
    run.undo();
    yaw = batch.yaw;
  }
  const grip = plan[run.count - (undo ? 1 : 0)].token.startsWith("y");
  if (undo && !grip) await look(batch.yaw, batch.pitch);
  for (let i = 0; i < batch.size; i++) {
    const a = plan[run.count - (undo ? 1 : 0)];
    const turn = undo ? inverse([a.token])[0] : a.token;
    const b = beat({ ...a, token: turn });
    b.noArrow = undo;
    if (batch.size === 4) {
      $("#meter").replaceChildren();
      meter(
        i,
        (undo ? "↶ " : a.side === "left" ? left + " " : right + " ") +
          (i + 1) +
          " / 4",
        a.side,
      );
      $("#toast").textContent = undo ? "↶ " + (i + 1) : String(i + 1);
    }
    const ms = undo ? 215 : b.grip ? 680 : turn.endsWith("2") ? 600 : 390;
    if (!reduced.matches || i === batch.size - 1)
      playSnap(b, reduced.matches ? 0 : ms * 0.94);
    // Combine camera compensation and physical grip on the same easing curve.
    const fromYaw = yaw,
      fromPitch = pitch;
    const toYaw = undo ? batch.yaw : sideYaw(plan[run.count + 1] ?? a);
    await animate(ms, (k) => {
      if (grip) {
        yaw = fromYaw + (toYaw - fromYaw) * k;
        pitch =
          fromPitch + ((undo ? batch.pitch : workPitch()) - fromPitch) * k;
      }
      paint(b, k);
    });

    if (undo) run.undo();
    else run.move(turn);
  }
  if (undo && batch.adjustment) {
    const { length, setup } = batch.adjustment;
    plan.splice(run.count, length, setup);
  }
  if (!undo && plan[run.count]?.sharedFrame) {
    const token = plan[run.count].token;
    batch.sharedFrame = true;
    run.move(token);
    yaw = rebaseYaw(yaw, token);
  }
  toast = batch.sharedFrame
    ? t(
        "実物も" + colors[run.cube.center("F")] + "を手前に",
        "Hold " + colors[run.cube.center("F")] + " in front on your cube",
      )
    : "";
  done = run.count === plan.length;
  slot.phase = done ? "won" : "turn";
  const prev = plan[run.count - (!undo && batch.sharedFrame ? 2 : 1)],
    next = plan[run.count];
  const lastSet = prev?.j === 3;
  if (!undo && lastSet) {
    slot.score = countSlots(run.cube);
    if (done || prev.gain || (slot.yellow && prev.lift)) celebrate();
    if (slot.kind === "bringYellow" && !prev.lift && !done && !slot.repeat)
      slot.phase = "received";
    if (!done && prev.gain) slot.phase = "gain";
    else if (
      prev.rule.startsWith("pair-") &&
      slot.kind === "pair" &&
      !slot.repeat
    )
      slot.phase = "paired";
    else if (
      !done &&
      prev.rule === "insert-corner-right" &&
      ["corner", "extract"].includes(slot.kind)
    )
      slot.phase = "ready";
    else if (!done && prev.rule === "extract-corner" && slot.kind === "extract")
      slot.phase = "lifted";
  }
  if (undo) {
    slot.phase = batch.phase;
    singleTurns = batch.single;
    slot.score = countSlots(run.history[run.count - (next.setup ? 0 : next.j)]);
  }
  if (
    !undo &&
    !grip &&
    !slot.yellow &&
    next &&
    !next.setup &&
    next.j === 0 &&
    (slot.phase === "turn" || insertingPair(next))
  ) {
    await look(sideYaw(next), slotPitch);
  }
  if (
    !undo &&
    isLive(slot.kind) &&
    slot.phase === "turn" &&
    next?.rule.startsWith("pair-") &&
    !next.setup &&
    next.j === 0
  )
    slot.phase = "choose";

  if (
    done &&
    ["insert", "pair", "mirror", "up", "extract", "corner"].includes(slot.kind)
  ) {
    await look(yaw, -0.43);
  }
  if (done && rehearsing()) {
    await animate(650, (k) =>
      paint({ ...beat(), pulse: Math.sin(k * Math.PI) * 0.95 }),
    );
  }
  if (done && slot.kind === "edge") celebrate();
  if (done && slot.yellow) await look(yaw, 1.13);
  if (done) completedLessons.add(slot.kind);
  // Repeat attempts keep the hand choice, skipping only the observation buttons and grip.
  if (!undo && !singleTurns && slot.repeat && !done) {
    if (["ready", "lifted"].includes(slot.phase)) {
      paint();
      await animate(750, () => {});
      slot.phase = "turn";
    }
    if (slot.phase === "turn" && next?.token.startsWith("y")) {
      setBusy(false);
      return slotTurn();
    }
  }
  setBusy(false);
  render();
}
function slotHint(a) {
  const { rule, token, side, setup } = a;
  const target = [...a.id].map((c) => colors[c]).join(t("・", " / "));
  if (setup) {
    if (token.startsWith("y"))
      return t(
        "キューブ全体を持ち替えます。手数には入りません。",
        "Turn the whole cube. This does not count as a move.",
      );
    return rule.startsWith("pair-")
      ? t(
          "下の角の白以外の2色は" +
            target +
            "。同じ2色の上の辺を回し、横色をセンターに合わせよう。",
          "Find the top " +
            target +
            " edge that matches the bottom corner’s two nonwhite colors. Turn the top to match its side to the center.",
        )
      : t(
          "角を、入れたい場所の真上へ。",
          "Bring the corner directly above its slot.",
        );
  }
  if (rule.startsWith("pair-"))
    return side === "right"
      ? t(
          "上の" +
            target +
            "の辺と下の角は相方。正面センターの右下に角があるので右の4手。",
          "The top " +
            target +
            " edge matches the corner below. The corner is right of the front center. Use the right set.",
        )
      : t(
          "上の" +
            target +
            "の辺と下の角は相方。正面センターの左下に角があるので左の4手。",
          "The top " +
            target +
            " edge matches the corner below. The corner is left of the front center. Use the left set.",
        );
  if (rule === "extract-edge")
    return t(
      "正面センターの左右どちらに" +
        target +
        "の辺がある？ その側の4手で上へ出そう。",
      "Find the " +
        target +
        " edge beside the front center. Use the set on that side.",
    );
  if (rule === "extract-corner")
    return t(
      "正面センターの左下と右下、どちらに角がある？ その側の4手で上へ。",
      "Find the corner below the front center. Use the set on its side.",
    );
  if (rule === "insert-corner-up")
    return t(
      "白が真上なら、右の4手を3組。角を入れたら基本②に合流します。",
      "White faces up. Repeat the right set three times to join step ②.",
    );
  if (rule.startsWith("insert-corner"))
    return t(
      "白を手前に向けた角を、" + target + "の間に入れよう。",
      "Place the white corner between " + target + ".",
    );
  if (slot.kind === "insert")
    return t(
      "赤と青が2つずつ。角と辺をいっしょに入れよう。",
      "Two reds, two blues. Move the corner and edge together.",
    );
  if (["pair", "corner"].includes(slot.kind))
    return t(
      "さっきと同じ形です！ ここからは、もうできますね。",
      "There’s the same pair! You know these four moves.",
    );
  return t(
    "白が手前に見えます。ペアをいっしょに入れよう。",
    "White faces you. Put the pair in together.",
  );
}
function addSlotUndo() {
  const last = slot.history.at(-1);
  tool(
    last?.size === 4 ? t("技を戻す", "Undo set") : t("一手戻す", "Undo"),
    () => slotTurn(true),
  ).disabled = !last;
}
async function selectTarget(target) {
  if (!target || target.solved) {
    $("#toast").textContent = target
      ? t("ここは完成しています", "Already solved")
      : t("中段の辺か、下の角をタップ", "Tap a middle edge or bottom corner");
    return;
  }
  setBusy(true);
  const current = run.cube;
  const pose = { FR: 0.65, LF: -0.65, RB: 2.35, BL: -2.35 }[target.edge];
  const from = yaw;
  const diff = Math.atan2(Math.sin(pose - from), Math.cos(pose - from)),
    old = pitch;
  const b = {
    before: current,
    demo: true,
    focus: [current.piece(target.edge), current.piece(target.corner)],
    centers: [...target.id],
    step: 1,
    reference: slotReferences(current),
  };
  await animate(500, (k) => {
    yaw = from + diff * k;
    pitch = old + (0.23 - old) * k;
    paint(b);
  });
  yaw = pose;
  await animate(420, () => {});
  beginSlot(slot.kind, { target: target.id, keep: true });
  const final = sideYaw(plan[0]);
  yaw = final + Math.atan2(Math.sin(yaw - final), Math.cos(yaw - final));
  await look(final, slotPitch);
  setBusy(false);
}
function reviewAnswer(correct) {
  slot.phase = "explain";
  toast = correct
    ? t("正解！", "Exactly!")
    : t("色を見比べよう", "Compare the colors");
  yaw = 0.62;
  pitch = 0.22;
  render();
}
async function playYellowDemo() {
  setBusy(true);
  let c = yellowExample;
  const startYaw = yaw,
    startPitch = pitch;
  const focus = [c.piece("FR")];
  const frame = { before: c, focus, demo: true, reference: slotReferences(c) };
  await animate(500, (k) => {
    yaw = startYaw + (0.58 - startYaw) * k;
    pitch = startPitch + (0.37 - startPitch) * k;
    paint(frame);
  });
  for (const [j, token] of IS.entries()) {
    $("#meter").textContent = t("右の4手　", "Right set ") + (j + 1) + " / 4";
    const b = { ...frame, before: c, token, j, hand: right };
    if (!reduced.matches || j === 3) playSnap(b, reduced.matches ? 0 : 420);
    await animate(450, (k) => paint(b, k));
    c = c.turn(token);
  }
  run = new Attempt(c);
  slot.phase = "shown";
  await look(0.45, 1.1);
  setBusy(false);
  render();
}

function renderYellow({ slot, a, title, message, meterEl, again, resume }) {
  const { kind, phase } = slot;
  const live = kind === "yellowLive";
  const nextYellow = () =>
    beginSlot(yellowLessons[yellowLessons.indexOf(kind) + 1]);
  const jump = () => beginSlot("yellowLive");
  if (kind === "yellowGoal") {
    document.body.dataset.scene = "goal";
    title.textContent = t("黄色い辺を4つ上へ", "Four yellow edges on top");
    meterEl.textContent = t("ゴールの見本", "Goal preview");
    message.textContent = t(
      "黄色センターの周りに十字を作ります。角と横の色は、まだ気にしなくて大丈夫。",
      "Make a cross around the yellow center. Ignore corners and side colors for now.",
    );
    action(t("あと4手から始める", "Start four moves away"), nextYellow);
    tool(t("実践へ", "Go to practice"), jump);
  } else if (done) {
    title.textContent = t("黄色十字、完成！", "Yellow cross complete!");
    meterEl.textContent = live
      ? t("STEP 05 達成", "STEP 05 complete")
      : t("練習　", "Practice ") + yellowLessons.indexOf(kind) + " / 3";
    message.textContent = live
      ? plan.length
        ? t(
            "白十字と3組も無事です。次は黄色い辺の横の色をそろえます。",
            "Your white cross and three pairs are safe. Next, match the side colors.",
          )
        : t(
            "すでに黄色十字ができています。そのまま進めます。",
            "Your yellow cross was already complete. You can move on.",
          )
      : [
          null,
          t(
            "中段の黄色を上げられました。次は上にある黄色を守ります。",
            "Yellow is up. Next, protect the yellow edges already there.",
          ),
          t(
            "先に上を空ければ、黄色を減らさずに増やせます。",
            "Making room keeps the yellow edges you already have.",
          ),
          t(
            "中段に呼んで、上に戻す。自分の盤面でも試そう。",
            "Bring it down, then lift it up. Try it on your cube.",
          ),
        ][yellowLessons.indexOf(kind)];
    if (live) {
      action(t("次へ　辺の位置合わせ", "Next · Align edges"), () =>
        launch(6, run.cube),
      );
      tool(t("別の盤面", "New cube"), () => {
        yellowBoard = freshThree(yellowBoard);
        jump();
      });
    } else
      action(
        kind === "bringYellow" && !compared.has("feed")
          ? t("黄色の呼び方を見比べる", "Compare how to bring yellow down")
          : kind === "liftYellow" && !compared.has("lift")
            ? t("黄色の上げ方を見比べる", "Compare yellow lifts")
            : t("次へ　", "Next · ") +
              slotNames[yellowLessons[yellowLessons.indexOf(kind) + 1]],
        kind === "liftYellow"
          ? () => compareThen("lift", nextYellow)
          : kind === "bringYellow"
            ? () => compareThen("feed", nextYellow)
            : nextYellow,
      );
    if (slot.history.length) addSlotUndo();
    if (plan.length) tool(t("もう一度", "Retry"), again);
  } else if (phase === "received") {
    title.textContent = t("中段に黄色が来ました", "Yellow is in the middle");
    meterEl.textContent =
      t("上の黄色　", "Yellow on top · ") + plan[run.count].count + " / 4";
    message.textContent = t(
      "上の黄色の数はまだ同じ。今度はこの黄色を上に運ぼう。",
      "The count is unchanged. Now lift that yellow sticker to the top.",
    );
    action(t("上に運ぶ", "Lift it up"), resume);
    addSlotUndo();
  } else {
    slotControls(a ?? plan[run.count], title, message, meterEl);
    addSlotUndo();
    if (!plan[run.count].setup) skillToggle();
    tool(t("もう一度", "Restart"), again);
  }
}

function showBlock(next) {
  const cards = [
    [
      t("小さな立方体を作ろう", "Build a small cube"),
      t(
        "左・手前・下に、それぞれ同じ色の正方形が見えます。この2×2×2の小さな立方体がゴールです。",
        "Find a solid square of color on the left, front and bottom. Your goal is this small 2×2×2 cube.",
      ),
      t("中を見てみる", "Take it apart"),
    ],
    [
      t("土台はもうできている", "You have the base"),
      t(
        "白十字でそろえた白い辺とセンター。明るい部分はもうそろっています。",
        "The bright pieces are already in place. You matched these white edges to their centers in the cross.",
      ),
      t("足りないのは？", "What’s missing?"),
    ],
    [
      t("角と辺で、ひと組", "One corner, one edge"),
      t(
        "取り出した2個を見よう。横の2色が同じ角と辺をくっつけて「ペア」にします。",
        "Look at the two loose pieces. Join the corner and edge with matching side colors to make a pair.",
      ),
      t("ペアを戻す", "Put the pair back"),
    ],
    [
      t("ここがスロット", "This is the slot"),
      t(
        "白十字の2つの辺の間が「スロット」。ここにペアを入れると、小さな立方体が完成！",
        "The space between two white cross edges is a slot. Insert the pair to complete the little cube.",
      ),
      t("白十字を守る4手へ", "Protect the cross"),
    ],
  ];
  const [heading, copy, label] = cards[slot.index];
  $("#title").textContent = heading;
  $("#message").textContent = copy;
  meter(slot.index + 1, slot.index + 1 + " / 4");
  async function jump(index) {
    setBusy(true);
    const before = beat().separation;
    slot.index = index;
    const b = beat();
    if (b.separation !== before)
      await animate(850, (k) =>
        paint({ ...b, separation: before + (b.separation - before) * k }),
      );
    setBusy(false);
    render();
  }
  action(label, slot.index === 3 ? next : () => jump(slot.index + 1));
  tool(t("戻る", "Back"), () => jump(slot.index - 1)).disabled = !slot.index;
  tool(t("自分の白十字へ", "My cross"), () => beginSlot("first"));
  paint();
}
function renderSlot() {
  const { kind, phase } = slot,
    a = nextMove();
  const title = $("#title"),
    message = $("#message"),
    meterEl = $("#meter");
  document.body.dataset.scene = isSplit()
    ? "column"
    : kind === "goal"
      ? "goal"
      : done || phase === "gain"
        ? "won"
        : "work";
  $("#tag").replaceChildren();
  const menu = button(
    "#tag",
    (level === 13
      ? "STEP 05 / 08"
      : level === 12
        ? "STEP 04 / 08"
        : "STEP 03 / 08") +
      "　·　" +
      t("練習一覧 ▾", "Lessons ▾"),
    lessonMenu,
  );
  menu.setAttribute("aria-haspopup", "dialog");
  const topic =
    done && handGuide.rules[kind]
      ? kind
      : (ruleFor(plan[run.count] ?? plan.at(-1)) ??
        (slot.yellow || kind === "yellowDemo" ? "lift" : "pair"));
  button(
    "#tag",
    t("4手の使い分け", "Which set?"),
    () => handGuide.open(topic),
    "hand-help",
  ).setAttribute("aria-haspopup", "dialog");
  if (through && onScreenLesson())
    $("#toast").textContent = t(
      "見本 · 実物はそのまま",
      "Demo · Leave your cube as it is",
    );
  title.textContent = slotNames[kind];
  drillSteps();
  const next = () => beginSlot(lessons[lessons.indexOf(kind) + 1]);
  const resume = () => {
    slot.phase = "turn";
    render();
  };
  const again = () => beginSlot(kind, { target: slot.target });
  if (slot.yellow) {
    renderYellow({ slot, a, title, message, meterEl, again, resume });
    paint();
    showGesture();
    if (a?.setup && a.token.startsWith("U"))
      showRisk(
        a,
        riskPreview(
          { before: run.cube, step: 3, token: a.token },
          { hand: a.side === "right" ? t("右", "Right") : t("左", "Left") },
        ),
      );
    return;
  }
  if (through && done && isLive(kind)) {
    const count = countSlots(run.cube);
    const next = count < 3 ? 4 : 5;
    title.textContent = t(count + "か所、完成！", count + " slots complete!");
    meterEl.textContent = t("白十字もそのまま", "White cross protected");
    message.textContent =
      count < 3
        ? t(
            "同じ技で、あと" + (3 - count) + "組そろえよう。",
            "Use the same skills for " + (3 - count) + " more.",
          )
        : t(
            "次は黄色い辺を上に集めます。",
            "Next, bring the yellow edges to the top.",
          );
    action(t("次へ　", "Next · ") + milestones[next - 1], () => {
      savedCross = run.cube;
      if (next === 5) yellowBoard = run.cube;
      beginSlot(next === 4 ? "challenge" : "yellowLive", { keep: true });
    });
    if (slot.history.length) addSlotUndo();
    paint();
    return;
  }
  if (
    renderSlotPanel({
      slot,
      cube: run.cube,
      t,
      colors,
      title,
      message,
      meter: meterEl,
      action,
      tool,
      enter: beginSlot,
      pick: selectTarget,
      repeat: () => {
        savedCross = nextCross(run.cube);
        beginSlot("first");
      },
      review: reviewAnswer,
      playDemo: playYellowDemo,
      undo: () => {
        if (slot.history.length) addSlotUndo();
      },
    })
  ) {
    if (kind === "check" || kind === "yellowDemo")
      document.body.dataset.scene = "column";
    paint();
    return;
  }
  if (kind === "goal") return showBlock(next);
  if (rehearsing()) {
    const rightSide = kind === "rightPractice";
    meter(
      run.count,
      (rightSide ? right : left) + " " + run.count + " / 4",
      rightSide ? "right" : "left",
    );
    message.textContent = [
      rightSide
        ? t(
            "下の白十字に注目。上段から、1手ずつ試そう。",
            "Watch the white cross below. Start with the top layer.",
          )
        : t(
            "左でも白十字は戻るかな？ 上段から試そう。",
            "Will the cross come back on the left too? Start with the top.",
          ),
      t(
        "次は端の列。白い辺がどう動くか見てみよう。",
        "Turn the outer column. Watch what happens to the white edge.",
      ),
      t(
        "白十字が崩れた！ このまま上段を戻そう。",
        "The cross broke apart! Turn the top back.",
      ),
      t("最後に、端の列を戻そう。", "Finally, turn the side column back."),
      t(
        "白十字が戻った！ 4手を最後までやれば、何度使っても元通り。",
        "The cross is back! Finish all four moves and it comes back every time.",
      ),
    ][run.count];
    if (done) {
      title.textContent = t("白十字が戻った！", "The cross is back!");
      action(
        rightSide
          ? t("左でも試す", "Try the left set")
          : t("左右を見比べる", "Compare the sets"),
        next,
      );
    } else action(labels[a.token], () => slotTurn(), "turn");
    addSlotUndo();
    tool(t("もう一度", "Restart"), again);
    paint();
    showGesture();
    return;
  }
  if (kind === "skills") {
    meterEl.textContent = t("下の白十字に注目", "Watch the white cross below");
    message.textContent = t(
      "ここからはひと押しで4手。まずは、白十字からひと組が入るまでを見よう。",
      "One tap now plays four moves. First, see how a white cross becomes a completed slot.",
    );
    action(t("基本の3ステップを見る", "See the three steps"), next);
    tool(t("もう一度見る", "Replay"), playComparison);
    return;
  }
  if (kind === "recap" || kind === "exceptions") {
    document.body.dataset.scene = "column";
    if (kind === "recap") {
      const complete = slot.checkpoint === plan.length;
      const step = Math.max(
        0,
        Math.min(2, Math.ceil((slot.checkpoint || 0) / 4) - 1),
      );
      showSteps(0, step, complete);
      if (!complete) {
        title.textContent = slot.caption || slotNames.recap;
        message.textContent = t(
          "白十字からひと組を入れる基本はこの3つ。まずは順番に見てみよう。",
          "Three steps take you from a white cross to a slot. Watch them in order.",
        );
        action(
          slot.checkpoint
            ? t("次の動き", "Next step")
            : t("見本を再生", "Play example"),
          playRecap,
        );
      } else {
        title.textContent = t("ひと組、完成！", "One slot complete!");
        message.textContent = through
          ? t(
              "保存した白十字に戻ります。ここからは実物でも一緒に試そう。",
              "Return to your saved cross. Now follow along on your cube.",
            )
          : t(
              "完成から1ステップ（4手）ずつ巻き戻して練習します。まずは③の最後の4手から。",
              "Practice by rewinding one step (four moves) at a time. Start with step ③, the last four moves.",
            );
        const proceed = through ? action : rewindButton;
        proceed(
          through
            ? t("自分の白十字に戻る", "Return to my cross")
            : t("4手巻き戻して練習", "Rewind four moves"),
          () => {
            if (through) return beginSlot("first");
            singleTurns = false;
            rewind("insert");
          },
        );
        tool(t("もう一度見る", "Replay"), playRecap);
      }
      const c = slot.example ?? run.cube;
      paint({
        before: c,
        reference: slotReferences(c),
        focus: ["BR", "BRW"],
        demo: true,
      });
    } else {
      message.textContent = t(
        "別の場所に隠れた下段の角や中段の辺は、いつもの4手で上段へ。基本の3ステップに合流する準備です。",
        "Use four moves to free a trapped bottom corner or middle edge. Then rejoin the three steps.",
      );
      rewindButton(t("16手前に巻き戻す", "Rewind 16 moves"), () => {
        completedLessons.add(kind);
        rewind("extract");
      });
      tool(t("実践へ", "Practice"), () => beginSlot("first"));
      paint();
    }
    return;
  }
  if (done) {
    const titles = {
      insert: t("ひと組、入りました！", "One pair in!"),
      pair: t("自分でペアを作れた！", "You made the pair!"),
      mirror: t("左右どちらでもできた！", "Both sides mastered!"),
      corner: t("技を3回、つなげた！", "Three sets together!"),
      edge: t("基本②に合流！", "Ready for step ②!"),
      up: t("3回で、白が下に！", "Three sets, white below!"),
      extract: t("技を4回、つなげた！", "Four sets together!"),
    };
    title.textContent = titles[kind];
    message.textContent = {
      insert: t(
        "この2個が入る場所が「スロット」。ところで、どうやってペアになったのでしょう？",
        "These two fit in a slot. How did they become a pair?",
      ),
      pair: t(
        "右でペアを作り、左で入れました。",
        "Right to pair, left to insert.",
      ),
      corner: t(
        "3ステップを自分でつなげました。反対側では、どちらの4手を使うかな？",
        "You did all three steps! Which set will you use on the other side?",
      ),
      edge: t(
        "上の辺とセンターが同じ色。これで②ペアを作るときの形です。",
        "The edge matches the center. You’re back at step ②, ready to make the pair.",
      ),
      extract: t(
        "同じ完成まで、自分で技を選べました。次は別の練習で、白が上の角を見てみよう。",
        "You reached the same finish. Next, try a corner with white on top.",
      ),
      up: t(
        "角が入り、基本②に合流！ 次は中段に隠れた辺を取り出そう。",
        "The corner is in, ready for step ②. Next, free a middle edge.",
      ),
      mirror: t(
        "左右の基本はこれで完成。次は応用です。",
        "Both sides complete. Try some variations.",
      ),
    }[kind];
    if (["insert", "pair"].includes(kind)) {
      const target = lessons[lessons.indexOf(kind) + 1];
      const n = setsLeft(slotPlan(target).moves) * 4;
      rewindButton(t(n + "手前に巻き戻す", "Rewind " + n + " moves"), () =>
        rewind(target),
      );
    } else
      action(
        t("次へ　", "Next · ") + slotNames[lessons[lessons.indexOf(kind) + 1]],
        next,
      );
  } else if (phase === "beforePick") {
    title.textContent = t("12手前に戻りました", "Twelve moves back");
    message.textContent = t(
      "今度は、角を下に入れるところから。",
      "This time, start by placing the corner below.",
    );
    action(t("角を探す", "Find the corner"), () => {
      slot.phase = "pick";
      render();
    });
    paint();
    return;
  } else if (phase === "pick") {
    const corner = seekingCorner(),
      target = corner ? "BRW" : "BR";
    if (corner) {
      title.textContent = slot.foundEdge
        ? t("この辺とペアになる角は？", "Which corner matches?")
        : t("角を探そう", "Find the corner");
      message.textContent = t(
        "青と赤の間に入るのは、白・青・赤の角。見つけてタップしよう。",
        "Find the white, blue and red corner that belongs between blue and red.",
      );
      meterEl.textContent = slot.foundEdge
        ? t("辺を発見 · 次は角", "Edge found · Now the corner")
        : t("あと3回 · ドラッグで見回す", "3 sets · Drag to explore");
    } else {
      title.textContent = t("青と赤の辺を探そう", "Find the blue and red edge");
      message.textContent = t(
        "下の角の白以外の2色は青と赤。上段で同じ青と赤の辺をタップ。",
        "The bottom corner has blue and red beside white. Tap the matching blue and red edge on top.",
      );
      meterEl.textContent = t(
        "あと2回 · ドラッグで見回す",
        "2 sets · Drag to explore",
      );
    }
    action(
      t("場所を見る", corner ? "Show the corner" : "Show the edge"),
      async () => {
        setBusy(true);
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        await look(slotYaw(plan[0]), slotPitch);
        paint({
          before: run.cube,
          demo: true,
          focus: [target],
          breathe: true,
        });
        setBusy(false);
      },
    );
    tool(t("一緒に進む", "Guide me"), () => pickPartner(target));
  } else if (phase === "ready") {
    title.textContent = t("8手前と同じ形！", "Back to the eight-move start");
    message.textContent = t(
      "角が入りました。下の角と同じ青・赤の辺を上に見つけ、ペアを作ろう。",
      "The corner is in. Find the blue and red edge on top that matches it.",
    );
    action(t("ペアを作ろう", "Make the pair"), resume);
  } else if (phase === "choose" && singleTurns) {
    $("#actions").className = "sides";
    title.textContent = t("どちらの角を呼ぶ？", "Which corner comes up?");
    const current = plan[run.count],
      pairColors = [...current.id].map((c) => colors[c]).join(t("・", " and "));
    message.textContent = t(
      "白・" + pairColors + "の角は、正面のセンターから見てどちら側？",
      "The edge matches the center. Which corner has white, " +
        pairColors +
        "?",
    );
    for (const [s, label] of [
      ["left", t("左下", "Lower left")],
      ["right", t("右下", "Lower right")],
    ])
      action(
        label,
        () => {
          if (current.side === s) resume();
          else {
            $("#toast").textContent = t(
              "明るい角の位置を見てみよう",
              "Look at the highlighted corner",
            );
            compareMistake(current);
          }
        },
        "turn",
      );
  } else if (phase !== "turn" && phase !== "choose") {
    const paired = phase === "paired",
      gain = phase === "gain";
    if (paired) meterEl.textContent = t("ペアを確認", "Check the pair");
    title.textContent = gain
      ? t(slot.score + "か所、完成！", slot.score + " / 3 complete")
      : paired
        ? t("何が変わった？", "What changed?")
        : t("角が上に出ました", "The corner is up");
    message.textContent = gain
      ? t(
          "白十字と、揃えたペアを確認しよう。",
          "Check the white cross and your pairs.",
        )
      : paired
        ? t(
            "上の段を見てみよう。同じ色が2つずつ並んでいます。",
            "Look on top. Two matching colors sit side by side.",
          )
        : t(
            "角が上に出たので、ここからは基本の①〜③と同じ。まずは角を入れよう。",
            "The corner is up! Follow steps ①–③ from here. Start by placing the corner.",
          );
    action(
      gain
        ? t("次のペアへ", "Next pair")
        : paired
          ? t("ペアを入れよう", "Insert the pair")
          : t("角を入れよう", "Place the corner"),
      resume,
      paired ? "primary pair-confirm" : "primary",
    );
  } else {
    slotControls(a ?? plan[run.count], title, message, meterEl);
  }
  if (phase !== "pick") {
    addSlotUndo();
    const current = plan[run.count];
    if (current && !current.setup && ["turn", "choose"].includes(phase))
      skillToggle();
    tool(t("もう一度", "Restart"), again);
  }
  paint();
  showGesture();
}

function compareMistake(a) {
  const key = ruleFor(a);
  if (!key) return;
  const cue = comparisonCue(key, run.cube, a.side);
  const help = $("#tag .hand-help");
  help.classList.add("suggested");
  help.textContent = t("左右を比較", "Compare");
  help.onclick = () => handGuide.open(key, undefined, true);
  const frame = {
    before: run.cube,
    demo: true,
    focus: [cue.piece, cue.center],
  };
  paint(frame);
  if (reduced.matches) return;
  setBusy(true);
  animate(540, (k) =>
    paint({ ...frame, pulse: Math.sin(Math.PI * k), pulseGroup: true }),
  ).finally(() => setBusy(false));
}
function skillToggle() {
  tool(
    singleTurns ? t("4手まとめて", "One tap") : t("一手ずつ", "Step through"),
    () => {
      singleTurns = !singleTurns;
      render();
    },
  ).dataset.mode = "toggle";
}
function slotControls(a, title, message, meterEl) {
  const { kind } = slot;
  const remaining = setsLeft(plan, run.count);
  const inserting =
    a.rule.startsWith("insert-pair-") &&
    kind !== "insert" &&
    (kind !== "pair" || slot.repeat);
  const key = ruleFor(a);
  const rule = handGuide.rules[key];
  const choosing =
    (slot.yellow && (kind !== "liftYellow" || slot.repeat)) ||
    slot.repeat ||
    inserting ||
    ["extract", "edge", "mirror", "first", "challenge"].includes(kind);
  if (slot.yellow) {
    title.textContent = a.setup
      ? a.token.startsWith("y")
        ? t("作業場所を手前へ", "Bring the slot forward")
        : t("上の黄色を守ろう", "Protect the top")
      : a.lift
        ? t("中段の黄色を上へ", "Lift yellow to the top")
        : t("横向きの黄色を中段へ", "Bring yellow down");
    message.textContent = yellowHint(t, a, colors, run.cube);
    if ((a.lift || a.setup) && !run.count && countSlots(run.cube) === 4) {
      const pair = [...a.id].map((x) => colors[x]).join(t("と", " and "));
      message.textContent = t(
        "4組完成済み。" + pair + "の間だけを使い、残りの3組を守ります。",
        "All four fit. Use the slot between " +
          pair +
          " and keep the other three intact.",
      );
    }
  } else if (isLive(kind)) {
    const pair = [...slot.target].map((c) => colors[c]).join(t("・", " / "));
    title.textContent =
      kind === "first"
        ? pair + t("のスロット", " slot")
        : pair + t("　残り", " · ") + (3 - slot.score) + t("か所", " to go");
  } else if (!["up", "edge"].includes(kind))
    title.textContent = t(
      "あと" + remaining + "回で、ひと組",
      remaining + (remaining === 1 ? " set left" : " sets left"),
    );
  if (kind === "edge" && a.setup)
    title.textContent = t("辺が上に出ました！", "Edge lifted!");
  if (!slot.yellow) message.textContent = slotHint(a);
  const progress = slot.yellow
    ? t("上の黄色　", "Yellow on top · ") + a.count + " / 4"
    : null;
  if (
    a.setup &&
    a.token.startsWith("U") &&
    (isLive(kind) || kind === "yellowLive")
  ) {
    button(
      "#meter",
      slot.manual
        ? t("ガイドを戻す", "Guide on")
        : t("自分で回す", "Try on my own"),
      () => {
        slot.manual = !slot.manual;
        slot.help = 0;
        render();
      },
    ).dataset.mode = "setup";
    if (slot.manual) {
      message.textContent =
        slot.help === 2
          ? labels[a.token === "U2" ? "U" : a.token]
          : slot.help === 1
            ? slot.yellow
              ? yellowHint(t, a, colors, run.cube)
              : slotHint(a)
            : slot.yellow
              ? t(
                  "上の黄色を守ろう。光る辺を作業場所の上へ。",
                  "Protect yellow on top. Move the bright edge above the slot.",
                )
              : t(
                  "光る部品を見て、上段の位置を合わせよう。",
                  "Use the bright pieces to line up the top.",
                );
      for (const token of ["U", "U'"])
        action(
          labels[token],
          () => slotTurn(false, token),
          "turn",
        ).dataset.top = token;
      action(
        t("ヒント", "Hint"),
        () => {
          slot.help = Math.min(2, (slot.help ?? 0) + 1);
          render();
        },
        "turn",
      ).dataset.help = "setup";
      return;
    }
  } else if (a.setup) {
    meterEl.textContent =
      progress ??
      (a.token.startsWith("y")
        ? t("持ち替え", "Regrip")
        : t("位置を合わせる", "Line up"));
  }
  if (a.setup) {
    action(labels[a.token], () => move(a.token), "turn");
    return;
  }
  if (singleTurns || a.j) {
    meter(
      a.j,
      (a.side === "left" ? left : right) +
        (a.sets > 1 ? "　" + a.set + " / " + a.sets : ""),
      a.side,
    );
    const label = singleTurns
      ? labels[a.token]
      : t("残りの手をまとめる", "Finish this set");
    action(label, () => move(a.token), "turn");
    return;
  }
  meterEl.textContent =
    a.sets > 1
      ? (a.side === "left"
          ? t("左の4手　", "Left set ")
          : t("右の4手　", "Right set ")) +
        a.set +
        " / " +
        a.sets
      : choosing
        ? t("使う技を選ぼう", "Choose a skill")
        : t("光っている技をタップ", "Tap the highlighted skill");
  if (progress) meterEl.textContent = progress;
  const front = colors[run.cube.center("F")];
  const target = [...a.id].map((c) => colors[c]).join(t("・", " / "));
  const practice = isLive(kind) || kind === "yellowLive" || slot.repeat;
  const cue = {
    pair: t(
      "上の" +
        target +
        "の辺と組む下の角は、" +
        front +
        "のセンターの左下？ 右下？",
      "Find the bottom corner matching the top " +
        target +
        " edge. Is it left or right of the " +
        front +
        " center?",
    ),
    corner: t(
      "白を手前に。" + front + "のセンターから見て、白は左上？ 右上？",
      "Is white above and to the left or right of the " + front + " center?",
    ),
    insert: t(
      "ペアができました。" + front + "のセンターから見て、白は左上？ 右上？",
      "Pair made. Is white above and to the left or right of the " +
        front +
        " center?",
    ),
    extract: t(
      target + "の白い角は正面センターの左下？ 右下？ その側の4手を選ぼう。",
      "Is the white " +
        target +
        " corner below left or right of the front center? Choose that side.",
    ),
    edge: t(
      target + "の辺は正面センターの左？ 右？ その側の4手で取り出そう。",
      "Is the " +
        target +
        " edge left or right of the front center? Use the set on that side.",
    ),
    lift: t(
      front + "のセンターから見て、中段の黄色は左右どちら？",
      "Which side of the " + front + " center shows yellow in the middle row?",
    ),
    up: t(
      "白が真上。角を入れる側の4手を変えずに3回。",
      "White is on top. Use the slot’s side three times.",
    ),
  }[key];
  if (key === "lift" && !choosing)
    message.textContent = t(
      "左の4手で、中段の黄色を上げてみよう。",
      "Try the left set to lift yellow to the top.",
    );
  else if (choosing && rule && !(slot.yellow && key === "feed")) {
    if (practice && !["up", "pair", "edge", "extract"].includes(key)) {
      const piece =
        key === "feed" || key === "extract" || key === "edge" || key === "pair"
          ? target + " · "
          : "";
      message.textContent =
        piece +
        t(
          rule.name + "。" + front + "のセンターを見て、どちらの4手？",
          rule.name + ". Look at the " + front + " center. Which set?",
        );
    } else message.textContent = cue;
  }
  if (slot.yellow && key !== "feed" && !run.count && countSlots(run.cube) === 4)
    message.textContent = t(
      "4組そろっています。" + target + "の間を使うなら、どちらの4手？",
      "All four fit. Which set uses the " + target + " slot?",
    );
  if (key === "up" && a.set > 1)
    message.textContent = t(
      "持ち替えず、同じ側でもう一度。",
      "Keep your grip and repeat the same set.",
    );
  $("#actions").className = "sides";
  for (const side of ["left", "right"]) {
    const button = action(
      side === "left" ? t("左の4手", "Left set") : t("右の4手", "Right set"),
      () => {
        if (side !== a.side) {
          if (rule) message.textContent = rule.what;
          compareMistake(a);
          $("#toast").textContent =
            a.side === "left"
              ? t("左の技を試そう", "Try the left set")
              : t("右の技を試そう", "Try the right set");
          return;
        }
        slotTurn();
      },
      "turn skill",
    );
    button.dataset.side = side;
    button.disabled = !choosing && side !== a.side;
  }
}

let late,
  through = false;
const endColors = { ...colors, W: t("白", "white"), Y: t("黄", "yellow") };
const endNames = milestones.slice(5);
const alignmentPitch = 0.73;
function launch(n, c = example(n), practice = false) {
  saving = true;
  level = n + 8;
  slot = preview = selected = null;
  done = false;
  toast = "";
  plan = [];
  $("#stage").classList.remove("split");
  late = { n, c, practice, cards: endgame(c, n), index: 0, intro: true };
  run = new Attempt(c);
  yaw = 0.48;
  pitch = n === 6 ? alignmentPitch : 0.47;
  render();
}
function lateBeat() {
  const a = late.cards[late.index];
  const b = { before: run.cube, demo: true, focus: [] };
  if ((done && late.n !== 6) || late.demo) return b;
  if (late.n === 6) {
    if (late.intro) b.before = late.cards.at(-1)?.after ?? late.c;
    b.goal = 5;
    b.checkMatches = true;
    b.overhead = Math.max(0, Math.min(1, (pitch - 0.48) / 1.06));
    if (!late.intro && a?.kind === "park")
      b.follow = a.focus.map((id) => id.replace("Y", ""));
  } else if (late.n === 7) {
    if (!late.intro && a?.tracked) {
      b.focus = a.tracked;
      b.pulseGroup = true;
      b.pulse = 0.88;
      b.fullLight = true;
    }
  } else if (!late.intro && a) {
    b.focus = a.focus ?? [];
    b.reference = [..."UDFRBL"].map((f) => run.cube.center(f));
    const positions =
      a.kind === "find" ? [] : ["DF", "DR", "DL", "DB", "DFR", "UFR"];
    b.reference.push(...positions.map((p) => run.cube.piece(p)));
  }
  return b;
}
// A learner may pause or switch to one-tap midway through a set.
function rightSetButton(cycle, onComplete) {
  const cursor = late.cursor ?? 0;
  const label = singleTurns
    ? cursor + 1 + "/4 · " + labels[IS[cursor]]
    : cursor
      ? t("残りの手をまとめる", "Finish this set")
      : t("右の4手", "Right set");
  skillToggle();
  return action(label, async () => {
    setBusy(true);
    const tokens = IS.slice(cursor, singleTurns ? cursor + 1 : IS.length);
    await latePlay({ tokens, cycle, sets: 1, cursor });
    late.cursor = (cursor + tokens.length) % IS.length;
    if (!late.cursor) await onComplete();
    if (busy) {
      setBusy(false);
      render();
    }
  });
}
function swapMeter(beat, turn) {
  const meter = $("#meter");
  meter.replaceChildren();
  const steps = [
    t("右の4手", "Right set"),
    t("上段 ←", "Top ←"),
    t("右の4手", "Right set"),
  ];
  steps.forEach((label, i) => {
    const part = document.createElement("span");
    part.className = "swap-beat";
    part.textContent = i + 1 + " " + label;
    if (beat === i) {
      part.setAttribute("aria-current", "step");
      if (i !== 1) part.append(" " + (turn + 1) + "/4");
    }
    meter.append(part);
  });
}
async function latePlay(a) {
  const swap = a.kind === "swap";
  for (let i = 0; i < a.tokens.length; i++) {
    const token = a.tokens[i],
      j = swap && i >= 5 ? i - 5 : ((a.cursor ?? 0) + i) % 4;
    const b = {
      ...lateBeat(),
      token,
      j,
      grip: /^[xyz]/.test(token),
      hand: a.sets || (swap && i !== 4) ? right : undefined,
    };
    if (late.cards[late.index]?.kind === "swap") {
      swapMeter(swap ? (i < 4 ? 0 : i === 4 ? 1 : 2) : late.beat, j);
    } else if (a.sets)
      $("#meter").textContent =
        t("右の4手　", "Right set ") +
        (1 + Math.floor(i / 4)) +
        " / " +
        a.sets +
        "  ·  " +
        (j + 1) +
        " / 4";
    const ms = b.grip ? 670 : token.endsWith("2") ? 580 : i < 4 ? 350 : 260;
    playSnap(b, reduced.matches ? 0 : ms * 0.93);
    await animate(ms, (k) => paint(b, k));
    run.move(token);
    if (late.n !== 6 && a.sets && j === 3) {
      const mod = (a.cycle + Math.floor(i / 4) + 1) % 6;
      $("#toast").textContent = mod
        ? mod + "/6 · " + t("崩れてもそのまま", "Keep your grip")
        : t("6/6 · 一周しました", "6/6 · Cycle complete");
    }
    if (
      !reduced.matches &&
      ((swap && [3, 4].includes(i)) || (a.sets && j === 3))
    )
      await new Promise((r) => setTimeout(r, swap ? 370 : 190));
  }
}
async function showCard(index) {
  setBusy(true);
  late.intro = false;
  late.index = index;
  late.reps = 0;
  late.beat = 0;
  late.cursor = 0;
  const a = late.cards[index];
  done = !a;
  if (run.cube.key !== (a?.before ?? late.cards.at(-1)?.after ?? late.c).key)
    run = new Attempt(a?.before ?? late.cards.at(-1)?.after ?? late.c);
  render();
  const top = late.n === 6 && a?.kind === "park";
  await look(top ? 0 : 0.48, top ? 1.56 : late.n === 6 ? alignmentPitch : 0.48);
  if (late.n === 6) render();
  if (done) {
    celebrate();
    if (late.n === 8) await victory();
  }
  setBusy(false);
}
function renderLate() {
  const { n, index, cards, intro, c } = late;
  const a = cards[index],
    title = $("#title"),
    meter = $("#meter"),
    msg = $("#message");
  $("#tag").textContent =
    (late.practice ? "PRACTICE 0" : "STEP 0") + n + " / 08";
  const practice = () => launch(n, practiceStage(n, c), true);
  if (intro || done)
    button("#tag", t("別の盤面で練習", "New practice"), practice);
  if (n === 6 && !late.demo && !done)
    tool(
      pitch > 1.3 ? t("斜めから", "Side view") : t("真上から", "Top view"),
      async () => {
        setBusy(true);
        await look(pitch > 1.3 ? 0.48 : 0, pitch > 1.3 ? alignmentPitch : 1.56);
        setBusy(false);
        render();
      },
    );
  $("#stage").dataset.tracked = (!intro && a?.tracked?.join(",")) || "";
  $("#stage").dataset.card = intro ? "intro" : done ? "complete" : a.kind;
  $("#actions").className = "end-actions";
  const name = endNames[n - 6];
  title.textContent = name;
  if (intro) {
    document.body.dataset.scene = "goal";
    meter.textContent = t("今回のゴール", "Your goal");
    if (n === 6 && cards.some((card) => card.kind === "swap")) swapMeter();
    msg.textContent = !cards.length
      ? t(
          "このゴールは達成済みです。今のまま進めます。",
          "Already there! Keep your cube as it is.",
        )
      : [
          t(
            "完成見本です。辺の横色と真ん中が合うと上に✓。ドラッグで奥も見よう。",
            "Goal preview. Each check means the edge matches its center. Drag to see the back.",
          ),
          t(
            "白を上にして角をそろえます。途中で上が崩れても、同じ持ち方で続けよう。",
            "White on top. Keep your grip even when the top looks scrambled.",
          ),
          t(
            "向きが違う最後の2角を探し、同じ面に集めて6面を完成させよう。",
            "Find the two twisted corners, bring them to one face and finish the cube.",
          ),
        ][n - 6];
    if (n === 8 && !cards.length) {
      title.textContent = t("もう6面そろっています！", "Already solved!");
      msg.textContent = t(
        "角の向きもそろったので、仕上げの操作は不要です。別の見本で最後の2角を練習できます。",
        "Your corners already face the right way. Try the last two corners on a separate example.",
      );
      tool(t("見本でSTEP 08を体験", "Try Step 08 on an example"), () => {
        through = false;
        launch(8, example(8), true);
      }).dataset.example = "8";
    }
    action(
      !cards.length ? t("達成を確認", "Check goal") : t("やってみる", "Try it"),
      () => showCard(0),
    );
    if (n === 7 && cards.length)
      tool(t("6回の秘密", "Try six sets"), () => {
        late.intro = false;
        late.demo = 1;
        render();
      });
  } else if (late.demo) {
    document.body.dataset.scene = "column";
    const k = late.demo - 1;
    title.textContent = t("6回で元通り", "Six sets, full circle");
    meter.textContent = k + " / 6";
    msg.textContent =
      k === 6
        ? t(
            "全部戻りました！本番では、合間に下段だけ回して別の角を直します。",
            "Back to the start! In practice, turn only the bottom between sets to change corners.",
          )
        : t(
            "同じ持ち方で右の4手を繰り返そう。練習の盤面は保存中です。",
            "Repeat the right set without changing grip. Your starting position is safe.",
          );
    if (k < 6)
      action(t("右の4手", "Right set"), async () => {
        setBusy(true);
        await latePlay({ tokens: IS, cycle: k, sets: 1 });
        late.demo++;
        render();
        if (k === 5) celebrate();
        setBusy(false);
      });
    if (k < 6)
      tool(t("実践へ", "Skip"), () => {
        late.demo = 0;
        showCard(0);
      });
    else
      action(t("角をそろえよう", "Place corners"), () => {
        late.demo = 0;
        showCard(0);
      });
  } else if (done) {
    title.textContent =
      n === 8
        ? t("6面完成！", "All six sides!")
        : t(name + "、達成！", name + " complete!");
    meter.textContent =
      n === 8
        ? t("8つのゴール達成", "All eight goals reached")
        : t("STEP 0" + n + " 達成", "STEP 0" + n + " complete");
    msg.textContent =
      n === 8
        ? t(
            "ドラッグで裏も下も見てみよう。どの面も自分のセンターと同じ色です。",
            "Drag to see the back and bottom. Every face matches its center.",
          )
        : n === 6
          ? t(
              "辺はすべて完成。次は角をそろえます。",
              "All edges match. Next, place the corners.",
            )
          : t(
              "残りは最大2角。最後に向きをそろえます。",
              "At most two corners left. Time to finish.",
            );
    if (n === 7 && finalCornersDone(run.cube)) {
      msg.textContent = t(
        "角の向きまでそろいました！ 次は完成を確認するか、見本で最後の2角を試せます。",
        "Even the corners face the right way! Next, confirm your solve or try the last two corners on an example.",
      );
    }
    if (n < 8)
      action(t("次へ　", "Next · ") + endNames[n - 5], () =>
        launch(n + 1, run.cube),
      );
    else action(t("通しクエストへ", "Full quest"), () => fullQuest());
    if (n !== 7)
      tool(
        n === 6 ? t("向かい合い", "Opposite") : t("対角の練習", "Diagonal"),
        () => launch(n, example(n, true)),
      );
  } else {
    const p = promptFor(a, t, endColors);
    title.textContent = p.title;
    msg.textContent = p.message;
    meter.textContent = index + 1 + " / " + cards.length;
    if (a.kind === "swap") {
      swapMeter(late.beat ?? 0, late.cursor ?? 0);
    }
    if (n === 6 && a.kind === "pattern")
      meter.textContent = a.faces
        .map((f) => endColors[run.cube.center(f)])
        .join(" + ");
    if (n === 7 && a.kind === "white-up")
      msg.textContent = t(
        "白を上にして持ち方を固定。右の4手は6回でひと巡り。途中で上が崩れても大丈夫です。",
        "Hold white on top. Six right sets make one cycle. The top can look scrambled along the way.",
      );
    if (a.cycle)
      $("#toast").textContent =
        a.cycle + "/6 · " + t("崩れても持ち替えない", "Keep this grip");
    const advance = async () => {
      setBusy(true);
      await latePlay(a);
      await showCard(index + 1);
    };
    const practice = late.practice || through;
    if (practice && (a.kind === "match" || a.kind === "align-top")) {
      const count = matchFaces(run.cube).length;
      meter.textContent = t("横の一致　", "Sides matched · ") + count + " / 4";
      for (const token of ["U", "U'"]) {
        action(
          labels[token],
          async () => {
            setBusy(true);
            await latePlay({ tokens: [token] });
            setBusy(false);
            render();
          },
          "turn",
        ).dataset.search = token;
      }
      action(
        t("見つけた", "Found them"),
        () => {
          if (confirmSearch(late, run.cube)) return showCard(index + 1);
          msg.textContent = t(
            "辺の横色と真下のセンターをもう一度見比べよう。",
            "Compare each edge with the center just below it.",
          );
        },
        "decision",
      ).dataset.confirm = "search";
      tool(t("ヒント", "Hint"), () => {
        msg.textContent =
          count === (a.kind === "match" ? 2 : 4)
            ? t(
                "一致した辺に✓がついています。",
                "Check marks show the matches.",
              )
            : t(
                "上段を左に1回。✓の数を見よう。",
                "Turn the top left once and count the check marks.",
              );
      });
    } else if (practice && a.kind === "swap") {
      const beat = late.beat ?? 0;
      if (beat === 1) {
        action(labels.U, async () => {
          setBusy(true);
          await latePlay({ tokens: [a.tokens[4]] });
          late.beat = 2;
          setBusy(false);
          render();
        }).dataset.beat = beat;
      } else {
        rightSetButton(beat, () => {
          if (beat === 2) return showCard(index + 1);
          late.beat = 1;
        }).dataset.beat = beat;
      }
    } else if (practice && a.kind === "fetch-yellow") {
      rightSetButton(a.cycle, () => showCard(index + 1));
    } else if (a.sets && a.kind !== "fetch-yellow") {
      const reps = late.reps || 0;
      const complete = run.cube.key === a.after.key;
      const cycle = (a.cycle + reps) % 6;
      meter.textContent =
        t("右の4手　", "Right set · ") + reps + t("回", " sets");
      $("#toast").textContent = cycle
        ? cycle + "/6 · " + t("崩れても持ち替えない", "Keep your grip")
        : "";
      const selfCheck = practice && a.kind !== "restore-top";
      if (complete && !selfCheck) {
        title.textContent =
          a.kind === "restore-top"
            ? t("上が戻りました", "Top restored")
            : t("角がそろいました", "Corner in place");
        msg.textContent = t(
          "ドラッグで下や横も確認できます。",
          "Drag to check the sides and underneath.",
        );
        action(t("次へ", "Next"), () => showCard(index + 1));
      } else {
        if (practice && a.kind === "place")
          msg.textContent = t(
            "右下の角と、隣の辺を見比べよう。",
            "Check the corner against its neighbors.",
          );
        rightSetButton(cycle, () => {
          late.reps = reps + 1;
          if (!selfCheck && late.reps === a.sets) celebrate();
        });
        if (selfCheck && !late.cursor) {
          action(
            t("そろった", "Done"),
            () => {
              if (!complete) {
                msg.textContent = wrongYellowCorner(a, run.cube)
                  ? t(
                      "黄色は下でも、横2色が隣の辺と違う別の角です。追っていた角は上にあります。",
                      "Yellow faces down, but the side colors don’t match the edges. Your corner is still on top.",
                    )
                  : p.message;
                return;
              }
              celebrate();
              showCard(index + 1);
            },
            "decision",
          );
          tool(
            t("ヒント", "Hint"),
            () =>
              (msg.textContent = complete
                ? t("そろっています。", "It matches.")
                : p.message),
          );
        }
      }
    } else if (p.options) {
      p.options.forEach((text, i) =>
        action(
          text,
          () => {
            if (i === p.correct) return advance();
            msg.textContent = p.hint;
          },
          "decision",
        ),
      );
      tool(t("ヒント", "Hint"), () => (msg.textContent = p.hint));
    } else {
      action(p.label, advance);
      if (p.hint) tool(t("ヒント", "Hint"), () => (msg.textContent = p.hint));
    }
  }
  if (
    !intro &&
    !late.demo &&
    (index || late.reps || late.beat || (a && run.cube.key !== a.before.key))
  )
    tool(t("戻る", "Back"), () => {
      if (late.cursor) {
        run.undo();
        late.cursor--;
        return render();
      }
      if (late.beat) {
        late.beat--;
        run = new Attempt(a.before.apply(a.tokens.slice(0, late.beat ? 4 : 0)));
        return render();
      }
      if (
        ["match", "align-top"].includes(a?.kind) &&
        run.cube.key !== a.before.key
      ) {
        run.undo();
        return render();
      }
      if (!late.reps) return showCard(index - 1);
      late.reps--;
      run = new Attempt(
        a.before.apply(
          Array(late.reps % 6)
            .fill(IS)
            .flat(),
        ),
      );
      render();
    });
  if (!intro && !late.demo)
    tool(t("やり直す", "Restart"), () => launch(n, c, late.practice));
  paint();
}
function journeyCube() {
  return through && onScreenLesson() && savedCross ? savedCross : run.cube;
}
function newJourney(off) {
  session = journey();
  const c = practiceBoard();
  if (off) startSolo(c);
  else fullQuest(c);
}
function switchGuide(off) {
  const c = journeyCube();
  if (off) {
    // Preserve even a partially played set when inspecting the same position.
    if (through && !onScreenLesson()) session.resume = snapshot();
    else if (!through) session = journey();
    if (session.last !== c.key) session.undo = [];
    return startSolo(c);
  }
  const prior = session.resume;
  session.free = false;
  session.last = c.key;
  delete session.resume;
  if (prior?.cube === c.key) return restoreProgress({ ...prior, session });
  const { c: oriented, step } = progressAt(c);
  const next =
    step === 8 || (step === 7 && ["W", "Y"].includes(c.center("U")))
      ? c
      : oriented;
  fullQuest(next, true);
  if (next.key !== c.key)
    $("#toast").textContent = t("黄を上に持ち替えよう", "Hold yellow on top");
}
$("#guideToggle").onclick = () => {
  if (!busy) switchGuide(!session.free);
};
function startSolo(c) {
  tour?.abort();
  saving = through = session.free = true;
  slot = late = selected = preview = null;
  level = 17;
  ghost = 1;
  chapter = spread = party = 0;
  plan = [];
  wrong = toast = "";
  hint = false;
  yaw = 0.38;
  pitch = 0.36;
  run = new Attempt(c);
  done = finalCornersDone(c);
  delete $("#stage").dataset.card;
  $("#stage").classList.remove("split");
  render();
}
function rankName(rank) {
  if (rank === 0) return t("自力で6面に挑戦", "Solve at your own pace");
  if (rank >= 3 && rank <= 5)
    return t("スロット ", "Slots ") + (rank - 2) + "/3";
  return milestones[rank <= 2 ? rank - 1 : rank - 2];
}
async function soloTurn(tokens, undo = false) {
  if (busy) return;
  setBusy(true);
  const before = run.cube;
  try {
    await look(0.38, 0.36);
    let c = before;
    for (const [j, token] of tokens.entries()) {
      const b = {
        before: c,
        focus: [],
        demo: true,
        token,
        j,
        grip: /^[xyz]/.test(token),
      };
      const ms = token.endsWith("2") ? 395 : 265;
      playSnap(b, reduced.matches ? 0 : ms * 0.94);
      await animate(ms, (k) => paint(b, k));
      c = c.turn(token);
    }
    if (undo) session.undo.pop();
    else session.undo.push(tokens);
    run = new Attempt(c);
    done = finalCornersDone(c);
    hint = false;
    render();
    if (done) {
      celebrate();
      if (!reduced.matches)
        await animate(1600, (k) => {
          party = k;
          paint();
        });
      party = 0;
      paint();
    }
  } finally {
    setBusy(false);
  }
}
function chooseBottom() {
  const dialog = $("#tilt");
  $("#tiltTitle").textContent = t(
    "どの面を下にする？",
    "Which face goes down?",
  );
  $("#tilt form button").ariaLabel = t("閉じる", "Close");
  $("#tiltChoices").replaceChildren();
  for (const [token, label] of [
    ["z'", t("左面", "Left")],
    ["z", t("右面", "Right")],
    ["x'", t("手前", "Front")],
    ["x", t("奥", "Back")],
    ["x2", t("上面（上下反転）", "Top (flip)")],
  ]) {
    const color = run.cube.turn(token).center("D");
    const choice = button("#tiltChoices", label, () => {
      dialog.close();
      soloTurn([token]);
    });
    choice.dataset.move = token;
    const chip = document.createElement("span");
    chip.style.setProperty("--face", swatches[color]);
    chip.textContent = endColors[color];
    choice.append(chip);
  }
  dialog.showModal();
}
function renderSolo() {
  const { rank } = progressAt(run.cube);
  $("#tag").textContent = t("自由モード", "Free mode");
  $("#title").textContent = done
    ? t("6面完成！", "All six sides!")
    : rankName(hideStatus ? 0 : rank);
  const checkpoint = session.checkpoints.reduce(
    (best, p) => (!best || p.rank > best.rank ? p : best),
    null,
  );
  const behind = !hideStatus && checkpoint && rank < checkpoint.rank;
  const msg = $("#message");
  const actions = $("#actions");
  actions.className = "solo-actions";
  msg.textContent = "";
  if (!done) {
    gripControls();
    if (behind) {
      msg.textContent = t(
        rankName(checkpoint.rank) + "が崩れました。続けてもOK。",
        rankName(checkpoint.rank) + " changed. Keep going or restore.",
      );
      button("#meter", t("直前の記録に戻す", "Restore checkpoint"), () => {
        session.undo = [];
        startSolo(Cube.fromKey(checkpoint.cube));
      }).id = "restoreCheckpoint";
    }
    if (hint) {
      const cues = t(
        [
          "白い辺を黄センターの周りに集めよう。",
          "白い辺の横色とセンターを見比べよう。",
          "白い角と同じ2色を持つ辺を探そう。",
          "空いた場所に入る白い角を探そう。",
          "黄色の辺を探して、上に空きを作ろう。",
          "上段の辺と横のセンターを見比べよう。",
          "角の3色と周りの色を見比べよう。",
          "向きの違う角に共通の面があるかな？",
        ],
        [
          "Gather white edges around yellow.",
          "Compare each white edge with its side center.",
          "Find the edge that shares a white corner’s two colors.",
          "Find a white corner for an open slot.",
          "Make room above a yellow edge.",
          "Compare top edges with the side centers.",
          "Compare corner colors with their neighbors.",
          "Do the twisted corners share a face?",
        ],
      );
      const n = guidedStep(run.cube, session);
      msg.textContent = milestones[n - 1] + " · " + cues[n - 1];
    } else if (!behind)
      msg.textContent = t(
        "列をスワイプ · 周りをドラッグして観察",
        "Swipe a row · Drag outside to look around",
      );
    if (session.palette) {
      actions.classList.add("palette");
      for (const token of [
        "U",
        "U'",
        "D",
        "D'",
        "Dw",
        "Dw'",
        "F",
        "F'",
        "F2",
        "R",
        "R'",
        "R2",
        "L",
        "L'",
        "L2",
        "B",
        "B'",
        "B2",
      ]) {
        const b = action(token, () => soloTurn([token]), "turn");
        b.dataset.move = token;
        b.title = labels[token];
        b.ariaLabel = token + " · " + labels[token];
      }
    } else {
      for (const [side, label, set] of [
        ["left", t("左の4手", "Left set"), MIRIS],
        ["right", t("右の4手", "Right set"), IS],
      ]) {
        action(label, () => soloTurn(set), "skill").dataset.side = side;
      }
      for (const token of ["U", "U'", "F2"])
        action(labels[token], () => soloTurn([token]), "turn").dataset.move =
          token;
    }
    const clue = tool(t("ヒント", "Hint"), () => {
      hint = !hint;
      render();
    });
    clue.id = "soloHint";
    clue.setAttribute("aria-pressed", String(hint));
    clue.insertAdjacentHTML(
      "afterbegin",
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9Zm0 3h6m-5 3h4"/></svg>',
    );
    const tilt = tool(t("持ち替え", "Tilt"), chooseBottom);
    tilt.id = "tiltCube";
    tilt.setAttribute("aria-haspopup", "dialog");
    tool(session.palette ? t("4手へ", "Sets") : t("一手ずつ", "Turns"), () => {
      session.palette = !session.palette;
      render();
    }).id = "palette";
    tool(t("正面", "View"), async () => {
      setBusy(true);
      await look(0.38, 0.36);
      setBusy(false);
    }).id = "resetView";
  } else {
    msg.textContent = t(
      "最後の一手まで、自分でそろえました。",
      "You made the final move. All six faces match.",
    );
    action(t("新しく混ぜて再挑戦", "Try a new scramble"), () =>
      newJourney(true),
    ).id = "replay";
  }
  const undo = tool(t("戻す", "Undo"), () =>
    soloTurn(inverse(session.undo.at(-1)), true),
  );
  undo.disabled = !session.undo.length;
  undo.id = "soloUndo";
  paint();
}

function fullQuest(c, rejoin = false) {
  if (!through || !c) session = journey();
  c ??= practiceBoard();
  spread = party = 0;
  ghost = 1;
  $("#stage").classList.remove("split");
  saving = true;
  through = true;
  late = null;
  preview = null;
  delete $("#stage").dataset.card;
  if (!rejoin) c = yellowTop(c);
  const n = rejoin ? guidedStep(c, session) : entry(c);
  if (n < 3) return start(n === 1 ? 8 : 9, c);
  if (n <= 4) {
    savedCross = c;
    return beginSlot(n === 3 ? "first" : "challenge");
  }
  if (n === 5) {
    savedCross = yellowBoard = c;
    return beginSlot("yellowLive");
  }
  launch(n, c);
}
const edgeLegend = [..."FRBL"].map((f) => {
  const el = document.createElement("div");
  el.className = "edge-legend";
  el.hidden = true;
  el.setAttribute("aria-hidden", "true");
  el.append(document.createElement("b"), document.createElement("b"));
  $("#stage").append(el);
  return { f, el };
});
function compass(b, progress) {
  const show =
    late?.n === 6 && b.overhead > 0.86 && Math.abs(yaw) < 0.12 && !progress;
  for (const { f, el } of edgeLegend) {
    el.hidden = !show;
    if (!show) continue;
    const [x, y] = camera().screen([
      f === "L" ? -2 : f === "R" ? 2 : 0,
      1.5,
      f === "F" ? 2 : f === "B" ? -2 : 0,
    ]);
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.firstChild.style.background = swatches[b.before.sticker("U" + f, f)];
    el.lastChild.style.background = swatches[b.before.center(f)];
  }
}
// Record settled cards and turns. A reload during an animation resumes at
// the preceding decision, including its undo history.
function snapshot() {
  return {
    achieved: [...achieved],
    level,
    through,
    done,
    chapter,
    spread,
    ghost,
    yaw,
    pitch,
    selected,
    hint,
    buttonsOpen,
    assists,
    singleTurns,
    initial: run.initial.key,
    history: run.history.map((cube) => cube.key),
    tokens: run.tokens,
    cube: run.cube.key,
    savedCross: savedCross?.key,
    yellowBoard: yellowBoard?.key,
    completed: [...completedLessons],
    compared: [...compared],
    plan: level < 3 ? undefined : plan,
    preview: preview && { ...preview, cube: preview.cube.key },
    slot: slot && {
      ...slot,
      example: slot.example?.key,
      caption: undefined,
    },
    late: late && { ...late, c: late.c.key, cards: undefined },
  };
}
function saveProgress() {
  if (!saving || !run) return;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...snapshot(), session, hideStatus }),
    );
    const url = new URL(location.href);
    if (url.searchParams.has("cube")) {
      url.searchParams.delete("cube");
      history.replaceState(null, "", url);
    }
  } catch {}
}
function restoreProgress(state) {
  session = state.session ?? journey();
  hideStatus = state.hideStatus ?? hideStatus;
  for (const n of state.achieved ?? []) achieved.add(n);
  const cube = (key) => (key ? Cube.fromKey(key) : undefined);
  // Older saves placed a separate corner quiz immediately after the cross.
  if (state.level === 10) {
    through = state.through;
    state.completed.forEach((kind) => completedLessons.add(kind));
    state.compared.forEach((key) => compared.add(key));
    singleTurns = state.singleTurns;
    yellowBoard = cube(state.yellowBoard);
    return start(11, cube(state.cube));
  }
  if (!order.includes(state.level) && ![14, 15, 16, 17].includes(state.level))
    throw Error("Unknown quest step");
  const restored = new Attempt(cube(state.initial));
  restored.history = state.history.map((key) => Cube.fromKey(key));
  restored.tokens = state.tokens;
  if (
    restored.count !== restored.tokens.length ||
    restored.cube.key !== state.cube
  )
    throw Error("Incomplete quest history");
  const saved = cube(state.savedCross);
  const yellow = cube(state.yellowBoard);
  const priorPreview = state.preview && {
    ...state.preview,
    cube: cube(state.preview.cube),
  };
  const priorSlot = state.slot && {
    ...state.slot,
    example: cube(state.slot.example),
  };
  const priorLate = state.late && { ...state.late, c: cube(state.late.c) };
  if (priorLate)
    priorLate.cards = endgame(priorLate.c, priorLate.n, priorLate.searches);
  if (priorSlot?.example)
    priorSlot.caption =
      recapCaptions[Math.min(3, Math.ceil(priorSlot.checkpoint / 4)) - 1];

  ({
    level,
    through,
    done,
    chapter,
    spread,
    ghost,
    yaw,
    pitch,
    selected,
    hint,
    buttonsOpen,
    assists,
    singleTurns,
  } = state);
  run = restored;
  savedCross = saved;
  yellowBoard = yellow;
  slot = priorSlot;
  preview = priorPreview;
  late = priorLate;
  plan =
    level < 3
      ? trials[level].map((token, k) => ({
          token,
          hand: level === 1 || k >= 4 ? left : right,
        }))
      : state.plan;
  state.completed.forEach((kind) => completedLessons.add(kind));
  state.compared.forEach((key) => compared.add(key));
  $("#twin0 + span").textContent = left;
  $("#twin1 + span").textContent = right;
  // Older saves could stop on the comparison between corner and mirror.
  if (slot?.kind === "compare") return beginSlot("mirror");
  $("#stage").classList.toggle("split", isSplit());
  setBusy(false);
  render();
  if (isSplit()) playComparison();
}

function onScreenLesson() {
  return (
    slot?.kind === "goal" ||
    rehearsing() ||
    ["skills", "recap"].includes(slot?.kind)
  );
}
function renderGrip() {
  const grip = $("#grip");
  grip.hidden = !(
    (through && !onScreenLesson()) ||
    free() ||
    late?.practice ||
    isLive(slot?.kind) ||
    slot?.kind === "yellowLive"
  );
  if (grip.hidden) return;
  grip.replaceChildren();
  for (const [face, name] of [
    ["U", t("上", "Top")],
    ["F", t("前", "Front")],
  ]) {
    const color = run.cube.center(face);
    const item = document.createElement("span");
    const chip = document.createElement("i");
    chip.style.backgroundColor = swatches[color];
    item.append(name, chip);
    item.title = name + " · " + endColors[color];
    grip.append(item);
  }
  grip.setAttribute(
    "aria-label",
    [...grip.children].map((item) => item.title).join(", ") +
      t("。展開図で照合", ". Check cube net"),
  );
}
function showCubeCheck() {
  const c = run.cube;
  const names = t(
    { U: "上", D: "下", F: "正面", B: "奥", L: "左", R: "右" },
    { U: "Top", D: "Bottom", F: "Front", B: "Back", L: "Left", R: "Right" },
  );
  $("#cubeCheckTitle").textContent = t(
    "実物と見比べる",
    "Compare with your cube",
  );
  $("#cubeCheckHelp").textContent = t(
    "上を" +
      endColors[c.center("U")] +
      "、正面を" +
      endColors[c.center("F")] +
      "にして、6面を見比べよう。",
    "Hold " +
      endColors[c.center("U")] +
      " on top and " +
      endColors[c.center("F")] +
      " in front. Compare all six faces.",
  );
  $("#cubeNet").replaceChildren();
  for (const face of "ULFRBD") {
    const tile = document.createElement("section");
    tile.dataset.face = face;
    const label = document.createElement("strong");
    label.textContent = names[face];
    const stickers = document.createElement("div");
    for (const index of grids[face]) {
      const color = c.key[index];
      const chip = document.createElement("span");
      chip.style.backgroundColor = swatches[color];
      chip.setAttribute("role", "img");
      chip.setAttribute("aria-label", endColors[color]);
      stickers.append(chip);
    }
    tile.append(label, stickers);
    $("#cubeNet").append(tile);
  }
  $("#rescan").textContent = t("再スキャン", "Scan again");
  $("#fixColors").textContent = t(
    "練習モードで色を直す",
    "Edit colors in Practice",
  );
  $("#fixColors").href = "../practice/?edit=1&cube=" + standardGrip(c).key;
  $("#cubeCheck").showModal();
}
$("#grip").onclick = showCubeCheck;
for (const link of document.querySelectorAll("footer [data-lang]")) {
  link.textContent =
    link.dataset.lang === "en" ? "English" : t("日本語", "Japanese");
  if (link.dataset.lang === document.documentElement.lang)
    link.setAttribute("aria-current", "true");
}
function boot() {
  const raw = new URLSearchParams(location.search).get("cube");
  if (raw !== null) {
    let c;
    try {
      c = validate(Cube.fromKey(raw));
    } catch {
      start(0, undefined, "goal", false);
      $("#title").textContent = t("盤面を確認してください", "Check your cube");
      $("#message").textContent = t(
        "色と向きを確認して、もう一度スキャンしてください。",
        "Check the colors and orientation and scan again.",
      );
      $("#actions").replaceChildren();
      action(t("再スキャン", "Scan again"), () => (location.href = "../scan/"));
      return;
    }
    fullQuest(c);
    saveProgress();
  } else {
    try {
      const state = JSON.parse(localStorage.getItem(storageKey));
      if (state) {
        restoreProgress(state);
        return;
      }
    } catch {}
    start(0);
  }
}
boot();
