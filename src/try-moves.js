import { IS, MIRIS, inverse } from "./engine/cube.js";
export const demoHands = { right: IS, left: MIRIS, final: [...IS, ...IS] };
export const setup = (name) => inverse(demoHands[name]).join(" ");
const paths = {
  U: ["top", "left"],
  "U'": ["top", "right"],
  R: ["right", "up"],
  "R'": ["right", "down"],
  L: ["left", "down"],
  "L'": ["left", "up"],
};
export const steps = (hand) =>
  demoHands[hand].map((move) => ({
    move,
    lane: paths[move][0],
    dir: paths[move][1],
  }));
