import { wording } from "./preview.js";
import { textbook } from "./lesson.js";
import { script } from "./script.js";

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
    // Allow each of the four spoken directions to land before the next one.
    const lead =
      s.id === "26" ? 0.26 : s.id === "30" ? 0.21 : preview ? 1.45 : 0.48;
    const slow = ["26", "30"].includes(s.id);
    const tick = Math.max(
      slow ? 1.08 : moves.length > 4 ? 0.52 : 0.76,
      Math.min(
        slow ? 2.7 : moves.length >= 4 ? 0.83 : 1.65,
        (slot - lead) / Math.max(1, moves.length),
      ),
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
  // Keep a single view across individual turns. Only tilt for the lower
  // corners and return to the opening pose during the final celebration.
  const pan = ease(Math.min(1, elapsed / 1.5));
  const underside =
    s.id === "66"
      ? pan
      : s.id === "90"
        ? 1 - pan
        : s.step >= 6 && s.id !== "65"
          ? 1
          : 0;
  const showPath = !!(
    b.preview &&
    i === 0 &&
    (s.still || elapsed < s.lead - 0.28)
  );
  return {
    b: { ...b, showPath, noArrow: showPath },
    t,
    yaw: 0.5,
    pitch: 0.47 - 0.88 * underside,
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
