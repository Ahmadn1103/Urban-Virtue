// Urban Virtue: films the custom blend studio being used, for the launch film. A blend is
// composed with real presses on the real page (three notes, more of two of them, the large
// flacon, a name, the seal, the bag), on the clock in clock.mjs, one photograph for each
// sixtieth of a second: so the footage is exact and smooth however slowly the machine draws
// the 3D flacon (in a headless browser it is drawn by software, a few frames a second).
//
//   node tools/launch/film-studio.mjs <address> <folder>
//
// It writes f-00000.jpg ... (1920 x 1080) into the folder, with studio.json beside them: where
// the pointer is in every frame (the film draws its own pointer over the footage), and the
// moment of each press. Putting the blend in the bag sets a cookie in this browser and nothing
// else: nothing is ordered and nothing is paid for.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { virtualClock } from "./clock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

const SITE = (process.argv[2] ?? "https://urban-virtue.vercel.app").replace(/\/$/, "");
const OUT = path.resolve(process.argv[3] ?? "studio-frames");
const FPS = 60;
const VIEW = { width: 1440, height: 810 };
const NAME = "Night Garden";

const note = (id) => `#noteGrid [data-id="${id}"] .note-img`;
const more = (id) => `#slots [data-part="1"][data-id="${id}"]`;

// The visit, in seconds from the first frame. `to` moves the pointer there over `over`
// seconds; `press` presses where it is; `type` writes into whatever has just been pressed.
const VISIT = [
  { at: 1.0, to: note("lavender"), over: 0.7 },
  { at: 1.8, press: "note-1" },
  { at: 2.7, to: note("rose"), over: 0.6 },
  { at: 3.4, press: "note-2" },
  { at: 4.3, to: note("sandalwood"), over: 0.6 },
  { at: 5.0, press: "note-3" },
  { at: 6.9, to: more("rose"), over: 0.7 },
  { at: 7.7, press: "part-1" },
  { at: 7.95, to: more("sandalwood"), over: 0.35 },
  { at: 8.4, press: "part-2" },
  { at: 9.1, to: '#sizes [data-size="100"]', over: 0.65 },
  { at: 9.85, press: "size" },
  { at: 11.0, to: "#customNameInput", over: 0.6, aim: [0.3, 0.5] },
  { at: 11.7, press: "name" },
  { at: 11.95, type: NAME, every: 0.09 },
  { at: 13.5, to: '#actions [data-act="mix"]', over: 0.6 },
  { at: 14.2, press: "seal" },
  { at: 16.6, to: '#actions [data-act="cart"]', over: 0.5 },
  { at: 17.3, press: "bag" },
  { at: 17.7, to: null, over: 0.9, point: [1010, 640] },
];
const SECONDS = 19;

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 4 / 3 });
await context.addInitScript(() => {
  try {
    sessionStorage.setItem("uv_intro", "1");
  } catch {}
});
const page = await context.newPage();
await page.addInitScript(virtualClock);
await page.goto(SITE + "/custom-studio", { waitUntil: "load" });
await page.waitForLoadState("networkidle").catch(() => {});
// The clock stands at zero until the flacon has drawn its first frame and the organ is in
await page.waitForFunction(() => document.querySelector("#bottle canvas.is-drawn") && document.querySelector("#noteGrid .note"), null, {
  timeout: 180000,
});
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);

const total = Math.round(SECONDS * FPS);
const frameOf = (seconds) => Math.round(seconds * FPS);
const pointer = { x: 1180, y: 690 };
const track = [];
const presses = [];
let move = null; // { from, to, start, frames }
let down = -1;
const typing = []; // { frame, key }

for (let i = 0; i < total; i++) {
  for (const step of VISIT) {
    if (frameOf(step.at) !== i) continue;
    if ("to" in step) {
      let to = step.point;
      if (step.to) {
        const box = await page.locator(step.to).first().boundingBox();
        if (!box) throw new Error("Nothing to point at: " + step.to);
        const [ax, ay] = step.aim ?? [0.5, 0.5];
        to = [box.x + box.width * ax, box.y + box.height * ay];
      }
      move = { from: { ...pointer }, to: { x: to[0], y: to[1] }, start: i, frames: frameOf(step.over) };
    }
    if (step.press) {
      await page.mouse.down();
      down = i;
      presses.push({ name: step.press, at: i / FPS, x: pointer.x, y: pointer.y });
    }
    if (step.type) {
      [...step.type].forEach((key, k) => typing.push({ frame: i + frameOf(k * step.every), key }));
    }
  }
  if (move) {
    const u = Math.min(1, (i - move.start) / move.frames);
    const e = ease(u);
    // A hand does not move in a ruled line: the path bows a little, more the further it goes
    const dx = move.to.x - move.from.x;
    const dy = move.to.y - move.from.y;
    const bow = Math.sin(e * Math.PI) * Math.min(46, Math.hypot(dx, dy) * 0.09);
    const len = Math.hypot(dx, dy) || 1;
    pointer.x = move.from.x + dx * e + (-dy / len) * bow;
    pointer.y = move.from.y + dy * e + (dx / len) * bow;
    await page.mouse.move(pointer.x, pointer.y);
    if (u >= 1) move = null;
  }
  if (down >= 0 && i - down >= 5) {
    await page.mouse.up();
    down = -1;
  }
  for (const key of typing.filter((t) => t.frame === i)) await page.keyboard.type(key.key);

  if (i > 0) await page.evaluate((ms) => window.advanceClock(ms), 1000 / FPS);
  await page.screenshot({ path: path.join(OUT, "f-" + String(i).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 95 });
  track.push([Math.round(pointer.x * 10) / 10, Math.round(pointer.y * 10) / 10, down >= 0 ? 1 : 0]);
  if (i % 60 === 0) console.log(`studio: frame ${i} of ${total}`);
}

writeFileSync(
  path.join(OUT, "studio.json"),
  JSON.stringify({ fps: FPS, frames: total, view: VIEW, name: NAME, presses, pointer: track }) + "\n",
);
await browser.close();
console.log("wrote", total, "frames to", OUT);
