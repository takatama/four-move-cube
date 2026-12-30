import { build } from "esbuild";
import { readFileSync as read, mkdirSync, writeFileSync } from "node:fs";
const {
  outputFiles: [js],
} = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  write: false,
  minify: true,
});
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/practice.html",
  read("practice.html", "utf8")
    .replace(
      /<link rel="stylesheet" href="\.\/style\.css"\s*\/?\>/,
      () => "<style>" + read("style.css") + "</style>",
    )
    .replace(
      '<script type="module" src="./src/main.js"></script>',
      () =>
        "<!--\n" +
        read("LICENSE", "utf8") +
        "\n" +
        read("node_modules/three/LICENSE", "utf8") +
        "\n-->\n<script>" +
        js.text +
        "</script>",
    ),
);

if (
  /<link rel="stylesheet"|<script[^>]* src=/.test(
    read("dist/practice.html", "utf8"),
  )
)
  throw Error("External assets left in standalone file");

const movie = await build({
  entryPoints: ["src/movie.js"],
  bundle: true,
  write: false,
  minify: true,
});
writeFileSync(
  "dist/index.html",
  read("index.html", "utf8")
    .replace(
      '<link rel="stylesheet" href="./movie.css">',
      () => "<style>" + read("movie.css", "utf8") + "</style>",
    )
    .replace(
      "./lesson.mp3",
      () => "data:audio/mpeg;base64," + read("lesson.mp3", "base64"),
    )
    .replace(
      '<script type="module" src="./src/movie.js"></script>',
      () =>
        "<!--\n" +
        read("LICENSE", "utf8") +
        "\n" +
        read("node_modules/three/LICENSE", "utf8") +
        "\n-->\n<script>" +
        movie.outputFiles[0].text +
        "</script>",
    ),
);

// Publish only the two self-contained pages, never the local video export.
mkdirSync("web", { recursive: true });
for (const page of ["index.html", "practice.html"]) {
  writeFileSync("web/" + page, read("dist/" + page));
}
