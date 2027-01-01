// Decision prompts and recovery cues share the plan's physical references.
export function promptFor(a, t, colors) {
  const { kind: k, sets: n, face: f, common, opposite } = a;
  const where = t(
    { U: "上", F: "手前", R: "右", D: "下", L: "左", B: "奥" },
    { U: "top", F: "front", R: "right", D: "bottom", L: "left", B: "back" },
  );
  const set = (m) => t("右の4手 × " + m, "Right × " + m);
  const prompt = (title, message, label = t("進める", "Go")) => ({
    title,
    message,
    label,
  });
  const quiz = (title, message, options, correct, hint) => ({
    title,
    message,
    options,
    correct,
    hint,
  });
  switch (k) {
    case "right-work-slot":
      return prompt(
        t("作業場所を右手前へ", "Work on the right"),
        t(
          "完成した3組を守るため、残した場所を右手前に持ちます。",
          "Keep the other three pairs safe. Bring the working slot to the front right.",
        ),
        t("持ち替える", "Regrip"),
      );
    case "match":
      return prompt(
        t("横の色を見てみよう", "Check the sides"),
        t(
          "上段を回して、辺の横と真ん中が同じ色になる場所を2つ探します。",
          "Turn the top to find two edges that match their centers.",
        ),
        t("2つ合わせる", "Match two"),
      );
    case "pattern":
      return quiz(
        t("合った2辺の位置は？", "Where are the matches?"),
        t(
          "真上から見よう。横の色とセンターが同じ2か所は？",
          "Compare each edge and center. Where do both colors match?",
        ),
        [t("隣り合う", "Adjacent"), t("向かい合う", "Opposite")],
        +opposite,
        a.faces.map((x) => where[x]).join(t("と", " + ")) +
          t("が一致。", " match."),
      );
    case "park":
      return prompt(
        t("合った2辺を左と奥へ", "Move them left and back"),
        t(
          "印の2辺を一緒に運びます。横の色は最後に合わせ直せます。",
          "Keep the marked pair together. We’ll realign the sides at the end.",
        ),
        t("上段を回す", "Turn the top"),
      );
    case "reset":
      return prompt(
        t("交換の準備", "Prepare the swap"),
        t(
          "向かい合う場合は、いったん上段を戻して交換します。",
          "With opposite matches, return the top before swapping.",
        ),
        t("上段を戻す", "Return top"),
      );
    case "swap":
      return prompt(
        opposite
          ? t("まず1回交換", "Swap once first")
          : t("手前と右を交換", "Swap front and right"),
        opposite
          ? t(
              "1回使うと、隣り合う2辺を合わせられる形になります。",
              "One swap lets you find an adjacent pair.",
            )
          : t(
              "左と奥に置いた2辺の並びを保ちます。真ん中の上段左回しも技の一部です。",
              "Keep the left and back in order. The top turn between the sets is part of the skill.",
            ),
        t("右の4手 ・ 上段← ・ 右の4手", "Right set · Top ← · Right set"),
      );
    case "align-top":
      return prompt(
        t("4色をセンターへ", "Line up all four"),
        t(
          "並びがそろいました。上段だけ回せば4色とも合います。",
          "The order is right. Turn the top to match all four centers.",
        ),
        t("上段を合わせる", "Align top"),
      );
    case "white-up":
      return prompt(
        t("白を上に持ち替える", "White on top"),
        t(
          "右手前の上が角の出入り口。ここからは持ち替えず、下段で行き先を呼びます。",
          "The top front right is your workspace. Keep this grip and move destinations underneath.",
        ),
        t("白を上へ", "Flip to white"),
      );
    case "bring":
      return prompt(
        t("下段だけ回そう", "Move only the bottom"),
        a.rule.startsWith("place")
          ? t(
              "上の角の黄色以外の2色と、下の辺の横色が合う場所を右下へ。",
              "Match the two non-yellow colors above to the two bottom edges at front right.",
            )
          : t(
              "次の角を右手前の下に呼びます。上はそのまま。",
              "Bring the next corner to the bottom front right. Leave the top alone.",
            ),
        t("右下に呼ぶ", "Bring it here"),
      );
    case "place":
      return quiz(
        t("右上の黄色はどこ？", "Where is yellow?"),
        t(
          "右手前の上の角を見よう。黄色が手前なら1回、上なら3回、右なら5回。",
          "Check the top front right corner. Yellow in front → 1, on top → 3, on the right → 5.",
        ),
        [1, 3, 5].map(set),
        (n - 1) / 2,
        t(
          "黄色は" + where[f] + "。" + n + "回です。",
          "Yellow faces " + where[f] + ". Use " + n + ".",
        ),
      );
    case "fetch-yellow":
      return prompt(
        t("下から角を取り出す", "Lift a corner"),
        t(
          "右上には白い角があります。右下の黄色い角と交代します。",
          "White is at the top right. Trade it for the yellow corner below.",
        ),
        set(1),
      );
    case "restore-top":
      return prompt(
        t("周期を閉じよう", "Close the cycle"),
        t(
          "あと" + n + "回で6回の区切り。作業中の角以外が元に戻ります。",
          n +
            " more to close the cycle. The top outside the working corner returns.",
        ),
        set(n),
      );
    case "find": {
      const choices = common.length
        ? [
            common[0],
            ...[..."FRULBD"].filter((x) => !common.includes(x)).slice(0, 1),
          ]
        : ["F", "R"];
      if (common.length && "URB".includes(common[0])) choices.reverse();
      return quiz(
        t("2つの角に共通する面は？", "Which face holds both?"),
        t(
          "光る2つの角をドラッグで見回そう。両方が乗る面を下にすると、一緒に直せます。",
          "Drag to inspect both bright corners. Put a shared face underneath to fix them together.",
        ),
        [
          ...choices.map((x) => colors[a.before.center(x)]),
          t("共通なし", "None"),
        ],
        common.length ? choices.indexOf(common[0]) : 2,
        common.length
          ? t(
              where[common[0]] + "の面に両方あります。",
              "Look at the " + where[common[0]] + " face.",
            )
          : t(
              "対角の位置です。共通の面はありません。",
              "Opposite corners share no face.",
            ),
      );
    }
    case "corners-down":
      return prompt(
        t("共通の面を下へ", "Shared face down"),
        t(
          "2角を下段に集めたら、また持ち方を固定します。",
          "Once both corners are below, keep this grip.",
        ),
        t("持ち替える", "Regrip"),
      );
    case "diagonal-setup":
      return prompt(
        t("対角を同じ面に集める", "Bring them together"),
        t(
          "片方を半回転で移します。崩れた面は最後に戻します。",
          "Move one corner half a turn. We’ll undo this at the end.",
        ),
        t("半回転する", "Half turn"),
      );
    case "twist":
      return quiz(
        t("右下の角を直そう", "Twist the lower corner"),
        t(
          "右下で下を向けたい色は" +
            colors[a.color] +
            "。手前に見えたら2回、右なら4回。",
          "At bottom right, turn " +
            colors[a.color] +
            " downward. Front → 2 sets, right → 4.",
        ),
        [2, 4].map(set),
        n / 2 - 1,
        t(
          colors[a.color] + "は" + where[f] + "。" + n + "回です。",
          colors[a.color] + " faces " + where[f] + ". Use " + n + ".",
        ),
      );
    case "restore-bottom":
    case "restore-bottom-alignment":
      return prompt(
        t("下段の位置を戻す", "Realign the bottom"),
        t(
          "下の辺の横色をセンターに合わせます。",
          "Line up the bottom edges with their centers.",
        ),
        t("下段を合わせる", "Align bottom"),
      );
    case "undo-diagonal-setup":
      return prompt(
        t("最後の半回転", "One last half turn"),
        t(
          "対角を集めたときの半回転を戻せば完成です。",
          "Undo the setup turn to finish all six faces.",
        ),
        t("6面をそろえる", "Finish all six"),
      );
    default:
      throw Error(k);
  }
}
