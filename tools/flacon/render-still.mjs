// Urban Virtue: renders the home page's still of the flacon, public/hero/<NAME>.avif
// and .webp: the hero's flacon in its opening pose (empty, cap on, label printed), which stands
// in the hero until the live flacon has drawn, and wherever WebGL is missing (the studio shows
// it then too). It is drawn by the flacon the site shows (components/hero/flacon.js) itself, so
// the two line up exactly. Run it again whenever the flacon or its label changes.
//
//   npm run build        (the label is printed in the site's own fonts, taken from the build)
//   node tools/flacon/render-still.mjs
//
// It needs Playwright with its Chromium on the machine (not a dependency of the site); the
// pictures are encoded with sharp, which Next brings. `render-still.mjs <folder>` writes the
// pictures somewhere else, to compare.

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");
// Node strips the TypeScript itself
const { SIZES, SAMPLE_BLEND, cleanParts, formulaName, labelNotes, mixColor, tierFills } = await import("../../lib/catalog.ts");

// The pictures' name. Browsers keep what is in /hero for a week (vercel.json), so a new flacon's
// still needs a new name, or visitors go on seeing the old one: change it here, in
// app/globals.css, components/home/HeroStage.tsx and components/hero/CustomBlend.tsx together.
const NAME = "flacon-still-2026-v3";
// The studio's flacon as the shop's "Your own blend" card and the home page's "Only yours" show
// it: the sample blend, sealed and named, in a 3:4 frame (components/shop/StudioFlacon.tsx).
// It is a picture, drawn here once, so those pages build no 3D at all. A new look needs a new
// name, as above.
const SAMPLE_NAME = "studio-flacon-2026-v2";
const SAMPLE_FRAME = { width: 480, height: 640 };
const parts = cleanParts(undefined, SAMPLE_BLEND.length);
const SAMPLE = {
  label: { name: formulaName(SAMPLE_BLEND), notes: labelNotes(SAMPLE_BLEND) },
  colors: SAMPLE_BLEND.map((n) => n.color),
  fills: tierFills(parts),
  mixed: mixColor(SAMPLE_BLEND, parts),
};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, "public", "hero"));
// The frame the still is drawn in, in CSS pixels; the picture is twice that each way
const FRAME = { width: 720, height: 900 };

// As components/home/HeroStage.tsx has it: the 50 ml, its label as the house prints it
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
<div id="sample" style="position:absolute;left:0;top:0;width:${SAMPLE_FRAME.width}px;height:${SAMPLE_FRAME.height}px;visibility:hidden"></div>
<script type="module">
import { createFlacon3D } from "/c/flacon.js";
window.draw = async ({ sizes }) => {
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
  await flacon.ready;
  flacon.settle();
  const url = flacon.snapshot("image/png");
  flacon.dispose();
  return url;
};
// As lib/flaconStills.ts poses a blend: its size, label and perfume, blended and sealed
window.drawSample = async ({ sizes, sample }) => {
  const flacon = createFlacon3D({ host: document.getElementById("sample"), sizes, sizeId: "50", reduceMotion: true, still: true });
  await flacon.ready;
  flacon.setLabel(sample.label);
  flacon.setLiquid(sample.colors, sample.fills, sample.mixed);
  flacon.setBlended(true);
  flacon.settle();
  const url = flacon.snapshot("image/png");
  flacon.dispose();
  return url;
};
window.ready = true;
</script>`;

const TYPES = { ".js": "text/javascript", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".webp": "image/webp", ".glb": "model/gltf-binary" };
const send = (route, file) => {
  try {
    return route.fulfill({ contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
  } catch {
    return route.fulfill({ status: 404, body: "" });
  }
};

const browser = await chromium.launch({
  // CHROMIUM=<path to chrome> uses a Chromium other than the one this Playwright expects
  executablePath: process.env.CHROMIUM || undefined,
  // Software GL by default, the same on any machine. STILL_GPU=1 draws on the machine's own
  // graphics chip instead, where a Chromium's software GL cannot draw it (some builds lose the
  // context at once).
  args: process.env.STILL_GPU
    ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: FRAME.width, height: FRAME.height }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error(e.message));
// Everything the page asks for is handed to it from the project: no server, no network
await page.route("http://still.local/**", (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
  // the flacon's own modules, imported without their extension as the site's bundler allows
  if (pathname.startsWith("/c/")) {
    const file = path.join(ROOT, "components", "hero", pathname.slice(3));
    return send(route, path.extname(file) ? file : file + ".js");
  }
  if (pathname.startsWith("/three/")) return send(route, path.join(ROOT, "node_modules", "three", pathname.slice(7)));
  if (pathname.startsWith("/font/")) return send(route, FONTS[path.basename(pathname, ".woff2")] ?? "");
  if (pathname.startsWith("/hero/") || pathname.startsWith("/brand/")) return send(route, path.join(ROOT, "public", pathname));
  return route.fulfill({ status: 404, body: "" });
});
await page.goto("http://still.local/");
await page.waitForFunction(() => window.ready === true);
const url = await page.evaluate((o) => window.draw(o), { sizes: SIZE });
const sampleUrl = await page.evaluate((o) => window.drawSample(o), { sizes: SIZE, sample: SAMPLE });
await browser.close();

const png = Buffer.from(url.split(",")[1], "base64");
// WebP for the browsers without AVIF; AVIF, the smallest, keeps the transparency too
await sharp(png).webp({ quality: 88, effort: 6 }).toFile(path.join(OUT, NAME + ".webp"));
await sharp(png).avif({ quality: 62, effort: 6 }).toFile(path.join(OUT, NAME + ".avif"));
console.log(`wrote ${NAME}.avif and ${NAME}.webp to ${path.relative(ROOT, OUT) || "."}`);

const samplePng = Buffer.from(sampleUrl.split(",")[1], "base64");
await sharp(samplePng).webp({ quality: 86, effort: 6 }).toFile(path.join(OUT, SAMPLE_NAME + ".webp"));
await sharp(samplePng).avif({ quality: 60, effort: 6 }).toFile(path.join(OUT, SAMPLE_NAME + ".avif"));
console.log(`wrote ${SAMPLE_NAME}.avif and ${SAMPLE_NAME}.webp to ${path.relative(ROOT, OUT) || "."}`);
