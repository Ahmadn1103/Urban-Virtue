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
  const filled = time("rise-at") + time("rise");
  assert.ok(OPENING.least >= filled, `least (${OPENING.least}) is before the oil is in (${filled})`);
  assert.ok(OPENING.least - filled <= 300, `least (${OPENING.least}) leaves the full screen waiting`);
});

test("the oil starts to rise as the drop lands", () => {
  const lands = time("drop-at") + time("drop");
  assert.ok(Math.abs(time("rise-at") - lands) <= 150, `rise at ${time("rise-at")}, drop down at ${lands}`);
});

test("the timetable runs in order", () => {
  assert.ok(time("rise-at") < OPENING.flood && OPENING.flood < OPENING.least);
  assert.ok(OPENING.least < OPENING.most);
  // The longest move as the cover goes is the name's way up to the header
  const glide = css.match(/animation: intro-move ([0-9.]+)s var\(--intro-glide\)/);
  assert.ok(glide, "the name's move to the header has no time");
  assert.ok(OPENING.out >= Number(glide[1]) * 1000, "the cover is taken away before the name has arrived");
});

test("the cover is up within two seconds of its first frame", () => {
  assert.ok(OPENING.least <= 2000, `least is ${OPENING.least}`);
});
