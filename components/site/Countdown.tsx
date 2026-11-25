"use client";

import { countdownParts } from "@/lib/drops";
import { useNow } from "./useNow";

const UNITS = [
  ["days", "Days"],
  ["hours", "Hours"],
  ["minutes", "Minutes"],
  ["seconds", "Seconds"],
] as const;

// Large numerals counting down to `target` (an ISO date). `spoken` is read by screen readers in
// place of the ticking digits.
export default function Countdown({ target, spoken, large = false }: { target: string; spoken: string; large?: boolean }) {
  const now = useNow();
  const parts = now ? countdownParts(Date.parse(target), now) : null;

  return (
    <div className={"count" + (large ? " count-large" : "")}>
      <p className="sr-only">{spoken}</p>
      <div className="count-row" aria-hidden="true">
        {UNITS.map(([key, label], i) => (
          <div key={key} className="count-unit">
            {i > 0 && <span className="count-sep">:</span>}
            <span className="count-num num">
              {parts ? String(parts[key]).padStart(2, "0") : "00"}
            </span>
            <span className="count-label">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
