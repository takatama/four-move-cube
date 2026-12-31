import { fontLinks } from "./fonts.js";
import { build } from "esbuild";
import {
  readFileSync as read,
  mkdirSync,
  writeFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import postcss from "postcss";
import tailwind from "tailwindcss";
import { ui as ja } from "./src/i18n/ja.js";
import { ui as en } from "./src/i18n/en.js";
const source = (f) => read(f, "utf8");
const write = (folder, text) => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(folder + "/index.html", text);
};
const configs = {
  trailer: ["trailer", "trailer"],
  learn: ["index", "movie"],
  practice: ["practice", "main"],
  scan: ["scan", "scan"],
};
const css = source("theme.css");
const license =
  "<!--\n" +
  source("LICENSE") +
  "\n" +
  source("node_modules/three/LICENSE") +
  "\n-->";
function translator(page) {
  const map = new Map();
  for (const group of ["learn", "practice"].includes(page)
    ? ["learn", "practice", "scan"]
    : [page]) {
    if (ja[group].length !== en[group].length) throw Error(group);
    ja[group].forEach((k, i) => map.set(k, en[group][i]));
  }
  const pattern = new RegExp(
    [...map.keys()]
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|"),
    "gu",
  );
  return (s) => s.replace(pattern, (k) => map.get(k));
}
function navigation(page, lang) {
  const base = page === "trailer" ? "./" : "../";
  const labels =
    lang === "ja"
      ? ["60秒体験", "アニメ", "練習", "スキャン"]
      : ["Try it", "Learn", "Practice", "Scan"];
  const items = Object.keys(configs)
    .map(
      (p, i) =>
        "<a " +
        (p === page ? 'aria-current="page" ' : "") +
        'href="' +
        base +
        (p === "trailer" ? "" : p + "/") +
        '">' +
        labels[i] +
        "</a>",
    )
    .join("");
  return (
    '<div class="sitebar">' +
    items +
    "<span>" +
    ["ja", "en"]
      .map(
        (l) =>
          '<a data-lang="' +
          l +
          '" lang="' +
          l +
          '" ' +
          (l === lang ? 'aria-current="true" ' : "") +
          'href="../' +
          base +
          l +
          "/" +
          (page === "trailer" ? "" : page + "/") +
          '">' +
          l.toUpperCase() +
          "</a>",
      )
      .join(" / ") +
    "</span></div>"
  );
}
const links = `try{localStorage.setItem('four.lang',document.documentElement.lang)}catch{};document.querySelectorAll('[data-lang]').forEach(a=>{a.search=location.search;a.hash=location.hash});`;
const root = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Four Moves at a Time</title><body style="background:#111215;color:white"><a style="color:#d6b372" href="./ja/">日本語</a> / <a style="color:#d6b372" href="./en/">English</a><script>let pref;try{pref=localStorage.getItem("four.lang")}catch{};const lang=["ja","en"].includes(pref)?pref:navigator.language.startsWith("ja")?"ja":"en";const q=new URLSearchParams(location.search);location.replace("./"+lang+"/"+(q.has("scene")?"learn/":q.has("cube")?"practice/":"")+location.search+location.hash)</script></body></html>`;
write("web", root);
write("dist", root);
rmSync("web/practice.html", { force: true });
for (const [page, [file, entry]] of Object.entries({
  ...configs,
  quest: ["quest", "quest"],
})) {
  const template = source(file + ".html");
  const extra =
    page === "quest"
      ? source("quest.css")
      : ["scan", "trailer"].includes(page)
        ? (
            await postcss([
              tailwind({ content: [file + ".html", "src/" + entry + ".js"] }),
            ]).process(
              "@tailwind base;@tailwind components;@tailwind utilities;",
              {
                from: undefined,
              },
            )
          ).css
        : source(page === "learn" ? "movie.css" : "style.css");
  for (const lang of ["ja", "en"]) {
    const translate =
      page === "quest"
        ? (s) =>
            lang === "en"
              ? s.replace("4手メソッド | Quest", "Four Moves at a Time | Quest")
              : s
        : lang === "en"
          ? translator(page)
          : (s) => s;
    const {
      outputFiles: [js],
    } = await build({
      entryPoints: ["src/" + entry + ".js"],
      bundle: true,
      write: false,
      minify: true,
      plugins: [
        {
          name: "local-copy",
          setup(b) {
            b.onLoad(
              {
                filter:
                  /[\\/](?:trailer|scan|main|interaction|movie|presentation|stage)\.js$/,
              },
              ({ path }) => ({
                contents: translate(source(path))
                  .replaceAll("./practice.html?scene=", "../practice/?scene=")
                  .replaceAll("./index.html?scene=", "../learn/?scene="),
                loader: "js",
              }),
            );
          },
        },
      ],
    });
    let html = translate(template)
      .replace('lang="ja"', 'lang="' + lang + '"')
      .replace(/<link rel="stylesheet"[^>]*>/g, "")
      .replace(
        "<head>",
        () =>
          '<head><meta charset="utf-8">' +
          fontLinks.join("\n") +
          "<style>" +
          extra +
          "</style>",
      )
      .replace("</head>", () => "<style>" + css + "</style></head>")
      .replace(
        /<body([^>]*)>/,
        (_, attrs) =>
          '<body data-page="' +
          page +
          '"' +
          attrs +
          ">" +
          (page === "quest" ? "" : navigation(page, lang)),
      )
      .replaceAll("./practice.html", "../practice/")
      .replaceAll("./index.html", "../learn/")
      .replace(
        /<script type="module" src="[^"]+"><\/script>/,
        () => license + "<script>" + links + js.text + "</script>",
      );
    if (page === "learn") {
      const track =
        lang === "ja"
          ? "lesson.mp3"
          : existsSync("lesson.en.mp3")
            ? "lesson.en.mp3"
            : "lesson.fx.mp3";
      html = html.replace(
        "./lesson.mp3",
        () => "data:audio/mpeg;base64," + read(track, "base64"),
      );
    }
    const route = lang + (page === "trailer" ? "" : "/" + page);
    for (const dir of ["web", "dist"]) write(dir + "/" + route, html);
  }
}
