"use client";

import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import Picture from "@/components/site/Picture";
import { dropPhase, type Drop } from "@/lib/drops";
import { dayParts, formatDay, formatTime } from "@/lib/format";
import Countdown from "./Countdown";
import { useNow } from "./useNow";

type Props = { drop: Drop | null; photo: { src: string; alt: string } };

// The home page's drop section: the words set large beside one photograph in the house's arch
// (the drop's own, or `photo` when it has none), with the release date on a round navy mark and
// the countdown. Once the drop is out it points to the shop; with nothing on the calendar it
// points to the house's letters instead.
export default function DropBand({ drop, photo }: Props) {
  const now = useNow();
  // Before the clock is known, trust the page's own choice of drop (made when it was built)
  const phase = drop ? (now ? dropPhase(drop, now) : "upcoming") : "past";
  const active = drop && phase !== "past" ? drop : null;
  const when = active ? `${formatDay(active.releaseAt)}, ${formatTime(active.releaseAt)}` : "";
  const date = active ? dayParts(active.releaseAt) : null;
  const picture = active?.image ? { src: active.image, alt: active.imageAlt ?? "" } : photo;

  return (
    <section className="section wrap drop" aria-labelledby="drop-title">
      <div className="drop-words" data-reveal>
        <h2 id="drop-title" className="display-xl">
          {!active ? "Drops" : phase === "live" ? "Out now" : "Next drop"}
        </h2>

        {!active && (
          <>
            <p className="lede">Limited fragrances are announced by letter before they reach the shop.</p>
            <Link className="btn btn-primary" href="/drops#letters">
              <PendingBar />
              Read our letters
            </Link>
          </>
        )}

        {active && (
          <>
            <h3 className="display-l drop-name">
              {active.name}
              {active.sample && <span className="tag tag-sample">Sample</span>}
            </h3>
            <p className="lede">{phase === "live" ? active.summary : `${when}. ${active.summary}`}</p>
          </>
        )}

        {active && phase === "upcoming" && (
          <>
            <Countdown target={active.releaseAt} spoken={`${active.name} is released on ${when}.`} />
            <Link className="btn btn-primary" href="/drops">
              <PendingBar />
              See the drop
            </Link>
          </>
        )}

        {active && phase === "live" && (
          <Link className="btn btn-primary" href={active.shopHref ?? "/shop"}>
            <PendingBar />
            Shop the drop
          </Link>
        )}
      </div>

      <div className="drop-pic" data-reveal>
        <div className="plate-img arch">
          <Picture src={picture.src} alt={picture.alt} fill sizes="(max-width: 900px) 80vw, 36vw" />
        </div>
        {/* The date again, as a mark on the picture; the sentence beside it already says it */}
        {date && phase === "upcoming" && (
          <p className="drop-date" aria-hidden="true">
            <span className="num">{date.day}</span>
            {date.month}
          </p>
        )}
      </div>
    </section>
  );
}
