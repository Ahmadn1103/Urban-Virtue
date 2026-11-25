/* Urban Virtue: the bag, stored in a cookie.
   The bag lives in an httpOnly cookie so it survives reloads without a database. The rules
   (what can be added, how it is priced) are in lib/bag-core.ts; this file only reads and writes
   the cookie and looks fragrances up in the catalogue. Server-only: it uses next/headers.
   Client code may `import type` from here. */

import { cookies } from "next/headers";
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
import { getProduct } from "./products";

export { BagFullError, MAX_LINES, parseQty } from "./bag-core";
export type { Bag, BagLine, BagNote, BlendLine, ProductLine } from "./bag-core";
export { MAX_QTY } from "./catalog";

const COOKIE = "uv_bag";
// Readable by page scripts so static pages can show the header count without a server render.
// Holds only the number of bottles; the bag itself stays in the httpOnly cookie.
export const COUNT_COOKIE = "uv_bag_count";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const lookup: Lookup = {
  product(slug) {
    const p = getProduct(slug);
    return p && { slug: p.slug, name: p.name, image: p.image, soldOut: p.soldOut, variants: p.variants };
  },
};

export function parseAddRequest(body: unknown) {
  return parseAdd(body, lookup);
}

// ---------- Store (Server Components may read; only Route Handlers may write)

async function readItems(): Promise<StoredItem[]> {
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
  return toBag(await readItems(), lookup);
}

// For Route Handlers: read the bag and refresh the count cookie
export async function getBagAndSyncCount(): Promise<Bag> {
  const items = await readItems();
  await writeCount(items);
  return toBag(items, lookup);
}

export async function addToBag(item: NewItem): Promise<{ bag: Bag; itemId: string }> {
  const next = addItem(await readItems(), item, () => crypto.randomUUID().replace(/-/g, "").slice(0, 12));
  await writeItems(next.items);
  return { bag: toBag(next.items, lookup), itemId: next.itemId };
}

export async function setQuantity(id: string, qty: number): Promise<Bag | null> {
  const next = setQty(await readItems(), id, qty);
  if (!next) return null;
  await writeItems(next);
  return toBag(next, lookup);
}

export async function removeFromBag(id: string): Promise<Bag | null> {
  const next = removeItem(await readItems(), id);
  if (!next) return null;
  await writeItems(next);
  return toBag(next, lookup);
}

export async function clearBag(): Promise<Bag> {
  await writeItems([]);
  return toBag([], lookup);
}
