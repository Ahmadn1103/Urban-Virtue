/* Urban Virtue: how dates are written on the site.
   Always in Washington, DC time, so a date reads the same on the server, in a visitor's browser
   in another zone, and in the build. Pure. */

const ZONE = "America/New_York";

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, ...options });

const DAY = fmt({ month: "long", day: "numeric" });
const DAY_YEAR = fmt({ month: "long", day: "numeric", year: "numeric" });
const TIME = fmt({ hour: "numeric", minute: "2-digit" });
const PARTS = fmt({ day: "numeric", month: "short", weekday: "long" });

// "December 19"
export function formatDay(iso: string): string {
  return DAY.format(new Date(iso));
}

// "October 3, 2026"
export function formatDayYear(iso: string): string {
  return DAY_YEAR.format(new Date(iso));
}

// "12:00 PM ET"
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso)).replace(/ | /g, " ") + " ET";
}

// For a calendar-style block: { day: "12", month: "Dec", weekday: "Saturday" }
export function dayParts(iso: string): { day: string; month: string; weekday: string } {
  const parts = Object.fromEntries(PARTS.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { day: parts.day, month: parts.month, weekday: parts.weekday };
}

export function isPast(iso: string, now: number): boolean {
  return Date.parse(iso) < now;
}
