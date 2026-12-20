import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { OPENING } from "@/components/site/opening";
import { BOX, OVER, WORDMARK } from "@/components/site/wordmark";
import { site } from "@/content/site";

// The opening is put together from three files that have to agree: the letters (wordmark.ts),
// the moves (app/intro.css) and the timetable its script keeps (opening.ts). Nothing but these
// tests holds them to each other.

const css = readFileSync(new URL("../app/intro.css", import.meta.url), "utf8");

// A time set at the top of the stylesheet, in milliseconds
function time(name: string): number {
  const found = css.match(new RegExp(`--intro-${name}:\\s*([0-9.]+)s;`));
  assert.ok(found, `--intro-${name} is not in app/intro.css`);
  return Number(found[1]) * 1000;
}

const widths = WORDMARK.map((word) => word.reduce((sum, letter) => sum + letter.w, 0));

test("the letters spell the house's name", () => {
  const spelt = WORDMARK.map((word) => word.map((letter) => letter.ch).join("")).join(" ");
  assert.equal(spelt, site.name.toUpperCase());
});

test("every letter has an outline that fits its box", () => {
  assert.ok(BOX > OVER * 2);
  for (const letter of WORDMARK.flat()) {
    assert.ok(letter.w > 0, letter.ch);
    assert.match(letter.d, /^M[\d\sMLHVQCZ-]+Z$/, letter.ch);
  }
});

test("the two words are the same width, as the upright-phone layout takes them to be", () => {
  const [urban, virtue] = widths;
  assert.ok(Math.abs(urban - virtue) <= 5, `${urban} against ${virtue} thousandths of an em`);
});

test("the stylesheet sizes the name from the widths of its letters and the emblem", () => {
  // The drop's place between the two words
  const gap = css.match(/\.intro-fall \{[^}]*?width: ([0-9.]+)em;/);
  assert.ok(gap, ".intro-fall has no width");
  // The emblem before the name, and the space after it
  const seal = css.match(/\.intro-seal \{[^}]*?width: ([0-9.]+)em;/);
  const sealGap = css.match(/\.intro-move-c \{[^}]*?margin-right: ([0-9.]+)em;/);
  assert.ok(seal && sealGap, ".intro-seal or its gap has no width");
  const oneLine = Number(seal[1]) + Number(sealGap[1]) + (widths[0] + widths[1]) / 1000 + Number(gap[1]);
  assert.ok(css.includes(`font-size: calc(var(--intro-name) / ${oneLine.toFixed(3)});`), `one line: ${oneLine.toFixed(3)}em`);
  const stacked = Math.max(...widths) / 1000;
  assert.ok(css.includes(`font-size: calc(var(--intro-name) / ${stacked.toFixed(3)});`), `stacked: ${stacked.toFixed(3)}em`);
  // Each word's window is as high as a letter's box
  assert.ok(css.includes(`height: ${BOX / 1000}em;`), `a window ${BOX / 1000}em high`);
});

test("the cover lifts once the oil has filled the screen, and not long after", () => {
  // From the moment the drop lets go
  const filled = time("rise-at") + time("rise");
  assert.ok(OPENING.filled >= filled, `filled (${OPENING.filled}) is before the oil is in (${filled})`);
  assert.ok(OPENING.filled - filled <= 300, `filled (${OPENING.filled}) leaves the full screen waiting`);
});

test("the oil starts to rise as the drop lands", () => {
  assert.ok(Math.abs(time("rise-at") - time("drop")) <= 150, `rise at ${time("rise-at")}, drop down at ${time("drop")}`);
});

test("the drop has formed before it can let go", () => {
  const form = css.match(/animation: intro-drop-form ([0-9.]+)s [^;]*? ([0-9.]+)s both;/);
  assert.ok(form, "the drop's forming has no time");
  const formed = (Number(form[1]) + Number(form[2])) * 1000;
  assert.ok(formed <= OPENING.drop, `formed at ${formed}, let go at ${OPENING.drop}`);
  // It only swells, as a sign of waiting, when it is kept hanging
  const hang = css.match(/animation: intro-drop-hang [0-9.]+s [a-z-]+ ([0-9.]+)s infinite alternate;/);
  assert.ok(hang, "the hanging drop has no time");
  assert.ok(Number(hang[1]) * 1000 > OPENING.drop, "the drop swells before it could have let go");
});

test("the timetable runs in order", () => {
  assert.ok(time("rise-at") < OPENING.flood && OPENING.flood < OPENING.filled);
  // The phone's bars turn with the strip beside a desktop's scrollbar
  const turn = css.match(/--intro-turn:\s*([0-9.]+)s;/);
  assert.ok(turn, "--intro-turn is not in app/intro.css");
  assert.equal(Number(turn[1]) * 1000, OPENING.flood);
  assert.ok(OPENING.drop < OPENING.wait);
  // Kept hanging as long as it may be, the drop still falls and the gold still fills the
  // screen before the cover has to go
  assert.ok(OPENING.wait + OPENING.filled <= OPENING.most);
  // The longest move as the cover goes is the name's way up to the header
  const glide = css.match(/animation: intro-move ([0-9.]+)s var\(--intro-glide\)/);
  assert.ok(glide, "the name's move to the header has no time");
  assert.ok(OPENING.out >= Number(glide[1]) * 1000, "the cover is taken away before the name has arrived");
});

test("on a page that is ready in time, the cover is up within two seconds of its first frame", () => {
  assert.ok(OPENING.drop + OPENING.filled <= 2000, `the cover lifts at ${OPENING.drop + OPENING.filled}`);
});

test("every move names both its ends", () => {
  // A move with one end left out may be run by the page's own thread on a phone
  for (const [, name, body] of css.matchAll(/@keyframes ([a-z-]+) \{([\s\S]*?)\n\}/g)) {
    if (name === "intro-clock" || name === "intro-canvas") continue; // not moves: a signal and a colour
    assert.ok(/\bfrom \{/.test(body) && /\bto \{/.test(body), `@keyframes ${name}`);
  }
});

test("the name in the oil is cut by the same wave as the oil", () => {
  const rule = css.match(/\.intro-rise-front \.intro-fill,\n\.intro-crest \{\n\s*\/\* waves:front \*\//);
  assert.ok(rule, "the front sheet's gold and its crest no longer share one outline");
});
