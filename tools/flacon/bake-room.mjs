// Urban Virtue: bakes the room the flacon reflects into a picture, public/hero/room-env.webp.
//
// The flacon's glass and gold are lit by a small studio room (three.js's RoomEnvironment),
// filtered into the blurred copies a physically based material needs. Working that out in the
// visitor's browser was the heaviest part of building a flacon: on a phone it held the page
// still for a good part of a second, every time a flacon was built. It always comes out the
// same, so it is worked out once here, and components/hero/flacon3d.js loads the picture.
//
//   node tools/flacon/bake-room.mjs
//
// Run it again if three.js is upgraded (the layout of the filtered map belongs to its
// version) or if the room or its blur (SIGMA) should change, and then render the home page's
// still again (tools/flacon/render-still.mjs), which is lit by the same room. It needs
// Playwright with its Chromium, and ffmpeg, on the machine; neither is a dependency of the site.
//
// The room's lamps are far brighter than white, so the picture cannot hold the colours as
// they are. Each pixel is stored as three mantissas and one shared power of two (the scheme
// of Radiance .hdr files). The mantissas fill the top half of the picture and the powers,
// as greys, the bottom half: kept apart, and with nothing in the alpha channel, so a browser
// that reads the picture back through a canvas gets every byte unchanged. The picture is
// written as a lossless WebP, a third of the size of the same PNG.
//
// One face of the room's sharpest copy is 128 pixels square (SIZE), where three.js would make
// it 256. The room is blurred before it is filtered (SIGMA), so the larger copy holds nothing
// the smaller does not: flacons drawn with each differ by less than the eye can find, and the
// smaller is a quarter of the download, of the work of reading it, and of the memory.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const THREE_DIR = path.join(ROOT, "node_modules", "three");
// How much the room is blurred before it is filtered: the flacon has always used this
const SIGMA = 0.04;
// The side of one face of the room's sharpest copy, in pixels (see above).
// `node tools/flacon/bake-room.mjs 256 <file.webp>` bakes another size somewhere else, to compare.
const SIZE = Number(process.argv[2] ?? 128);
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : path.join(ROOT, "public", "hero", "room-env.webp");

const PAGE = `<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

window.bake = (sigma, size) => {
  // The renderer is set as the flacon's is
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(new RoomEnvironment(), sigma, 0.1, 100, { size });
  const w = target.width;
  const h = target.height;
  const half = new Uint16Array(w * h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, half);

  // Rows are kept in the order they were read (the map's own, bottom row first)
  const out = new ImageData(w, h * 2);
  const px = out.data;
  let brightest = 0;
  let worst = 0;
  for (let i = 0; i < w * h; i++) {
    const r = Math.max(0, THREE.DataUtils.fromHalfFloat(half[i * 4]));
    const g = Math.max(0, THREE.DataUtils.fromHalfFloat(half[i * 4 + 1]));
    const b = Math.max(0, THREE.DataUtils.fromHalfFloat(half[i * 4 + 2]));
    const most = Math.max(r, g, b);
    brightest = Math.max(brightest, most);
    const m = i * 4;
    const e = (w * h + i) * 4;
    px[m + 3] = px[e + 3] = 255;
    if (most < 1e-6) continue; // black: all zeros
    // The power of two that brings the brightest channel to between a half and one
    const power = Math.ceil(Math.log2(most));
    const scale = 255 / Math.pow(2, power);
    px[m] = Math.min(255, Math.round(r * scale));
    px[m + 1] = Math.min(255, Math.round(g * scale));
    px[m + 2] = Math.min(255, Math.round(b * scale));
    px[e] = px[e + 1] = px[e + 2] = power + 128;
    worst = Math.max(worst, Math.abs(px[m] / scale - r) / most, Math.abs(px[m + 1] / scale - g) / most, Math.abs(px[m + 2] / scale - b) / most);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h * 2;
  canvas.getContext("2d").putImageData(out, 0, 0);
  return { w, h, brightest, worst, png: canvas.toDataURL("image/png") };
};
window.ready = true;
</script>`;

const TYPES = { ".js": "text/javascript", ".json": "application/json" };

const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
page.on("console", (m) => m.type() === "error" && console.error(m.text()));
// The page and three.js are handed to the browser from here: no server, no network
await page.route("http://bake.local/**", (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
  if (!pathname.startsWith("/three/")) return route.fulfill({ status: 404, body: "" });
  const file = path.join(THREE_DIR, pathname.slice("/three/".length));
  if (!file.startsWith(THREE_DIR)) return route.fulfill({ status: 404, body: "" });
  try {
    return route.fulfill({ contentType: TYPES[path.extname(file)] ?? "text/plain", body: readFileSync(file) });
  } catch {
    return route.fulfill({ status: 404, body: "" });
  }
});
await page.goto("http://bake.local/");
await page.waitForFunction(() => window.ready === true);
const baked = await page.evaluate(([sigma, size]) => window.bake(sigma, size), [SIGMA, SIZE]);
await browser.close();

const scratch = mkdtempSync(path.join(tmpdir(), "uv-room-"));
const png = path.join(scratch, "room.png");
writeFileSync(png, Buffer.from(baked.png.split(",")[1], "base64"));
const done = spawnSync(
  "ffmpeg",
  ["-y", "-loglevel", "error", "-i", png, "-c:v", "libwebp", "-lossless", "1", "-compression_level", "6", OUT],
  { stdio: "inherit" },
);
rmSync(scratch, { recursive: true });
if (done.status !== 0) throw new Error("ffmpeg could not write " + OUT);
const version = JSON.parse(readFileSync(path.join(THREE_DIR, "package.json"), "utf8")).version;
console.log(
  `wrote ${path.relative(ROOT, OUT)}: ${baked.w} x ${baked.h * 2}, ${(statSync(OUT).size / 1024).toFixed(0)} KB, three.js ${version}`,
);
console.log(`the map is ${baked.w} x ${baked.h}; its brightest value is ${baked.brightest.toFixed(1)}; the worst rounding is ${(baked.worst * 100).toFixed(2)}% of a pixel's brightest channel`);
