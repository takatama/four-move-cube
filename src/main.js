import { leftHand, isPair } from "./direction.js";
import { slotAt } from "./engine/conditions.js";
import { turnEase } from "./motion.js";
import { playSnap, playShimmer, unlock } from "./sfx.js";
import { muted, setMuted } from "./sound.js";
import { wording } from "./preview.js";
import { solve } from "./engine/solver.js";
import { setupReader, reader, options, inspect } from "./interaction.js";
import { textbook } from "./lesson.js";
import { Cube, IS, MIRIS } from "./engine/cube.js";
import { scramble } from "./engine/scramble.js";
import { standard, validate, colors, grids, faces } from "./board.js";
import {
  plan as adapt,
  titles,
  goals,
  names,
  jp,
  english,
} from "./i18n/local.js";
import { preview as englishPreview } from "./i18n/en.js";
import { compile, instruction } from "./lesson.js";
import { draw } from "./view.js";
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector("canvas");
const paths = {
  help: "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.2",
  cube: "M12 2 22 7V17L12 22 2 17V7ZM2 7 12 12 22 7M12 12V22",
  home: "M3 11a9 9 0 1 1 1 6M3 4v7h7",
  edit: "M4 7h8m5 0h3M4 17h3m5 0h8M15 4v6M9 14v6",
  net: "M1 9h22v6H1zM7 3h5v18H7zM18 9v6",
  drag: "M12 2v20M2 12h20M8 6l4-4 4 4m-8 12 4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4",
  mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6",
  voice: "M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-10q6 7 0 14",
  repeat: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  play: "M6 3v18l14-9z",
  pause: "M8 4v16m8-16v16",
  save: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5 0 3 3 5-6",
  close: "M6 6l12 12M6 18 18 6",
};
const icon = (k) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const dot = (k) => '<i class="dot" style="background:' + colors[k] + '"></i>';
const demo = (seed) => standard.apply(scramble({ seed }).moves);
let initial,
  beats,
  idx = 0,
  label,
  yaw,
  pitch,
  auto = false,
  busy = false,
  epoch = 0,
  voice = false,
  trial = "",
  paint,
  side,
  ink;
let legacy = false,
  bookBeats,
  reading = false,
  prior,
  selectedScene,
  answered = -1,
  challenge = false;
const reference = () => (bookBeats ??= adapt(textbook()));
const asking = () =>
  !reading && challenge && current().quiz && idx !== answered;
function openBook() {
  if (reading) {
    const { c, label, idx, trial } = prior;
    load(c, label, idx, trial, legacy);
    return;
  }
  prior = { c: initial, label, idx, trial };
  stop();
  reading = true;
  trial = "";
  beats = reference();
  idx = 0;
  selectedScene = null;
  label = "171手の見本";
  home(false);
  update();
}
$("book").onclick = openBook;
setupReader((s) => {
  selectedScene = s.id;
  jump(s.at);
});
const key = "miris.lesson.v1";
const safeLabels = [
  "見本のキューブ",
  "手元のキューブ",
  "練習キューブ",
  "指定した配置",
  "４手の練習",
];
function load(c, name, i = 0, practice = "", resumeLegacy = false) {
  stop();
  const plan = practice
    ? Array(6)
        .fill(practice === "右" ? IS : MIRIS)
        .flat()
        .map((token, j) => {
          const before = c;
          c = c.turn(token);
          return {
            token,
            hand: practice,
            j: j % 4,
            before,
            after: c,
            step: 2,
            caption: instruction(token),
            focus: [],
            why: "同じ４手を６組続けると、最初の配置に戻ります。",
          };
        })
    : compile(c, solve(c, { legacy: resumeLegacy }));
  legacy = resumeLegacy;
  reading = false;
  answered = -1;
  initial = plan[0]?.before || c;
  beats = adapt(plan);
  idx = Math.min(Math.max(0, i), beats.length);
  label = name;
  trial = practice;
  $("modal").close();
  home(false);
  update();
}
const current = () =>
  beats[idx] || { before: beats.at(-1)?.after || initial, focus: [], step: 6 };
let previewing = false,
  manualView = false,
  panFrame;
function render(t = 0) {
  const b = current();
  const showPath = !!(previewing && b.preview?.blocked && !asking() && !t);
  const inspectTarget = previewing && b.preview && !b.preview.blocked && !t;
  draw(
    canvas,
    {
      ...b,
      showPath,
      noArrow: asking() || !!inspectTarget,
      destination: !!inspectTarget,
      target: inspectTarget ? [b.preview.to] : b.target,
    },
    yaw,
    pitch,
    t,
  );
}
function workingView() {
  const b = current(),
    prev = beats[idx - 1];
  const paired = prev?.j === 3 && isPair(prev);
  const left = leftHand(b) || (!b.hand && paired && leftHand(prev));
  return [
    left ? (paired || isPair(b) ? -0.36 : 0) : 0.57,
    paired ? 0.68 : 0.41,
  ];
}
function adjustView() {
  if (manualView) return;
  cancelAnimationFrame(panFrame);
  const [toYaw, toPitch] = workingView();
  if (yaw === toYaw && pitch === toPitch) return;
  const fromYaw = yaw,
    fromPitch = pitch,
    start = performance.now();
  function pan(now) {
    const u = Math.max(0, Math.min(1, (now - start) / 400));
    const a = u * u * (3 - 2 * u);
    yaw = fromYaw + (toYaw - fromYaw) * a;
    pitch = fromPitch + (toPitch - fromPitch) * a;
    render();
    if (u < 1) panFrame = requestAnimationFrame(pan);
  }
  panFrame = requestAnimationFrame(pan);
}
function showRoute(on) {
  const p = current().preview;
  previewing = !!(on && p && !asking());
  $("route").hidden = !p || !!asking();
  if (p) {
    $("routeText").textContent = previewing
      ? english
        ? englishPreview(p)
        : wording(p)
      : "矢印の向きに回す";
    $("route").className = previewing
      ? p.blocked
        ? "blocked"
        : "preview"
      : "";
    $("switchPath").textContent = previewing
      ? p.blocked
        ? "回し方を見る"
        : "矢印に戻す"
      : p.kind === "space"
        ? "真上を確認"
        : "行き先を確認";
  }
  render();
}
$("switchPath").onclick = () => {
  const on = !previewing;
  stop();
  update();
  showRoute(on);
};
function home(redraw = true) {
  cancelAnimationFrame(panFrame);
  manualView = false;
  [yaw, pitch] = workingView();
  if (redraw) render();
}
function save() {
  if (reading) return;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        c: initial.key,
        version: legacy ? 1 : 2,
        label,
        labelId: safeLabels.indexOf(label),
        idx,
        trial,
        handId: trial ? (trial === "右" ? 1 : 2) : 0,
        speed: $("speed").value,
      }),
    );
  } catch {
    $("save").textContent = "この環境では進み具合を保存できません";
  }
}
function update() {
  const b = current(),
    s = b.step,
    done = idx === beats.length;
  document.body.dataset.side = b.hand
    ? b.hand === "右"
      ? "right"
      : "left"
    : "";
  $("book").textContent = reading ? "練習に戻る" : "教科書";
  $("reader").hidden = !reading;
  $("save").textContent = reading
    ? "見本では練習の進み具合を保持します"
    : "この端末に進み具合を自動保存";
  if (reading) reader(beats, idx, selectedScene);
  document.querySelector("a.over").href = reading
    ? "./index.html?scene=" + $("scene").value
    : "../learn/";
  $("mode").innerHTML = icon("edit") + label;
  $("steps").replaceChildren(
    ...titles.map((name, k) => {
      const el = document.createElement("button"),
        pos = beats.findIndex((t) => t.step === k);
      el.innerHTML = "<b>" + (k < s || done ? "✓" : k + 1) + "</b>" + name;
      el.className = k === s && !done ? "active" : k < s || done ? "done" : "";
      el.disabled = pos < 0;
      el.title = name + (pos < 0 ? "（操作不要）" : "");
      el.setAttribute("aria-label", el.title);
      el.onclick = () => jump(pos);
      return el;
    }),
  );
  $("steps").style.display = trial ? "none" : "";
  $("orientation").innerHTML = ["U", "F"]
    .map((f) => jp[f] + dot(b.before.center(f)) + names[b.before.center(f)])
    .join("　");
  $("step").textContent = done
    ? "FINISH"
    : trial
      ? "PRACTICE"
      : "STEP 0" + (s + 1);
  $("title").textContent = done
    ? trial
      ? "練習終了"
      : "６面完成！"
    : trial
      ? trial + "の４手"
      : titles[s];
  $("goal").textContent = done
    ? trial
      ? "６組の動きで、最初の配置に戻りました。"
      : "６つの面が、それぞれ１色にそろいました。"
    : trial
      ? "手の動きを覚える練習です。そろった状態から始めます。"
      : goals[s];
  $("tag").textContent = done
    ? "おつかれさまでした"
    : b.grip
      ? "持ち替え"
      : b.hand
        ? (trial ? 1 + Math.floor(idx / 4) + "組目 ・ " : "") +
          b.hand +
          "の４手　" +
          (b.j + 1) +
          " / 4" +
          (b.group ? "　" + b.group + " / " + b.total + " 組目" : "")
        : "次の動き";
  $("caption").textContent = done
    ? trial
      ? "レッスンに進みましょう"
      : "おめでとうございます！"
    : b.caption;
  $("why").textContent = done ? "「展開図」で６面を確認できます。" : b.why;
  if (b.intro) $("goal").textContent = b.intro;
  const question = asking();
  options(b, modal, reference, question, () => {
    answered = idx;
    update();
  });
  if (question) {
    $("tag").textContent = "自分で判断";
    $("caption").textContent = "どちらの４手？";
    $("why").textContent = "左右を選んでから、手を動かしましょう。";
  }
  $("group").hidden = !b.hand || !!question;
  $("group").textContent = b.j ? "残り" + (4 - b.j) + "手" : "４手進む";
  $("next").disabled = $("replay").disabled = !!question;
  $("strip").textContent = b.lock
    ? "持ち方を固定　" +
      (b.cycle
        ? "途中の崩れは正常です（" + b.cycle + "/6 組）"
        : "右の４手以外は下段だけ")
    : b.grip
      ? "層をずらさず、全体を動かします。"
      : "";
  $("counter").innerHTML =
    "<b>" +
    (done ? "完了" : "手順 " + (idx + 1) + " / " + beats.length) +
    "</b><span>" +
    Math.round((100 * idx) / (beats.length || 1) + (beats.length ? 0 : 100)) +
    "%</span>";
  $("seek").max = beats.length;
  $("seek").value = idx;
  $("seek").style.setProperty("--pct", (100 * idx) / (beats.length || 1) + "%");
  $("next").innerHTML = (done ? "次の練習へ" : "次の一手") + icon("right");
  $("back").disabled = !idx;
  $("replay").disabled = $("play").disabled = done || !!question;
  $("play").innerHTML = auto
    ? icon("pause") + "一時停止"
    : icon("play") + "自動再生";
  $("voice").innerHTML = voice
    ? icon("voice") + "音声オン"
    : icon("mute") + "音声オフ";
  $("voice").ariaLabel = voice ? "音声オフにする" : "音声オンにする";
  adjustView();
  showRoute(!!b.preview?.blocked);
  save();
}
function stop() {
  epoch++;
  auto = busy = false;
  window.speechSynthesis?.cancel();
}
function jump(i) {
  stop();
  answered = -1;
  idx = Math.max(0, Math.min(beats.length, i));
  update();
}
function speak(msg) {
  if (muted() || !voice || !msg) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(
      english ? msg : msg.replace("90°", "90度").replaceAll("４手", "よんて"),
    );
    u.lang = english ? "en-US" : "ja-JP";
    u.rate = Math.min(1.4, Math.max(0.75, +$("speed").value));
    u.onend = resolve;
    u.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error)) {
        voice = false;
        $("voice").innerHTML = icon("mute") + "音声なし";
        $("voice").title =
          "日本語の音声を再生できませんでした。端末の音声設定をご確認ください。";
      }
      resolve();
    };
    speechSynthesis.speak(u);
    setTimeout(resolve, Math.max(8000, msg.length * 420));
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
$("group").onclick = () => {
  if (!auto && !busy && current().hand) run(false, 4 - current().j);
};
async function run(preview = false, remaining = 1) {
  if (busy || !beats[idx] || asking()) return;
  unlock();
  busy = true;
  const version = ++epoch,
    grouped = remaining > 1;
  do {
    const b = current(),
      ms = 1000 / +$("speed").value;
    if (auto && voice && (b.first || b.intro || b.compare)) {
      await speak(
        reading && b.first
          ? $("sceneNote").textContent
          : (b.intro || "") + b.why,
      );
      if (version !== epoch) return;
    }
    const hasGuide = previewing;
    if (hasGuide) {
      if (auto) await sleep(Math.max(950, ms));
      if (version !== epoch) return;
      previewing = false;
      showRoute(false);
      await sleep(Math.max(420, ms * 0.46));
      if (version !== epoch) return;
    }
    const spoken = speak(auto || grouped ? (b.voice ?? b.caption) : b.caption);
    await sleep(ms * (auto ? 0.5 : 0.12));
    if (version !== epoch) return;
    cancelAnimationFrame(panFrame);
    if (!manualView) [yaw, pitch] = workingView();
    const start = performance.now(),
      duration = ms * (b.token.endsWith("2") ? 1.15 : 0.83);
    let snapped = false;
    await new Promise((resolve) => {
      function frame(now) {
        if (version !== epoch) return resolve();
        const n = Math.min(1, Math.max(0, (now - start) / duration));
        if (n >= 0.88 && !snapped) {
          snapped = true;
          playSnap(b);
        }
        render(turnEase(n, b.grip, b.token.endsWith("2")));
        if (n < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    await spoken;
    if (version !== epoch) return;
    if (preview) {
      await sleep(750);
      if (version !== epoch) return;
      showRoute(hasGuide);
      break;
    }
    idx++;
    if (beats[idx]?.step !== b.step) playShimmer();
    else if (
      b.step === 2 &&
      b.slot &&
      slotAt(b.after, b.slot)?.solved &&
      !slotAt(b.before, b.slot)?.solved
    )
      playShimmer(true);
    remaining--;
    answered = -1;
    const wasAuto = auto;
    if (idx === beats.length || b.warning || asking()) auto = false;
    if (b.warning) {
      update();
      busy = false;
      inspect(current(), modal);
      if (voice) speak(b.result);
      return;
    }
    update();
    if (wasAuto && b.result && voice) await speak(b.result);
    if (version !== epoch) return;
    if (auto || remaining > 0)
      await sleep(
        ms *
          (b.result
            ? 1.65
            : b.j === 3 || b.step !== current().step
              ? 1.5
              : auto
                ? 0.66
                : 0.12),
      );
  } while ((auto || remaining > 0) && version === epoch);
  if (version === epoch) busy = false;
}
function modal(title, html) {
  stop();
  update();
  $("dialogtitle").textContent = title;
  $("content").innerHTML = html;
  $("modal").showModal();
}
$("next").onclick = () => (beats[idx] ? (auto ? jump(idx) : run()) : menu());
$("back").onclick = () => jump(idx - 1);
$("replay").onclick = () => {
  jump(idx);
  run(true);
};
$("play").onclick = () => {
  if (auto || busy) return jump(idx);
  auto = true;
  update();
  run();
};
$("voice").onclick = () => {
  if (!window.speechSynthesis)
    return modal("音声案内", "このブラウザは音声読み上げに対応していません。");
  jump(idx);
  voice = !voice;
  if (voice) {
    setMuted(false);
    soundLabel();
  }
  update();
  if (voice) speak("音声案内を始めます。");
};
$("seek").oninput = (e) => jump(+e.target.value);
$("speed").onchange = save;
$("home").onclick = () => {
  jump(idx);
  showRoute(false);
  home();
};
$("reset").onclick = () => {
  jump(0);
  home();
};
$("close").onclick = () => $("modal").close();
window.onresize = () => render();
let drag;
canvas.onpointerdown = (e) => {
  jump(idx);
  showRoute(false);
  canvas.setPointerCapture(e.pointerId);
  cancelAnimationFrame(panFrame);
  manualView = true;
  drag = [e.clientX, e.clientY, yaw, pitch];
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  yaw = drag[2] - (e.clientX - drag[0]) * 0.01;
  pitch = Math.max(
    -1.56,
    Math.min(1.56, drag[3] + (e.clientY - drag[1]) * 0.01),
  );
  render();
};
canvas.onlostpointercapture = () => (drag = null);
window.onkeydown = (e) => {
  if ($("modal").open || ["SELECT", "INPUT"].includes(e.target.tagName)) return;
  if (e.key === "ArrowLeft") $("back").click();
  if (e.key === "ArrowRight") $("next").click();
  if (e.code === "Space" && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    $("play").click();
  }
};
$("net").onclick = () => {
  const c = current().before;
  modal(
    "今の６面",
    '<p>上と正面の中心を合わせて、手元と見比べましょう。中央の横一列は、左から左面・正面・右面・奥です。</p><div class="map">' +
      ["", "U", "", "", "L", "F", "R", "B", "", "D"]
        .map((f) =>
          f
            ? "<div>" +
              jp[f] +
              '<div class="grid">' +
              grids[f]
                .map(
                  (i) =>
                    '<i title="' +
                    names[c.key[i]] +
                    '" style="background:' +
                    colors[c.key[i]] +
                    '"></i>',
                )
                .join("") +
              "</div></div>"
            : "<div></div>",
        )
        .join("") +
      '</div><button class="outline" id="fix">手元と違うとき</button>',
  );
  $("fix").onclick = () => editor(true);
};
$("new").onclick = $("mode").onclick = menu;
function menu() {
  modal(
    "キューブを設定",
    '<p>実物がある方は、今の６面の色を入力できます。</p><a class="scanLink" href="../scan/">カメラでスキャンする</a><button id="input" class="primary">手元のキューブを入力</button><button class="outline" id="demo">見本で練習</button><button class="outline" id="random">別の配置で練習</button><div class="row"><button id="rh">右の４手を練習</button><button id="lh">左の４手を練習</button></div><details><summary>回転記号から始める</summary><p>黄色が上、青が正面の完成状態から。空白で区切ります。</p><input id="moves" placeholder="例　R U R\' F2" maxlength="800"><button id="apply">適用</button><div id="err" class="error"></div></details>',
  );
  const quiz = document.createElement("button");
  quiz.className = "outline";
  quiz.textContent = challenge
    ? "左右クイズをオフにする"
    : "左右クイズをオンにする";
  quiz.onclick = () => {
    challenge = !challenge;
    answered = -1;
    $("modal").close();
    update();
  };
  if (!reading) $("content").prepend(quiz);
  $("demo").onclick = () => load(demo(29), "見本のキューブ");
  $("random").onclick = () => load(demo(undefined), "練習キューブ");
  $("input").onclick = () => editor(false);
  $("rh").onclick = () => load(standard, "４手の練習", 0, "右");
  $("lh").onclick = () => load(standard, "４手の練習", 0, "左");
  $("apply").onclick = () => {
    try {
      load(
        standard.apply(
          $("moves").value.trim().replaceAll("’", "'").replace(/\bd/g, "Dw"),
        ),
        "指定した配置",
      );
    } catch (e) {
      $("err").textContent = english ? "Check your move notation." : e.message;
    }
  };
}
$("help").onclick = () =>
  modal(
    "使い方",
    '<p>「教科書」で171手の見本と91場面を選べます。「練習に戻る」で元の手順へ。まずは見本で「次の一手」を押してみましょう。明るい部品を追い、白い矢印の向きに回します。紫の円弧と赤い×が出たら、先に上段をよけましょう。「回し方を見る」で実際に回す方向を確認できます。正面から見た方向で案内します。</p><p>「キューブを設定」で実物の色を入力できます。面の真ん中が中心、２色の部品が辺、３色の部品が角です。</p><p>「４手進む」は１組の終わりで止まります。途中なら残りだけを進めます。「キューブを設定」で左右クイズを選ぶと、自分で判断してから動かせます。丸い矢印ボタンは１手の見本を再生して元の表示に戻します。「戻る」で前の盤面を見られます。実物も手で戻してください。</p><p>視点を動かしても案内の向きは変わりません。迷ったら「視点を戻す」。手元と違ったら「展開図」から色を直せます。</p><p>章やスライダーで移動すると画面だけが進みます。音声は端末の日本語読み上げを使います。新しい練習を選ぶと進み具合は上書きされます。</p><small>Conrad Rider 氏の <a href="https://cube.rider.biz/" target="_blank" rel="noopener">MirIS</a> をもとにした独自教材です。</small>',
  );
function editor(fix) {
  let c = current().before;
  if (fix) {
    for (const x of ["", "x", "x2", "x'", "z", "z'"])
      for (const y of ["", "y", "y2", "y'"]) {
        const p = current().before.apply(x + " " + y);
        if (p.center("U") === "Y" && p.center("F") === "B") c = p;
      }
  }
  paint = [...standard.key].map((k, i) => (fix ? c.key[i] : i < 6 ? k : ""));
  side = 0;
  ink = "W";
  modal(
    "６面の色を入力",
    '<p>黄色を上、青を正面に持ちます。右が赤の標準配色に対応しています。色を選んでマスを塗ります。</p><div class="tabs" id="tabs"></div><p id="hint"></p><div id="paint" class="grid"></div><div id="palette" class="palette"></div><p id="error" class="error" role="alert"></p><div class="row"><button id="prev">前の面</button><button class="primary" id="more"></button></div><button id="fill">この面を中心の色で塗る</button>',
  );
  function refresh() {
    const f = faces[side],
      center = standard.center(f);
    $("tabs").innerHTML = faces
      .map(
        (p, i) =>
          '<button class="' +
          (side === i ? "selected" : "") +
          '">' +
          jp[p] +
          (grids[p].every((n) => paint[n]) ? " ✓" : "") +
          "</button>",
      )
      .join("");
    Array.from($("tabs").children).forEach(
      (el, i) =>
        (el.onclick = () => {
          side = i;
          refresh();
        }),
    );
    $("hint").textContent =
      names[center] +
      "の中心を手前に。" +
      (f === "U" ? "緑" : f === "D" ? "青" : "黄色") +
      "の中心がある面を上に。";
    $("paint").replaceChildren(
      ...grids[f].map((n, j) => {
        const el = document.createElement("button");
        el.style.background = colors[paint[n]] || "#c3cfcc";
        el.ariaLabel = j + 1 + "番 " + (names[paint[n]] || "未入力");
        el.disabled = j === 4;
        el.style.opacity = 1;
        el.onclick = () => {
          paint[n] = ink;
          $("error").textContent = "";
          refresh();
        };
        return el;
      }),
    );
    $("palette").innerHTML = Object.keys(colors)
      .map(
        (k) =>
          '<button class="' +
          (k === ink ? "selected" : "") +
          '">' +
          dot(k) +
          names[k] +
          " " +
          paint.filter((x) => x === k).length +
          "</button>",
      )
      .join("");
    Array.from($("palette").children).forEach(
      (el, i) =>
        (el.onclick = () => {
          ink = Object.keys(colors)[i];
          refresh();
        }),
    );
    $("prev").disabled = side === 0;
    $("more").textContent =
      side === 5 || paint.every(Boolean) ? "この配置で始める" : "次の面";
  }
  $("prev").onclick = () => {
    side--;
    refresh();
  };
  $("fill").onclick = () => {
    grids[faces[side]].forEach(
      (n) => (paint[n] = standard.center(faces[side])),
    );
    refresh();
  };
  $("more").onclick = () => {
    if (!paint.every(Boolean)) {
      side =
        side < 5
          ? side + 1
          : faces.findIndex((p) => grids[p].some((n) => !paint[n]));
      refresh();
      return;
    }
    try {
      load(validate(Cube.fromKey(paint.join(""))), "手元のキューブ");
    } catch (e) {
      $("error").textContent = english
        ? "Check the color counts, orientation and piece positions."
        : e.message;
    }
  };
  refresh();
}
try {
  const old = JSON.parse(localStorage.getItem(key));
  if (old?.labelId >= 0 && safeLabels[old.labelId]) {
    old.label = safeLabels[old.labelId];
    old.trial = ["", "右", "左"][old.handId];
  }
  if (
    !old ||
    !safeLabels.includes(old.label) ||
    !["", "右", "左"].includes(old.trial) ||
    !Number.isInteger(old.idx)
  )
    throw Error();
  $("speed").value = old.speed || "1";
  load(
    Cube.fromKey(old.c),
    old.label,
    old.idx,
    old.trial,
    old.version !== 2 && old.idx > 0,
  );
} catch {
  load(demo(29), "見本のキューブ");
}

// Link a movie scene to the same move without overwriting the learner's board.
const params = new URLSearchParams(location.search);
const incoming = params.get("cube");
if (incoming !== null) {
  try {
    const board = validate(Cube.fromKey(incoming));
    if (initial.key !== board.key || label !== "手元のキューブ")
      load(board, "手元のキューブ");
  } catch {
    modal("入力エラー", "スキャンした配色を確認してください。");
  }
}
const requested = !incoming && params.get("scene");
if (requested && [...$("scene").options].some((o) => o.value === requested)) {
  openBook();
  $("scene").value = requested;
  $("scene").dispatchEvent(new Event("change"));
  document.querySelector("a.over").href = "./index.html?scene=" + requested;
}

function soundLabel() {
  $("effects").textContent = muted() ? "効果音オフ" : "効果音オン";
}
$("effects").onclick = () => {
  setMuted(!muted());
  if (muted()) {
    voice = false;
    window.speechSynthesis?.cancel();
    update();
  } else unlock();
  soundLabel();
};
soundLabel();
