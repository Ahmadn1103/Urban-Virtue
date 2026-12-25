/* Urban Virtue: the custom blend's bottle and price, and the blend arithmetic, shared by the studio
   (browser) and the bag API (server). The server prices blends from this file, never from what the
   browser sends. The fragrances that can be blended are the house's own, read from Square: see
   lib/organ.ts.

   The house bottles its custom blends in one size, 60 ml, at $100 (the client, 22 Dec 2026). To
   change the price, change it here: nothing else holds it. */

// One fragrance as the studio's organ shows it (lib/organ.ts makes these from the shop's collection)
export type Note = {
  id: string; // the fragrance's address in the shop: "taifi-rose"
  name: string;
  group: string; // the family it is listed under: "Single Notes"
  family: string; // its strongest accord: "Floral"
  detail: string; // a few of its notes: "Bergamot, Leather"
  color: string;
  adj: string; // the words a blend is named from: "Velvet" ... "Rose"
  noun: string;
  accords: Accords;
  off?: "Sold out" | "Not blended"; // shown on the organ, but it cannot be chosen
};

export const SIZES = [
  { id: "60", label: "60 ml", volume: "2.0 FL. OZ.", name: "Extrait de Parfum", price: "$100.00", rawPrice: 100 },
];

export const MIN = 2;
export const MAX = 3;

export const INSCRIPTION_MAX = 24;
export const MAX_QTY = 10; // per formula in the bag

export type Size = (typeof SIZES)[number];

export function findSize(id: string): Size | undefined {
  return SIZES.find((z) => z.id === id);
}

// "Velvet Rose", or the patron's inscription when they've written one
export function formulaName(notes: Pick<Note, "adj" | "noun">[], inscription?: string): string {
  const custom = inscription ? inscription.trim() : "";
  if (custom) return custom;
  if (!notes.length) return "Your Blend";
  return notes[0].adj + " " + notes[notes.length - 1].noun;
}

// Stable two-digit formula number, from the fragrances in the order they were poured
export function formulaNumber(notes: Pick<Note, "id">[]): string {
  let n = 0;
  for (const ch of notes.map((c) => c.id).join("+")) n = (n * 31 + ch.charCodeAt(0)) % 9973;
  return String((n % 97) + 1).padStart(2, "0");
}

// ---------- Parts
// A blend is measured the way perfumers measure it: each note goes in as 1 to MAX_PARTS parts.

export const MAX_PARTS = 4;

// The parts for `count` notes, or equal parts if what was sent doesn't fit them
export function cleanParts(raw: unknown, count: number): number[] {
  const ok =
    Array.isArray(raw) &&
    raw.length === count &&
    raw.every((p) => Number.isInteger(p) && p >= 1 && p <= MAX_PARTS);
  return ok ? (raw as number[]) : Array.from({ length: count }, () => 1);
}

// Each note's fraction of the whole blend
export function shares(parts: number[]): number[] {
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  return parts.map((p) => p / total);
}

// How much of the flacon each note's layer takes up. Every note poured adds a third of the
// flacon (two notes fill two thirds, three fill it); the parts decide how that volume is shared.
export function tierFills(parts: number[]): number[] {
  return shares(parts).map((share) => (share * parts.length) / MAX);
}

// "2 parts Taifi Rose, 1 part Cambodian Oud"
export function partsLabel(notes: { name: string }[], parts: number[]): string {
  return notes.map((n, i) => `${parts[i]} part${parts[i] === 1 ? "" : "s"} ${n.name}`).join(", ");
}

// The blended liquid colour: each note's colour weighted by its parts (equal parts by default)
export function mixColor(notes: { color: string }[], parts?: number[]): string {
  if (!notes.length) return "#c88a55";
  const weights = shares(cleanParts(parts, notes.length));
  const sum = [0, 0, 0];
  notes.forEach((n, k) => {
    [1, 3, 5].forEach((at, i) => {
      sum[i] += parseInt(n.color.slice(at, at + 2), 16) * weights[k];
    });
  });
  return "#" + sum.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

// ---------- Accords

export const ACCORDS = [
  { key: "floral", label: "Floral", color: "#e25c80" },
  { key: "woody", label: "Woody", color: "#ba7b43" },
  { key: "fresh", label: "Fresh", color: "#3fa7ba" },
  { key: "gourmand", label: "Gourmand", color: "#dca74e" },
  { key: "oriental", label: "Oriental", color: "#c96218" },
] as const;

export type AccordKey = (typeof ACCORDS)[number]["key"];
export type Accords = Record<AccordKey, number>;

// The blend's balance as whole percentages that always add up to 100 (all zero with no notes)
export function accordsOf(notes: { accords: Accords }[], parts?: number[]): Accords {
  const keys = ACCORDS.map((a) => a.key);
  const raw = Object.fromEntries(keys.map((k) => [k, 0])) as Accords;
  if (!notes.length) return raw;

  const weights = shares(cleanParts(parts, notes.length));
  notes.forEach((n, i) => keys.forEach((k) => (raw[k] += n.accords[k] * weights[i])));
  const total = keys.reduce((sum, k) => sum + raw[k], 0) || 1;

  // Largest-remainder rounding: round down, then hand the leftover points to the biggest fractions
  const exact = keys.map((k) => (raw[k] / total) * 100);
  const out = exact.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = keys.map((_, i) => i).sort((a, b) => exact[b] - out[b] - (exact[a] - out[a]) || a - b);
  for (const i of order) {
    if (left-- <= 0) break;
    out[i]++;
  }
  return Object.fromEntries(keys.map((k, i) => [k, out[i]])) as Accords;
}

// The blend's fragrances in a line: "Taifi Rose · Amberwood Musk · Sandalwood"
export function labelNotes(notes: { name: string }[]): string {
  return notes.map((c) => c.name).join(" · ");
}

export function formatPrice(dollars: number): string {
  return "$" + dollars.toFixed(2);
}

/* The blend the home page's flacon composes: three of the house's single-note oils, by their
   addresses in the shop. Written out here because the flacon is filled before anything is read from
   Square. The names and colours are the ones lib/organ.ts gives them (tests/organ.test.ts checks). */
export const HERO_BLEND = [
  { id: "lavender", name: "Lavender", color: "#896bc8", adj: "Twilight", noun: "Lavender", parts: 1 },
  { id: "taifi-rose", name: "Taifi Rose", color: "#e25c80", adj: "Velvet", noun: "Rose", parts: 2 },
  { id: "sandalwood", name: "Sandalwood", color: "#ba7b43", adj: "Imperial", noun: "Sandal", parts: 2 },
];

// The blend in the studio's still picture (tools/flacon/render-still.mjs draws it)
export const SAMPLE_BLEND = [
  { name: "Taifi Rose", color: "#e25c80", adj: "Velvet", noun: "Rose" },
  { name: "Amber", color: "#c96218", adj: "Gilded", noun: "Amber" },
  { name: "Oud", color: "#683925", adj: "Royal", noun: "Oud" },
];
