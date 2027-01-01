import { palette } from "./studio.js";
import { checks, slotProgress } from "./slot-progress.js";

// Decision screens operate on a board supplied by the controller. The quiz
// and the yellow-edge example never mutate the learner's white cross.
export function renderSlotPanel(ui) {
  const {
    slot,
    cube,
    t,
    colors,
    title,
    message,
    meter,
    action,
    tool,
    enter,
    pick,
    repeat,
    review,
    playDemo,
    undo,
  } = ui;
  const { kind, phase, index } = slot;
  const { count, ready, remaining, open } = slotProgress(cube);
  const pair = (id) => [...id].map((c) => colors[c]).join(t("・", " / "));
  const score = () =>
    (meter.textContent = t(
      count + "か所完成　あと" + remaining + "か所",
      count + " complete · " + remaining + " to go",
    ));
  if (phase === "select") {
    title.textContent =
      kind === "first"
        ? t("どこをそろえる？", "Pick your first slot")
        : t("次のスロットを選ぼう", "Pick the next slot");
    if (kind === "first")
      meter.textContent = t(
        "白十字から、ひと組",
        "One pair from a white cross",
      );
    else score();
    message.textContent = t(
      kind === "first"
        ? "隣り合うセンターの間がスロット。ドラッグで見回して、場所か下の2色をタップ。"
        : "ゴールは3か所。そろえる場所か、下の2色をタップ。",
      kind === "first"
        ? "Drag to look around. Tap a slot between two centers or choose its colors below."
        : "Aim for three slots. Tap a slot or choose its colors below.",
    );
    const grid = document.querySelector("#actions");
    grid.className = "slot-options";
    for (const s of open) {
      const b = action(pair(s.id), () => pick(s), "slot-option");
      b.dataset.slot = s.id;
      const swatches = document.createElement("span");
      swatches.setAttribute("aria-hidden", "true");
      for (const id of s.id) {
        const chip = document.createElement("i");
        chip.style.backgroundColor =
          "#" + palette[id].toString(16).padStart(6, "0");
        swatches.append(chip);
      }
      b.prepend(swatches);
    }
    if (kind === "first") tool(t("別の白十字", "New cross"), repeat);
    else tool(t("見分ける練習", "Check examples"), () => enter("check"));
  } else if (phase === "extend") {
    title.textContent = t("3つのスロット", "Three slots");
    score();
    message.textContent = ready
      ? t(
          "ゴールは3か所。もう達成しています！ 4か所そろっていても大丈夫。",
          "The goal is three slots. You’re there! Four is fine too.",
        )
      : t(
          "ゴールは4か所のうち3か所。残りの1か所は黄色十字を作る作業場所です。",
          "Fill three of the four slots. Use the last one to build the yellow cross.",
        );
    action(t("見分ける練習へ", "When can I stop?"), () => enter("check"));
    tool(t("このまま進む", "Continue on my cube"), () => enter("challenge"));
  } else if (kind === "check") {
    meter.textContent =
      t("見本 ", "Example ") + (index + 1) + " / " + checks.length;
    if (phase === "quiz") {
      title.textContent = t("このステップはクリア？", "Step complete?");
      message.textContent = t(
        "ドラッグで奥も確認。角と辺の両方がセンターに合う場所は、3か所以上ある？",
        "Drag to check the back. Do at least three slots match both centers, corner and edge?",
      );
      for (const yes of [false, true]) {
        const b = action(
          yes ? t("クリア！", "Complete!") : t("もうひと組", "One more"),
          () => review(yes === ready),
          "decision",
        );
        b.dataset.answer = String(yes);
      }
    } else {
      title.textContent = ready
        ? t(count + "か所完成。進めます", count + " complete. Ready!")
        : t("2か所完成。あとひと組", "Two down, one to go");
      message.textContent = [
        t(
          "奥の2か所は完成。手前のどちらかをそろえれば進めます。",
          "Both back slots match. Finish either front slot.",
        ),
        t(
          "3か所そろいました。黄色十字に進めます。",
          "Three slots are enough. Next up is the yellow cross.",
        ),
        t(
          "右手前は角だけが正解。辺の赤と青が逆なので、まだ数えません。",
          "The front right corner fits, but the red and blue edge is flipped.",
        ),
        t(
          "4か所でも大丈夫。わざわざ崩す必要はありません。",
          "All four count. No need to undo your work.",
        ),
      ][index];
      const more = index + 1 < checks.length;
      action(
        more
          ? t("次の見本", "Next example")
          : t("自分のキューブへ", "Back to my cube"),
        () =>
          more ? enter("check", { index: index + 1 }) : enter("challenge"),
      );
      tool(t("もう一度見る", "Look again"), () => enter("check", { index }));
    }
  } else if (phase === "won" && ["first", "challenge"].includes(kind)) {
    const first = kind === "first";
    title.textContent = first
      ? t("ひと組、完成！", "One slot solved!")
      : ready
        ? t(count + "か所、完成！", count + " slots complete!")
        : t("もうひと組、完成！", "Another pair!");
    if (first) {
      meter.textContent = t("STEP 03 達成", "STEP 03 complete");
      message.textContent = slot.target
        ? t(
            pair(slot.target) + "の角と辺が入りました。白十字もそのままです。",
            "The " +
              pair(slot.target) +
              " corner and edge fit. Your cross is intact.",
          )
        : t(
            "全部そろっています。そのまま進めます。",
            "All four already fit. You can continue.",
          );
      action(t("次へ　3つのスロット", "Next · Three slots"), () =>
        enter("extend", { save: true, keep: true }),
      );
      tool(t("もう一度練習", "New practice"), repeat);
    } else if (!ready) {
      score();
      message.textContent = t(
        "そろえたペアを残して、次も同じ技を使おう。",
        "Keep these pairs and use the same skills again.",
      );
      action(t("次のペアへ", "Next pair"), () =>
        enter("challenge", { save: true, keep: true }),
      );
    } else {
      meter.textContent = t("STEP 04 達成", "STEP 04 complete");
      message.textContent =
        count === 4
          ? t(
              "全部そろっていても、このままで大丈夫です。",
              "Four is fine too. Keep all four intact.",
            )
          : t(
              "白十字もそのまま。残した1か所をどう使うか、見本で見てみよう。",
              "Cross intact! See how the remaining slot helps.",
            );
      action(t("なぜ1か所残すの？", "Why leave one slot?"), () =>
        enter("yellowDemo", { save: true }),
      );
      tool(t("黄色十字へ", "Yellow cross"), () =>
        enter("yellowGoal", { save: true }),
      );
      tool(t("見分ける練習", "Review"), () => enter("check", { save: true }));
    }
    undo();
  } else if (kind === "yellowDemo") {
    title.textContent = t("黄色を上に運ぶ場所", "A way up for yellow");
    meter.textContent = t(
      "見本 · 自分の盤面は保存中",
      "Example · Your cube is unchanged",
    );
    if (phase === "demo") {
      message.textContent = t(
        "右手前の黄色に注目。右の4手で、ほかの3組を守って上へ運べます。",
        "Watch yellow on the front right. One right set lifts it and preserves the other three pairs.",
      );
      action(t("右の4手を見る", "Watch the right set"), playDemo);
    } else {
      message.textContent = t(
        "黄色が上に来ました。ほかの3組を残したまま、ここを繰り返し使えます。",
        "Yellow is on top. The other three pairs stay in place while we reuse this slot.",
      );
      action(t("次へ　黄色十字", "Next · Yellow cross"), () =>
        enter("yellowGoal"),
      );
      tool(t("もう一度見る", "Replay"), playDemo);
    }
    tool(t("自分の盤面へ", "My cube"), () => enter("challenge"));
  } else return false;
  return true;
}
