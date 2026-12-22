import type { Metadata } from "next";
import EventRow, { StandingRow } from "@/components/site/EventRow";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import { site } from "@/content/site";
import { byTime, getHappenings } from "@/lib/happenings";
import "../house.css";

export const metadata: Metadata = {
  title: "Events",
  description: "Pop-ups, activations and evenings with Urban Virtue, and how to book a custom perfume oil session.",
};

// The dated events are items in Square (lib/happenings.ts), read at most every five minutes; one
// whose day is over moves from "Coming up" to "Past events" on its own
export const revalidate = 300;

export default async function EventsPage() {
  const all = await getHappenings();
  const { upcoming, past } = byTime(all.filter((h) => h.kind === "Event"), Date.now());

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
            No public dates are announced yet. Letters from the house go out before every event: the sign-up is at
            the foot of this page.
          </p>
        )}
        <ul className="event-list">
          {upcoming.map((e) => (
            <EventRow key={e.id} event={e} />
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
              <li key={e.id}>
                {e.image && (
                  <div className="plate-img">
                    <Picture src={e.image} alt={e.imageAlt} fill sizes="(max-width: 760px) 100vw, 30vw" />
                  </div>
                )}
                <h3>{e.title}</h3>
                <p className="meta">{[e.dateLabel, e.place || e.city].filter(Boolean).join(", ")}</p>
                {e.summary && <p>{e.summary}</p>}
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
