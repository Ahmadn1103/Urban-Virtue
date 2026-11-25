import { STANDING, type HouseEvent } from "@/content/events";
import { site } from "@/content/site";
import { dayParts, formatTime } from "@/lib/format";

// One upcoming event: the date set large, then what, where and a way in
export default function EventRow({ event }: { event: HouseEvent }) {
  const d = dayParts(event.startsAt);
  return (
    <li className="event-row">
      <time className="event-date" dateTime={event.startsAt}>
        <span className="event-day num">{d.day}</span>
        <span className="event-month">{d.month}</span>
      </time>
      <div className="event-what">
        <h3>
          {event.title}
          {event.sample && <span className="tag tag-sample">Sample</span>}
        </h3>
        <p>{event.summary}</p>
      </div>
      <p className="event-where">
        {d.weekday}, {formatTime(event.startsAt)}
        <br />
        {event.venue}
        {event.venue !== event.city && (
          <>
            <br />
            {event.city}
          </>
        )}
      </p>
      <div className="event-action">
        {event.href ? (
          <a className="btn btn-small" href={event.href} target="_blank" rel="noreferrer">
            Details
          </a>
        ) : (
          <span className="tag">{event.kind}</span>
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
