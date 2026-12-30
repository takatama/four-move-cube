import { muted, setMuted } from "./sound.js";
import clips from "./audio.json" with { type: "json" };
import { present } from "./stage.js";
import { frame, timeline } from "./timeline.js";
import { titles, scene, subtitle } from "./i18n/local.js";
import { illustrate } from "./presentation.js";
const rows = timeline(clips).map(scene),
  duration = rows.at(-1).end;
const $ = (id) => document.getElementById(id);
const media = document.querySelector("audio"),
  canvas = document.querySelector("canvas");
const fmt = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const buttons = titles.map((title, i) => {
  const s = rows.find((s) => s.step === i + 1);
  const btn = document.createElement("button");
  btn.innerHTML =
    "<i>0" + (i + 1) + "</i>" + title + "<span>" + fmt(s.start) + "</span>";
  btn.onclick = () => jump(s.index);
  document.querySelector("nav").append(btn);
  return btn;
});
for (const s of rows)
  $("scene").add(new Option(s.index + 1 + "　" + s.title, s.index));
$("seek").max = duration;
let current, raf, lastFrame;
function render(time) {
  const s = rows.find((s) => time < s.end) || rows.at(-1);
  if (current !== s) {
    current = s;
    $("study").href = "./practice.html?scene=" + s.id;
    $("chapter").textContent = "0" + s.step + "　" + titles[s.step - 1];
    $("scene").value = s.index;
    $("title").textContent = s.title;
    $("line").textContent = s.voice;
    buttons.forEach((btn, i) =>
      btn.classList.toggle("active", i + 1 === s.step),
    );
    $("prev").disabled = !s.index;
    $("next").disabled = s === rows.at(-1);
  }
  const state = frame(s, time);
  const { b, t, yaw, pitch, i } = state;
  // Do not repaint a paused cube at the screen refresh rate during narration.
  const signature = [
    s.index,
    i,
    t,
    yaw,
    pitch,
    b.showPath,
    b.pulse,
    b.clean,
    b.whiteCross,
    state.demo?.landed,
    state.demo?.index,
    state.demo?.t,
    state.exhibit?.age,
    state.effect?.age,
    canvas.clientWidth,
    canvas.clientHeight,
    devicePixelRatio,
  ].join("/");
  if (signature !== lastFrame) {
    illustrate(canvas, state);
    lastFrame = signature;
  }
  present(s, subtitle(s, state));
  $("seek").value = time;
  $("clock").textContent = fmt(time) + " / " + fmt(duration);
}
function refresh() {
  cancelAnimationFrame(raf);
  render(media.currentTime);
  if (!media.paused) raf = requestAnimationFrame(refresh);
}
function seek(time) {
  media.currentTime = time;
  render(time);
}
function jump(i) {
  seek(rows[Math.max(0, Math.min(i, rows.length - 1))].start + 0.001);
}
$("seek").oninput = (e) => seek(+e.target.value);
$("scene").onchange = (e) => jump(+e.target.value);
$("prev").onclick = () => jump(current.index - 1);
$("next").onclick = () => jump(current.index + 1);
media.muted = muted();
$("sound").textContent = muted() ? "音声オフ" : "音声オン";
$("sound").onclick = () => {
  setMuted(!media.muted);
  $("sound").textContent = (media.muted = !media.muted)
    ? "音声オフ"
    : "音声オン";
};
$("rate").onchange = (e) => (media.playbackRate = +e.target.value);
$("play").onclick = async () => {
  if (!media.paused) return media.pause();
  if (media.ended || media.currentTime >= duration) seek(0);
  try {
    await media.play();
  } catch (e) {
    if (e.name !== "AbortError")
      $("line").textContent =
        "音声を読み込めませんでした。ページを開き直してください。";
  }
};
media.onplay = media.onpause = () => {
  $("play").textContent = media.paused ? "▶" : "Ⅱ";
  $("play").ariaLabel = media.paused ? "再生" : "一時停止";
  refresh();
};
media.onseeked = refresh;
window.addEventListener("resize", refresh);
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,button,a")) return;
  const id = { ArrowRight: "next", ArrowLeft: "prev", " ": "play" }[e.key];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
refresh();
$("again").onclick = () => {
  jump(current.index);
  if (media.paused) $("play").click();
};
const params = new URLSearchParams(location.search);
const requested = params.get("scene");
const target = rows.find((s) => s.id === requested);
if (target) {
  const openScene = () =>
    seek(
      target.start +
        (params.get("part") === "column" && target.demos ? target.asideAt : 0) +
        0.001,
    );
  if (media.readyState) openScene();
  else
    media.addEventListener("loadedmetadata", openScene, {
      once: true,
    });
}
