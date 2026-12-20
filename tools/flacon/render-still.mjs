// Urban Virtue: renders the home page's still of the flacon, public/hero/flacon-still.avif
// and .webp: the hero's flacon in its opening pose (empty, cap on, label printed), which stands
// in the hero until the live flacon has drawn, and wherever WebGL is missing. It is drawn by
// components/hero/flacon3d.js itself, so the two line up exactly. Run it again whenever the
// flacon, its label or the room it reflects changes.
//
//   npm run build        (the label is printed in the site's own fonts, taken from the build)
//   node tools/flacon/render-still.mjs
//
// It needs Playwright with its Chromium, and ffmpeg, on the machine. Neither is a dependency
// of the site. `render-still.mjs <folder>` writes the pictures somewhere else, to compare.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
// Node strips the TypeScript itself
const { SIZES, findNote, formulaName, labelNotes } = await import("../../lib/catalog.ts");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, "public", "hero"));
// The frame the still is drawn in, in CSS pixels; the picture is twice that each way
const FRAME = { width: 720, height: 900 };

// As components/home/HeroStage.tsx has it
const NOTES = ["lavender", "rose", "sandalwood"].map((id) => findNote(id));
const LABEL = { name: formulaName(NOTES), notes: labelNotes(NOTES) };
const SIZE = SIZES.filter((z) => z.id === "50");

// The site's fonts, from the build: the Latin files of Oswald and Jost
const css = readdirSync(path.join(ROOT, ".next", "static", "chunks"))
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(path.join(ROOT, ".next", "static", "chunks", f), "utf8"))
  .join("\n");
function fontFile(family) {
  for (const [, rule] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    if (!new RegExp(`font-family:\\s*["']?${family}["']?\\s*;`).test(rule) || !/U\+0{0,3}0?-0?0?FF|U\+\?\?/i.test(rule)) continue;
    const src = rule.match(/url\(([^)]+)\)/);
    if (src) return path.join(ROOT, ".next", "static", "media", path.basename(src[1].replace(/["']/g, "")));
  }
  throw new Error(`The build has no ${family}: run "npm run build" first`);
}
const FONTS = { Oswald: fontFile("Oswald"), Jost: fontFile("Jost") };

const PAGE = `<!doctype html><meta charset="utf-8">
<style>
@font-face { font-family: "Oswald"; font-weight: 200 700; src: url(/font/Oswald.woff2) format("woff2"); }
@font-face { font-family: "Jost"; font-weight: 100 900; src: url(/font/Jost.woff2) format("woff2"); }
:root { --font-oswald: "Oswald"; --font-jost: "Jost"; }
body { margin: 0; }
#host { position: absolute; left: 0; top: 0; width: ${FRAME.width}px; height: ${FRAME.height}px; }
</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<div id="host"></div>
<script type="module">
import { createFlacon3D } from "/flacon3d.js";
window.draw = async ({ sizes, label }) => {
  const flacon = createFlacon3D({
    host: document.getElementById("host"),
    sizes,
    sizeId: "50",
    logoSrc: "/brand/uv-logo-512.jpg",
    reduceMotion: true,
    still: true,
    // As the hero has it: thin enough to read the headline through
    liquidOpacity: 0.66,
  });
  flacon.setLabel(label);
  await flacon.ready;
  flacon.settle();
  const url = flacon.snapshot("image/png");
  flacon.dispose();
  return url;
};
window.ready = true;
</script>`;

const TYPES = { ".js": "text/javascript", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".webp": "image/webp" };
const send = (route, file) => {
  try {
    return route.fulfill({ contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
  } catch {
    return route.fulfill({ status: 404, body: "" });
  }
};

const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: FRAME.width, height: FRAME.height }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error(e.message));
// Everything the page asks for is handed to it from the project: no server, no network
await page.route("http://still.local/**", (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
  if (pathname === "/flacon3d.js") return send(route, path.join(ROOT, "components", "hero", "flacon3d.js"));
  if (pathname.startsWith("/three/")) return send(route, path.join(ROOT, "node_modules", "three", pathname.slice(7)));
  if (pathname.startsWith("/font/")) return send(route, FONTS[path.basename(pathname, ".woff2")] ?? "");
  if (pathname.startsWith("/hero/") || pathname.startsWith("/brand/")) return send(route, path.join(ROOT, "public", pathname));
  return route.fulfill({ status: 404, body: "" });
});
await page.goto("http://still.local/");
await page.waitForFunction(() => window.ready === true);
const url = await page.evaluate((o) => window.draw(o), { sizes: SIZE, label: LABEL });
await browser.close();

const scratch = mkdtempSync(path.join(tmpdir(), "uv-still-"));
const png = path.join(scratch, "flacon-still.png");
writeFileSync(png, Buffer.from(url.split(",")[1], "base64"));
const encode = (args, file) => {
  const done = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, ...args, path.join(OUT, file)], { stdio: "inherit" });
  if (done.status !== 0) throw new Error("ffmpeg could not write " + file);
};
// WebP for the browsers without AVIF
encode(["-c:v", "libwebp", "-quality", "88", "-compression_level", "6"], "flacon-still.webp");
// AVIF, the smallest. ffmpeg writes an AVIF's transparency as a second picture beside the
// colours: asked for one picture, it drops the transparency and the flacon stands on black.
encode(
  ["-filter_complex", "[0:v]format=yuva444p,split[colour][both];[both]alphaextract[alpha]", "-map", "[colour]", "-map", "[alpha]"].concat(
    ["-c:v", "libaom-av1", "-still-picture", "1", "-crf", "30", "-cpu-used", "4", "-pix_fmt:v:0", "yuv420p", "-pix_fmt:v:1", "gray"],
  ),
  "flacon-still.avif",
);
rmSync(scratch, { recursive: true });
console.log(`wrote flacon-still.avif and flacon-still.webp to ${path.relative(ROOT, OUT) || "."}`);
