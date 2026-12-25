/* Urban Virtue: the fragrances the custom blend studio shows, made from the shop's collection.
   Every perfume the house sells is on the organ. Each can be blended (the client, 22 Dec 2026),
   except those sold out and the few named in NOT_FOR_BLENDING below, which are shown but cannot be
   chosen. So the organ keeps itself up to date: a fragrance added in Square appears here, one marked
   sold out waits until it is back, and a new name or description follows.

   Square says nothing of a fragrance's colour or accords, so they are read from its name and its
   notes, by the list of ingredients below. Pure: tests/organ.test.ts covers it. */

import { ACCORDS, type AccordKey, type Accords, type Note } from "./catalog";
import type { Product } from "./products";
import { slugify } from "./text";

// The house does not blend these with anything else. By name, as in Square, without the "By ..."
export const NOT_FOR_BLENDING = ["Araq Al Nabi", "Orchid Oud", "Jummah Musk", "Citrus Oud"];

// Families in the shop that are not perfume (incense and skincare)
const NOT_PERFUME = /bakhoor|skin\s*care|incense|candle|gift|merch/i;

const barred = new Set(NOT_FOR_BLENDING.map(slugify));

function isPerfume(p: Product): boolean {
  if (p.categories.some((c) => NOT_PERFUME.test(c.label))) return false;
  // Perfume is sold by the millilitre
  return p.variants.some((v) => /\d\s*ml\b/i.test(v.label));
}

// Why a perfume cannot go into a blend today, or nothing if it can
function whyNot(p: Product): Note["off"] {
  if (barred.has(slugify(p.name))) return "Not blended";
  return p.soldOut ? "Sold out" : undefined;
}

export function canBlend(p: Product): boolean {
  return isPerfume(p) && !whyNot(p);
}

// ---------- What an ingredient looks and smells like

type Ingredient = { match: RegExp; color: string; adj: string; noun: string; accords: Partial<Accords> };

const of = (match: RegExp, color: string, adj: string, noun: string, accords: Partial<Accords>): Ingredient => ({
  match,
  color,
  adj,
  noun,
  accords,
});

// The first that matches wins, so the particular stand before the general
const INGREDIENTS: Ingredient[] = [
  of(/\bwhite oud\b/i, "#cdb47a", "Ivory", "Oud", { woody: 60, floral: 25, oriental: 15 }),
  of(/\bblack oud\b/i, "#43261c", "Midnight", "Oud", { woody: 75, oriental: 25 }),
  of(/\b(oud|agarwood|aragwood)\b/i, "#683925", "Royal", "Oud", { woody: 75, oriental: 25 }),
  of(/\b(lavender|sage)\b/i, "#896bc8", "Twilight", "Lavender", { floral: 40, fresh: 50, woody: 10 }),
  of(/\brose\b/i, "#e25c80", "Velvet", "Rose", { floral: 85, fresh: 15 }),
  of(/\bsandal(wood)?\b/i, "#ba7b43", "Imperial", "Sandal", { woody: 70, oriental: 20, gourmand: 10 }),
  of(/\b(jasmine|gardenia|tuberose|lily|lotus|neroli|white floral)\b/i, "#e6c987", "Moonlit", "Jasmine", { floral: 90, gourmand: 10 }),
  of(/\borange blossoms?\b/i, "#f0a35e", "Sunlit", "Blossom", { floral: 65, fresh: 35 }),
  of(/\b(orchid|iris|peony|geranium|petal)/i, "#b86fb0", "Silken", "Orchid", { floral: 85, gourmand: 15 }),
  of(/\b(lemon|citron)\b/i, "#e8c832", "Radiant", "Citron", { fresh: 100 }),
  of(/\b(bergamot|orange|mandarin|citrus)/i, "#e89f28", "Golden", "Citron", { fresh: 85, gourmand: 15 }),
  of(/\b(pomegranate|raspberry|blackcurrant|black currant)\b/i, "#a62843", "Crimson", "Berry", { fresh: 45, gourmand: 55 }),
  of(/\b(peach|pear|apple|passion ?fruit|pineapple|fruit)/i, "#ec8a5b", "Ripe", "Nectar", { fresh: 45, gourmand: 55 }),
  of(/\bvetiver\b/i, "#547e3f", "Verdant", "Vetiver", { fresh: 30, woody: 60, oriental: 10 }),
  of(/\b(green leaves|leaf accords|moss|oak ?moss)\b/i, "#6f8f4a", "Verdant", "Moss", { fresh: 50, woody: 50 }),
  of(/\btobacco\b/i, "#8a5a2b", "Smoked", "Tobacco", { woody: 45, oriental: 25, gourmand: 30 }),
  of(/\bleather\b/i, "#6b4030", "Supple", "Leather", { woody: 70, oriental: 30 }),
  of(/\b(coffee|cacao|cocoa|praline)\b/i, "#5a3826", "Dark", "Roast", { gourmand: 80, woody: 20 }),
  of(/\b(vanilla|caramel|honey|tonka|dates|coconut)\b/i, "#dca74e", "Silken", "Vanilla", { gourmand: 65, oriental: 30, floral: 5 }),
  of(/\bsaffron\b/i, "#d9822b", "Gilded", "Saffron", { oriental: 70, floral: 15, woody: 15 }),
  of(/\b(frankincense|myrrh|resin|labdanum|incense)\b/i, "#d3a65c", "Sacred", "Incense", { oriental: 60, woody: 30, fresh: 10 }),
  of(/\b(amber|ambergris|ambroxan)/i, "#c96218", "Gilded", "Amber", { oriental: 70, woody: 20, floral: 10 }),
  of(/\bpatchouli\b/i, "#6d5a34", "Shaded", "Patchouli", { woody: 65, oriental: 35 }),
  of(/\b(cedar|cedarwood|guaiac|birch|fir)\b/i, "#a5673f", "Noble", "Cedar", { woody: 90, fresh: 10 }),
  of(/\b(ginger|cardamom|cinnamon|pepper|nutmeg|cumin|spic)/i, "#b5562c", "Spiced", "Ember", { oriental: 75, fresh: 10, woody: 15 }),
  of(/\bmusk\b/i, "#c9a99a", "Soft", "Musk", { oriental: 45, floral: 30, woody: 25 }),
  of(/\b(aqua|sea|salt|marine|tonic)\b/i, "#3fa7ba", "Azure", "Tide", { fresh: 90, woody: 10 }),
];

// Words the house describes its single notes with ("Scent Profile: Dry wood • Resin • ...")
const WORDS: [RegExp, AccordKey][] = [
  [/floral|petal/i, "floral"],
  [/fresh|citrus|zest|herbal|clean|green/i, "fresh"],
  [/wood|earth|smok|suede/i, "woody"],
  [/warm|spic|resin|incense|amber|musk/i, "oriental"],
  [/sweet|cream|roast|honey/i, "gourmand"],
];

// What a family of the shop suggests, for a fragrance Square says nothing else about
const FAMILIES: [RegExp, AccordKey, string][] = [
  [/floral|citrus/i, "floral", "#e0889a"],
  [/aqua/i, "fresh", "#3fa7ba"],
  [/wood|earth/i, "woody", "#8a5a3a"],
  [/gourmand/i, "gourmand", "#cf9a4a"],
  [/amber|oriental|musk/i, "oriental", "#c08a5a"],
];

const find = (text: string) => INGREDIENTS.find((x) => x.match.test(text));

// The ingredient that comes first in the name: "Lavender Leather" is a lavender
function leads(name: string): Ingredient | undefined {
  let best: Ingredient | undefined;
  let at = Infinity;
  for (const x of INGREDIENTS) {
    const i = name.search(x.match);
    if (i >= 0 && i < at) [best, at] = [x, i];
  }
  return best;
}

// A step lighter or darker, by name, so that two rose perfumes are not the same rose
function shade(color: string, name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 33 + ch.charCodeAt(0)) % 1009;
  const k = 0.84 + (h / 1009) * 0.32;
  return "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
}

export function toNote(p: Product): Note {
  const words = p.notes ? [...p.notes.top, ...p.notes.heart, ...p.notes.base] : (p.profile ?? []);
  const named = leads(p.name);
  // A perfume whose name says nothing takes after its heart
  const byNotes = p.notes ? [...p.notes.heart, ...p.notes.top, ...p.notes.base].map(find).find((x) => x) : words.map(find).find((x) => x);
  const lead = named ?? byNotes;
  const family = FAMILIES.find(([re]) => p.categories.some((c) => re.test(c.label)));

  const sum = Object.fromEntries(ACCORDS.map((a) => [a.key, 0])) as Accords;
  const add = (a: Partial<Accords>, weight: number) => {
    for (const { key } of ACCORDS) sum[key] += (a[key] ?? 0) * weight;
  };
  if (named) add(named.accords, 2);
  for (const w of words) {
    const known = find(w);
    if (known) add(known.accords, 1);
    else for (const [re, key] of WORDS) if (re.test(w)) add({ [key]: 100 }, 1);
  }
  if (!Object.values(sum).some((v) => v > 0)) sum[family?.[1] ?? "oriental"] = 100;
  // Every fragrance counts the same in a blend, however many notes Square lists for it
  const total = Object.values(sum).reduce((a, b) => a + b, 0);
  for (const { key } of ACCORDS) sum[key] = (sum[key] / total) * 100;

  const strongest = ACCORDS.reduce((a, b) => (sum[b.key] > sum[a.key] ? b : a));
  const base = lead?.color ?? family?.[2] ?? "#c88a55";
  return {
    id: p.slug,
    name: p.name,
    // The last family is the most particular ("The Liquid Grail", then "Earthy & Woody")
    group: p.categories.at(-1)?.label ?? "Perfumes",
    family: strongest.label,
    detail: words.slice(0, 2).join(", "),
    // A single note is its ingredient's own colour
    color: p.notes || !lead ? shade(base, p.name) : base,
    adj: lead?.adj ?? "Quiet",
    noun: lead?.noun ?? "Virtue",
    accords: sum,
  };
}

// The single notes first, then the perfumes, family by family
const rank = (n: Note) => (/single note/i.test(n.group) ? "0" : "1") + n.group;
const inOrder = (a: Note, b: Note) => rank(a).localeCompare(rank(b)) || a.name.localeCompare(b.name);

// The fragrances that can be blended: what the bag accepts
export function toNotes(products: Product[]): Note[] {
  return products.filter(canBlend).map(toNote).sort(inOrder);
}

// Everything on the organ: every perfume in the shop, those that cannot be blended marked with why
export function toOrgan(products: Product[]): Note[] {
  return products
    .filter(isPerfume)
    .map((p) => ({ ...toNote(p), off: whyNot(p) }))
    .sort(inOrder);
}
