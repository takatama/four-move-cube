import { examplesFor, handRules } from "./hand-rules.js";
import { draw } from "./view.js";

export function createHandGuide(t, reduced, playSnap) {
  const rules = handRules(t);
  const panel = document.createElement("dialog");
  panel.id = "handGuide";
  panel.setAttribute("aria-labelledby", "guideTitle");
  panel.innerHTML = `<div class="guideHeader"><h2 id="guideTitle"></h2><button class="dismiss">×</button></div>
    <div class="guideTabs"></div><h3></h3><p class="prep"></p><p class="criterion"></p>
    <div class="guideTwins"><div><strong></strong><canvas></canvas><span></span></div><div><strong></strong><canvas></canvas><span></span></div></div>
    <p class="outcome" aria-live="polite"></p><div class="guideControls"><button class="replay"></button><button class="back"></button></div>`;
  document.body.append(panel);
  const get = (s) => panel.querySelector(s);
  get("h2").textContent = t("4手の使い分け", "Which set?");
  get(".dismiss").ariaLabel = t("閉じる", "Close");
  get(".dismiss").onclick = () => panel.close();
  const twins = [...panel.querySelectorAll(".guideTwins div")];
  let frame, boards, key, index, continuation;
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
  }
  panel.onclose = stop;
  get(".back").onclick = () => {
    stop();
    panel.close();
    continuation?.();
  };
  function paint(progress = 0, moving = false) {
    boards.forEach(({ initial, focus, side, tokens }, i) => {
      const token = moving ? tokens[index] : undefined;
      draw(
        twins[i].querySelector("canvas"),
        {
          before: initial,
          token,
          focus,
          demo: true,
          hand: side === "left" ? t("左", "Left") : t("右", "Right"),
        },
        i ? 0.45 : -0.45,
        key === "lift" || key === "feed" ? 0.58 : 0.39,
        progress,
      );
    });
  }
  function advance() {
    for (const b of boards) b.initial = b.initial.turn(b.tokens[index]);
    index++;
    paint();
    if (index === boards[0].tokens.length) {
      stop();
      get(".outcome").textContent = rules[key].result;
      get(".replay").textContent = t("もう一度", "Replay");
    }
  }
  function play() {
    if (frame || index === boards[0].tokens.length) {
      select(key, false);
      if (reduced.matches) return;
    }
    if (reduced.matches) {
      for (let j = 0; j < 4; j++) advance();
      if (index < boards[0].tokens.length)
        get(".outcome").textContent = index / 4 + " / 3";
      return;
    }
    get(".replay").textContent = t("最初から", "Restart");
    let start = performance.now() + 800;
    const tick = (now) => {
      if (!panel.open) return;
      if (now >= start) {
        const k = Math.min(1, (now - start) / 480);
        paint(k * k * (3 - 2 * k), true);
        get(".outcome").textContent =
          index + 1 + " / " + boards[0].tokens.length;
        if (k === 1) {
          playSnap({ token: boards[1].tokens[index], j: index % 4 }, 0);
          advance();
          if (index === boards[0].tokens.length) return;
          start = now + (index % 4 ? 0 : 300);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function select(id, auto) {
    stop();
    key = id;
    index = 0;
    boards = examplesFor(key);
    const r = rules[key];
    for (const b of get(".guideTabs").children)
      b.setAttribute("aria-pressed", String(b.dataset.rule === key));
    get("h3").textContent = r.name;
    get(".prep").textContent = r.setup;
    get(".criterion").textContent = r.what;
    twins.forEach((el, i) => {
      el.querySelector("strong").textContent = i ? r.right : r.left;
      el.querySelector("span").textContent = i
        ? t("右の4手", "Right set")
        : t("左の4手", "Left set");
    });
    get(".outcome").textContent = t(
      "正面のセンターを基準に見よう",
      "Use the front center as your reference.",
    );
    get(".replay").textContent = reduced.matches
      ? t("4手進める", "Advance a set")
      : t("同時に見る", "Play both");
    paint();
    if (auto && !reduced.matches) play();
  }
  get(".replay").onclick = play;
  for (const [id, r] of Object.entries(rules)) {
    const button = document.createElement("button");
    button.textContent = r.name;
    button.dataset.rule = id;
    button.onclick = () => select(id, true);
    get(".guideTabs").append(button);
  }
  new ResizeObserver(() => {
    if (panel.open && boards && !frame) paint();
  }).observe(twins[0].querySelector("canvas"));
  return {
    rules,
    open(id, after) {
      continuation = after;
      get(".guideTabs").hidden = !!after;
      get(".back").textContent = after
        ? t("次へ進む", "Continue")
        : t("練習に戻る", "Resume");
      panel.showModal();
      select(id, !!after);
      panel.scrollTop = 0;
    },
  };
}
