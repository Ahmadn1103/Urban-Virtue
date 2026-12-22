import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PARTS, accordsOf, cleanParts, mixColor, partsLabel, shares, tierFills } from "@/lib/catalog";

const NOTES = {
  rose: { name: "Taifi Rose", accords: { floral: 85, fresh: 15, woody: 0, oriental: 0, gourmand: 0 } },
  oud: { name: "Cambodian Oud", accords: { floral: 0, fresh: 0, woody: 75, oriental: 25, gourmand: 0 } },
};
const note = (id: keyof typeof NOTES) => NOTES[id];

test("shares turns parts into fractions of the whole", () => {
  assert.deepEqual(shares([1, 2, 1]), [0.25, 0.5, 0.25]);
});

test("cleanParts keeps whole parts between one and the maximum", () => {
  assert.deepEqual(cleanParts([1, MAX_PARTS, 2], 3), [1, MAX_PARTS, 2]);
});

test("cleanParts falls back to equal parts when the list does not match the notes", () => {
  assert.deepEqual(cleanParts([2, 1], 3), [1, 1, 1]);
  assert.deepEqual(cleanParts(undefined, 2), [1, 1]);
});

test("cleanParts falls back to equal parts when a part is out of range or not whole", () => {
  assert.deepEqual(cleanParts([0, 2], 2), [1, 1]);
  assert.deepEqual(cleanParts([MAX_PARTS + 1, 1], 2), [1, 1]);
  assert.deepEqual(cleanParts([1.5, 1], 2), [1, 1]);
});

test("mixColor averages the note colours evenly when no parts are given", () => {
  assert.equal(mixColor([{ color: "#ff0000" }, { color: "#0000ff" }]), "#800080");
});

test("mixColor weights each colour by its parts", () => {
  assert.equal(mixColor([{ color: "#ff0000" }, { color: "#0000ff" }], [3, 1]), "#bf0040");
});

test("accordsOf reads all zeroes before a note is chosen", () => {
  assert.deepEqual(accordsOf([]), { floral: 0, woody: 0, fresh: 0, gourmand: 0, oriental: 0 });
});

test("accordsOf always adds up to one hundred", () => {
  const accords = accordsOf([note("rose"), note("oud")]);
  assert.deepEqual(accords, { floral: 43, woody: 38, fresh: 7, gourmand: 0, oriental: 12 });
  assert.equal(Object.values(accords).reduce((a, b) => a + b, 0), 100);
});

test("accordsOf leans toward the note with more parts", () => {
  const even = accordsOf([note("rose"), note("oud")]);
  const moreRose = accordsOf([note("rose"), note("oud")], [3, 1]);
  assert.ok(moreRose.floral > even.floral);
  assert.ok(moreRose.woody < even.woody);
});

test("partsLabel spells out how much of each note went in", () => {
  assert.equal(
    partsLabel([note("rose"), note("oud")], [2, 1]),
    "2 parts Taifi Rose, 1 part Cambodian Oud",
  );
});

test("tierFills gives each note a third of the flacon when the parts are equal", () => {
  assert.deepEqual(tierFills([1, 1]), [1 / 3, 1 / 3]);
  assert.deepEqual(tierFills([1, 1, 1]), [1 / 3, 1 / 3, 1 / 3]);
});

test("tierFills shares the poured volume out by parts", () => {
  assert.deepEqual(tierFills([2, 1, 1]), [0.5, 0.25, 0.25]);
  assert.deepEqual(tierFills([3, 1]), [0.5, 1 / 6]);
});

test("tierFills is empty for an empty flacon", () => {
  assert.deepEqual(tierFills([]), []);
});
