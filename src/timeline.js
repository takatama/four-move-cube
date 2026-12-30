import { turnEase } from "./motion.js";
import { wording } from "./preview.js";
import { textbook } from "./lesson.js";
import { direct, schedule, sideChecks } from "./direction.js";
import { examples } from "./demonstration.js";
import { script, asides, goals } from "./script.js";

export function timeline(audio) {
  const beats = textbook();
  let elapsed = 0;
  const direction = direct(beats);
  const rows = script.map((s, index) => {
    const clip = audio[s.id];
    if (!clip || clip.text !== s.voice || !(clip.duration > 0))
      throw Error("音声を再生成してください " + s.id);
    const intro =
      script[index - 1]?.step !== s.step ? audio["goal" + s.step] : null;
    if (script[index - 1]?.step !== s.step && intro?.text !== goals[s.step - 1])
      throw Error("ゴール音声 " + s.step);
    const prefix = intro ? intro.duration + 0.65 : 0;
    const goal = intro
      ? beats.findLast((b) => b.step === s.step - 1).after
      : null;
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
      prefix +
      (direction[s.at]?.follow
        ? 2.75
        : s.id === "26"
          ? 0.26
          : s.id === "30"
            ? 0.21
            : preview
              ? 1.45
              : 0.48);
    const slow = ["26", "30"].includes(s.id);
    const tick = Math.max(
      slow ? 1.08 : moves.length > 4 ? 0.52 : 0.76,
      Math.min(
        slow ? 2.7 : moves.length >= 4 ? 0.83 : 1.65,
        (slot + prefix - lead) / Math.max(1, moves.length),
      ),
    );
    const start = elapsed;
    const notes = schedule(
      direction.slice(s.at, s.at + moves.length),
      lead,
      tick,
    );
    const parts = clip.parts?.map((id, i) => ({
      clip: audio[id],
      at: notes[[0, 4, 5][i]].start - [0.36, 0.5, 0.12][i],
    }));
    const last = notes.at(-1);
    const finish = Math.max(
      last ? last.start + last.length : 0,
      ...(parts || []).map((p) => p.at + p.clip.duration),
    );
    const rest = Math.max(prefix + slot + 0.45, finish + 0.42);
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
    const demos = last?.column ? examples(moves.at(-4)) : null;
    const demoTick = demos
      ? Math.max(0.78, Math.min(1.16, (aside.duration - 2.15) / 4))
      : 0;
    elapsed += Math.max(
      rest +
        (aside
          ? Math.max(aside.duration + 0.55, demos ? 2.8 + 4 * demoTick : 0)
          : 0),
      ...events.map((x) => x.at + x.duration),
    );
    return {
      ...s,
      index,
      prefix,
      intro,
      goal,
      demos,
      demoTick,
      parts,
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
  // Stay overhead across adjacent observations and the positioning turn.
  for (const [i, row] of rows.entries()) {
    if (row.step !== 5 || row.notes[0]?.exchange != null || row.moves[0]?.grip)
      continue;
    const prior = rows[i - 1]?.overhead;
    row.overhead = prior || { from: row.start + row.prefix };
    row.overhead.to = row.end;
  }
  return rows;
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
  const t = note
    ? turnEase((u - 0.21) / 0.72, base.grip, base.token.endsWith("2"))
    : 0;
  const showPath = !!(
    base.preview &&
    i === 0 &&
    (s.still || elapsed < s.lead - 0.28)
  );
  const event = s.events.find(
    (x) => elapsed >= x.at && elapsed < x.at + x.duration,
  );
  const aside = s.aside && elapsed >= s.asideAt;
  const introduction = elapsed < s.prefix;
  const column = aside && note?.column;
  const demoTime = column ? (elapsed - s.asideAt - 1.45) / s.demoTick : 0;
  const demoIndex = column ? Math.min(3, Math.max(0, Math.floor(demoTime))) : 0;
  const demo = column
    ? {
        kind: column.kind,
        landed: ease((demoTime - 3.9) / 0.77),
        pair: s.demos.map((set) => set[demoIndex]),
        index: demoIndex,
        t: turnEase((demoTime - demoIndex - 0.12) / 0.78),
        age: elapsed - s.asideAt,
      }
    : null;
  const overhead = s.overhead
    ? ease((time - s.overhead.from) / 1.42) *
      ease((s.overhead.to - time) / 1.38)
    : 0;
  const exhibit = introduction
    ? {
        cube: s.goal,
        step: s.step,
        age: elapsed,
        remaining: s.prefix - elapsed,
      }
    : null;
  const showBottom =
    s.extra === "cross"
      ? ease((elapsed - s.asideAt) / 1.05) * ease((s.end - time) / 0.95)
      : 0;
  const pitch =
    s.step === 7
      ? 0.47 -
        0.88 *
          (s.firstOfStep
            ? ease((elapsed - s.prefix) / 1.4)
            : s.lastOfStep
              ? ease((s.end - time) / 1.4)
              : 1)
      : 0.47 - 1.73 * showBottom + (Math.PI / 2 - 0.47) * overhead;
  const pulse =
    !introduction && s.step === 1 && !base.grip && !base.preview?.blocked
      ? Math.sin(
          Math.PI *
            clamp(
              (elapsed - s.prefix) / Math.min(0.8, s.lead - s.prefix + 0.1),
            ),
        )
      : 0;
  const clean = !!(event || aside);
  const b = {
    ...base,
    ...((clean || overhead > 0) && t === 1
      ? { before: base.after, token: null }
      : {}),
    goal: event?.kind === "win" && [1, 4].includes(s.step) ? s.step : null,
    showPath,
    noArrow: showPath || clean || overhead > 0.2,
    overhead,
    follow: note?.follow,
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
    yaw: 0.5 * (1 - overhead),
    demo,
    exhibit,
    pitch,
    i,
    note,
    u,
    check,
    column,
    voice: introduction ? s.intro.text : aside ? s.aside.text : s.voice,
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
