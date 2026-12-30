import { timeline, frame, cue } from "./timeline.js";
import { titles } from "./lesson.js";
import { illustrate } from "./presentation.js";
import clips from "./audio.json" with { type: "json" };
const scenes = timeline(clips);
const cube = document.createElement("canvas");
cube.style.cssText = "width:700px;height:570px";
document.body.appendChild(cube);
const screen = document.createElement("canvas");
screen.width = 720;
screen.height = 1080;
const ctx = screen.getContext("2d");
function label(txt, y, size, bold = false, color = "#123f36") {
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = (bold ? "700 " : "") + size + "px 'Noto Sans CJK JP'";
  ctx.fillText(txt, 360, y, 670);
}
let last;
window.framesAt = (start, end, fps) => {
  const out = [];
  for (let j = start; j < end; j++) {
    const sec = j / fps;
    const s = scenes.find((s) => sec < s.end) || scenes.at(-1);
    const state = frame(s, sec);
    const { b, t, yaw, pitch, i, voice, effect, column, note } = state;
    const key = [
      s.index,
      i,
      t,
      yaw,
      pitch,
      b.showPath,
      b.noArrow,
      voice,
      b.pulse,
      effect?.kind,
      state.demo?.landed,
      state.demo?.index,
      state.demo?.t,
      state.exhibit?.age,
      state.effect?.age,
    ].join(",");
    if (key === last) continue;
    last = key;
    illustrate(cube, state);
    ctx.fillStyle = "#eef7f1";
    ctx.fillRect(0, 0, 720, 1080);
    ctx.fillStyle = "#09483e";
    ctx.fillRect(0, 0, 720, 85);
    label(
      "４手メソッド    /    0" + s.step + "    " + titles[s.step - 1],
      56,
      31,
      true,
      "white",
    );
    label(
      state.exhibit
        ? "完成見本　" + titles[s.step - 1]
        : column
          ? "コラム　左右の選び方"
          : s.title,
      158,
      41,
      true,
    );
    ctx.drawImage(cube, 10, 168);
    ctx.fillStyle =
      b.preview?.blocked && b.showPath
        ? "#ac3138"
        : b.showPath
          ? "#633694"
          : "#0b594c";
    ctx.beginPath();
    ctx.roundRect(46, 744, 628, 68, 34);
    ctx.fill();
    label(
      state.exhibit
        ? "まずはゴールを見てみましょう"
        : effect?.label ||
            (effect
              ? "ペア完成 " + effect.count + " / 3"
              : column
                ? "左の４手　　　　右の４手"
                : note?.exchange != null
                  ? "右の４手　・　上　・　右の４手"
                  : cue(s, b)),
      790,
      30,
      true,
      "white",
    );
    const lines = voice.match(/.{1,19}[、。！？]?/gu);
    lines.forEach((l, k) => label(l, 880 + k * 48, 32));
    label(
      s.id === "90"
        ? "MirIS by Conrad Rider    /    教材制作　高玉 広和"
        : b.lock
          ? "持ち替えずに  ・  途中で崩れても大丈夫"
          : "Four Moves at a Time     /     " +
            (s.at + (s.still ? 0 : i + 1)) +
            "  of  171",
      1040,
      23,
      false,
      "#49766a",
    );
    ctx.fillStyle = "#0c8d76";
    ctx.fillRect(0, 1070, (720 * sec) / scenes.at(-1).end, 10);
    out.push([j, screen.toDataURL("image/jpeg", 0.94).split(",")[1]]);
  }
  return out;
};
