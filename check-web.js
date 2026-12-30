import { readdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";

assert.deepEqual(readdirSync("web").sort(), ["index.html", "practice.html"]);
for (const name of readdirSync("web")) {
  const html = readFileSync("web/" + name, "utf8");
  assert(Buffer.byteLength(html) < 25 * 1024 * 1024);
  assert(!/<video\b|\.mp4\b|<script[^>]* src=|<link rel="stylesheet"/i.test(html));
  if (name === "index.html") assert(html.includes("data:audio/mpeg;base64,"));
}
console.log("Web app ready in web/");
