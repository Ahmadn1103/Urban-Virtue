import assert from "node:assert/strict";
import { test } from "node:test";
import { fromPrice, parseSizes } from "@/lib/variants";

test("parseSizes reads each size and its price, in the order written", () => {
  const sizes = parseSizes("5 mL Oil Roll-On=19.99|60 mL Extrait de Parfum Spray=79.99");
  assert.deepEqual(
    sizes.map((s) => [s.id, s.label, s.price]),
    [
      ["5ml-oil-roll-on", "5 mL Oil Roll-On", 19.99],
      ["60ml-extrait-de-parfum-spray", "60 mL Extrait de Parfum Spray", 79.99],
    ],
  );
});

test("parseSizes works out the volume and whether a size is an oil or a spray", () => {
  const [oil, spray] = parseSizes("10 mL Oil Roll-On=39.99|30 mL Extrait de Parfum Spray=49.99");
  assert.deepEqual([oil.volume, oil.format], ["10 mL", "oil"]);
  assert.deepEqual([spray.volume, spray.format], ["30 mL", "spray"]);
});

test("parseSizes formats each price in dollars", () => {
  assert.equal(parseSizes("5 mL Oil Roll-On=30")[0].priceLabel, "$30.00");
});

test("parseSizes skips entries without a usable price", () => {
  const sizes = parseSizes(" | 5 mL Oil Roll-On=abc | 10 mL Oil Roll-On=39.99 | 30 mL=-5 ");
  assert.deepEqual(sizes.map((s) => s.label), ["10 mL Oil Roll-On"]);
});

test("parseSizes returns nothing for an empty cell", () => {
  assert.deepEqual(parseSizes(""), []);
});

test("fromPrice is the lowest price among the sizes", () => {
  assert.equal(fromPrice(parseSizes("10 mL Oil Roll-On=49.99|60 mL Extrait de Parfum Spray=139.99")), 49.99);
});

test("fromPrice is null when there are no sizes", () => {
  assert.equal(fromPrice([]), null);
});
