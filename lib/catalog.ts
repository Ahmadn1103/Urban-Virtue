/* Urban Virtue: the custom blend studio's notes, flacon sizes and blend arithmetic, shared by
   the studio (browser) and the bag API (server). The server prices blends from this file, never
   from what the browser sends.

   TO CONFIRM with the client: the nine notes, their origins and the three flacon prices below
   are the ones from the demo they approved. They are not taken from the house's price list. */

export const NOTES = [
  {
    id: "rose",
    name: "Taifi Rose",
    family: "Floral",
    mood: "velvet petals & honeyed dew",
    origin: "Taif, Saudi Arabia",
    tier: "heart",
    color: "#e25c80",
    accent: "#f48fb1",
    adj: "Velvet",
    noun: "Rose",
    accords: { floral: 85, fresh: 15, woody: 0, oriental: 0, gourmand: 0 },
  },
  {
    id: "bergamot",
    name: "Calabrian Bergamot",
    family: "Citrus",
    mood: "sunlit zest & sparkling peel",
    origin: "Calabria, Italy",
    tier: "top",
    color: "#e89f28",
    accent: "#ffd54f",
    adj: "Golden",
    noun: "Citron",
    accords: { floral: 0, fresh: 80, woody: 0, oriental: 0, gourmand: 20 },
  },
  {
    id: "oud",
    name: "Cambodian Oud",
    family: "Woody",
    mood: "ancient smoke & dark resin",
    origin: "Koh Kong, Cambodia",
    tier: "base",
    color: "#683925",
    accent: "#a0522d",
    adj: "Royal",
    noun: "Oud",
    accords: { floral: 0, fresh: 0, woody: 75, oriental: 25, gourmand: 0 },
  },
  {
    id: "vanilla",
    name: "Bourbon Vanilla",
    family: "Gourmand",
    mood: "caramelized pod & silken cream",
    origin: "Madagascar",
    tier: "base",
    color: "#dca74e",
    accent: "#ffe082",
    adj: "Silken",
    noun: "Vanilla",
    accords: { floral: 10, fresh: 0, woody: 0, oriental: 30, gourmand: 60 },
  },
  {
    id: "lavender",
    name: "Highland Lavender",
    family: "Aromatic",
    mood: "wild herbs & twilight haze",
    origin: "Provence, France",
    tier: "top",
    color: "#896bc8",
    accent: "#b39ddb",
    adj: "Twilight",
    noun: "Lavender",
    accords: { floral: 40, fresh: 50, woody: 10, oriental: 0, gourmand: 0 },
  },
  {
    id: "seasalt",
    name: "Atlantic Sea Salt",
    family: "Fresh",
    mood: "coastal breeze & mineral tide",
    origin: "Brittany, France",
    tier: "top",
    color: "#3fa7ba",
    accent: "#80deea",
    adj: "Azure",
    noun: "Tide",
    accords: { floral: 0, fresh: 90, woody: 10, oriental: 0, gourmand: 0 },
  },
  {
    id: "sandalwood",
    name: "Sudanese Sandalwood",
    family: "Woody",
    mood: "creamy timber & sacred warmth",
    origin: "Sudan",
    tier: "base",
    color: "#ba7b43",
    accent: "#ffcc80",
    adj: "Imperial",
    noun: "Sandal",
    accords: { floral: 0, fresh: 0, woody: 70, oriental: 20, gourmand: 10 },
  },
  {
    id: "amber",
    name: "Gilded Amber",
    family: "Oriental",
    mood: "molten glow & balsamic warmth",
    origin: "Socotra Island",
    tier: "heart",
    color: "#c96218",
    accent: "#ffab91",
    adj: "Gilded",
    noun: "Amber",
    accords: { floral: 10, fresh: 0, woody: 20, oriental: 70, gourmand: 0 },
  },
  {
    id: "vetiver",
    name: "Haitian Vetiver",
    family: "Earthy",
    mood: "verdant roots & petrichor rain",
    origin: "Les Cayes, Haiti",
    tier: "heart",
    color: "#547e3f",
    accent: "#a5d6a7",
    adj: "Verdant",
    noun: "Vetiver",
    accords: { floral: 0, fresh: 30, woody: 60, oriental: 10, gourmand: 0 },
  },
];

export const SIZES = [
  { id: "30", label: "30 ml", volume: "1.0 FL. OZ.", name: "Travel Flacon", price: "$48.00", rawPrice: 48 },
  { id: "50", label: "50 ml", volume: "1.7 FL. OZ.", name: "Signature Flacon", price: "$85.00", rawPrice: 85 },
  { id: "100", label: "100 ml", volume: "3.4 FL. OZ.", name: "Grand Flacon", price: "$145.00", rawPrice: 145 },
];

export const MIN = 2;
export const MAX = 3;

export const INSCRIPTION_MAX = 24;
export const MAX_QTY = 10; // per formula in the bag

export type Note = (typeof NOTES)[number];
export type Size = (typeof SIZES)[number];

export function findNote(id: string): Note | undefined {
  return NOTES.find((n) => n.id === id);
}

export function findSize(id: string): Size | undefined {
  return SIZES.find((z) => z.id === id);
}

// "Velvet Rose", or the patron's inscription when they've written one
export function formulaName(notes: Note[], inscription?: string): string {
  const custom = inscription ? inscription.trim() : "";
  if (custom) return custom;
  if (!notes.length) return "Your Blend";
  return notes[0].adj + " " + notes[notes.length - 1].noun;
}

// Stable two-digit formula number derived from the note order
export function formulaNumber(notes: Note[]): string {
  let n = 0;
  notes.forEach((c) => {
    n = n * 7 + NOTES.indexOf(c) + 1;
  });
  n = (n % 97) + 1;
  return (n < 10 ? "0" : "") + n;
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

// Note line printed on the flacon label, e.g. "Bergamot · Rose · Cambodian Oud"
export function labelNotes(notes: { name: string }[]): string {
  return notes
    .map((c) => c.name.replace("Calabrian ", "").replace("Bourbon ", "").replace("Taifi ", ""))
    .join(" · ");
}

export function formatPrice(dollars: number): string {
  return "$" + dollars.toFixed(2);
}

// Sample sealed blend shown in the shop's custom-studio hero and card (50 ml)
export const SAMPLE_BLEND: Note[] = ["rose", "amber", "oud"].map((id) => findNote(id)!);
