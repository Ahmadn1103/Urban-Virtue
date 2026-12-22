/* Urban Virtue: events and collaborations, which the house adds in Square.
   Each is an item in Square's item library whose category is "Events" or "Collaborations". The
   item's name is the title and its photographs the pictures, the first shown large. Its description
   is a sentence or two, then any of these, each on its own line and all optional:

     Date: March 14, 2027        (or "March 14-16, 2027", "March 2027", "Spring 2027", "2027")
     Time: 6:00 PM
     Place: The Line Hotel
     City: Washington, DC
     With: Yvette Crocker
     Link: https://...

   They are never sold: lib/products.ts leaves them out of the shop, whatever price Square was
   given. An item that also has one of the shop's own categories is a perfume, and stays in the shop.
   Hiding the item from Square's own online store does not hide it here; archiving or deleting does.
   When its date has passed it moves to the past by itself.

   fromItems is pure: tests/happenings.test.ts covers it. */

import { COLLABS as HOUSE_COLLABS } from "@/content/culture";
import { listCatalog, type CatalogObject } from "./square";
import { isSquareImage } from "./square-images";
import { isShouting, slugify, stripHtml, titleCase } from "./text";

export type Happening = {
  id: string;
  kind: "Event" | "Collaboration";
  title: string;
  summary: string;
  // When it is, as exactly as Square was told
  startsAt: string | null; // ISO, with Washington, DC's offset
  endsAt: string | null; // the end of its last day, month or year: after this it is past
  precision: "day" | "period" | "none"; // "period": a month, a season or a year
  dateLabel: string; // "March 14, 2027", "Spring 2027", "" when there is no date
  time: string; // "6:00 PM ET", "" when Square was given none
  place: string;
  city: string;
  partner: string;
  href: string | null;
  images: { src: string; alt: string }[]; // the first is the one shown large
};

// ---------- Which items these are

const EVENTS = /^(events?|pop[- ]?ups?|activations?)$/i;
const COLLABS = /^(collab(oration)?s?|portfolio)$/i;

function categoryNames(item: CatalogObject, byId: Map<string, CatalogObject>): string[] {
  const d = item.item_data;
  const ids = [
    ...(d?.categories ?? []).map((c) => c.id),
    ...(d?.category_id ? [d.category_id] : []),
    ...(d?.reporting_category ? [d.reporting_category.id] : []),
  ];
  return [...new Set(ids)].flatMap((id) => {
    const c = byId.get(id)?.category_data;
    if (!c?.name || (c.category_type && c.category_type !== "REGULAR_CATEGORY")) return [];
    const name = c.name.replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").trim();
    return name ? [name] : [];
  });
}

function kindOf(item: CatalogObject, byId: Map<string, CatalogObject>): Happening["kind"] | null {
  const names = categoryNames(item, byId);
  // Square's own "Event" item type counts without a category
  if (!names.length) return item.item_data?.product_type === "EVENT" ? "Event" : null;
  if (!names.every((n) => EVENTS.test(n) || COLLABS.test(n))) return null;
  return names.some((n) => COLLABS.test(n)) ? "Collaboration" : "Event";
}

export function isHappening(item: CatalogObject, byId: Map<string, CatalogObject>): boolean {
  return kindOf(item, byId) !== null;
}

// ---------- Dates, always in Washington, DC

const ZONE = "America/New_York";
const offsetOf = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" });
const pad = (n: number) => String(n).padStart(2, "0");

function iso(y: number, m: number, d: number, h = 0, min = 0, s = 0): string {
  // The offset at midday UTC of that day is the offset of the day itself
  const name = offsetOf.formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).find((p) => p.type === "timeZoneName")?.value;
  const offset = name?.replace("GMT", "") || "-05:00";
  return `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(min)}:${pad(s)}${offset}`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAMES = "January February March April May June July August September October November December".split(" ");
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const SEASONS: Record<string, [number, number]> = { spring: [3, 5], summer: [6, 8], fall: [9, 11], autumn: [9, 11] };

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

type When = Pick<Happening, "startsAt" | "endsAt" | "precision" | "dateLabel" | "time">;

export function parseWhen(date: string, time = ""): When {
  const none: When = { startsAt: null, endsAt: null, precision: "none", dateLabel: "", time: "" };
  const text = date.trim();
  if (!text) return none;

  const clock = (time || text).match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/i);
  let hour = 0;
  let minute = 0;
  if (clock) {
    hour = (Number(clock[1]) % 12) + (clock[3].toLowerCase() === "p" ? 12 : 0);
    minute = Number(clock[2] ?? 0);
  }
  const timeLabel = clock ? `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? "AM" : "PM"} ET` : "";

  const onDay = (y: number, m: number, d: number, to = d): When | null => {
    if (m < 1 || m > 12 || d < 1 || d > lastDay(y, m)) return null;
    const last = to > d && to <= lastDay(y, m) ? to : d;
    return {
      startsAt: iso(y, m, d, hour, minute),
      endsAt: iso(y, m, last, 23, 59, 59),
      precision: "day",
      dateLabel: `${MONTH_NAMES[m - 1]} ${d}${last > d ? " to " + last : ""}, ${y}`,
      time: timeLabel,
    };
  };
  const over = (y: number, from: number, y2: number, to: number, dateLabel: string): When => ({
    startsAt: iso(y, from, 1),
    endsAt: iso(y2, to, lastDay(y2, to), 23, 59, 59),
    precision: "period",
    dateLabel,
    time: "",
  });

  let m = text.match(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:-|–|—|to|and|&)\\s*(\\d{1,2})(?:st|nd|rd|th)?)?,?\\s+(\\d{4})\\b`, "i"));
  if (m) return onDay(+m[4], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2], m[3] ? +m[3] : undefined) ?? none;
  m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return onDay(+m[1], +m[2], +m[3]) ?? none;
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/);
  if (m) return onDay(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[1], +m[2]) ?? none;
  m = text.match(new RegExp(`\\b${MONTH},?\\s+(\\d{4})\\b`, "i"));
  if (m) {
    const month = MONTHS.indexOf(m[1].toLowerCase()) + 1;
    return over(+m[2], month, +m[2], month, `${MONTH_NAMES[month - 1]} ${m[2]}`);
  }
  m = text.match(/\b(spring|summer|fall|autumn|winter),?\s+(?:of\s+)?(\d{4})\b/i);
  if (m) {
    const name = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    // "Winter 2027" is read as the start of 2027
    const [from, to] = SEASONS[m[1].toLowerCase()] ?? [1, 3];
    return over(+m[2], from, +m[2], to, `${name} ${m[2]}`);
  }
  m = text.match(/\b(20\d{2})\b/);
  if (m) return over(+m[1], 1, +m[1], 12, m[1]);
  return none;
}

// ---------- The description

const LABELS: Record<string, "date" | "time" | "place" | "city" | "partner" | "link"> = {
  date: "date",
  dates: "date",
  when: "date",
  time: "time",
  place: "place",
  venue: "place",
  where: "place",
  location: "place",
  city: "city",
  with: "partner",
  partner: "partner",
  link: "link",
};

// The labelled lines, and whatever is left as the summary. Square may run the lines together, so a
// label's words also end where the next label begins.
export function parseDetails(text: string) {
  const out = { date: "", time: "", place: "", city: "", partner: "", link: "", summary: "" };
  const marks = [...text.matchAll(new RegExp(`(?<![\\w])(${Object.keys(LABELS).join("|")})[ \\t]*:(?!\\/\\/)[ \\t]*`, "gi"))];
  let rest = text.slice(0, marks[0]?.index ?? text.length);
  marks.forEach((m, i) => {
    const from = m.index + m[0].length;
    const chunk = text.slice(from, marks[i + 1]?.index ?? text.length);
    const eol = chunk.indexOf("\n");
    const value = (eol < 0 ? chunk : chunk.slice(0, eol)).replace(/\s+/g, " ").trim();
    const key = LABELS[m[1].toLowerCase()];
    if (!out[key]) out[key] = value;
    if (eol >= 0) rest += "\n" + chunk.slice(eol);
  });
  out.summary = rest.replace(/\s+/g, " ").trim();
  return out;
}

function toHref(raw: string): string | null {
  const first = raw.split(/\s/)[0];
  if (!first) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(first) ? first : "https://" + first);
    return u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

// ---------- Square's items → events and collaborations

export function fromItems(objects: CatalogObject[]): Happening[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  return objects.flatMap((item): Happening[] => {
    const data = item.item_data;
    if (item.type !== "ITEM" || !data?.name?.trim() || item.is_deleted || data.is_archived) return [];
    const kind = kindOf(item, byId);
    if (!kind) return [];

    const html = data.description_html ?? data.description;
    const d = parseDetails(html ? stripHtml(html, "\n") : (data.description_plaintext ?? ""));
    const name = data.name.trim();
    const title = isShouting(name) ? titleCase(name) : name;
    const images = (data.image_ids ?? []).flatMap((id) => {
      const photo = byId.get(id)?.image_data;
      return photo?.url && isSquareImage(photo.url) ? [{ src: photo.url, alt: photo.caption ?? "" }] : [];
    });

    return [
      {
        id: item.id,
        kind,
        title,
        summary: d.summary,
        ...parseWhen(d.date, d.time),
        place: d.place,
        city: d.city,
        partner: d.partner,
        href: toHref(d.link),
        images,
      },
    ];
  });
}

/* Split by the clock: what is coming, soonest first (undated last), and what is past, latest first.
   An event with no date is still to come; a collaboration with no date is already part of the
   portfolio. */
export function byTime(all: Happening[], now: number): { upcoming: Happening[]; past: Happening[] } {
  const isOver = (h: Happening) => (h.endsAt ? Date.parse(h.endsAt) < now : h.kind === "Collaboration");
  const start = (h: Happening, none: number) => (h.startsAt ? Date.parse(h.startsAt) : none);
  return {
    upcoming: all.filter((h) => !isOver(h)).sort((a, b) => start(a, Infinity) - start(b, Infinity) || a.title.localeCompare(b.title)),
    past: all.filter(isOver).sort((a, b) => start(b, 0) - start(a, 0) || a.title.localeCompare(b.title)),
  };
}

// Those written into the site (content/culture.ts) join those from Square. One the house has since
// added in Square under the same name is shown once, as Square has it.
export function withHouse(square: Happening[], house: Happening[]): Happening[] {
  const names = new Set(square.map((h) => slugify(h.title)));
  return [...square, ...house.filter((h) => !names.has(slugify(h.title)))];
}

// The house's events and collaborations. Square's are cached for five minutes; none in test mode.
export async function getHappenings(): Promise<Happening[]> {
  const catalog = await listCatalog();
  return withHouse(catalog ? fromItems(catalog.objects) : [], HOUSE_COLLABS);
}
