// Urban Virtue: renders the launch film (tools/launch/film) to demo/launch/urban-virtue-launch.mp4.
//
//   node tools/launch/render.mjs --opening <opening-desktop.mp4> --studio <folder> --flacon <folder> --audio <mix.wav>
//
//   --opening  the site's opening as filmed by tools/opening/film.mjs (1920 x 1080, 60 a second).
//              The film opens on it frame for frame, at whatever length it is, and everything
//              after it moves to suit. Film the opening again, give the new file here (and to
//              audio.py: make.sh does both), and the launch film is made again with it.
//   --studio   the frames written by film-studio.mjs, and --flacon those written by film-flacon.mjs
//   --audio    the sound, from audio.py (left out, the film is silent)
//   --work     where the working files go (default: a folder beside the frames)
//   --out      the film (default: demo/launch/urban-virtue-launch.mp4)
//   --stills   1.5,6,12.25: writes those moments as pictures into the work folder, and no film
//   --jobs     how many pages draw at once (default 2)
//
// The film is not a screen recording. The page is set to each sixtieth of a second in turn
// (window.seek) and photographed, so it is exact and smooth however slowly the machine draws
// it. It needs Playwright with its Chromium, and ffmpeg, on the machine; the page takes its
// two typefaces from Google Fonts.

import { spawn, execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
for (const need of ["opening", "studio", "flacon"]) {
  if (!args[need]) throw new Error("Give --" + need + " (see the top of this file)");
}
const OPENING = path.resolve(args.opening);
const STUDIO = path.resolve(args.studio);
const FLACON = path.resolve(args.flacon);
const WORK = path.resolve(args.work ?? path.join(STUDIO, "..", "render"));
const OUT = path.resolve(args.out ?? path.join(ROOT, "demo", "launch", "urban-virtue-launch.mp4"));
const JOBS = Number(args.jobs ?? 2);
const FPS = 60;

mkdirSync(WORK, { recursive: true });

// ---------- The opening, as pictures: one for each of its frames, untouched
const openingFrames = path.join(WORK, "opening");
const stamp = path.join(openingFrames, "from.txt");
const made = statSync(OPENING).mtimeMs + " " + statSync(OPENING).size;
if (!existsSync(stamp) || execFileSync("cat", [stamp]).toString() !== made) {
  rmSync(openingFrames, { recursive: true, force: true });
  mkdirSync(openingFrames, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", OPENING, "-start_number", "0", path.join(openingFrames, "f-%05d.png")]);
  writeFileSync(stamp, made);
}
const count = (folder) => readdirSync(folder).filter((name) => /^f-\d+\./.test(name)).length;
const counts = { opening: count(openingFrames), flacon: count(FLACON) };

// ---------- A small server for the page and everything it shows
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };
const SCREENS = path.join(ROOT, "demo", "launch", "screens");
function fileFor(url) {
  const at = decodeURIComponent(url.split("?")[0]);
  if (at === "/") return path.join(HERE, "film", "index.html");
  if (at === "/film.js") return path.join(HERE, "film", "film.js");
  if (at === "/script.json") return path.join(HERE, "script.json");
  const [, top, ...rest] = at.split("/");
  if (top === "opening") return path.join(openingFrames, ...rest);
  if (top === "studio") return path.join(STUDIO, ...rest);
  if (top === "flacon") return path.join(FLACON, ...rest);
  if (top === "public") return path.join(ROOT, "public", ...rest);
  if (top === "shots") {
    // "/shots/about/02.jpg" is the second picture of that page, whatever it is called
    const [folder, file] = rest;
    const short = /^(\d\d)\.jpg$/.exec(file);
    if (!short) return path.join(SCREENS, folder, file);
    const found = readdirSync(path.join(SCREENS, folder)).find((name) => name.startsWith(short[1] + "-"));
    return found ? path.join(SCREENS, folder, found) : null;
  }
  return null;
}
const server = createServer((req, res) => {
  if (req.url === "/counts.json") return res.writeHead(200, { "Content-Type": TYPES[".json"] }).end(JSON.stringify(counts));
  const file = fileFor(req.url);
  if (!file || !file.startsWith(path.dirname(file)) || !existsSync(file)) return res.writeHead(404).end("No such file: " + req.url);
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
});
await new Promise((up) => server.listen(0, "127.0.0.1", up));
const ADDRESS = "http://127.0.0.1:" + server.address().port + "/";

const browser = await chromium.launch();
async function open() {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("page:", error.message));
  page.on("requestfailed", (request) => console.error("not fetched:", request.url()));
  await page.goto(ADDRESS, { waitUntil: "load" });
  const film = await page.evaluate(() => window.ready);
  return { page, context, film };
}

// Puts the film at `ms` and photographs it, once the page has drawn it
async function shot(page, ms) {
  await page.evaluate(async (at) => {
    await window.seek(at);
    await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)));
  }, ms);
  return page.screenshot({ type: "png" });
}

if (args.stills) {
  const { page, context } = await open();
  const folder = path.join(WORK, "stills");
  mkdirSync(folder, { recursive: true });
  for (const second of args.stills.split(",").map(Number)) {
    const file = path.join(folder, "t-" + second.toFixed(2).padStart(5, "0") + ".png");
    writeFileSync(file, await shot(page, second * 1000));
    console.log("wrote", file);
  }
  await context.close();
} else {
  // Each page draws its own stretch of the film into a file of its own; then they are joined.
  // These are kept nearly lossless: the film's size is settled once, at the end.
  const first = await open();
  // The agreement asks for a film of sixty seconds at most
  if (first.film.length > 60) throw new Error("The film would run " + first.film.length.toFixed(1) + " s with this opening: it may not run past 60.");
  console.log("the film runs", first.film.length.toFixed(2), "s");
  const total = Math.round(first.film.length * FPS);
  const from = Math.round(Number(args.from ?? 0) * FPS);
  const to = Math.min(total, Math.round(Number(args.to ?? first.film.length) * FPS));
  const each = Math.ceil((to - from) / JOBS);
  const parts = [];
  async function stretch(job, opened) {
    const start = from + job * each;
    const end = Math.min(to, start + each);
    const file = path.join(WORK, "part-" + job + ".mp4");
    parts.push(file);
    const { page, context } = opened ?? (await open());
    const ffmpeg = spawn(
      "ffmpeg",
      ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-"].concat(
        ["-c:v", "libx264", "-preset", "veryfast", "-crf", "8", "-pix_fmt", "yuv420p", "-bf", "0", "-g", "30", file],
      ),
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    for (let i = start; i < end; i++) {
      const png = await shot(page, (i * 1000) / FPS);
      if (!ffmpeg.stdin.write(png)) await new Promise((drained) => ffmpeg.stdin.once("drain", drained));
      if ((i - start) % 120 === 0) console.log(`page ${job + 1}: frame ${i} (${start} to ${end})`);
    }
    ffmpeg.stdin.end();
    await new Promise((closed) => ffmpeg.on("close", closed));
    await context.close();
  }
  await Promise.all(Array.from({ length: JOBS }, (_, job) => stretch(job, job === 0 ? first : null)));

  const list = path.join(WORK, "parts.txt");
  writeFileSync(list, parts.sort().map((file) => "file '" + file + "'").join("\n") + "\n");
  const picture = path.join(WORK, "picture.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", picture]);

  // H.264 in an MP4 that starts playing before it has all arrived: plays on any phone
  mkdirSync(path.dirname(OUT), { recursive: true });
  const sound = args.audio ? ["-i", path.resolve(args.audio), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest"] : [];
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", picture, ...sound].concat(
      ["-c:v", "libx264", "-preset", "slow", "-crf", args.crf ?? "19", "-pix_fmt", "yuv420p", "-r", String(FPS)],
      ["-movflags", "+faststart", OUT],
    ),
  );
  console.log("wrote", path.relative(ROOT, OUT));
}

await browser.close();
server.close();
