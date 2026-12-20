// Urban Virtue: photographs every section of every page of the site, at a desktop's landscape
// size, into demo/launch/screens. The launch film (tools/launch/render.mjs) is cut from the
// same pictures.
//
//   node tools/launch/capture.mjs                                  (the live site, every page)
//   node tools/launch/capture.mjs --base http://localhost:3100     (another copy of the site)
//   node tools/launch/capture.mjs --only shop,bag                  (those pages again, leaving the rest)
//   node tools/launch/capture.mjs --only home/letters,home/drops   (only the sections of the home
//                                                                   page with those words in their names)
//   --out <folder>     where the pictures go (default demo/launch/screens)
//   --large <folder>   where the full-size ones go (default a folder in the system's temporary files)
//
// Each page is opened at 1440 x 810 and photographed at twice that. The pictures kept in the
// repository are those reduced to 1920 x 1080; the large ones (2880 x 1620) are only working
// files. It needs Playwright with its Chromium, and ffmpeg, on the machine. Neither is a
// dependency of the site.
//
// A section taller than the screen is photographed in several steps, top to bottom. The footer
// is the same on every page, so it is photographed once, on the home page. Each page is also
// photographed whole, top to bottom in one picture (00-full-page.jpg, 1920 wide), with a note
// beside it (00-full-page.json) of where on it an email form stands: the film shows the whole
// pages moving past, and leaves those stretches out.
//
// With --only page/word, a section keeps the number it has in the whole page's order, and the
// pictures of that page with the word in their names are replaced. If sections have been added
// to or taken from a page, photograph the whole page again (--only page), so the numbers are right.

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
const SITE = (args.base ?? "https://urban-virtue.vercel.app").replace(/\/$/, "");
const OUT = path.resolve(args.out ?? path.join(ROOT, "demo", "launch", "screens"));
const LARGE = path.resolve(args.large ?? path.join(tmpdir(), "uv-launch-large"));
const VIEW = { width: 1440, height: 810 };

// --only: for each page named, the words its sections must have in their names (none: all of it)
const only = new Map();
for (const each of (args.only ?? "").split(",").filter(Boolean)) {
  const [name, word] = each.split("/");
  if (!only.has(name)) only.set(name, []);
  if (word) only.get(name).push(word);
  else only.set(name, null);
}
const wanted = (name) => only.size === 0 || only.has(name);
// The words for a page, or null when the whole page is wanted
const wordsFor = (name) => (only.size === 0 ? null : (only.get(name) ?? null));

// The fragrance photographed as "one fragrance page", and the blend composed in the studio
const FRAGRANCE = "/shop/amberwood-musk-by-urban-virtue";
const BLEND = "/custom-studio?notes=lavender,rose,sandalwood&parts=1,2,2";

// `names` gives a block with no heading of its own a name, by its last class
const PAGES = [
  { name: "home", path: "/", footer: true, ready: homeReady, names: { "hm-giving": "our-mission-and-giving" } },
  { name: "shop", path: "/shop", names: { wrap: "fragrances" } },
  { name: "fragrance", path: FRAGRANCE },
  { name: "custom-studio", path: "/custom-studio", states: studioStates },
  { name: "bag", path: "/bag" },
  { name: "about", path: "/about", names: { "ab-story": "the-story" } },
  { name: "culture", path: "/culture", names: { "cu-wall": "portfolio" } },
  { name: "events", path: "/events" },
  { name: "drops", path: "/drops" },
].filter((each) => wanted(each.name));

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// The home page's flacon composes its blend as the page arrives: wait until it is sealed
async function homeReady(page) {
  await page.waitForFunction(() => /sealed and blended/.test(document.querySelector(".hm-note")?.textContent ?? ""), null, {
    timeout: 120000,
  });
  await sleep(4000);
}

// Everything that rises into place has risen, every picture on screen has arrived, and no
// flacon is still a silhouette
async function settle(page) {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const timing = a.effect?.getComputedTiming();
      if (a.timeline === document.timeline && timing && Number.isFinite(timing.endTime)) a.finish();
    }
  });
  await page
    .waitForFunction(
      () => {
        const onScreen = (el) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
        };
        for (const img of document.images) if (onScreen(img) && !(img.complete && img.naturalWidth)) return false;
        for (const s of document.querySelectorAll(".flacon-skeleton")) {
          if (onScreen(s) && getComputedStyle(s).opacity !== "0" && getComputedStyle(s).visibility !== "hidden") return false;
        }
        return true;
      },
      null,
      { timeout: 45000 },
    )
    .catch(() => console.warn("  (something on screen never finished arriving)"));
  await sleep(350);
}

// Down the whole page once, slowly, so that everything asked for as it comes near has been
async function walk(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((to) => scrollTo({ top: to, behavior: "instant" }), y);
    await sleep(220);
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await sleep(300);
}

// Where to stand for each picture: every block of the page under the header, and tall ones in steps
function stops({ withFooter, names }) {
  const header = document.querySelector(".site-header")?.offsetHeight ?? 0;
  const view = innerHeight - header;
  const foot = document.documentElement.scrollHeight - innerHeight;
  const slug = (text) =>
    text
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
  const blocks = Array.from(document.querySelectorAll("main > *")).filter((el) => el.getBoundingClientRect().height >= 40);
  if (withFooter) blocks.push(document.querySelector(".site-footer"));
  const out = [];
  const used = new Set();
  blocks.forEach((el) => {
    const box = el.getBoundingClientRect();
    const top = box.top + scrollY;
    const heading = el.querySelector("h1, h2, h3")?.textContent ?? "";
    const last = String(el.className).split(" ").pop() ?? "";
    let name = slug(heading) || names[last] || slug(last) || "section";
    while (used.has(name)) name += "-more";
    used.add(name);
    const steps = box.height > view * 1.15 ? Math.ceil((box.height - 90) / (view - 90)) : 1;
    for (let i = 0; i < steps; i++) {
      const y = steps === 1 ? top - header : top - header + ((box.height - view) * i) / (steps - 1);
      out.push({ name: steps === 1 ? name : name + "-" + (i + 1), y: Math.max(0, Math.min(Math.round(y), foot)) });
    }
  });
  return out;
}

let count = 0;
async function shoot(page, folder, index, name, whole = false) {
  const file = String(index).padStart(2, "0") + "-" + name;
  const png = path.join(LARGE, folder, file + ".png");
  mkdirSync(path.dirname(png), { recursive: true });
  mkdirSync(path.join(OUT, folder), { recursive: true });
  await page.screenshot({ path: png, type: "png", fullPage: whole });
  const still = ["-y", "-loglevel", "error", "-i", png];
  const size = whole ? "scale=1920:-2:flags=lanczos" : "scale=1920:1080:flags=lanczos";
  execFileSync("ffmpeg", [...still, "-vf", size, "-q:v", "3", path.join(OUT, folder, file + ".jpg")]);
  count++;
  console.log("  " + folder + "/" + file);
}

// The studio is photographed as it is used: empty, with three notes chosen, and sealed. The
// sealed blend is then put in the bag, so the bag has something in it for its own picture.
async function studioStates(page, folder) {
  let n = 1;
  await page.goto(SITE + "/custom-studio", { waitUntil: "load" });
  await page.waitForSelector("#bottle canvas.is-drawn", { timeout: 120000 });
  await settle(page);
  await shoot(page, folder, n++, "empty");

  await page.goto(SITE + BLEND, { waitUntil: "load" });
  await page.waitForSelector("#bottle canvas.is-drawn", { timeout: 120000 });
  await sleep(5000);
  await settle(page);
  await shoot(page, folder, n++, "three-notes-chosen");

  await page.fill("#customNameInput", "Night Garden");
  await page.click('[data-act="mix"]');
  await page.waitForSelector('[data-act="cart"]', { timeout: 60000 });
  await sleep(5000);
  await shoot(page, folder, n++, "sealed");

  await page.click('[data-act="cart"]');
  await page.waitForSelector('#actions a[href="/bag"]', { timeout: 30000 });
  await sleep(2500);
  await shoot(page, folder, n++, "added-to-bag");

  await page.evaluate(() => scrollTo({ top: document.querySelector(".studio-more").offsetTop - 76, behavior: "instant" }));
  await settle(page);
  await shoot(page, folder, n++, "prefer-to-blend-in-person");
}

for (const each of PAGES) {
  const words = each.states ? null : wordsFor(each.name);
  for (const folder of [path.join(OUT, each.name), path.join(LARGE, each.name)]) {
    if (!words) rmSync(folder, { recursive: true, force: true });
    else {
      // Only the pictures about to be taken again, and the whole page's
      mkdirSync(folder, { recursive: true });
      for (const file of readdirSync(folder)) {
        if (file.startsWith("00-") || words.some((word) => file.includes(word))) rmSync(path.join(folder, file));
      }
    }
  }
}
mkdirSync(OUT, { recursive: true });

// Where on the whole page an email form stands: the block of the page each is in, top to
// bottom, as it lies on the 1920-wide picture
function forms() {
  const scale = 1920 / innerWidth;
  const found = [];
  for (const field of document.querySelectorAll('input[type="email"]')) {
    const block = field.closest("main > *, .site-footer");
    if (!block) continue;
    const box = block.getBoundingClientRect();
    const span = [Math.floor((box.top + scrollY) * scale), Math.ceil((box.bottom + scrollY) * scale)];
    if (!found.some((had) => had[0] === span[0] && had[1] === span[1])) found.push(span);
  }
  return { height: Math.round(document.documentElement.scrollHeight * scale), forms: found.sort((a, b) => a[0] - b[0]) };
}

// Software WebGL, so the flacons come out the same on any machine
const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2 });
// The opening has been seen: every page is simply there
await context.addInitScript(() => {
  try {
    sessionStorage.setItem("uv_intro", "1");
  } catch {}
});
const page = await context.newPage();

for (const each of PAGES) {
  console.log(each.name + "  " + SITE + each.path);
  if (each.states) {
    await each.states(page, each.name);
    continue;
  }
  await page.goto(SITE + each.path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle").catch(() => {});
  if (each.ready) await each.ready(page);
  await sleep(2600); // the page looks twice more for sections that arrive late
  await walk(page);
  const list = await page.evaluate(stops, { withFooter: Boolean(each.footer), names: each.names ?? {} });
  const words = wordsFor(each.name);
  let n = 0;
  for (const stop of list) {
    n++;
    if (words && !words.some((word) => stop.name.includes(word))) continue;
    await page.evaluate((to) => scrollTo({ top: to, behavior: "instant" }), stop.y);
    await sleep(250);
    await settle(page);
    await shoot(page, each.name, n, stop.name);
  }
  // The whole page in one picture, from the top, and where its email forms are
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await sleep(250);
  await settle(page);
  await shoot(page, each.name, 0, "full-page", true);
  writeFileSync(path.join(OUT, each.name, "00-full-page.json"), JSON.stringify(await page.evaluate(forms)) + "\n");
}

await browser.close();
console.log(count + " pictures in " + path.relative(ROOT, OUT));
