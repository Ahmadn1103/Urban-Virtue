"use client";

import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import Picture from "@/components/site/Picture";
import { dropPhase, type Drop } from "@/lib/drops";
import { dayParts, formatDay, formatTime } from "@/lib/format";
import Countdown from "./Countdown";
import SignupForm from "./SignupForm";
import { useNow } from "./useNow";

type Props = { drop: Drop | null; social: readonly { label: string; handle: string; href: string }[] };

// The top of the Drops page, on gold: the countdown set large, the drop's name, and one field for
// the alert, beside the drop's picture in the house's arch. Once the drop is out it points to the
// shop; with nothing on the calendar it takes newsletter sign-ups instead.
export default function DropHero({ drop, social }: Props) {
  const now = useNow();
  const phase = drop ? (now ? dropPhase(drop, now) : "upcoming") : "past";
  const active = drop && phase !== "past" ? drop : null;
  const date = active ? dayParts(active.releaseAt) : null;

  return (
    <section className="dr-hero gold" aria-labelledby="dr-title">
      <div className={"wrap dr-hero-in" + (active?.image ? "" : " is-plain")}>
        <div className="dr-hero-words">
          {!active && (
            <>
              <h1 id="dr-title" className="display-xl">
                Drops
              </h1>
              <p className="statement">
                The next drop is not announced yet. Limited fragrances are announced by letter first: join the list to
                hear before anyone else.
              </p>
              <div className="dr-form">
                <SignupForm source="newsletter" cta="Join the list" hint="Unsubscribe at any time." />
              </div>
            </>
          )}

          {active && phase === "upcoming" && (
            <>
              <p className="dr-opening">
                The next drop arrives in
                {active.sample && <span className="tag tag-sample">Sample</span>}
              </p>
              <Countdown
                large
                target={active.releaseAt}
                spoken={`${active.name} is released on ${formatDay(active.releaseAt)} at ${formatTime(active.releaseAt)}.`}
              />
              <h1 id="dr-title" className="display-l">
                {active.name}
              </h1>
              <p className="lede">
                {formatDay(active.releaseAt)}, {formatTime(active.releaseAt)}. {active.summary}
              </p>
              <div className="dr-form">
                <SignupForm source="drop" drop={active.slug} cta="Notify me" hint="One email, the moment it is out." />
              </div>
            </>
          )}

          {active && phase === "live" && (
            <>
              <p className="dr-opening">
                Out now
                {active.sample && <span className="tag tag-sample">Sample</span>}
              </p>
              <h1 id="dr-title" className="display-xl">
                {active.name}
              </h1>
              <p className="lede">{active.summary}</p>
              <Link className="btn btn-primary" href={active.shopHref ?? "/shop"}>
                <PendingBar />
                Shop the drop
              </Link>
            </>
          )}

          <ul className="dr-social">
            {social.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noreferrer">
                  {s.label} {s.handle}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {active?.image && (
          <div className="dr-hero-pic">
            <div className="plate-img arch">
              <Picture src={active.image} alt={active.imageAlt ?? ""} fill preload sizes="(max-width: 900px) 80vw, 34vw" />
            </div>
            {date && phase === "upcoming" && (
              <p className="drop-date" aria-hidden="true">
                <span className="num">{date.day}</span>
                {date.month}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
