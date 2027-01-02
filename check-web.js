import { fontLinks } from "./fonts.js";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const paths = [
  "index.html",
  ...["ja", "en"].flatMap((l) =>
    ["", "learn/", "scan/", "practice/", "quest/"].map(
      (p) => l + "/" + p + "index.html",
    ),
  ),
];
assert.deepEqual(
  readdirSync("web", { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => f.parentPath.slice(4) + "/" + f.name)
    .map((f) => f.replace(/^\//, ""))
    .sort(),
  paths.sort(),
);
for (const name of paths) {
  const html = readFileSync("web/" + name, "utf8");
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  assert.deepEqual(links, name.includes("/") ? fontLinks : [], name);
  const rest = html.replace(/<link\b[^>]*>/gi, "");
  assert(Buffer.byteLength(html) < 25 * 1024 * 1024);
  assert(
    !/<(?:script|video)\b[^>]*\ssrc\s*=|\.mp4\b|@import\s|cdn\.tailwindcss|cdnjs\.cloudflare|fonts\.(?:googleapis|gstatic)\.com/i.test(
      rest,
    ),
    name,
  );
  if (/^(ja|en)\/index.html$/.test(name))
    assert(html.includes('href="./quest/"'), name);
  if (name.includes("/learn/"))
    assert(html.includes("data:audio/mpeg;base64,"));
  if (name.includes("/"))
    assert(
      html.includes('lang="' + name.slice(0, 2) + '"') &&
        html.includes("data-lang="),
    );
}
console.log("Eleven pages ready · only shared Google Fonts links allowed");
