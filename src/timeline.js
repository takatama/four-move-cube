import { wording } from "./preview.js";
import { textbook } from "./lesson.js";
import { script } from "./script.js";
import { angle } from "./preview.js";
export function timeline(audio) {
  const beats = textbook();
  let elapsed = 0;
  return script.map((s, index) => {
    const clip = audio[s.id];
    if (!clip || clip.text !== s.voice || !(clip.duration > 0))
      throw Error("音声を再生成してください " + s.id);
    const slot = clip.slot ?? clip.duration;
    const moves = s.moves
      ? beats.slice(s.at, s.at + s.moves.split(" ").length)
      : [];
    const first = beats[s.at];
    const still = moves.length
      ? null
      : {
          ...first,
          before: first?.before || beats.at(-1).after,
          token: null,
          focus: s.pieces.filter((p) => p.length > 1),
          centers: s.pieces.filter((p) => p.length === 1),
          spots: first?.spots?.filter((x) => s.pieces.includes(x.piece)),
          target:
            s.id === "21-intro"
              ? ["FR", "DFR", "LF", "DLF", "RB", "DRB", "BL", "DBL"]
              : first?.target,
          preview: ["7", "48"].includes(s.id) ? first.preview : null,
        };
    const preview = (still || first).preview;
    const lead = preview ? 1.45 : 0.48;
    const slow = ["26", "30"].includes(s.id);
    const tick = Math.max(
      slow ? 1.45 : moves.length > 4 ? 0.6 : 0.85,
      Math.min(slow ? 3 : 1.95, (slot - lead) / Math.max(1, moves.length)),
    );
    const start = elapsed;
    elapsed += Math.max(slot + 0.48, lead + tick * moves.length + 0.42);
    return { ...s, index, clip, still, moves, lead, tick, start, end: elapsed };
  });
}
const ease = (x) => x * x * (3 - 2 * x);
export function frame(s, time) {
  const elapsed = Math.max(0, time - s.start);
  const i = Math.max(
    0,
    Math.min(s.moves.length - 1, Math.floor((elapsed - s.lead) / s.tick)),
  );
  const b = s.still || s.moves[i];
  const u = (elapsed - s.lead) / s.tick - i;
  const t = s.still ? 0 : ease(Math.max(0, Math.min(1, (u - 0.21) / 0.72)));
  const movingLeft =
    b.hand === "左" || b.token?.startsWith("L") || s.id === "29";
  const yaw = movingLeft ? -0.56 : 0.56;
  const pitch =
    s.step === 5 ? 0.64 : s.step === 7 && s.id !== "90" ? -0.39 : 0.43;
  const path = b.preview && i === 0 && (s.still || elapsed < s.lead);
  const a = path ? angle(b.preview) : [yaw, pitch];
  const progress = s.still
    ? 0
    : path
      ? ease(Math.max(0, (elapsed - s.lead + 0.45) / 0.45))
      : 1;
  const showPath = !!path && (s.still || elapsed < s.lead - 0.45);
  return {
    b: { ...b, showPath, noArrow: !!path },
    t,
    yaw: a[0] + (yaw - a[0]) * progress,
    pitch: a[1] + (pitch - a[1]) * progress,
    i,
  };
}
export function cue(s, b) {
  if (b.showPath) return wording(b.preview);
  if (s.still)
    return s.id === "90"
      ? "６面完成"
      : s.id === "76"
        ? "別の角です ・ 持ち替えない"
        : "ここを観察";
  return (
    (b.hand
      ? b.hand +
        "の４手 " +
        (b.group ? b.group + "組目 " : "") +
        (b.j + 1) +
        "/4　"
      : "") + b.caption
  );
}
