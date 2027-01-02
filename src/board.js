import {
  Cube,
  stickerGeometry as stickers,
  EDGES,
  CORNERS,
  FACES,
} from "./engine/cube.js";
export const standard = new Cube().turn("x2");
export const names = {
  W: "白",
  B: "青",
  Y: "黄",
  R: "赤",
  G: "緑",
  O: "オレンジ",
};
export const colors = {
  W: "#f4f4f0",
  B: "#2563c8",
  Y: "#f5c83b",
  R: "#d93d3d",
  G: "#1e9654",
  O: "#e87324",
};
export const faces = ["F", "R", "B", "L", "U", "D"];
export const jp = { F: "正面", R: "右", B: "奥", L: "左", U: "上", D: "下" };
export const grids = {};
for (const f of FACES) {
  grids[f] = [];
  stickers.forEach(({ point: [x, y, z], face }, i) => {
    if (face !== f) return;
    const [col, row] = {
      U: [x, z],
      D: [x, -z],
      F: [x, -y],
      B: [-x, -y],
      L: [z, -y],
      R: [-z, -y],
    }[f];
    grids[f][4 + row * 3 + col] = i;
  });
}
export function standardGrip(cube) {
  for (const tip of ["", "x", "x2", "x'", "z", "z'"])
    for (const turn of ["", "y", "y2", "y'"]) {
      const next = cube.apply([tip, turn].filter(Boolean));
      if (next.center("U") === "Y" && next.center("F") === "B") return next;
    }
  throw Error("Unsupported center colors");
}

export function validate(c) {
  const ref = standard;
  if (faces.some((f) => c.center(f) !== ref.center(f)))
    throw Error("黄色を上、青を正面にして入力してください。");
  for (const [k, name] of Object.entries(names))
    if (c.key.split(k).length !== 10)
      throw Error(name + "のマスが９枚になるよう見直してください。");
  let parity = 0;
  for (const list of [EDGES, CORNERS]) {
    let twist = 0,
      seen = [];
    const ring = (p) =>
      p.startsWith("D") && p.length === 3 ? p[0] + p[2] + p[1] : p;
    for (const p of list) {
      const home = ref.locate(c.piece(p));
      const fail = () => {
        throw Error(
          [...p].map((f) => jp[f]).join("・") +
            "の" +
            (p.length === 2 ? "辺" : "角") +
            "と、各面の上下を見直してください。",
        );
      };
      if (!home || seen.includes(home)) fail();
      parity += seen.filter((x) => list.indexOf(x) > list.indexOf(home)).length;
      seen.push(home);
      const target = [...ring(home)].map((f) => ref.center(f)).join("");
      const actual = [...ring(p)].map((f) => c.sticker(p, f)).join("");
      const n = (target + target).indexOf(actual);
      if (n < 0) fail();
      twist += n;
    }
    if (twist % list[0].length)
      throw Error(
        list === EDGES
          ? "辺の向きが合いません。２色の位置を見直してください。"
          : "角のねじれが合いません。３色の位置を見直してください。",
      );
  }
  if (parity % 2)
    throw Error(
      "部品の並びが合いません。特に奥と下面の向きを確認してください。",
    );
  return c;
}
