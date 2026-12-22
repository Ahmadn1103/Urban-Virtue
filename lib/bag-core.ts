/* Urban Virtue: the bag's rules, with no knowledge of cookies or files.
   A bag holds two kinds of line: ready-made fragrances (a product and one of its sizes) and custom
   blends from the studio. Only the shopper's choices are stored; names and prices are worked out
   from the catalogue every time the bag is read, so an edited cookie or request can't change what
   anything costs. lib/bag.ts wraps this with the cookie; tests/bag.test.ts covers it. */

import {
  INSCRIPTION_MAX,
  MAX,
  MAX_QTY,
  MIN,
  cleanParts,
  findSize,
  formulaName,
  formulaNumber,
  type Note,
} from "./catalog";
import { money, type Variant } from "./variants";

export const MAX_LINES = 12;

// What the bag needs to know about a ready-made fragrance (lib/products.ts supplies it)
export type ProductLite = {
  slug: string;
  name: string;
  image: string;
  soldOut: boolean;
  variants: Variant[];
};

export type Lookup = {
  product(slug: string): ProductLite | undefined;
  note(id: string): Note | undefined; // a fragrance that can be blended (lib/organ.ts)
};

// ---------- What is stored

export type StoredBlend = {
  kind: "blend";
  id: string;
  notes: string[];
  parts: number[];
  size: string;
  inscription: string;
  qty: number;
};

export type StoredProduct = { kind: "product"; id: string; slug: string; variant: string; qty: number };

export type StoredItem = StoredBlend | StoredProduct;
export type NewItem = Omit<StoredBlend, "id"> | Omit<StoredProduct, "id">;

// ---------- What pages are given

export type BagNote = Pick<Note, "id" | "name" | "color" | "family">;

type LineBase = {
  id: string;
  name: string;
  detail: string; // the size, in words
  qty: number;
  unitPrice: number;
  lineTotal: number;
  unitPriceLabel: string;
  lineTotalLabel: string;
};

export type BlendLine = LineBase & {
  kind: "blend";
  formulaNo: string;
  notes: BagNote[];
  parts: number[];
  size: { id: string; label: string; volume: string; name: string };
  inscription: string;
};

export type ProductLine = LineBase & { kind: "product"; slug: string; image: string; variationId: string };

export type BagLine = BlendLine | ProductLine;

export type Bag = { items: BagLine[]; count: number; subtotal: number; subtotalLabel: string };

export class BagFullError extends Error {}

// ---------- Validation

function cleanInscription(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, INSCRIPTION_MAX);
}

function validNotes(raw: unknown, lookup: Lookup): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length < MIN || raw.length > MAX) return null;
  if (!raw.every((id) => typeof id === "string" && lookup.note(id))) return null;
  if (new Set(raw).size !== raw.length) return null;
  return raw as string[];
}

function validQty(raw: unknown): number | null {
  if (raw === undefined) return 1;
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= MAX_QTY ? raw : null;
}

export function parseQty(body: unknown): number | null {
  const qty = body && typeof body === "object" ? (body as Record<string, unknown>).qty : undefined;
  return qty === undefined ? null : validQty(qty);
}

// A request to add something: { kind: "product", slug, variant, qty? } or { notes, size, parts?, inscription?, qty? }
export function parseAdd(body: unknown, lookup: Lookup): { item: NewItem } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Expected a JSON object." };
  const b = body as Record<string, unknown>;
  const qty = validQty(b.qty);
  if (qty === null) return { error: `Quantity must be between 1 and ${MAX_QTY}.` };

  if (b.kind === "product") {
    const product = typeof b.slug === "string" ? lookup.product(b.slug) : undefined;
    if (!product) return { error: "That fragrance isn't in the collection." };
    if (product.soldOut) return { error: `${product.name} is sold out at the moment.` };
    if (typeof b.variant !== "string" || !product.variants.some((v) => v.id === b.variant)) {
      return { error: `Choose one of the sizes ${product.name} comes in.` };
    }
    return { item: { kind: "product", slug: product.slug, variant: b.variant, qty } };
  }

  const notes = validNotes(b.notes, lookup);
  if (!notes) return { error: `Choose ${MIN} to ${MAX} different fragrances from the organ.` };
  if (typeof b.size !== "string" || !findSize(b.size)) return { error: "Choose a flacon size." };
  return {
    item: {
      kind: "blend",
      notes,
      parts: cleanParts(b.parts, notes.length),
      size: b.size,
      inscription: cleanInscription(b.inscription),
      qty,
    },
  };
}

// ---------- Changing a bag (each returns a new list)

function sameLine(a: StoredItem, b: NewItem): boolean {
  if (a.kind === "product") return b.kind === "product" && a.slug === b.slug && a.variant === b.variant;
  return (
    b.kind === "blend" &&
    a.size === b.size &&
    a.inscription === b.inscription &&
    a.notes.join() === b.notes.join() &&
    a.parts.join() === b.parts.join()
  );
}

// Adding something already in the bag raises that line's quantity instead of adding a second line
export function addItem(
  items: StoredItem[],
  item: NewItem,
  makeId: () => string,
): { items: StoredItem[]; itemId: string } {
  const match = items.find((i) => sameLine(i, item));
  if (match) {
    const qty = Math.min(match.qty + item.qty, MAX_QTY);
    return { items: items.map((i) => (i === match ? { ...i, qty } : i)), itemId: match.id };
  }
  if (items.length >= MAX_LINES) {
    throw new BagFullError(`Your bag holds up to ${MAX_LINES} different items.`);
  }
  const itemId = makeId();
  return { items: [...items, { ...item, id: itemId } as StoredItem], itemId };
}

export function setQty(items: StoredItem[], id: string, qty: number): StoredItem[] | null {
  if (!items.some((i) => i.id === id)) return null;
  return items.map((i) => (i.id === id ? { ...i, qty } : i));
}

export function removeItem(items: StoredItem[], id: string): StoredItem[] | null {
  const next = items.filter((i) => i.id !== id);
  return next.length === items.length ? null : next;
}

// ---------- Cookie encoding

export function encode(items: StoredItem[]): string {
  return Buffer.from(JSON.stringify(items), "utf8").toString("base64url");
}

// Reads a cookie value back, keeping only lines that are still valid and still for sale
export function decode(raw: string | undefined, lookup: Lookup): StoredItem[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const items: StoredItem[] = [];
  for (const row of data) {
    if (items.length >= MAX_LINES) break;
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    if (typeof r.id !== "string" || !/^[a-z0-9]{6,32}$/.test(r.id)) continue;
    const qty = Math.min(Math.max(typeof r.qty === "number" && Number.isInteger(r.qty) ? r.qty : 1, 1), MAX_QTY);

    if (r.kind === "product") {
      const product = typeof r.slug === "string" ? lookup.product(r.slug) : undefined;
      if (!product || product.soldOut) continue;
      if (typeof r.variant !== "string" || !product.variants.some((v) => v.id === r.variant)) continue;
      items.push({ kind: "product", id: r.id, slug: product.slug, variant: r.variant, qty });
      continue;
    }

    // Blends, including bags saved before fragrances could be added (those rows have no "kind")
    const notes = validNotes(r.notes, lookup);
    if (!notes || typeof r.size !== "string" || !findSize(r.size)) continue;
    items.push({
      kind: "blend",
      id: r.id,
      notes,
      parts: cleanParts(r.parts, notes.length),
      size: r.size,
      inscription: cleanInscription(r.inscription),
      qty,
    });
  }
  return items;
}

// ---------- Pricing & display

const cents = (dollars: number) => Math.round(dollars * 100);

function toLine(item: StoredItem, lookup: Lookup): BagLine | null {
  if (item.kind === "product") {
    const product = lookup.product(item.slug);
    const variant = product?.variants.find((v) => v.id === item.variant);
    if (!product || !variant) return null;
    const total = (cents(variant.price) * item.qty) / 100;
    return {
      kind: "product",
      id: item.id,
      slug: product.slug,
      variationId: variant.id,
      name: product.name,
      detail: variant.label,
      image: product.image,
      qty: item.qty,
      unitPrice: variant.price,
      lineTotal: total,
      unitPriceLabel: variant.priceLabel,
      lineTotalLabel: money(total),
    };
  }

  const notes = item.notes.map((id) => lookup.note(id)).filter((n) => n !== undefined);
  const size = findSize(item.size);
  if (!size || notes.length !== item.notes.length) return null;
  const total = (cents(size.rawPrice) * item.qty) / 100;
  return {
    kind: "blend",
    id: item.id,
    name: formulaName(notes, item.inscription),
    detail: size.label + " " + size.name.toLowerCase(),
    formulaNo: formulaNumber(notes),
    notes: notes.map(({ id, name, color, family }) => ({ id, name, color, family })),
    parts: item.parts,
    size: { id: size.id, label: size.label, volume: size.volume, name: size.name },
    inscription: item.inscription,
    qty: item.qty,
    unitPrice: size.rawPrice,
    lineTotal: total,
    unitPriceLabel: money(size.rawPrice),
    lineTotalLabel: money(total),
  };
}

export function toBag(items: StoredItem[], lookup: Lookup): Bag {
  const lines = items.map((i) => toLine(i, lookup)).filter((l): l is BagLine => l !== null);
  const subtotal = lines.reduce((sum, l) => sum + cents(l.lineTotal), 0) / 100;
  return {
    items: lines,
    count: lines.reduce((sum, l) => sum + l.qty, 0),
    subtotal,
    subtotalLabel: money(subtotal),
  };
}
