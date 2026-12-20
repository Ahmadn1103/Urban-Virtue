// Urban Virtue: films the studio's 3D flacon by itself, on nothing, for the launch film. The
// studio is opened on a blend (lavender, rose, sandalwood), everything on the page but the
// flacon's canvas is hidden, and the canvas is stretched over the whole window; the three notes
// rise in it while it is turned once round by a real drag, as a visitor would turn it.
//
//   node tools/launch/film-flacon.mjs <address> <folder>
//
// It writes f-00000.png ... (1080 x 1440, with a transparent background) into the folder, on
// the clock in clock.mjs, one photograph for each sixtieth of a second.

import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { virtualClock } from "./clock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

const SITE = (process.argv[2] ?? "https://urban-virtue.vercel.app").replace(/\/$/, "");
const OUT = path.resolve(process.argv[3] ?? "flacon-frames");
const FPS = 60;
const VIEW = { width: 720, height: 960 };
const BLEND = "/custom-studio?notes=lavender,rose,sandalwood&parts=1,2,2&size=50&name=Night+Garden";

// The flacon stands a moment while it fills, is turned once round, and comes to rest
const FILL = 0.9;
const TURN = 5.2;
const REST = 1.4;
// One turn is this far across the canvas (the flacon turns 0.012 of a radian for each pixel)
const ACROSS = (Math.PI * 2) / 0.012;

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1.5 });
await context.addInitScript(() => {
  try {
    sessionStorage.setItem("uv_intro", "1");
  } catch {}
});
const page = await context.newPage();
await page.addInitScript(virtualClock);
await page.goto(SITE + BLEND, { waitUntil: "load" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForFunction(() => document.querySelector("#bottle canvas.is-drawn"), null, { timeout: 180000 });
// Nothing but the flacon, over the whole window. The canvas takes its size from its frame.
await page.addStyleTag({
  content: `
    html, body { background: transparent !important; overflow: hidden !important; }
    body::before, body::after { display: none !important; }
    body * { visibility: hidden !important; }
    #frame { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 999 !important; }
    #frame canvas { visibility: visible !important; width: 100% !important; height: 100% !important; opacity: 1 !important; }
  `,
});
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(2500);

const total = Math.round((FILL + TURN + REST) * FPS);
const y = VIEW.height * 0.55;
const from = VIEW.width / 2 - ACROSS / 2;
for (let i = 0; i < total; i++) {
  const t = i / FPS;
  if (i === Math.round(FILL * FPS)) {
    await page.mouse.move(from, y);
    await page.mouse.down();
  }
  if (t > FILL && t <= FILL + TURN) {
    await page.mouse.move(from + ACROSS * ease((t - FILL) / TURN), y);
  }
  if (i === Math.round((FILL + TURN) * FPS) + 1) {
    await page.mouse.up();
    // Back to the middle, so the flacon looks straight out again
    await page.mouse.move(VIEW.width / 2, y, { steps: 12 });
  }
  if (i > 0) await page.evaluate((ms) => window.advanceClock(ms), 1000 / FPS);
  await page.screenshot({ path: path.join(OUT, "f-" + String(i).padStart(5, "0") + ".png"), type: "png", omitBackground: true });
  if (i % 60 === 0) console.log(`flacon: frame ${i} of ${total}`);
}
await browser.close();
console.log("wrote", total, "frames to", OUT);
