import type { Metadata } from "next";
import EventRow, { StandingRow } from "@/components/site/EventRow";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import { EVENTS } from "@/content/events";
import { site, visible } from "@/content/site";
import { formatDayYear, isPast } from "@/lib/format";
import Link from "next/link";
import "../house.css";

export const metadata: Metadata = {
  title: "Events",
  description: "Pop-ups, activations and evenings with Urban Virtue, and how to book a custom perfume oil session.",
};

// Rebuilt hourly, so an event moves from "Coming up" to "Past events" on its own
export const revalidate = 3600;

export default function EventsPage() {
  const now = Date.now();
  const events = visible(EVENTS);
  const upcoming = events
    .filter((e) => !isPast(e.startsAt, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = events
    .filter((e) => isPast(e.startsAt, now))
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));

  return (
    <main id="main">
      <PageHead title="Events">
        <p className="lede">Pop-ups, activations and evenings with the house.</p>
      </PageHead>

      <section className="wrap" aria-labelledby="up-title">
        <div className="section-head">
          <h2 id="up-title" className="display-l">
            Coming up
          </h2>
        </div>
        {upcoming.length === 0 && (
          <p className="empty-note ev-none">
            No public dates are announced yet. New dates are announced here and in{" "}
            <Link className="text-link" href="/drops#letters">
              the house&rsquo;s letters
            </Link>
            .
          </p>
        )}
        <ul className="event-list">
          {upcoming.map((e) => (
            <EventRow key={e.slug} event={e} />
          ))}
          <StandingRow />
        </ul>
      </section>

      {past.length > 0 && (
        <section className="wrap section" aria-labelledby="past-title">
          <div className="section-head" data-reveal>
            <h2 id="past-title" className="display-l">
              Past events
            </h2>
          </div>
          <ul className="ev-past" data-reveal>
            {past.map((e) => (
              <li key={e.slug}>
                {e.image && (
                  <div className="plate-img">
                    <Picture src={e.image} alt="" fill sizes="(max-width: 760px) 100vw, 30vw" />
                    {e.sample && <span className="tag tag-sample cu-sample">Sample</span>}
                  </div>
                )}
                <h3>{e.title}</h3>
                <p className="meta">
                  <time dateTime={e.startsAt}>{formatDayYear(e.startsAt)}</time>, {e.kind.toLowerCase()}
                </p>
                <p>{e.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap section cu-work" aria-labelledby="host-title">
        <div data-reveal>
          <h2 id="host-title" className="display-l">
            Bring the house to your event
          </h2>
          <p className="lede">For pop-ups, private evenings and collaborations, write to us with a date and a place.</p>
        </div>
        <a className="btn btn-primary" href={`mailto:${site.email}?subject=An%20event%20with%20Urban%20Virtue`}>
          Write to the house
        </a>
      </section>
    </main>
  );
}
