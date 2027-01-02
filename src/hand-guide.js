import { examplesFor, handRules, comparisonCue } from "./hand-rules.js";
import { slotPitch } from "./slot-lessons.js";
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
  let frame,
    boards,
    key,
    index,
    continuation,
    angle = 0;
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
  function paint(progress = 0, moving = false, cuePhase = "piece", pulse = 0) {
    boards.forEach(({ initial, focus, side, tokens, cue }, i) => {
      const token = moving ? tokens[index] : undefined;
      draw(
        twins[i].querySelector("canvas"),
        {
          before: initial,
          token,
          focus:
            moving || index
              ? focus
              : cuePhase === "center"
                ? [cue.center]
                : [cue.piece, cue.center],
          pulse,
          reference: cuePhase === "piece" ? focus : [],
          noArrow: !moving,
          demo: true,
          hand: side === "left" ? t("左", "Left") : t("右", "Right"),
        },
        cue.yaw * angle,
        key === "lift" || key === "feed" ? 0.58 : slotPitch,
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
      angle = 1;
      for (let j = 0; j < 4; j++) advance();
      if (index < boards[0].tokens.length)
        get(".outcome").textContent = index / 4 + " / 3";
      return;
    }
    panel.classList.remove("show-choice");
    get(".replay").textContent = t("最初から", "Restart");
    const begin = performance.now();
    let start = begin + 2800;
    get(".outcome").textContent = t(
      "まず、正面の真ん中を見よう",
      "Start at the front center",
    );

    const tick = (now) => {
      if (!panel.open) return;
      if (!index && now < start) {
        const ms = now - begin;
        const k = Math.min(1, Math.max(0, (ms - 2100) / 460));
        angle = k * k * (3 - 2 * k);
        const center = ms < 750;
        if (!center) {
          get(".outcome").textContent = t(
            "左なら左の4手、右なら右の4手",
            "Left side → left set · Right side → right set",
          );
          panel.classList.add("show-choice");
        }
        const pulse = Math.sin(
          Math.PI * Math.min(1, center ? ms / 750 : (ms - 750) / 1050),
        );
        paint(0, false, center ? "center" : "piece", pulse * 0.88);
      }
      if (now >= start) {
        angle = 1;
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
    angle = 0;
    panel.classList.toggle("show-choice", reduced.matches || !auto);
    boards = examplesFor(key).map((b) => ({
      ...b,
      cue: comparisonCue(key, b.initial, b.side),
    }));
    get("h2").textContent = continuation
      ? t("左右の見分け方", "How to choose")
      : t("4手の使い分け", "Which set?");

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
    open(id, after, autoplay = false) {
      continuation = after;
      get(".guideTabs").hidden = !!after;
      get(".back").textContent = after
        ? t("次へ進む", "Continue")
        : t("練習に戻る", "Resume");
      panel.showModal();
      select(id, autoplay || !!after);
      panel.scrollTop = 0;
    },
  };
}
