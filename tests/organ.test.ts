import assert from "node:assert/strict";
import { test } from "node:test";
import { ACCORDS, HERO_BLEND } from "@/lib/catalog";
import { NOT_FOR_BLENDING, canBlend, toNote, toNotes, toOrgan } from "@/lib/organ";
import { fromCatalog } from "@/lib/products";
import type { CatalogObject } from "@/lib/square";

const LOC = "LOC1";
const CATS = { SINGLE: "Single Notes", WOODY: "Earthy & Woody Parfum", GRAIL: "The Liquid Grail", CARE: "Bakhoor & Skincare" };

type Row = { name: string; cat?: keyof typeof CATS; text?: string; size?: string; soldOut?: boolean };

const products = (rows: Row[]) =>
  fromCatalog(
    [
      ...Object.entries(CATS).map(([id, name]): CatalogObject => ({ type: "CATEGORY", id, category_data: { name } })),
      ...rows.map(
        (r, i): CatalogObject => ({
          type: "ITEM",
          id: "ITEM" + i,
          present_at_all_locations: true,
          item_data: {
            name: r.name,
            description_plaintext: r.text,
            categories: [{ id: r.cat ?? "SINGLE" }],
            variations: [
              {
                type: "ITEM_VARIATION",
                id: "VAR" + i,
                present_at_all_locations: true,
                item_variation_data: {
                  name: r.size ?? "10 mL Oil Roll-On",
                  pricing_type: "FIXED_PRICING",
                  price_money: { amount: 3999, currency: "USD" },
                  ...(r.soldOut ? { location_overrides: [{ location_id: LOC, sold_out: true }] } : {}),
                },
              },
            ],
          },
        }),
      ),
    ],
    LOC,
  );

const names = (rows: Row[]) => toNotes(products(rows)).map((n) => n.name);

test("every perfume in the shop can be blended, single notes first", () => {
  assert.deepEqual(names([{ name: "BLACK OUD By Urban Virtue", cat: "WOODY" }, { name: "TAIFI ROSE" }]), ["Taifi Rose", "Black Oud"]);
});

test("the four the house keeps for itself cannot, however their names are finished in Square", () => {
  const rows = NOT_FOR_BLENDING.map((n): Row => ({ name: n.toUpperCase() + " By Urban Virtue", cat: "GRAIL" }));
  assert.deepEqual(names([...rows, { name: "CITRUS OUD By Urban Virtue (BLACK LABEL)", cat: "GRAIL" }]), []);
  // A perfume that only shares a word with them still can
  assert.deepEqual(names([{ name: "ORCHID By Urban Virtue", cat: "WOODY" }]), ["Orchid"]);
});

test("incense, skincare, things not sold by the millilitre and sold-out perfumes stay off the organ", () => {
  assert.deepEqual(
    names([
      { name: "ORGANIC SHEEP TALLOW", cat: "CARE", size: "60 mL" },
      { name: "GIFT CARD", size: "Regular" },
      { name: "ROSE WATER", soldOut: true },
    ]),
    [],
  );
  assert.equal(canBlend(products([{ name: "LEMON" }])[0]), true);
});

test("the organ shows every perfume, saying why some cannot be chosen", () => {
  const organ = toOrgan(
    products([
      { name: "TAIFI ROSE" },
      { name: "ROSE WATER", soldOut: true },
      { name: "ORCHID OUD By Urban Virtue", cat: "GRAIL" },
      { name: "ORGANIC SHEEP TALLOW", cat: "CARE", size: "60 mL" },
    ]),
  );
  assert.deepEqual(
    organ.map((n) => [n.name, n.off]),
    [["Rose Water", "Sold out"], ["Taifi Rose", undefined], ["Orchid Oud", "Not blended"]],
  );
});

test("a fragrance takes its colour and character from its name, then its notes", () => {
  const [rose, shotta] = products([
    { name: "TAIFI ROSE" },
    { name: "TOP SHOTTA By Urban Virtue", cat: "WOODY", text: "Top Notes: Bergamot, Cinnamon Middle Notes: Leather Base Notes: Oud, Guaiac Wood" },
  ]).map(toNote);
  assert.equal(rose.family, "Floral");
  assert.equal(rose.noun, "Rose");
  assert.equal(shotta.family, "Woody");
  assert.equal(shotta.noun, "Leather");
  assert.equal(shotta.detail, "Bergamot, Cinnamon");
});

test("a fragrance Square says nothing about still has a colour, a character and accords", () => {
  const [n] = products([{ name: "EXECUTIVE By Urban Virtue", cat: "WOODY" }]).map(toNote);
  assert.match(n.color, /^#[0-9a-f]{6}$/);
  assert.equal(n.family, "Woody");
  assert.ok(n.adj && n.noun);
});

test("every fragrance's accords add up to one hundred, so each counts the same in a blend", () => {
  for (const n of toNotes(products([{ name: "LAVENDER" }, { name: "ONE AND ONLY By Gissah", text: "Top Notes: Peach Middle Notes: Caramel, Jasmine Base Notes: Amber, White Musk" }]))) {
    assert.equal(Math.round(ACCORDS.reduce((sum, a) => sum + n.accords[a.key], 0)), 100);
  }
});

test("the home page's blend is what the organ makes of the same three fragrances", () => {
  const notes = products([{ name: "LAVENDER (IMPORTED)" }, { name: "TAIFI ROSE (IMPORTED)" }, { name: "SANDALWOOD (IMPORTED)" }]).map(toNote);
  for (const h of HERO_BLEND) {
    const n = notes.find((x) => x.name === h.name)!;
    assert.deepEqual({ color: n.color, adj: n.adj, noun: n.noun }, { color: h.color, adj: h.adj, noun: h.noun });
  }
});
