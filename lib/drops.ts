/* Urban Virtue: fragrance drops.
   Pure date arithmetic shared by the server (which drop to feature) and the browser (the live
   countdown). The drops themselves are listed in content/drops.ts. */

export type Drop = {
  slug: string;
  name: string;
  releaseAt: string; // ISO date and time, with an offset: "2026-12-19T12:00:00-05:00"
  summary: string;
  image?: string;
  imageAlt?: string; // what the picture shows, for visitors who cannot see it
  shopHref?: string; // where "Shop the drop" leads once it is out
  sample?: boolean; // placeholder until the client supplies the real one
};

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number; done: boolean };

export type DropPhase = "upcoming" | "live" | "past";

// A drop is promoted as "out now" for this long after its release
export const LIVE_DAYS = 14;
const DAY = 86_400_000;

export function countdownParts(target: number, now: number): CountdownParts {
  const left = Math.max(0, Math.floor((target - now) / 1000));
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor((left % 86_400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
    done: target <= now,
  };
}

export function dropPhase(drop: Drop, now: number): DropPhase {
  const release = Date.parse(drop.releaseAt);
  if (now < release) return "upcoming";
  return now < release + LIVE_DAYS * DAY ? "live" : "past";
}

// The drop to feature: one that is out now, otherwise the next one coming, otherwise none
export function pickDrop(drops: Drop[], now: number): Drop | null {
  const byRelease = [...drops].sort((a, b) => Date.parse(a.releaseAt) - Date.parse(b.releaseAt));
  const live = byRelease.filter((d) => dropPhase(d, now) === "live");
  if (live.length) return live[live.length - 1];
  return byRelease.find((d) => dropPhase(d, now) === "upcoming") ?? null;
}
