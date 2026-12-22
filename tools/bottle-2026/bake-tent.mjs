// Urban Virtue: bakes the light tent the 2026 flacon's gold reflects, public/hero/tent-env-v2.webp.
//
// The flacon was photographed in a silver light tent: bright walls, strip lights down either
// side, a softbox overhead, and the dark opening the camera looked through. That opening is the
// black band down the middle of the gold cap in every photograph. The tent is written as a
// function of direction (ENV in components/hero/flacon2026.js); this draws it all round, filters
// it into the blurred copies a physically based material reads (three.js's PMREM), and stores
// them as tools/flacon/bake-room.mjs stores the first flacon's room: three mantissas and a shared
// power of two per pixel, as a lossless WebP. The cap is polished, so the sharpest copy is twice
// the room's (SIZE 256) and the tent is not blurred first.
//
//   node tools/bottle-2026/bake-tent.mjs
//
// Needs Playwright with its Chromium (CHROMIUM=<path> for another one), as bake-room.mjs does.
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HERO = path.join(ROOT, "components", "hero");
const THREE_DIR = path.join(ROOT, "node_modules", "three");
// How much the room is blurred before it is filtered: the flacon has always used this
// The tent is drawn as it is: the cap's polish blurs it, not this
const SIGMA = 0;
const SIZE = Number(process.argv[2] ?? 256);
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : path.join(ROOT, "public", "hero", "tent-env-v2.webp");
const PAGE = `<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { ENV } from "/c/flacon2026.js";

window.bake = (sigma, size) => {
  // The renderer is set as the flacon's is
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(renderer);
  // The tent all round: a sphere whose inside shows tent(direction), in the light's own units
  const tent = new THREE.Scene();
  tent.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: ENV + "varying vec3 vDir; void main() { gl_FragColor = vec4(tent(normalize(vDir), 0.0), 1.0); }",
  })));
  const target = pmrem.fromScene(tent, sigma, 0.1, 100, { size });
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
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
page.on("console", (m) => m.type() === "error" && console.error(m.text()));
// The page and three.js are handed to the browser from here: no server, no network
await page.route("http://bake.local/**", (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
  if (pathname.startsWith("/c/")) {
    // the flacon's own modules, imported without their extension as the site's bundler allows
    const file = path.join(HERO, pathname.slice(3));
    try {
      return route.fulfill({ contentType: "text/javascript", body: readFileSync(path.extname(file) ? file : file + ".js") });
    } catch {
      return route.fulfill({ status: 404, body: "" });
    }
  }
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

await createRequire(path.join(ROOT, "x.js"))("sharp")(Buffer.from(baked.png.split(",")[1], "base64"))
  .webp({ lossless: true, effort: 6 })
  .toFile(OUT);
const version = JSON.parse(readFileSync(path.join(THREE_DIR, "package.json"), "utf8")).version;
console.log(
  `wrote ${path.relative(ROOT, OUT)}: ${baked.w} x ${baked.h * 2}, ${(statSync(OUT).size / 1024).toFixed(0)} KB, three.js ${version}`,
);
console.log(`the map is ${baked.w} x ${baked.h}; its brightest value is ${baked.brightest.toFixed(1)}; the worst rounding is ${(baked.worst * 100).toFixed(2)}% of a pixel's brightest channel`);
