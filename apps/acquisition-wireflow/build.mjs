import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const app = fileURLToPath(new URL(".", import.meta.url));
const target = process.argv[2];
if (!target || path.extname(target).toLowerCase() !== ".html") {
  throw new Error("用法：npm run build -- <成品.html>");
}
const journey = JSON.parse(await readFile(path.join(app, "../../references/journeys/acquisition.json"), "utf8"));
const steps = journey.steps.filter((step) => ["desk", "topic", "keywords"].includes(step.id));
const result = await build({
  absWorkingDir: app,
  entryPoints: ["src/board.jsx"],
  bundle: true,
  format: "iife",
  target: ["chrome119", "firefox88", "safari16.5"],
  minify: true,
  write: false,
  metafile: true,
  outdir: "embedded",
  define: { "process.env.NODE_ENV": '"production"', __JOURNEY__: JSON.stringify(steps) },
  legalComments: "inline",
});

const packages = new Set();
for (const filename of Object.keys(result.metafile.inputs)) {
  const match = filename.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/);
  if (match) packages.add(match[1]);
}
const notices = [];
for (const name of [...packages].sort()) {
  const directory = path.join(app, "node_modules", name);
  const files = await readdir(directory);
  for (const filename of files.filter((file) => /^(license|copying|notice)(\.(md|txt))?$/i.test(file))) {
    notices.push(name + " / " + filename + "\n" + (await readFile(path.join(directory, filename), "utf8")).trim());
  }
}

const output = (extension) => result.outputFiles.find((file) => file.path.endsWith(extension)).text;
const css = output(".css").replace(/<\/style/gi, "<\\/style");
const js = output(".js").replace(/<\/script/gi, "<\\/script");
const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%235744b5' d='M3 6h11v8H3zm15 12h11v8H18zM14 9h9v9h-3v-6h-6z'/%3E%3C/svg%3E";
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>获客流程画布</title>
<link rel="icon" href="${icon}">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>请允许浏览器运行 JavaScript，以交互方式查看三屏流程。</noscript>
<script>${js}</script>
<!-- Third-party notices
${notices.join("\n\n").replaceAll("-->", "-- >")}
-->
</body>
</html>
`;
await mkdir(path.dirname(path.resolve(target)), { recursive: true });
await writeFile(target, html, "utf8");
console.log(`${path.resolve(target)} (${Buffer.byteLength(html)} bytes)`);
