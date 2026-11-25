import assert from "node:assert/strict";
import { test } from "node:test";
import { getProduct, getProducts } from "@/lib/products";

// These read the real catalogue (assests/products.csv), so they also guard the data itself

test("every fragrance in the catalogue can be bought in at least one size", () => {
  const without = getProducts().filter((p) => p.variants.length === 0).map((p) => p.name);
  assert.deepEqual(without, []);
});

test("every size has a price above zero and an id that is unique within its fragrance", () => {
  for (const p of getProducts()) {
    assert.ok(p.variants.every((v) => v.price > 0), p.name);
    assert.equal(new Set(p.variants.map((v) => v.id)).size, p.variants.length, p.name);
  }
});

test("Araq Al Nabi is sold as a 10 mL oil and a 60 mL spray", () => {
  const araq = getProduct("araq-al-nabi-by-urban-virtue")!;
  assert.deepEqual(
    araq.variants.map((v) => [v.label, v.price]),
    [
      ["10 mL Oil Roll-On", 49.99],
      ["60 mL Extrait de Parfum Spray", 139.99],
    ],
  );
});

test("a single-note oil is sold in two roll-on sizes", () => {
  const cedar = getProduct("cedarwood-imported")!;
  assert.deepEqual(cedar.variants.map((v) => v.price), [30, 50]);
  assert.ok(cedar.variants.every((v) => v.format === "oil"));
});

test("the price label shows where a fragrance starts", () => {
  assert.equal(getProduct("top-shotta-by-urban-virtue")!.priceLabel, "From $19.99");
});

test("Baccarat Rouge 540 is marked sold out, as it is in the house's own store", () => {
  assert.equal(getProduct("baccarat-rouge-540-by-maison-francis-kurkdjian")!.soldOut, true);
  assert.equal(getProduct("top-shotta-by-urban-virtue")!.soldOut, false);
});
