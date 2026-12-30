import { colors } from "./board.js";
import { jp, names } from "./i18n/local.js";
const columns = { insert: "手前の白", pair: "下の角", yellow: "中段の黄色" };
const $ = (id) => document.getElementById(id);
let previous;
function markup(key, html) {
  if (previous === key) return;
  previous = key;
  $("hint").innerHTML = html;
}
export function present(s, f) {
  const { note, b, t, u, column, check, effect, voice } = f;
  const hint = $("hint");
  const fixed = b.lock && s.step >= 6 && s.moves.length;
  const count = f.exhibit
    ? "完成見本　見るだけ"
    : column
      ? "コラム　" +
        (f.demo.landed > 0.3
          ? {
              insert: "白が下を向く",
              pair: "上でペアになる",
              yellow: "黄色が奥に上がる",
            }[column.kind]
          : columns[column.kind] + "を見る")
      : note?.exchange != null
        ? "手前と右を交換 ・ １セット"
        : fixed
          ? b.cycle
            ? "崩れても大丈夫"
            : "持ち替えずに"
          : s.at + (s.still ? 0 : f.i + 1) + " / " + s.totalMoves + " 手";
  if ($("count").textContent !== count) $("count").textContent = count;
  if ($("line").textContent !== voice) $("line").textContent = voice;
  let mode = "quiet";
  if (f.exhibit) {
    mode = "destination";
    markup(
      mode + s.step,
      "<small>GOAL</small>" +
        [
          "",
          "白い花びらを４枚",
          "下面に白い十字",
          "３組そろえて、１か所残す",
          "上面に黄色い十字",
          "４辺の横色を中心と合わせる",
          "角を正しい場所へ",
          "６面をそろえる",
        ][s.step],
    );
  } else if (effect && check) {
    mode = "checks complete";
    hint.style.setProperty("--rise", Math.sin(effect.age * Math.PI));
    markup(
      mode,
      check
        .map(
          (x) =>
            '<span><em><i style="background:' +
            colors[x.edge] +
            '"></i><i style="background:' +
            colors[x.center] +
            '"></i></em>' +
            jp[x.face] +
            " ✓</span>",
        )
        .join("") + "<strong>４辺一致！</strong>",
    );
  } else if (effect) {
    mode = effect.kind;
    const mini = mode === "slot";
    const label = mini
      ? [...effect.id].map((c) => names[c]).join("・") +
        "　" +
        effect.count +
        " / 3 組"
      : effect.label;
    const checks = mini
      ? [1, 2, 3]
          .map(
            (i) =>
              '<i class="' +
              (i <= effect.count ? "filled" : "") +
              '">' +
              (i <= effect.count ? "✓" : "") +
              "</i>",
          )
          .join("")
      : "<i>✓</i>";
    markup(
      mode + label,
      '<span class="success">' + checks + "<b>" + label + "</b></span>",
    );
    hint.style.setProperty(
      "--rise",
      Math.sin(Math.min(1, effect.age * 3) * Math.PI),
    );
  } else if (column) {
    mode = "duet";
    const n = f.demo.index + 1;
    markup(
      mode + n,
      "<b>左の４手</b><strong>" + n + " / 4</strong><b>右の４手</b>",
    );
  } else if (b.overhead > 0.62 && !effect) {
    mode = "map";
    const text = b.follow
      ? t === 1
        ? "✓ の２辺が左と奥に移動"
        : "✓ の２辺を左と奥へ"
      : check?.filter((x) => x.matched).length === 2
        ? check[0].matched === check[2].matched
          ? "✓ 向かい合う２辺が一致"
          : "✓ 隣り合う２辺が一致"
        : "内側は辺の横色　外側は中心";
    markup(text, text);
  } else if (note?.exchange != null) {
    mode = "exchange";
    const j = note.exchange,
      active = j < 4 ? 0 : j === 4 ? 1 : 2;
    markup(
      mode + j,
      ["右の４手", "上を左に１回", "右の４手"]
        .map(
          (text, k) =>
            '<span class="' +
            (active === k ? "now" : active > k ? "done" : "") +
            '">' +
            text +
            "<small>" +
            Array.from(
              { length: k === 1 ? 1 : 4 },
              (_, i) =>
                '<i class="' + (i + [0, 4, 5][k] <= j ? "lit" : "") + '"></i>',
            ).join("") +
            "</small></span>",
        )
        .join(""),
    );
  } else if (note?.count) {
    mode = "beats " + (b.hand === "左" ? "left" : "right");
    markup(
      mode + b.j,
      "<b>" +
        b.hand +
        "の４手</b>" +
        [1, 2, 3, 4]
          .map(
            (n, k) =>
              '<i class="' +
              (k === b.j ? "now" : k < b.j ? "done" : "") +
              '">' +
              n +
              "</i>",
          )
          .join(""),
    );
    hint.style.setProperty("--rise", Math.sin(t * Math.PI));
  } else if (check && note?.follow && t === 1) {
    mode = "checks";
    const tracked = check.filter((x) => note.follow.includes(x.edge));
    markup(
      "follow" + JSON.stringify(tracked),
      "<b>さっきの２辺</b> → " +
        tracked
          .map(
            (x) =>
              '<span><em><i style="background:' +
              colors[x.edge] +
              '"></i></em>' +
              jp[x.face] +
              "</span>",
          )
          .join(" と "),
    );
  } else if (check) {
    mode = "checks";
    const hits = check.filter((x) => x.matched);
    const label =
      hits.length === 4
        ? "４辺一致"
        : hits.length === 2
          ? check[0].matched === check[2].matched
            ? "向かい合い"
            : "隣同士"
          : hits.length + "辺一致";
    markup(
      JSON.stringify(check),
      "<b>辺<br>中心</b>" +
        check
          .map(
            (x) =>
              '<span aria-label="' +
              jp[x.face] +
              "の辺は" +
              names[x.edge] +
              "、中心は" +
              names[x.center] +
              '"><em><i style="background:' +
              colors[x.edge] +
              '"></i><i style="background:' +
              colors[x.center] +
              '"></i></em><span>' +
              jp[x.face] +
              (x.matched ? " ✓" : "") +
              "</span></span>",
          )
          .join("") +
        "<strong>" +
        label +
        "</strong>",
    );
  } else if (b.showPath && b.preview.blocked) {
    mode = "warning";
    markup(
      mode + b.step,
      b.step === 0 ? "×　先に花びらをよける" : "×　真上の黄色をよける",
    );
  } else if (b.hand) {
    mode = "repeat";
    const text =
      b.hand +
      "の４手" +
      (b.group ? "　" + b.group + " / " + b.total + " 組" : "");
    markup(text, text);
  } else if (!s.still && u < 1) {
    mode = "turn";
    markup(b.caption, b.caption);
  } else markup("empty", "");
  if (hint.className !== mode) hint.className = mode;
}
