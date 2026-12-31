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
  board,
  practiceBoard,
  guide,
  petals,
  matches,
  trials,
  trialBoard,
} from "./quest-model.js";
import { daisyDone, whiteCrossDone } from "./engine/conditions.js";
import { projection } from "./quest-touch.js";
import { createEffects } from "./quest-effects.js";
import {
  Cube,
  EDGES,
  CORNERS,
  stickerGeometry,
  inverse,
} from "./engine/cube.js";

const $ = (s) => document.querySelector(s);
const en = document.documentElement.lang === "en";
const t = (ja, eng) => (en ? eng : ja);
const names = t(
  [
    "4手で完成",
    "今度は左",
    "8手で完成",
    "センターの秘密",
    "辺の秘密",
    "デイジー",
    "白十字",
    "白十字を見分ける",
    "練習 · デイジー",
    "練習 · 白十字",
    "角の秘密",
  ],
  [
    "Four moves",
    "Mirror it",
    "Eight moves",
    "The centers",
    "The edges",
    "Daisy",
    "White cross",
    "Check the cross",
    "Practice · Daisy",
    "Practice · White cross",
    "The corners",
  ],
);
const milestones = t(
  [
    "デイジー",
    "白十字",
    "3つのスロット",
    "黄色十字",
    "辺の位置合わせ",
    "角の位置合わせ",
    "6面完成",
  ],
  [
    "Daisy",
    "White cross",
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
  dialog = $("dialog");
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
const order = [0, 1, 2, 3, 4, 10, 5, 8, 6, 7, 9];
let selected, warningTimer;
const free = () => level === 8 || level === 9;
const daisy = () => level === 5 || level === 8;
const picking = () => daisy() && !selected && !done && !preview;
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
  const homeYaw = target.locate(id) === "LF" ? -0.48 : 0.48;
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
    "黄色を上に、選んだ辺を手前に持ち替えます。",
    "Hold yellow on top and bring your edge to the front.",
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
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const isTurn = () => level < 3 || [5, 6, 8, 9].includes(level);
function start(i, c) {
  preview = null;
  level = i;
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
  const initial =
    c ??
    (i < 3
      ? trialBoard(i)
      : i === 3
        ? sample.turn("U'")
        : i === 6
          ? daisy()
          : i === 7
            ? daisy()
                .apply(guide(daisy(), true).map((a) => a.token))
                .turn("D")
            : i === 8
              ? practiceBoard()
              : i === 9
                ? daisy()
                : sample);
  run = new Attempt(initial);
  plan =
    i < 3
      ? trials[i].map((token, k) => ({
          token,
          hand: i === 1 || k >= 4 ? left : right,
        }))
      : [];
  yaw = i === 1 ? -0.48 : 0.48;
  pitch = i === 7 ? -0.72 : 0.48;
  if ([5, 6, 8, 9].includes(i)) introduce();
  else render();
}
function setBusy(value) {
  busy = value;
  document.querySelector("main").setAttribute("aria-busy", String(value));
  $("#dock").inert = value;
  $("#meter").inert = value;
  $("#map").disabled = value;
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
  if (free() && !hint) return;
  if (daisy()) return lift(run.cube, selected);
  if (cross()) return crossMove(run.cube);
  return plan[run.count];
}
function beat(a) {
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
  if (level === 3 && chapter > 0 && chapter < 3 && !done)
    b.centers = [..."WYBROG"];
  if (level === 4 || level === 10)
    b.focus = (level === 4 ? EDGES : CORNERS).map((p) => run.cube.piece(p));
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
  if (!nextMove() || preview || done || reduced.matches) return;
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
  if (busy || !e.isPrimary) return;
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
  const inspect =
    picking() ||
    preview ||
    done ||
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
  if (picking() && !drag.moved && distance < 7) return;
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
  if (picking()) {
    setBusy(false);
    if (e.type !== "pointerup" || d.moved || swipe || !d.p) return;
    const [x, y, z] = d.p.map((v) => Math.round(v / CUBIE_SPACING));
    const pos =
      (x > 0 ? "R" : x < 0 ? "L" : "") +
      (y > 0 ? "U" : y < 0 ? "D" : "") +
      (z > 0 ? "F" : z < 0 ? "B" : "");
    if (pos.length === 2) return selectEdge(run.cube.piece(pos));
    $("#toast").textContent = t("白を含む辺をタップ", "Tap an edge with white");
    return;
  }
  if (d.inspect) {
    if (Math.abs(yaw - d.yaw) + Math.abs(pitch - d.pitch) > 0.005) {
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
  if (d.token) {
    const [a, , b] = d.cam.arrow(d.token);
    const dot =
      ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) /
      (Math.hypot(dx, dy) * Math.hypot(b[0] - a[0], b[1] - a[1]));
    const actual =
      d.p && d.cam.choose(d.p, dx, dy, cross() ? "cross" : "daisy");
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
      exploring() ? "explore" : cross() ? "cross" : "daisy",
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
function paint(b = beat(nextMove()), progress = 0) {
  frame = [b, progress];
  b = { ...b, effects, spread, ghost, party };
  draw(canvas, b, yaw, pitch, progress);
}
new ResizeObserver(() => {
  if (frame) paint(...frame);
}).observe(canvas);
async function animate(ms, fn) {
  if (reduced.matches) {
    fn(1);
    return;
  }
  await new Promise((resolve) => {
    let begin;
    function tick(now) {
      begin ??= now;
      const x = Math.min(1, (now - begin) / ms);
      fn(x * x * (3 - 2 * x), x);
      if (x < 1) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}
async function look(y, p) {
  const a = yaw,
    b = pitch;
  if (Math.abs(y - a) + Math.abs(p - b) < 0.01) return;
  await animate(510, (k) => {
    yaw = a + (y - a) * k;
    pitch = b + (p - b) * k;
    paint();
  });
}
function celebrate() {
  playShimmer(!done);
  if (!reduced.matches)
    $("#spark").animate(
      [
        { opacity: 0, transform: "scale(.4)" },
        { opacity: 1, offset: 0.36 },
        { opacity: 0, transform: "scale(1.15)" },
      ],
      900,
    );
}
async function move(token, undo = false) {
  if (busy) return;
  setBusy(true);
  wrong = toast = "";
  const b = beat({ ...(!undo && nextMove()), token });
  const score = cross() ? matches : petals,
    previous = score(run.cube);
  clearTimeout(warningTimer);
  clearTimeout(nudge);
  $("#finger").hidden = true;
  const ms = token.endsWith("2") ? 620 : 390;
  playSnap(b, reduced.matches ? 0 : ms * 0.94);
  await animate(ms, (k) => paint(b, k));
  if (undo) run.undo();
  else if (daisy() && token.startsWith("y")) run.regrip(token);
  else run.move(token);
  if (daisy() && (undo || !candidates(run.cube).includes(selected)))
    selected = null;
  hint = false;
  done =
    level < 3
      ? run.count === plan.length
      : level === 7
        ? whiteCrossDone(run.cube)
        : isTurn() &&
          (cross() ? whiteCrossDone(run.cube) : daisyDone(run.cube));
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
  else if (done && level >= 5)
    await look(0.46, level === 7 ? -0.72 : cross() ? -0.91 : 1.04);
  else if (undo && isTurn() && !daisy())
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
function explain(a) {
  const { token, rule, recover } = a;
  if (recover)
    return t(
      "白い辺が外れました。まず花びらを集め直そう。",
      "Gather the white edges back into a daisy first.",
    );
  if (rule === "matched-regrip")
    return t(
      "横の色がもう一致！ 揃ったまま全体を手前へ。",
      "Already matched! Bring the pair to the front together.",
    );
  if (token.startsWith("y"))
    return t(
      "奥の白い辺を見るため、持ち替えます。",
      "Turn the whole cube to see a hidden white edge.",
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
          col + "が縦に揃いました。半回転で白を真下へ。",
          "Both are " + col + ". Turn halfway to send white down.",
        )
      : t(
          "花びらの横は" + col + "。下二段を回し、真ん中も" + col + "に。",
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
  if (["lower-flipped-top", "raise-from-bottom"].includes(rule))
    return t(
      "横向きの白は、まず中段に出します。",
      "Move the sideways white edge to the middle first.",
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
        "下の白が十字になり、横の4色も真ん中と揃います。",
        "White forms a cross below. All four sides match their centers.",
      )
    : t(
        "上の黄色を花の中心にして、その隣の4つの辺が白い花びらです。",
        "Look for four white petals around the yellow center on top.",
      );
  if (preview.intro) {
    $("#title").textContent = cross()
      ? t("白十字を作ろう", "Make a white cross")
      : t("デイジーを咲かせよう", "Make a daisy");
  }
  action(
    preview.intro
      ? t("やってみる", "Try it")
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
      ? t("横も揃えて白十字。", "Match the sides, too.")
      : t("黄色の周りに、白を4つ。", "Four petals around yellow.");
    $("#message").textContent = a
      ? explain(a)
      : cross()
        ? t(
            "上段か下二段を横にスワイプ。色が合ったら手前を半回転。",
            "Swipe the top or lower two rows. Match colors, then turn the front halfway.",
          )
        : t(
            "端の列をスワイプ。黄色の隣に白い辺を集めよう。",
            "Swipe an outer row to lift white edges beside yellow.",
          );
  }
  $("#stage").dataset.turn = a?.token || "";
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
    if (!a)
      $("#message").textContent = t(
        "端をなぞって上へ。手前を回すときは下の ↺ ↻ も使えます。",
        "Swipe a row to lift it. Use ↺ ↻ for the front face.",
      );
  }
  if (a) action(labels[a.token], () => move(a.token), "turn");
  else {
    const pad = buttonsOpen;
    $("#actions").className = pad ? "free" : "compact";
    const tokens = pad
      ? cross()
        ? ["U", "U'", "F2", "Dw'", "Dw", "y", "y'"]
        : ["U", "U'", "L'", "F'", "R", "L", "F", "R'", "D'", "D", "y", "y'"]
      : cross()
        ? ["F2"]
        : ["F'", "F"];
    for (const tok of tokens) {
      const el = action(labels[tok], () => move(tok), "");
      el.dataset.move = tok;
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
  if (free())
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
async function introduce() {
  setBusy(true);
  showGoal(true);
  if (cross()) {
    $("#message").textContent = t(
      "下面は白い十字。横の色と真ん中を見比べやすいよう、手前で揃えます。",
      "A white cross below. Work at the front to compare the side colors.",
    );
    await look(0.5, -1.13);
    const base = yaw;
    await animate(3200, (k) => {
      yaw = base + Math.PI * 2 * k;
      pitch = -1.13 + 0.45 * Math.min(1, k * 4);
      paint();
    });
  } else await look(0.06, 1.4);
  setBusy(false);
}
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
      t("残ったのは、6つの中心。", "Six centers remain."),
      t(
        "指で自由に回してみよう。白の反対は黄色。青の反対には何色があるかな？",
        "Drag to explore. White faces away from yellow. What’s opposite blue?",
      ),
      t("パーツを戻して試す", "Put the pieces back"),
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
      t("6面完成のとき、手前は何色？", "When solved, what color is the front?"),
      t(
        "今は色がバラバラ。完成したら、この面の9マスは全部何色になる？",
        "Which color will cover all nine squares on this face?",
      ),
    ],
  ];
  const [heading, text, label] = scenes[chapter];
  title.textContent = heading;
  msg.textContent = wrong || text;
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
          const original = run.cube,
            solved = new Cube().turn("x2");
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
          for (const before of [blue, solved]) {
            paint({ before, demo: true, focus: [] });
            if (!reduced.matches)
              await new Promise((resolve) => setTimeout(resolve, 900));
          }
          done = true;
          celebrate();
          render();
          setBusy(false);
        },
        "",
      );
    return;
  }
  if (chapter === 2)
    action(t("次へ　色を予想する →", "Next · Predict the color"), () => {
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
function question() {
  const edge = level === 4,
    corner = level === 10;
  $("#title").textContent = corner
    ? t("角は一つに何色？", "Colors on one corner?")
    : edge
      ? t("辺は一つに何色？", "How many colors on an edge?")
      : t("この白十字、完成？", "Is this cross complete?");
  const message = $("#message");
  message.textContent =
    wrong ||
    (corner
      ? t(
          "3つの面の交わる部品が「角」。光っている8個のうち一つを見てみよう。",
          "Corners meet three faces. Look at one of the eight bright pieces.",
        )
      : edge
        ? t(
            "2つの面をまたぐ部品が「辺」。光っている12個のうち一つに注目。",
            "Edges join two faces. Look at one of the twelve bright pieces.",
          )
        : t(
            "下の白と、横の色を見比べてください。",
            "Check the white cross underneath and the colors on the sides.",
          ));
  const choices =
    edge || corner
      ? t(["1色", "2色", "3色"], ["One", "Two", "Three"])
      : t(["完成", "まだ"], ["Yes", "Not yet"]);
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
            : edge
              ? t(
                  "オレンジと白が一緒に動く、ひとつの辺です。",
                  "Orange and white move together on this edge.",
                )
              : t(
                  "横の真ん中と、その下の色が違います。",
                  "The side centers and edges below do not match.",
                );
          render();
          return;
        }
        if (level === 7) {
          move("D'");
          return;
        }
        done = true;
        celebrate();
        render();
      },
      "",
    ),
  );
}
function success() {
  const title = $("#title"),
    message = $("#message");
  title.textContent =
    level === 10
      ? t("角には、3つの色。", "Three colors per corner.")
      : level < 3
        ? t("6面完成！", "All six sides!")
        : level === 3
          ? t("中心が面の色を決める。", "Centers set the colors.")
          : level === 4
            ? t("辺には、2つの色。", "Two colors, one edge.")
            : level === 7
              ? t("これで、横もぴったり。", "Now the sides match.")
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
      "3回揃いました！ 次はバラバラから始める7つのステップへ。",
      "Three solves! Explore seven steps from a scrambled cube.",
    ),
    t(
      "この小さな完成を、一つずつ広げていこう。",
      "Start with these centers and build outward.",
    ),
    t(
      "白とオレンジの辺は、白とオレンジの真ん中の間が帰る場所です。",
      "This edge belongs between the white and orange centers.",
    ),
    t(
      "4枚咲きました！ 次は違う配置でもう一度。",
      "Four petals! Try a different scramble next.",
    ),
    t(
      "下面に白い十字。横も4色すべて、真ん中と揃いました。",
      "White below, with all four sides matching their centers.",
    ),
    t(
      "下段を戻しました。下面の白と、横の4色が揃って完成です。",
      "The bottom is back in place. Check white below and all four sides.",
    ),
    t("同じキューブで白十字に挑戦しよう。", "Try the cross on this same cube."),
    t(
      "2つのゴールを達成しました。実物でも花びらから試してみよう。",
      "Two milestones reached. Try a daisy on your own cube.",
    ),
    t(
      "辺は2色、角は3色。デイジーでは白を含む辺だけを探します。",
      "Two colors on an edge, three on a corner. Find white edges for the daisy.",
    ),
  ][level];
  if (free())
    message.textContent += t(" ヒント " + assists + "回", " Hints: " + assists);
  if (level === 2) {
    $("#meter").textContent = t(
      "地図で7つのゴールを確認できます",
      "See all seven goals on the map",
    );
  }
  const next = level === 9 ? 8 : order[order.indexOf(level) + 1];
  action(
    level === 9
      ? t("別の配置で挑戦", "Another scramble")
      : t("次へ　", "Next · ") + names[next],
    () =>
      start(
        next,
        [4, 10, 8].includes(level)
          ? run.cube
          : level === 6
            ? run.cube.turn("D")
            : undefined,
      ),
  );
  if (level === 5) tool(t("白十字へ", "Cross"), () => start(6, run.cube));
  if ([5, 6, 7, 8, 9].includes(level))
    tool(t("横を見る", "See sides"), async () => {
      setBusy(true);
      await look(yaw + Math.PI / 2, pitch);
      setBusy(false);
    });
}
function render() {
  clearTimeout(warningTimer);
  document.body.dataset.scene = preview
    ? "goal"
    : [3, 4, 7, 10].includes(level)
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
  $("#tag").textContent =
    level < 3
      ? "TRY  ·  0" + (level + 1) + " / 03"
      : level < 5 || level === 10
        ? "DISCOVER  ·  0" + (level === 10 ? 3 : level - 2)
        : level === 7
          ? "CHECK  ·  02"
          : (free() ? "PRACTICE" : "STEP") +
            "  ·  0" +
            (cross() ? 2 : 1) +
            " / 07";
  if (preview) {
    $("#toast").textContent = preview.intro
      ? t("今回のゴール", "Your goal")
      : t("見本 · ドラッグで確認", "Goal · Drag to inspect");
    goalCard();
    return;
  }
  if (isTurn() || level === 7)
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
    const path = riskPreview({
      before: run.cube,
      step: 0,
      token: a.token,
      risk: a.risk,
    });
    if (path?.blocked) {
      const display = (stage) => {
        if (busy) {
          warningTimer = setTimeout(() => display(stage), 100);
          return;
        }
        paint({ ...beat(a), preview: path, showPath: true, pathStage: stage });
        if (stage < 4) warningTimer = setTimeout(() => display(stage + 1), 370);
        else warningTimer = setTimeout(() => paint(), 1050);
      };
      display(reduced.matches ? 4 : 1);
    }
  }
}
$("#brand").textContent = t("4手メソッド", "Four Moves");
$("#map").textContent = t("地図 ☰", "Map ☰");
$("#map").onclick = () => {
  if (busy) return;
  $("dialog h2").textContent = t("7つのゴール", "Seven goals");
  $("#list").replaceChildren();
  order.forEach((i) =>
    button(
      "#list",
      (i === 5 ? "01　" : i === 6 ? "02　" : "") + names[i],
      () => {
        dialog.close();
        start(i);
      },
      i === level ? "current" : "",
    ),
  );
  milestones.slice(2).forEach((name, i) => {
    const link = document.createElement("a");
    link.href = "../learn/?scene=" + ["21-intro", "47", "55", "65", "81"][i];
    link.textContent =
      "0" + (i + 3) + "　" + name + t("　· アニメへ", " · Lesson");
    $("#list").append(link);
  });
  dialog.showModal();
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
start(0);
