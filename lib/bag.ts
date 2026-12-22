/* Urban Virtue: the bag, stored in a cookie.
   The bag lives in an httpOnly cookie so it survives reloads without a database. The rules
   (what can be added, how it is priced) are in lib/bag-core.ts; this file only reads and writes
   the cookie and looks fragrances up in the Square catalogue. Server-only: it uses next/headers.
   Client code may `import type` from here. */

import { cookies } from "next/headers";
import { money } from "./variants";
import {
  addItem,
  decode,
  encode,
  parseAdd,
  removeItem,
  setQty,
  toBag,
  type Bag,
  type Lookup,
  type NewItem,
  type StoredItem,
} from "./bag-core";
import { toNotes } from "./organ";
import { getProducts } from "./products";

import { SquareError } from "./square";

export { BagFullError, MAX_LINES, parseQty } from "./bag-core";
export type { Bag, BagLine, BagNote, BlendLine, ProductLine } from "./bag-core";
export { MAX_QTY } from "./catalog";

const COOKIE = "uv_bag";
// Readable by page scripts so static pages can show the header count without a server render.
// Holds only the number of bottles; the bag itself stays in the httpOnly cookie.
export const COUNT_COOKIE = "uv_bag_count";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/* The catalogue as the bag sees it. If Square cannot be read this throws (the route answers with
   an error) rather than going on with an empty catalogue, which would drop every fragrance from
   the shopper's bag the next time the cookie is written. */
async function getLookup(): Promise<Lookup> {
  const products = await getProducts();
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const notes = new Map(toNotes(products).map((n) => [n.id, n]));
  return {
    note: (id) => notes.get(id),
    product(slug) {
      const p = bySlug.get(slug);
      return p && { slug: p.slug, name: p.name, image: p.image, soldOut: p.soldOut, variants: p.variants };
    },
  };
}

export async function parseAddRequest(body: unknown) {
  return parseAdd(body, await getLookup());
}

// ---------- Store (Server Components may read; only Route Handlers may write)

async function readItems(lookup: Lookup): Promise<StoredItem[]> {
  return decode((await cookies()).get(COOKIE)?.value, lookup);
}

const cookieOptions = {
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: COOKIE_MAX_AGE,
};

async function writeCount(items: StoredItem[]): Promise<void> {
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  (await cookies()).set(COUNT_COOKIE, String(count), cookieOptions);
}

async function writeItems(items: StoredItem[]): Promise<void> {
  const store = await cookies();
  if (items.length) store.set(COOKIE, encode(items), { ...cookieOptions, httpOnly: true });
  else store.delete(COOKIE);
  await writeCount(items);
}

export async function getBag(): Promise<Bag> {
  const lookup = await getLookup();
  return toBag(await readItems(lookup), lookup);
}

// For Route Handlers: read the bag and refresh the count cookie
export async function getBagAndSyncCount(): Promise<Bag> {
  const lookup = await getLookup();
  const items = await readItems(lookup);
  await writeCount(items);
  return toBag(items, lookup);
}

export async function addToBag(item: NewItem): Promise<{ bag: Bag; itemId: string }> {
  const lookup = await getLookup();
  const next = addItem(await readItems(lookup), item, () => crypto.randomUUID().replace(/-/g, "").slice(0, 12));
  await writeItems(next.items);
  return { bag: toBag(next.items, lookup), itemId: next.itemId };
}

export async function setQuantity(id: string, qty: number): Promise<Bag | null> {
  const lookup = await getLookup();
  const next = setQty(await readItems(lookup), id, qty);
  if (!next) return null;
  await writeItems(next);
  return toBag(next, lookup);
}

export async function removeFromBag(id: string): Promise<Bag | null> {
  const lookup = await getLookup();
  const next = removeItem(await readItems(lookup), id);
  if (!next) return null;
  await writeItems(next);
  return toBag(next, lookup);
}

export async function clearBag(): Promise<Bag> {
  await writeItems([]);
  return { items: [], count: 0, subtotal: 0, subtotalLabel: money(0) };
}

/* For the bag's routes: if the catalogue could not be read from Square, answer calmly and leave the
   cookie as it was. Anything else is a real fault and is thrown again. */
export function catalogUnavailable(err: unknown): Response {
  if (!(err instanceof SquareError)) throw err;
  console.error("[bag]", err.message, err.cause ?? "");
  return Response.json(
    { error: "We couldn't reach the collection just now. Your bag is safe. Please try again in a moment." },
    { status: 503 },
  );
}
