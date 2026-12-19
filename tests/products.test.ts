import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_PHOTO, fromCatalog, getCategories, getRelated } from "@/lib/products";
import type { CatalogObject } from "@/lib/square";

// A small catalogue in the shape Square's /v2/catalog/list returns, standing in for the house's own
const LOC = "LOC1";
const PHOTO = "https://items-images-production.s3.us-west-2.amazonaws.com/files/abc/original.jpeg";

function variation(id: string, name: string, cents: number | null, extra: Partial<CatalogObject["item_variation_data"]> = {}): CatalogObject {
  return {
    type: "ITEM_VARIATION",
    id,
    present_at_all_locations: true,
    item_variation_data: {
      name,
      pricing_type: cents === null ? "VARIABLE_PRICING" : "FIXED_PRICING",
      ...(cents === null ? {} : { price_money: { amount: cents, currency: "USD" } }),
      ...extra,
    },
  };
}

function item(id: string, name: string, data: Partial<NonNullable<CatalogObject["item_data"]>>, extra: Partial<CatalogObject> = {}): CatalogObject {
  return { type: "ITEM", id, present_at_all_locations: true, item_data: { name, ...data }, ...extra };
}

const catalog: CatalogObject[] = [
  { type: "CATEGORY", id: "CAT_WOODY", category_data: { name: "Earthy & Woody Parfum", category_type: "REGULAR_CATEGORY" } },
  { type: "CATEGORY", id: "CAT_FALL", category_data: { name: "Fall Collection 🍁", category_type: "REGULAR_CATEGORY" } },
  { type: "CATEGORY", id: "CAT_MENU", category_data: { name: "POS menu", category_type: "MENU_CATEGORY" } },
  { type: "IMAGE", id: "IMG1", image_data: { url: PHOTO } },
  { type: "IMAGE", id: "IMG_ELSEWHERE", image_data: { url: "https://example.com/photo.jpeg" } },
  item("ITEM_TOP", "TOP SHOTTA By Urban Virtue", {
    description_plaintext:
      "A bold, smoky signature. Top Notes: Bergamot, Pink Pepper Middle Notes: Leather Base Notes: Oud, Amber",
    categories: [{ id: "CAT_WOODY" }, { id: "CAT_FALL" }, { id: "CAT_MENU" }],
    image_ids: ["IMG1"],
    variations: [
      variation("VAR_TOP_10", "10 mL Oil Roll-On", 3999, { ordinal: 2 }),
      variation("VAR_TOP_5", "5 mL Oil Roll-On", 1999, { ordinal: 1 }),
      variation("VAR_TOP_60", "60 mL Extrait de Parfum Spray", 7999, {
        ordinal: 3,
        location_overrides: [{ location_id: LOC, sold_out: true }],
      }),
      variation("VAR_TOP_CUSTOM", "Custom amount", null, { ordinal: 4 }),
    ],
  }),
  item("ITEM_CEDAR", "CEDARWOOD (IMPORTED)", {
    description:
      "<p>Clean and dry.</p><p>Scent Profile: Dry wood • Resin • Pencil shavings Mood: Grounded</p>",
    categories: [{ id: "CAT_WOODY" }],
    image_ids: ["IMG_ELSEWHERE"],
    variations: [variation("VAR_CEDAR_10", "10 mL Oil Roll-On", 3000), variation("VAR_CEDAR_30", "30 mL Oil Roll-On", 5000)],
  }),
  item("ITEM_GONE", "Baccarat Rouge 540 By Maison Francis Kurkdjian", {
    categories: [{ id: "CAT_FALL" }],
    variations: [
      variation("VAR_BR_5", "5 mL Oil Roll-On", 1999, { location_overrides: [{ location_id: LOC, sold_out: true }] }),
    ],
  }),
  item("ITEM_ARCHIVED", "Old Blend", { is_archived: true, variations: [variation("V1", "5 mL Oil Roll-On", 1000)] }),
  item("ITEM_HIDDEN", "Staff Only", { ecom_visibility: "UNAVAILABLE", variations: [variation("V2", "5 mL Oil Roll-On", 1000)] }),
  item("ITEM_ELSEWHERE", "Other Shop", { variations: [variation("V3", "5 mL Oil Roll-On", 1000)] }, {
    present_at_all_locations: false,
    present_at_location_ids: ["LOC2"],
  }),
  item("ITEM_NO_PRICE", "Consultation", { variations: [variation("V4", "Regular", null)] }),
];

const products = fromCatalog(catalog, LOC);
const bySlug = (slug: string) => products.find((p) => p.slug === slug)!;

test("only items for sale online at the shop's location, with a fixed price, become fragrances", () => {
  assert.deepEqual(
    products.map((p) => p.slug),
    ["baccarat-rouge-540-by-maison-francis-kurkdjian", "cedarwood", "top-shotta-by-urban-virtue"],
  );
});

test("a fragrance's sizes are its priced variations in Square's order, less any sold out at the location", () => {
  const top = bySlug("top-shotta-by-urban-virtue");
  assert.deepEqual(
    top.variants.map((v) => [v.id, v.label, v.price]),
    [
      ["VAR_TOP_5", "5 mL Oil Roll-On", 19.99],
      ["VAR_TOP_10", "10 mL Oil Roll-On", 39.99],
    ],
  );
  assert.equal(top.priceLabel, "From $19.99");
  assert.equal(top.soldOut, false);
});

test("a fragrance with every size sold out is shown as sold out", () => {
  const br = bySlug("baccarat-rouge-540-by-maison-francis-kurkdjian");
  assert.equal(br.soldOut, true);
  assert.equal(br.house, "Maison Francis Kurkdjian");
  assert.equal(br.variants.length, 1);
});

test("the name, house, families and notes are read from the item", () => {
  const top = bySlug("top-shotta-by-urban-virtue");
  assert.equal(top.name, "Top Shotta");
  assert.equal(top.byline, "Urban Virtue");
  assert.deepEqual(top.categories, [
    { id: "earthy-and-woody-parfum", label: "Earthy & Woody" },
    { id: "fall-collection", label: "Fall Collection" },
  ]);
  assert.equal(top.intro, "A bold, smoky signature.");
  assert.deepEqual(top.notes, { top: ["Bergamot", "Pink Pepper"], heart: ["Leather"], base: ["Oud", "Amber"] });
});

test("an HTML description and a single-note profile are read too", () => {
  const cedar = bySlug("cedarwood");
  assert.equal(cedar.imported, true);
  assert.equal(cedar.byline, "Imported");
  assert.deepEqual(cedar.profile, ["Dry wood", "Resin", "Pencil shavings"]);
  assert.equal(cedar.mood, "Grounded");
});

test("the photograph comes from Square, and the emblem stands in where there is none the site may show", () => {
  assert.equal(bySlug("top-shotta-by-urban-virtue").image, PHOTO);
  assert.equal(bySlug("cedarwood").image, NO_PHOTO);
  assert.equal(bySlug("baccarat-rouge-540-by-maison-francis-kurkdjian").image, NO_PHOTO);
});

test("two items with the same name get different addresses", () => {
  const twice = fromCatalog(
    [
      item("A", "Rose Musk", { variations: [variation("VA", "5 mL Oil Roll-On", 1000)] }),
      item("B", "Rose Musk", { variations: [variation("VB", "5 mL Oil Roll-On", 1000)] }),
    ],
    LOC,
  );
  assert.deepEqual(twice.map((p) => p.slug), ["rose-musk", "rose-musk-2"]);
});

test("families are counted, and related fragrances share one", () => {
  assert.deepEqual(
    getCategories(products).map((c) => [c.id, c.count]),
    [
      ["fall-collection", 2],
      ["earthy-and-woody-parfum", 2],
    ],
  );
  assert.deepEqual(
    getRelated(bySlug("cedarwood"), products).map((p) => p.slug),
    ["top-shotta-by-urban-virtue"],
  );
});

test("without Square keys the collection is empty", async () => {
  const { getProducts } = await import("@/lib/products");
  delete process.env.SQUARE_ACCESS_TOKEN;
  assert.deepEqual(await getProducts(), []);
});
