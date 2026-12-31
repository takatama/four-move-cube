import { draw } from "./view.js";
import { unlock, playSnap, playShimmer } from "./sfx.js";
import { muted, setMuted } from "./sound.js";
import {
  Attempt,
  board,
  practiceBoard,
  guide,
  petals,
  matches,
  trials,
  trialBoard,
} from "./quest-model.js";
import { daisyDone, whiteCrossDone } from "./engine/conditions.js";
import { inverse } from "./engine/cube.js";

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
const free = () => level >= 8;
const cross = () => level === 6 || level === 9;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const isTurn = () => level < 3 || [5, 6, 8, 9].includes(level);
function start(i, c) {
  preview = null;
  level = i;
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
      : i === 5 || i === 6
        ? guide(initial, cross())
        : [];
  yaw = i === 1 ? -0.48 : 0.48;
  pitch = i === 7 ? -0.72 : 0.48;
  render();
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
  if (done) return;
  if (free()) return hint ? guide(run.cube, cross())[0] : null;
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
  if (level === 3) b.centers = [..."WYBROG"];
  if (level === 4) {
    b.focus = [run.cube.piece("FR")];
    b.pulse = 0.8;
  }
  if (a?.id && !b.grip) {
    b.focus = [a.id];
    b.step = 1;
    b.pulse = 0.52;
    b.centers = [cross() && !a.recover ? run.cube.sticker("UF", "F") : "Y"];
    if (a.token.startsWith("Dw")) b.centers.push(run.cube.center("F"));
  }
  if (done && level >= 5 && level !== 7) b.goal = cross() ? 2 : 1;
  return b;
}
// Inspection changes the camera only. Release to recover the reference pose.
let drag;
canvas.onpointerdown = (e) => {
  if (busy) return;
  busy = true;
  drag = { x: e.clientX, y: e.clientY, yaw, pitch, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== drag?.id) return;
  yaw = drag.yaw + (drag.x - e.clientX) * 0.015;
  pitch = Math.max(
    -1.55,
    Math.min(1.55, drag.pitch + (e.clientY - drag.y) * 0.015),
  );
  paint();
};
canvas.onlostpointercapture = async (e) => {
  if (e.pointerId !== drag?.id) return;
  const origin = drag;
  drag = null;
  await look(origin.yaw, origin.pitch);
  busy = false;
};
function paint(b = beat(nextMove()), progress = 0) {
  frame = [b, progress];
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
      fn(x * x * (3 - 2 * x));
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
  busy = true;
  wrong = toast = "";
  const b = beat({ ...(!undo && nextMove()), token });
  const score = cross() ? matches : petals,
    previous = score(run.cube);
  await animate(token.endsWith("2") ? 620 : 390, (k) => paint(b, k));
  playSnap(b);
  if (undo) run.undo();
  else run.move(token);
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
  if (done && level >= 5)
    await look(0.46, level === 7 ? -0.72 : cross() ? -0.91 : 1.04);
  else if (undo && isTurn())
    await look(
      level === 1 || (level === 2 && run.count >= 4) ? -0.48 : 0.48,
      0.48,
    );
  else if (level === 2 && run.count === 4) await look(-0.48, 0.48);
  busy = false;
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
function showGoal() {
  const initial = run.history[0];
  preview = {
    cube: initial.apply(guide(initial, cross()).map((a) => a.token)),
    yaw,
    pitch,
  };
  pitch = cross() ? -0.93 : 1.06;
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
  action(t("練習に戻る", "Back to my cube"), () => {
    yaw = preview.yaw;
    pitch = preview.pitch;
    preview = null;
    render();
  });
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
              "下のボタンで、矢印の通りに回せます。\n4回でひとつの技です。",
              "Tap the button to follow the arrows.\nFour moves make one skill.",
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
            "白を下へ。辺の横色と真ん中も揃えよう。",
            "White goes below. Match each side to its center.",
          )
        : t(
            "上から見て、黄色の隣に白い辺を集めよう。",
            "Gather white edges next to the yellow center on top.",
          );
  }
  if (a) action(labels[a.token], () => move(a.token));
  else {
    $("#actions").className = "free";
    const tokens = cross()
      ? ["U", "U'", "F2", "Dw", "Dw'", "Dw2"]
      : ["U", "U'", "F", "F'", "L'", "L", "R", "R'", "y"];
    for (const tok of tokens) action(labels[tok], () => move(tok), "");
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
  busy = true;
  const b = beat(nextMove());
  await animate(940, (k) => paint(b, k));
  await new Promise((resolve) => setTimeout(resolve, 650));
  paint();
  busy = false;
}
function question() {
  const center = level === 3,
    edge = level === 4;
  $("#title").textContent = center
    ? t("真ん中に注目。", "Watch the center.")
    : edge
      ? t("この辺は何色でできてる？", "How many colors on an edge?")
      : t("この白十字、完成？", "Is this cross complete?");
  const message = $("#message");
  if (center && !run.count) {
    message.textContent = t(
      "上の真ん中は黄色。上段を回しても同じかな？",
      "The top center is yellow. What happens if we turn the top?",
    );
    action(t("上段を回す ←", "Turn top ←"), () => move("U"));
    return;
  }
  message.textContent =
    wrong ||
    (center
      ? t(
          "上の面を揃えるなら、何色？",
          "What color will the top be when solved?",
        )
      : edge
        ? t(
            "手前と右の間。少し出ている部品を見てみよう。",
            "Look at the raised piece between front and right.",
          )
        : t(
            "下の白と、横の色を見比べてください。",
            "Check the white cross underneath and the colors on the sides.",
          ));
  const choices = center
    ? t(["青", "黄", "赤"], ["Blue", "Yellow", "Red"])
    : edge
      ? t(["1色", "2色", "3色"], ["One", "Two", "Three"])
      : t(["完成", "まだ"], ["Yes", "Not yet"]);
  choices.forEach((label, i) =>
    action(
      label,
      () => {
        if (i !== 1) {
          wrong = center
            ? t(
                "周りが動いても、真ん中の黄色は同じです。",
                "The yellow center stayed in place.",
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
    level < 3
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
      "面を回しても、6つの真ん中の位置関係は同じ。上は黄色の面になります。",
      "Face turns leave the six centers in place. Yellow belongs around yellow.",
    ),
    t(
      "白とオレンジの辺は、白とオレンジの真ん中の間が帰る場所です。",
      "This edge belongs between the white and orange centers.",
    ),
    t(
      "4枚の花びらが咲きました。ここから白い面へ運びます。",
      "Four petals! Now send them down to the white side.",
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
  ][level];
  if (free())
    message.textContent += t(" ヒント " + assists + "回", " Hints: " + assists);
  if (level === 2) {
    $("#meter").textContent = t(
      "地図で7つのゴールを確認できます",
      "See all seven goals on the map",
    );
  }
  action(
    level === 9
      ? t("別の配置で挑戦", "Another scramble")
      : t("次へ　", "Next · ") + names[level + 1],
    () =>
      start(
        level === 9 ? 8 : level + 1,
        [3, 4, 5, 8].includes(level)
          ? run.cube
          : level === 6
            ? run.cube.turn("D")
            : undefined,
      ),
  );
  if ([5, 6, 7, 8, 9].includes(level))
    tool(t("横を見る", "See sides"), async () => {
      busy = true;
      await look(yaw + Math.PI / 2, pitch);
      busy = false;
    });
}
function render() {
  $("#actions").replaceChildren();
  $("#tools").replaceChildren();
  $("#meter").replaceChildren();
  $("#actions").className = "";
  $("#toast").textContent =
    toast ||
    ((free() || level === 3) && !done
      ? t("ドラッグで裏側を見る", "Drag to inspect")
      : "");
  $("#tag").textContent =
    level < 3
      ? "TRY  ·  0" + (level + 1) + " / 03"
      : level < 5
        ? "DISCOVER  ·  0" + (level - 2)
        : level === 7
          ? "CHECK  ·  02"
          : (free() ? "PRACTICE" : "STEP") +
            "  ·  0" +
            (cross() ? 2 : 1) +
            " / 07";
  if (preview) {
    $("#toast").textContent = t(
      "見本 · ドラッグで確認",
      "Goal · Drag to inspect",
    );
    goalCard();
    return;
  }
  if (isTurn() || level === 3 || level === 7)
    tool(t("一手戻す", "Undo"), () =>
      move(inverse([run.tokens.at(-1)])[0], true),
    ).disabled = !run.count;
  if (done) success();
  else if (isTurn()) guided();
  else question();
  tool(t("やり直す", "Restart"), () => start(level, run.history[0]));
  paint();
}
$("#brand").textContent = t("4手メソッド", "Four Moves");
$("#map").textContent = t("地図 ☰", "Map ☰");
$("#map").onclick = () => {
  if (busy) return;
  $("dialog h2").textContent = t("7つのゴール", "Seven goals");
  $("#list").replaceChildren();
  names.forEach((name, i) =>
    button(
      "#list",
      (i === 5 ? "01　" : i === 6 ? "02　" : "") + name,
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
