import type { Metadata } from "next";
import DropHero from "@/components/site/DropHero";
import { DROPS, LETTERS } from "@/content/drops";
import { site, visible } from "@/content/site";
import { dropPhase, pickDrop } from "@/lib/drops";
import { formatDayYear } from "@/lib/format";
import "../house.css";

export const metadata: Metadata = {
  title: "Drops",
  description: "Limited Urban Virtue fragrances: the countdown to the next release, past drops and letters from the house.",
};

// Rebuilt hourly, so a drop moves from "next" to "out now" to "past" on its own
export const revalidate = 3600;

export default function DropsPage() {
  const now = Date.now();
  const drops = visible(DROPS);
  const drop = pickDrop(drops, now);
  const past = drops
    .filter((d) => dropPhase(d, now) === "past")
    .sort((a, b) => Date.parse(b.releaseAt) - Date.parse(a.releaseAt));
  const letters = visible(LETTERS).sort((a, b) => b.sentOn.localeCompare(a.sentOn));

  return (
    <main id="main">
      <DropHero drop={drop} social={site.social} />

      {past.length > 0 && (
        <section className="wrap section" aria-labelledby="past-title">
          <div className="section-head" data-reveal>
            <h2 id="past-title" className="display-l">
              Past drops
            </h2>
          </div>
          <ul className="dr-list" data-reveal>
            {past.map((d) => (
              <li key={d.slug}>
                <time dateTime={d.releaseAt}>{formatDayYear(d.releaseAt)}</time>
                <div>
                  <h3>
                    {d.name}
                    {d.sample && <span className="tag tag-sample">Sample</span>}
                  </h3>
                  <p>{d.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap section" id="letters" aria-labelledby="letters-archive-title">
        <div className="section-head" data-reveal>
          <h2 id="letters-archive-title" className="display-l">
            Letters so far
          </h2>
          <p className="lede">Every letter the house has sent, kept here to read again.</p>
        </div>
        {letters.length ? (
          <ul className="dr-list">
            {letters.map((l) => (
              <li key={l.slug}>
                <time dateTime={l.sentOn}>{formatDayYear(l.sentOn + "T12:00:00-05:00")}</time>
                <div>
                  <h3>
                    {l.href ? (
                      <a className="text-link" href={l.href} target="_blank" rel="noreferrer">
                        {l.title}
                      </a>
                    ) : (
                      l.title
                    )}
                    {l.sample && <span className="tag tag-sample">Sample</span>}
                  </h3>
                  <p>{l.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">The first letter has not gone out yet. Join the list below to receive it.</p>
        )}
      </section>
    </main>
  );
}
