/* Urban Virtue: the ready-made collection, read from the house's Square catalogue.
   Each Square item that is for sale online at the shop's location is one fragrance; its variations
   are the sizes it comes in, with their prices (lib/variants.ts); its categories are the families;
   its first photograph is its picture. The URL slug is made from the item's name. A size marked sold
   out at the location is not offered, and a fragrance whose sizes are all sold out shows "Sold out".

   fromCatalog is pure, so tests/products.test.ts covers it with a stand-in catalogue. getProducts
   reads Square through lib/square.ts, which caches the catalogue for five minutes. Without Square
   keys (test mode) the collection is empty. Server-only. Client components may `import type`. */

import { listCatalog, type CatalogObject } from "./square";
import { isSquareImage } from "./square-images";
import { fromPrice, money, toVariant, type Variant } from "./variants";

// Stands in for a fragrance Square has no photograph of
export const NO_PHOTO = "/brand/uv-logo-512.jpg";

export type Category = { id: string; label: string; count: number };

export type Product = {
  slug: string;
  id: string; // the Square item's id
  order: number;
  name: string; // "Ahoud (Bedazzled)"
  house: string | null; // "Urban Virtue", "Gissah"…
  imported: boolean;
  byline: string; // line above the name: the house, else "Single Note Oil" / "Imported" / collection
  categories: { id: string; label: string }[];
  variants: Variant[]; // the sizes it is sold in, smallest first as listed
  soldOut: boolean;
  priceMin: number;
  priceMax: number;
  priceLabel: string; // "From $19.99", or the price alone when there is one size
  image: string; // the photograph in Square, else NO_PHOTO
  tagline: string | null; // all-caps lines such as `AKA "555"`
  intro: string | null; // prose before the notes
  notes: { top: string[]; heart: string[]; base: string[] } | null;
  profile: string[] | null; // single notes: "Dry wood • Resin • …"
  mood: string | null;
  credit: string | null; // photo credits embedded in the notes text
  searchText: string;
};

// ---------- Text helpers

const SMALL_WORDS = new Set(["and", "of", "the", "by", "for", "de", "du"]);
const KEEP_UPPER = new Set(["VA", "UV", "AKA"]);

function titleCase(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const bare = word.replace(/[^A-Za-z]/g, "");
      if (KEEP_UPPER.has(bare)) return word;
      const lower = word.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.replace(/[a-z]/, (ch) => ch.toUpperCase());
    })
    .join(" ");
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function isShouting(s: string): boolean {
  const letters = s.replace(/[^A-Za-z]/g, "");
  return letters.length >= 3 && letters === letters.toUpperCase();
}

function splitList(s: string): string[] {
  return s
    .replace(/\.\s*$/, "")
    .split(",")
    .map((x) => x.trim().replace(/^and\s+/i, ""))
    .filter(Boolean);
}

// ---------- Description → intro, notes pyramid or single-note profile

function parseDescription(text: string) {
  let rest = text.replace(/\s+/g, " ").trim();
  let credit: string | null = null;
  let profile: string[] | null = null;
  let mood: string | null = null;
  let notes: Product["notes"] = null;

  // Trailing all-caps credit, e.g. "… Amber GLASSES BY YVETTE CROCKER"
  const creditMatch = rest.match(/\s+((?:[A-Z']{2,}\s)+BY(?:\s[A-Z']{2,})+)$/);
  if (creditMatch) {
    credit = titleCase(creditMatch[1]);
    rest = rest.slice(0, creditMatch.index).trim();
  }

  // Single-note oils: "<prose> Scent Profile: a • b • c Mood: …"
  const profileAt = rest.search(/Scent Profile:/i);
  if (profileAt >= 0) {
    const tail = rest.slice(profileAt).replace(/^Scent Profile:\s*/i, "");
    const [profileText, moodText] = tail.split(/\s*Mood:\s*/i);
    profile = profileText.split("•").map((x) => x.trim()).filter(Boolean);
    mood = moodText ? moodText.trim() : null;
    rest = rest.slice(0, profileAt).trim();
  }

  // Parfums: "<prose> Top Notes: … Middle|Heart Notes: … Base Notes: …"
  const marker = /(Top|Middle|Heart|Base)\s+Notes?\s*:/gi;
  const marks = [...rest.matchAll(marker)];
  if (marks.length) {
    notes = { top: [], heart: [], base: [] };
    marks.forEach((m, i) => {
      const start = m.index! + m[0].length;
      const end = i + 1 < marks.length ? marks[i + 1].index! : rest.length;
      const tier = m[1].toLowerCase();
      const key = tier === "top" ? "top" : tier === "base" ? "base" : "heart";
      notes![key].push(...splitList(rest.slice(start, end)));
    });
    rest = rest.slice(0, marks[0].index).trim();
  }

  let tagline: string | null = null;
  let intro: string | null = rest || null;
  if (intro && isShouting(intro)) {
    // The source shouts these lines: `AKA "THE SWEAT OF THE PROPHET" UV PARFUMS SIGNATURE FRAGRANCE`
    tagline = titleCase(intro);
    intro = null;
  }
  return { tagline, intro, notes, profile, mood, credit };
}

// ---------- Square catalogue → products

// Square Online's own switch: items set not to sell online are left out here too
const OFFLINE = new Set(["HIDDEN", "UNAVAILABLE"]);

function atLocation(o: CatalogObject, locationId: string): boolean {
  if (o.present_at_all_locations === false) return (o.present_at_location_ids ?? []).includes(locationId);
  return !(o.absent_at_location_ids ?? []).includes(locationId);
}

function soldOutAt(v: CatalogObject, locationId: string): boolean {
  return (v.item_variation_data?.location_overrides ?? []).some((o) => o.location_id === locationId && o.sold_out);
}

function cleanCategory(name: string): { id: string; label: string } | null {
  const label = name.replace(/\p{Extended_Pictographic}/gu, "").replace(/\uFE0F/g, "").trim();
  if (!label) return null;
  return { id: slugify(label), label: label.replace(/\s+Parfum$/i, "") };
}

function toProduct(item: CatalogObject, byId: Map<string, CatalogObject>, locationId: string): Omit<Product, "slug" | "order"> | null {
  const data = item.item_data;
  if (!data?.name || data.is_archived || item.is_deleted) return null;
  if (data.ecom_visibility && OFFLINE.has(data.ecom_visibility)) return null;
  if (data.product_type === "APPOINTMENTS_SERVICE") return null;
  if (!atLocation(item, locationId)) return null;

  // Sizes: priced, sellable variations at this location, in Square's order
  const sizes = (data.variations ?? [])
    .filter((v) => !v.is_deleted && atLocation(v, locationId))
    .filter((v) => v.item_variation_data?.sellable !== false && v.item_variation_data?.pricing_type !== "VARIABLE_PRICING")
    .filter((v) => (v.item_variation_data?.price_money?.currency ?? "USD") === "USD")
    .sort((a, b) => (a.item_variation_data?.ordinal ?? 0) - (b.item_variation_data?.ordinal ?? 0))
    .map((v) => {
      const vd = v.item_variation_data!;
      const variant = toVariant(v.id, vd.name || "One size", (vd.price_money?.amount ?? 0) / 100);
      return variant && { variant, soldOut: soldOutAt(v, locationId) };
    })
    .filter((x) => x !== null);
  if (!sizes.length) return null;
  const inStock = sizes.filter((x) => !x.soldOut).map((x) => x.variant);
  const soldOut = inStock.length === 0;
  const variants: Variant[] = soldOut ? sizes.map((x) => x.variant) : inStock;

  let rawName = data.name.trim();
  const imported = /\(IMPORTED\)/i.test(rawName);
  rawName = rawName.replace(/\s*\(IMPORTED\)\s*/i, " ").trim();
  const [namePart, housePart] = rawName.split(/\s+By\s+/i);

  const categoryIds = [
    ...(data.categories ?? []).map((c) => c.id),
    ...(data.category_id ? [data.category_id] : []),
    ...(data.reporting_category ? [data.reporting_category.id] : []),
  ];
  const seen = new Set<string>();
  const categories = categoryIds.flatMap((id) => {
    const c = byId.get(id);
    const type = c?.category_data?.category_type;
    if (!c?.category_data?.name || (type && type !== "REGULAR_CATEGORY")) return [];
    const clean = cleanCategory(c.category_data.name);
    if (!clean || seen.has(clean.id)) return [];
    seen.add(clean.id);
    return [clean];
  });

  const imageIds = [...(data.image_ids ?? []), ...(data.variations ?? []).flatMap((v) => v.item_variation_data?.image_ids ?? [])];
  const image = imageIds.map((id) => byId.get(id)?.image_data?.url).find((url) => url && isSquareImage(url)) ?? NO_PHOTO;

  const priceMin = fromPrice(variants) ?? 0;
  const priceMax = Math.max(...variants.map((v) => v.price));
  const name = titleCase(namePart);
  const house = housePart ? housePart.trim() : null;
  const byline =
    house ??
    (categories.some((c) => c.id === "single-notes")
      ? "Single Note Oil"
      : imported
        ? "Imported"
        : (categories[0]?.label ?? "Urban Virtue"));
  const d = parseDescription(data.description_plaintext ?? stripHtml(data.description ?? ""));
  const noteWords = d.notes ? [...d.notes.top, ...d.notes.heart, ...d.notes.base] : d.profile || [];

  return {
    id: item.id,
    name,
    house,
    imported,
    byline,
    categories,
    variants,
    soldOut,
    priceMin,
    priceMax,
    priceLabel: priceMin === priceMax ? money(priceMin) : `From ${money(priceMin)}`,
    image,
    ...d,
    searchText: [name, house, ...categories.map((c) => c.label), ...noteWords, d.mood]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  };
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/p>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/* The collection from a Square catalogue: products sorted by name, each with a slug unique in the
   collection (a second "Rose Musk" becomes "rose-musk-2"). */
export function fromCatalog(objects: CatalogObject[], locationId: string): Product[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const items = objects
    .filter((o) => o.type === "ITEM")
    .map((o) => toProduct(o, byId, locationId))
    .filter((p) => p !== null)
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const taken = new Set<string>();
  return items.map((p, i) => {
    const base = slugify(p.house ? `${p.name} by ${p.house}` : p.name) || "fragrance";
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return { ...p, slug, order: i + 1 };
  });
}

// The whole collection, from Square (cached for five minutes). Empty in test mode.
export async function getProducts(): Promise<Product[]> {
  const catalog = await listCatalog();
  return catalog ? fromCatalog(catalog.objects, catalog.locationId) : [];
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await getProducts()).find((p) => p.slug === slug);
}

// Categories in order of first appearance, with product counts
export function getCategories(products: Product[]): Category[] {
  const map = new Map<string, Category>();
  products.forEach((p) =>
    p.categories.forEach((c) => {
      const hit = map.get(c.id);
      if (hit) hit.count++;
      else map.set(c.id, { ...c, count: 1 });
    }),
  );
  return [...map.values()];
}

// Products sharing the most categories, nearest in catalog order first
export function getRelated(product: Product, products: Product[], limit = 4): Product[] {
  const ids = new Set(product.categories.map((c) => c.id));
  return products
    .filter((p) => p.slug !== product.slug)
    .map((p) => ({ p, score: p.categories.filter((c) => ids.has(c.id)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || Math.abs(a.p.order - product.order) - Math.abs(b.p.order - product.order))
    .slice(0, limit)
    .map((x) => x.p);
}

// What a product card needs: keeps long descriptions out of the browse page's client payload
export type CardProduct = Pick<
  Product,
  | "slug"
  | "order"
  | "name"
  | "byline"
  | "imported"
  | "categories"
  | "priceMin"
  | "priceMax"
  | "priceLabel"
  | "soldOut"
  | "image"
  | "searchText"
> & { preview: string[] };

export function toCard(p: Product): CardProduct {
  const { slug, order, name, byline, imported, categories, priceMin, priceMax, priceLabel, soldOut, image, searchText } = p;
  const preview = (p.notes ? [...p.notes.top, ...p.notes.heart] : p.profile || []).slice(0, 3);
  return { slug, order, name, byline, imported, categories, priceMin, priceMax, priceLabel, soldOut, image, searchText, preview };
}
