// Urban Virtue: films the opening and the first seconds of the home page, on a phone and on a
// desktop, into demo/opener. Run it again after changing the opening.
//
//   npm run build && npx next start -p 3100      (leave it running)
//   node tools/opening/film.mjs                  (or: film.mjs <address> <folder>)
//
// It needs Playwright with its Chromium, and ffmpeg, on the machine. Neither is a dependency
// of the site.
//
// The film is not a screen recording, which drops frames. The page is given a clock that only
// moves when it is told to: every frame the clock is put on by a sixtieth of a second, the
// page's timers, animation frames and CSS animations are brought to that moment, and the screen
// is photographed. So the film is exact and smooth however slowly the machine draws it (in a
// headless browser the 3D flacon is drawn by software, at a few frames a second).

import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ADDRESS = process.argv[2] ?? "http://localhost:3100/";
const OUT = path.resolve(process.argv[3] ?? path.join(ROOT, "demo", "opener"));
const FPS = 60;
// The opening, the name's way to the header, the three pours and the seal take three seconds:
// then a second of the page at rest
const SECONDS = 4;

const FILMS = [
  // 780 x 1688
  { name: "opening-phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  // 1920 x 1080
  { name: "opening-desktop", viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 },
];

// Runs in the page before any of its own scripts
function virtualClock() {
  const real = {
    frame: window.requestAnimationFrame.bind(window),
    timeout: window.setTimeout.bind(window),
    date: Date.now.bind(Date),
    now: performance.now.bind(performance),
    pause: Animation.prototype.pause,
    finish: Animation.prototype.finish,
  };
  const epoch = real.date();
  let clock = 0; // ms
  let next = 1;
  const timers = new Map();
  let frames = new Map();
  // A wait this short is somebody asking again in a moment whether a thing is done (the flacon
  // asks every 10 ms whether its shaders have compiled, where the browser cannot tell it). Before
  // the film starts these are let through on the real clock: the film's stands still then, and
  // the page would never finish arriving.
  const SHORT = 60;

  performance.now = () => clock;
  Date.now = () => epoch + clock;
  window.setTimeout = (fn, ms, ...args) => {
    const wait = Math.max(0, +ms || 0);
    timers.set(next, { at: clock + wait, fn, args, wait, set: real.now() });
    return next++;
  };
  window.setInterval = (fn, ms, ...args) => {
    const every = Math.max(1, +ms || 0);
    timers.set(next, { at: clock + every, fn, args, every, wait: every, set: real.now() });
    return next++;
  };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (fn) => {
    frames.set(next, fn);
    return next++;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);

  // An animation the page itself has paused stays where it is until the page plays it
  Animation.prototype.pause = function () {
    this.heldByPage = true;
    real.pause.call(this);
  };
  Animation.prototype.play = function () {
    this.heldByPage = false;
  };

  // Every animation is paused when first seen, and from then on set to where the clock says
  const known = new Map();
  function setAnimations() {
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue; // tied to scrolling, not to time
      let k = known.get(a);
      if (!k) {
        k = { from: clock, heldAt: null, over: false };
        known.set(a, k);
        real.pause.call(a);
        a.currentTime = 0;
      }
      if (k.over) continue;
      if (a.heldByPage) {
        if (k.heldAt === null) k.heldAt = clock;
        continue;
      }
      if (k.heldAt !== null) {
        k.from += clock - k.heldAt;
        k.heldAt = null;
      }
      const at = clock - k.from;
      const end = a.effect ? a.effect.getComputedTiming().endTime : Infinity;
      if (Number.isFinite(end) && at >= end) {
        k.over = true;
        real.finish.call(a);
      } else if (a.currentTime !== at) a.currentTime = at;
    }
  }

  function runTimers() {
    // Everything due by now, in order; a timer may set another that is also due
    for (let guard = 0; guard < 10000; guard++) {
      let due = null;
      let id = 0;
      for (const [key, t] of timers) if (t.at <= clock && (!due || t.at < due.at)) (due = t), (id = key);
      if (!due) return;
      if (due.every) due.at += due.every;
      else timers.delete(id);
      if (typeof due.fn === "function") safely(() => due.fn(...due.args));
    }
  }

  // Before the film starts: the short waits whose time has passed on the real clock
  function runShortWaits() {
    const at = real.now();
    for (const [id, t] of Array.from(timers)) {
      if (t.wait === 0 || t.wait > SHORT || at - t.set < t.wait || !timers.has(id)) continue;
      if (t.every) t.set = at;
      else timers.delete(id);
      if (typeof t.fn === "function") safely(() => t.fn(...t.args));
    }
  }

  function runFrame() {
    const batch = frames;
    frames = new Map();
    for (const fn of batch.values()) safely(() => fn(clock));
  }

  // One of the page's callbacks failing must not stop the others, or the film
  function safely(run) {
    try {
      run();
    } catch (error) {
      console.error(error);
    }
  }

  // Before the film starts the clock stands at zero, but zero-delay timers, short waits and
  // animation frames still run, so the page can arrive and come to life under a frozen first
  // frame
  let filming = false;
  (function idle() {
    if (!filming) {
      runTimers();
      runShortWaits();
      runFrame();
    }
    setAnimations();
    real.frame(idle);
  })();

  // Puts the clock on by `ms`, then waits for the page to have drawn the result
  window.advanceClock = async (ms) => {
    filming = true;
    clock += ms;
    runTimers();
    runFrame();
    setAnimations();
    await new Promise((done) => real.timeout(done, 0));
    setAnimations();
    await new Promise((done) => real.frame(() => real.frame(done)));
    setAnimations();
  };
}

async function film(browser, { name, ...screen }) {
  const file = path.join(OUT, name + ".mp4");
  const context = await browser.newContext(screen);
  const page = await context.newPage();
  await page.addInitScript(virtualClock);
  await page.goto(ADDRESS, { waitUntil: "load" });
  await page.waitForLoadState("networkidle").catch(() => {});
  // A phone's GPU draws the flacon's first frame in a fraction of a second; software takes
  // several. Wait until the page says it is ready, so the film shows an ordinary visit.
  await page.waitForFunction(() => !document.querySelector("[data-intro-hold]"), null, { timeout: 120000 });
  await page.waitForTimeout(1500);

  // H.264 in an MP4 that starts playing before it has all arrived: plays on any phone
  const ffmpeg = spawn(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-"].concat(
      ["-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p"],
      ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-movflags", "+faststart", file],
    ),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const total = Math.round(SECONDS * FPS);
  for (let i = 0; i < total; i++) {
    if (i > 0) await page.evaluate((ms) => window.advanceClock(ms), 1000 / FPS);
    const shot = await page.screenshot({ type: "png" });
    if (!ffmpeg.stdin.write(shot)) await new Promise((drained) => ffmpeg.stdin.once("drain", drained));
    if (i % 120 === 0) console.log(`${name}: frame ${i} of ${total}`);
  }
  ffmpeg.stdin.end();
  await new Promise((closed) => ffmpeg.on("close", closed));
  await context.close();
  console.log("wrote", path.relative(ROOT, file));
}

mkdirSync(OUT, { recursive: true });
// Software WebGL, so the film comes out the same on any machine
const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
for (const each of FILMS) await film(browser, each);
await browser.close();
