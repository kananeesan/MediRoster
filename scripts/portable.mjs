import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const output = "dist";
let html = await readFile(join(output, "index.html"), "utf8");
const scriptTag = html.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/);
const styleTag = html.match(
  /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
);
if (!scriptTag || !styleTag)
  throw Error("Could not locate the compiled app and stylesheet.");
const asset = (path) => readFile(join(output, path.replace(/^\//, "")), "utf8");
const js = (await asset(scriptTag[1])).replace(/<\/script/gi, "<\\/script");
const css = await asset(styleTag[1]);
const icon = await asset("mark.svg");
html = html
  .replace(scriptTag[0], () => '<script type="module">' + js + "</script>")
  .replace(styleTag[0], () => "<style>" + css + "</style>")
  .replace("/mark.svg", "data:image/svg+xml," + encodeURIComponent(icon));
await writeFile(join(output, "MediRoster.html"), html);
