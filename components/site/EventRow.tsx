import Picture from "@/components/site/Picture";
import { STANDING } from "@/content/events";
import { site } from "@/content/site";
import { dayParts } from "@/lib/format";
import type { Happening } from "@/lib/happenings";

// One upcoming event, as the house wrote it in Square: the date set large, then what, where and a
// way in. A month, a season or no date at all is set smaller, in words.
export default function EventRow({ event }: { event: Happening }) {
  const d = event.precision === "day" && event.startsAt ? dayParts(event.startsAt) : null;
  // "March 14 to 16, 2027": the large date is only the first day
  const several = event.dateLabel.includes(" to ") ? event.dateLabel : "";
  const where = [
    several || d?.weekday,
    event.time,
    event.place,
    event.city !== event.place && event.city,
  ].filter(Boolean);
  return (
    <li className="event-row">
      {d ? (
        <time className="event-date" dateTime={event.startsAt!}>
          <span className="event-day num">{d.day}</span>
          <span className="event-month">{d.month}</span>
        </time>
      ) : (
        <p className="event-date event-date-open">
          {(event.dateLabel || "Date soon").split(" ").map((w) => (
            <span key={w} className="event-month">
              {w}
            </span>
          ))}
        </p>
      )}
      <div className="event-what">
        <h3>{event.title}</h3>
        {event.summary && <p>{event.summary}</p>}
        {event.images[0] && (
          <div className="plate-img event-pic">
            <Picture src={event.images[0].src} alt={event.images[0].alt} fill sizes="(max-width: 520px) 100vw, 360px" />
          </div>
        )}
      </div>
      <p className="event-where">
        {where.map((w, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {w}
          </span>
        ))}
      </p>
      <div className="event-action">
        {event.href && (
          <a className="btn btn-small" href={event.href} target="_blank" rel="noreferrer">
            Details<span className="sr-only"> of {event.title}</span>
          </a>
        )}
      </div>
    </li>
  );
}

// The house's bookable session, which is always on offer
export function StandingRow() {
  return (
    <li className="event-row">
      <p className="event-date event-date-open">
        <span className="event-month">By</span>
        <span className="event-month">appointment</span>
      </p>
      <div className="event-what">
        <h3>{STANDING.title}</h3>
        <p>{STANDING.summary}</p>
      </div>
      <p className="event-where">{STANDING.detail}</p>
      <div className="event-action">
        <a className="btn btn-small" href={site.booking} target="_blank" rel="noreferrer">
          Book a session
        </a>
      </div>
    </li>
  );
}
