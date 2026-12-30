import { wording } from "./preview.js";
import { textbook } from "./lesson.js";
import { direct, schedule, sideChecks } from "./direction.js";
import { script, asides } from "./script.js";

export function timeline(audio) {
  const beats = textbook();
  let elapsed = 0;
  const direction = direct(beats);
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
    const notes = schedule(
      direction.slice(s.at, s.at + moves.length),
      lead,
      tick,
    );
    const last = notes.at(-1);
    const finish = last ? last.start + last.length : 0;
    const rest = Math.max(slot + 0.45, finish + 0.42);
    const extra =
      last?.column?.kind || (last?.win && s.step === 2 ? "cross" : null);
    const aside = extra ? audio[extra] : null;
    if (extra && (!aside || aside.text !== asides[extra]))
      throw Error("コラム音声 " + extra);
    const events = [];
    if (last?.slot)
      events.push({
        kind: "slot",
        at: last.land,
        duration: 1.36,
        ...last.slot,
      });
    if (last?.win)
      events.push({
        kind: "win",
        at: last.land + (last.slot ? 1.45 : extra === "cross" ? 1.35 : 0),
        duration: s.step === 7 ? 2.45 : 1.9,
        label: last.win,
      });
    const asideAt = rest;
    elapsed += Math.max(
      rest + (aside ? aside.duration + 0.55 : 0),
      ...events.map((x) => x.at + x.duration),
    );
    return {
      ...s,
      index,
      totalMoves: beats.length,
      firstOfStep: script[index - 1]?.step !== s.step,
      lastOfStep: script[index + 1]?.step !== s.step,
      clip,
      still,
      moves,
      lead,
      tick,
      start,
      end: elapsed,
      notes,
      events,
      aside,
      asideAt,
      extra,
    };
  });
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export function frame(s, time) {
  const elapsed = Math.max(0, time - s.start);
  const i = Math.max(
    0,
    s.notes.findLastIndex((n) => elapsed >= n.start),
  );
  const note = s.notes[i];
  const base = s.still || s.moves[i];
  const u = note ? (elapsed - note.start) / note.length : 0;
  const t = note ? ease((u - 0.21) / 0.72) : 0;
  const showPath = !!(
    base.preview &&
    i === 0 &&
    (s.still || elapsed < s.lead - 0.28)
  );
  const event = s.events.find(
    (x) => elapsed >= x.at && elapsed < x.at + x.duration,
  );
  const aside = s.aside && elapsed >= s.asideAt;
  const column = aside && note?.column;
  const showBottom =
    s.extra === "cross"
      ? ease((elapsed - s.asideAt) / 1.05) * ease((s.end - time) / 0.95)
      : 0;
  const pitch =
    s.step === 7
      ? 0.47 -
        0.88 *
          (s.firstOfStep
            ? ease(elapsed / 1.4)
            : s.lastOfStep
              ? ease((s.end - time) / 1.4)
              : 1)
      : 0.47 - 1.73 * showBottom;
  const pulse =
    s.step === 1 && !base.grip && !base.preview?.blocked
      ? Math.sin(Math.PI * clamp(elapsed / Math.min(0.8, s.lead + 0.1)))
      : 0;
  const clean = !!(event || aside);
  const b = {
    ...base,
    ...(clean && t === 1 ? { before: base.after, token: null } : {}),
    showPath,
    noArrow: showPath || clean,
    pulse,
    clean,
    whiteCross: showBottom > 0.45,
  };
  const check =
    s.step === 5 && note?.exchange == null && (s.still || t === 0 || t === 1)
      ? sideChecks(t === 1 ? base.after : base.before)
      : null;
  return {
    b,
    t,
    yaw: 0.5,
    pitch,
    i,
    note,
    u,
    check,
    column,
    voice: aside ? s.aside.text : s.voice,
    effect: event && { ...event, age: (elapsed - event.at) / event.duration },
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
