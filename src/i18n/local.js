import * as en from "./en.js";
import { titles as jaTitles, goals as jaGoals } from "../lesson.js";
import { jp as jaFaces, names as jaNames } from "../board.js";
export const english =
  typeof document !== "undefined" && document.documentElement.lang === "en";
export const titles = english ? en.chapters : jaTitles,
  goals = english ? en.goals : jaGoals,
  names = english ? en.names : jaNames,
  jp = english ? en.faces : jaFaces;
export const plan = (b) => (english ? en.englishPlan(b) : b);
export const scene = (s) =>
  english
    ? { ...s, title: en.lessons[s.id][0], voice: en.lessons[s.id][1] }
    : s;
export function subtitle(s, f) {
  if (!english) return f;
  const b = f.b;
  return {
    ...f,
    voice: f.exhibit
      ? en.goals[s.step - 1]
      : s.aside && f.voice === s.aside.text
        ? en.asides[s.extra]
        : s.voice,
    b: {
      ...b,
      hand: b.hand ? (b.hand === "右" ? "Right" : "Left") : "",
      caption: b.token ? en.instruction(b.token) : "",
    },
    effect: f.effect && { ...f.effect, label: en.wins[s.step - 1] },
  };
}
