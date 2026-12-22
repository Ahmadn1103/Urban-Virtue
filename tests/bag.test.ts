import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BagFullError,
  MAX_LINES,
  addItem,
  decode,
  encode,
  parseAdd,
  removeItem,
  setQty,
  toBag,
  type Lookup,
  type StoredItem,
} from "@/lib/bag-core";
import { MAX_QTY, type Note } from "@/lib/catalog";
import { shippingFor } from "@/lib/checkout";
import { parseSizes } from "@/lib/variants";

// The fragrances on the organ, for these tests
const accords = { floral: 0, woody: 100, fresh: 0, gourmand: 0, oriental: 0 };
const ORGAN: Record<string, Note> = Object.fromEntries(
  ["taifi-rose", "amberwood-musk", "black-oud"].map((id) => [
    id,
    { id, name: id, group: "Single Notes", family: "Woody", detail: "", color: "#683925", adj: "Velvet", noun: "Oud", accords },
  ]),
);

// A two-product catalogue standing in for the Square catalogue
const lookup: Lookup = {
  note: (id) => ORGAN[id],
  product(slug) {
    if (slug === "top-shotta-by-urban-virtue") {
      return {
        slug,
        name: "Top Shotta",
        image: "/images/03_top-shotta-by-urban-virtue.webp",
        soldOut: false,
        variants: parseSizes("5 mL Oil Roll-On=19.99|10 mL Oil Roll-On=39.99"),
      };
    }
    if (slug === "baccarat-rouge-540") {
      return { slug, name: "Baccarat Rouge 540", image: "/images/26.jpeg", soldOut: true, variants: parseSizes("5 mL Oil Roll-On=19.99") };
    }
    return undefined;
  },
};

let n = 0;
const makeId = () => "id" + String(++n).padStart(6, "0");

function added(body: unknown): StoredItem[] {
  const parsed = parseAdd(body, lookup);
  if ("error" in parsed) throw new Error(parsed.error);
  return addItem([], parsed.item, makeId).items;
}

const topShotta = { kind: "product", slug: "top-shotta-by-urban-virtue", variant: "10ml-oil-roll-on" };
const blend = { notes: ["taifi-rose", "black-oud"], size: "60", inscription: "  Velvet   Night " };

test("a ready-made fragrance is added at the chosen size and priced from the catalogue", () => {
  const bag = toBag(added({ ...topShotta, price: 0.01 }), lookup);
  const line = bag.items[0];
  assert.equal(line.kind, "product");
  assert.equal(line.name, "Top Shotta");
  assert.equal(line.detail, "10 mL Oil Roll-On");
  assert.equal(line.unitPrice, 39.99);
  assert.equal(line.lineTotalLabel, "$39.99");
});

test("an unknown fragrance cannot be added", () => {
  assert.ok("error" in parseAdd({ kind: "product", slug: "no-such", variant: "10ml-oil-roll-on" }, lookup));
});

test("a size the fragrance is not sold in cannot be added", () => {
  assert.ok("error" in parseAdd({ ...topShotta, variant: "60ml-extrait-de-parfum-spray" }, lookup));
});

test("a sold-out fragrance cannot be added", () => {
  const parsed = parseAdd({ kind: "product", slug: "baccarat-rouge-540", variant: "5ml-oil-roll-on" }, lookup);
  assert.ok("error" in parsed && /sold out/i.test(parsed.error));
});

test("adding the same fragrance and size again raises its quantity", () => {
  const first = added(topShotta);
  const parsed = parseAdd({ ...topShotta, qty: 2 }, lookup);
  assert.ok("item" in parsed);
  const { items, itemId } = addItem(first, parsed.item, makeId);
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 3);
  assert.equal(itemId, first[0].id);
});

test("a line never holds more than the maximum quantity", () => {
  const parsed = parseAdd({ ...topShotta, qty: MAX_QTY }, lookup);
  assert.ok("item" in parsed);
  const once = addItem([], parsed.item, makeId).items;
  assert.equal(addItem(once, parsed.item, makeId).items[0].qty, MAX_QTY);
});

test("a custom blend keeps its notes, parts, size and tidied inscription", () => {
  const bag = toBag(added({ ...blend, parts: [2, 1] }), lookup);
  const line = bag.items[0];
  assert.equal(line.kind, "blend");
  assert.equal(line.name, "Velvet Night");
  assert.deepEqual(line.kind === "blend" && line.parts, [2, 1]);
  assert.deepEqual(line.kind === "blend" && line.notes.map((x) => x.id), ["taifi-rose", "black-oud"]);
  assert.equal(line.unitPrice, 100);
});

test("a blend without parts is mixed in equal parts", () => {
  const line = toBag(added(blend), lookup).items[0];
  assert.deepEqual(line.kind === "blend" && line.parts, [1, 1]);
});

test("a blend needs at least two different notes from the organ", () => {
  assert.ok("error" in parseAdd({ ...blend, notes: ["taifi-rose"] }, lookup));
  assert.ok("error" in parseAdd({ ...blend, notes: ["taifi-rose", "taifi-rose"] }, lookup));
  assert.ok("error" in parseAdd({ ...blend, notes: ["taifi-rose", "moonlight"] }, lookup));
});

test("the same notes in different parts are two different blends", () => {
  const first = added({ ...blend, parts: [1, 1] });
  const parsed = parseAdd({ ...blend, parts: [3, 1] }, lookup);
  assert.ok("item" in parsed);
  assert.equal(addItem(first, parsed.item, makeId).items.length, 2);
});

test("the bag totals every line and counts every bottle", () => {
  let items = added({ ...topShotta, qty: 2 });
  const parsed = parseAdd(blend, lookup);
  assert.ok("item" in parsed);
  items = addItem(items, parsed.item, makeId).items;
  const bag = toBag(items, lookup);
  assert.equal(bag.count, 3);
  assert.equal(bag.subtotal, 179.98);
  assert.equal(bag.subtotalLabel, "$179.98");
});

test("the bag holds a limited number of different lines", () => {
  let items: StoredItem[] = [];
  for (let i = 0; i < MAX_LINES; i++) {
    const parsed = parseAdd({ ...blend, inscription: "Blend " + i }, lookup);
    assert.ok("item" in parsed);
    items = addItem(items, parsed.item, makeId).items;
  }
  const extra = parseAdd({ ...blend, inscription: "One too many" }, lookup);
  assert.ok("item" in extra);
  assert.throws(() => addItem(items, extra.item, makeId), BagFullError);
});

test("changing a quantity and removing a line work by line id", () => {
  const items = added(topShotta);
  const id = items[0].id;
  assert.equal(setQty(items, id, 4)?.[0].qty, 4);
  assert.equal(setQty(items, "missing", 4), null);
  assert.deepEqual(removeItem(items, id), []);
  assert.equal(removeItem(items, "missing"), null);
});

test("a bag survives being written to the cookie and read back", () => {
  const items = added({ ...blend, parts: [2, 1] });
  assert.deepEqual(decode(encode(items), lookup), items);
});

test("blends saved before their parts were kept are read as equal parts", () => {
  const legacy = [{ id: "abc123def456", notes: ["taifi-rose", "amberwood-musk", "black-oud"], size: "60", inscription: "", qty: 2 }];
  const raw = Buffer.from(JSON.stringify(legacy), "utf8").toString("base64url");
  const [item] = decode(raw, lookup);
  assert.equal(item.kind, "blend");
  assert.deepEqual(item.kind === "blend" && item.parts, [1, 1, 1]);
  assert.equal(item.qty, 2);
});

test("a blend in a size no longer made, or with a fragrance no longer blended, is dropped", () => {
  const old = [
    { id: "abc123def456", notes: ["taifi-rose", "black-oud"], size: "50", inscription: "", qty: 1 },
    { id: "abc123def457", notes: ["rose", "oud"], size: "60", inscription: "", qty: 1 },
  ];
  assert.deepEqual(decode(Buffer.from(JSON.stringify(old), "utf8").toString("base64url"), lookup), []);
});

test("one custom blend is enough for free shipping", () => {
  assert.equal(shippingFor(toBag(added(blend), lookup).subtotal), 0);
});

test("lines for fragrances that have left the catalogue are dropped when the cookie is read", () => {
  const stale = [{ kind: "product", id: "abc123def456", slug: "discontinued", variant: "5ml-oil-roll-on", qty: 1 }];
  const raw = Buffer.from(JSON.stringify(stale), "utf8").toString("base64url");
  assert.deepEqual(decode(raw, lookup), []);
});

test("a fragrance that sold out after it was added is dropped when the cookie is read", () => {
  const soldOut = [{ kind: "product", id: "abc123def456", slug: "baccarat-rouge-540", variant: "5ml-oil-roll-on", qty: 1 }];
  const raw = Buffer.from(JSON.stringify(soldOut), "utf8").toString("base64url");
  assert.deepEqual(decode(raw, lookup), []);
});

test("a cookie that is not a bag reads as an empty bag", () => {
  assert.deepEqual(decode("not-base64-json", lookup), []);
  assert.deepEqual(decode(undefined, lookup), []);
});
