"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { dropPhase, type Drop } from "@/lib/drops";
import { formatDay } from "@/lib/format";
import { useNow } from "./useNow";

const KEY = "uv_notice_closed";

// Whether this visitor has closed the notice for this drop (kept for the browsing session)
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function readClosed(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export default function DropNoticeBar({ drop }: { drop: Drop }) {
  const now = useNow();
  const closed = useSyncExternalStore(subscribe, readClosed, () => "");
  const phase = now ? dropPhase(drop, now) : "upcoming";

  if (closed === drop.slug || phase === "past") return null;

  function close() {
    try {
      sessionStorage.setItem(KEY, drop.slug);
    } catch {}
    listeners.forEach((l) => l());
  }

  return (
    <div className="announcement-bar" role="region" aria-label="Drop notice">
      <div className="announcement-in">
        <p>
          {phase === "live" ? `${drop.name} is out now. ` : `${drop.name} arrives ${formatDay(drop.releaseAt)}. `}
          <Link href={phase === "live" ? (drop.shopHref ?? "/shop") : "/drops"}>
            {phase === "live" ? "Shop the drop" : "Get the alert"}
          </Link>
          {drop.sample && " (sample)"}
        </p>
        <button type="button" className="announcement-close" aria-label="Close this notice" onClick={close}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <path d="M2 2l10 10M12 2 2 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
