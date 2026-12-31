import { turnEase } from "./motion.js";
import { script } from "./script.js";
import { scene, names } from "./i18n/local.js";
const scenes = script.map(scene);
import { draw } from "./view.js";

import { slotAt } from "./engine/conditions.js";
const $ = (id) => document.getElementById(id);
const btn = (title, fn) => {
  const el = document.createElement("button");
  el.textContent = title;
  el.onclick = fn;
  return el;
};
export function reader(beats, idx, id) {
  const at = scenes.filter((s) => s.at === idx);
  const scene =
    at.find((s) => s.id === id) ||
    at[0] ||
    scenes.find((s) => s.id === beats[idx]?.scene);
  $("scene").value = scene.id;
  $("sceneNote").textContent =
    scene.id === id
      ? scene.voice || scene.title
      : at.length
        ? at.map((s) => s.voice || s.title).join("　")
        : scene.title;
  return scene;
}
export function setupReader(select) {
  for (const [i, s] of scenes.entries())
    $("scene").add(new Option(i + 1 + " / 91　" + s.title, s.id));
  $("scene").onchange = () =>
    select(scenes.find((s) => s.id === $("scene").value));
}
function pairLabel(piece) {
  return [...piece].map((k) => names[k]).join("・");
}
function panes(modal, title, text, items) {
  modal(
    title,
    "<p>" +
      text +
      '</p><div class="panes">' +
      items
        .map(
          ([label]) =>
            "<div><strong>" + label + "</strong><canvas></canvas></div>",
        )
        .join("") +
      '</div><p>確認用の視点です。実物の持ち方は変えません。</p><button class="primary" id="ack">確認して戻る</button>',
  );
  $("ack").onclick = () => $("modal").close();
  document.querySelectorAll(".panes canvas").forEach((el, i) => {
    const [, b, yaw = 0.57, pitch = 0.4] = items[i];
    draw(el, { ...b, noArrow: true }, yaw, pitch);
  });
}
export function inspect(b, modal) {
  const { warning: w, text, focus, spots, left, below } = b.landing;
  const state = { before: b.before, focus, spots };
  if (w) {
    panes(modal, "下を向いたのは別の角", text, [
      [pairLabel(w.piece), { ...state, focus: [w.piece] }, 0.56, 0.58],
      [
        pairLabel(w.down),
        { ...state, focus: [w.down], spots: [{ piece: w.down, color: "Y" }] },
        0.56,
        -0.78,
      ],
    ]);
  } else
    panes(modal, "着地を確認", text, [
      ["手前から", state, left ? -0.57 : 0.57],
      [
        below ? "下から" : "上から",
        state,
        left ? -0.57 : 0.57,
        below ? -1.12 : 1.12,
      ],
    ]);
}
function replayPair(items, reference) {
  const canvases = document.querySelectorAll(".panes canvas");
  const play = btn("両方を４手ずつ再生", () => {
    play.disabled = true;
    const start = performance.now();
    function frame(now) {
      if (!$("modal").open || !play.isConnected) return;
      const time = Math.min(4, (now - start) / 900),
        offset = Math.min(3, Math.floor(time));
      items.forEach(([, b, y, p], i) => {
        const step = reference[reference.indexOf(b) + offset];
        const t = Math.min(1, (time - offset) * 1.17);
        draw(canvases[i], step, y, p, turnEase(t));
      });
      if (time < 4) requestAnimationFrame(frame);
      else {
        play.textContent = "もう一度再生";
        play.disabled = false;
      }
    }
    requestAnimationFrame(frame);
  });
  play.className = "outline";
  $("ack").before(play);
}
export function options(b, modal, reference, quiz, answer) {
  const prompt = $("prompt");
  prompt.replaceChildren();
  const land = $("land");
  land.hidden = !b.landing;
  if (b.landing) {
    land.className = b.landing.warning ? "warn" : "";
    land.replaceChildren(
      b.landing.text + " ",
      btn("見比べる", () => inspect(b, modal)),
    );
  }
  if (quiz) {
    const el = document.createElement("span");
    el.className = "question";
    el.textContent = b.quiz;
    prompt.append(
      el,
      ...["左", "右"].map((side) =>
        btn(side, () => {
          if (side === b.hand) answer();
          else
            el.textContent =
              "もう一度、" +
              (b.compare === "pair"
                ? "下の角"
                : b.compare === "insert"
                  ? "手前の白"
                  : "手前の黄色") +
              "を見てみましょう。";
        }),
      ),
      btn("答え", answer),
    );
    return;
  }
  if (b.compare) {
    prompt.append(
      btn("左右の違い", () => {
        const items = ["左", "右"].map((h) => {
          const sample = reference().find(
            (t) => t.compare === b.compare && t.hand === h,
          );
          return [
            h + "の４手",
            sample,
            h === "左" ? -0.48 : 0.48,
            b.compare === "pair" ? -0.38 : 0.36,
          ];
        });
        panes(
          modal,
          "どちらの４手？",
          {
            pair: "ペアを作るときは下の角がある側。",
            insert: "入れるときは手前の白が見える側。",
            yellow: "黄色を上げるときは手前の黄色がある側。",
          }[b.compare] + "教科書の２つの見本です。",
          items,
        );
        replayPair(items, reference());
      }),
    );
  }
  if (b.target?.length && b.slot && b.step === 2) {
    prompt.append(
      btn("行き先を見る", () => {
        const pos = slotAt(b.before, b.slot).edge;
        const yaw = { FR: 0.75, LF: -0.75, RB: 2.35, BL: -2.35 }[pos];
        panes(
          modal,
          "２色の間が行き先",
          pairLabel(b.slot) + "の中心の間が、明るくなっている行き先です。",
          [
            ["正面から", { ...b, destination: true }],
            ["行き先の側から", { ...b, destination: true }, yaw, -0.25],
          ],
        );
      }),
    );
  }
  if (b.risk)
    prompt.append(
      btn("よける理由", () =>
        panes(
          modal,
          "花びらを守る",
          "右の図は、先に上段を回さずに進んだ場合です。白が１枚外れます。",
          [
            ["今の上面", b, 0.4, 1.15],
            [
              "よけなかったら",
              { before: b.before.turn(b.risk), focus: b.focus },
              0.4,
              1.15,
            ],
          ],
        ),
      ),
    );
}
