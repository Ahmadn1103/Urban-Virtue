import type { Metadata } from "next";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import Collab from "@/components/site/Collab";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import { WORKS } from "@/content/culture";
import { site } from "@/content/site";
import { story } from "@/content/story";
import { byTime, getHappenings } from "@/lib/happenings";
import "../house.css";

export const metadata: Metadata = {
  title: "Portfolio & Collaborations",
  description:
    "The collaborations, photographs and activations of Urban Virtue, past and upcoming: a house of art and expression as much as a perfumery.",
};

// The collaborations and events first, those still to come ahead of those that have been: the house adds them
// in Square (lib/happenings.ts), read at most every five minutes. Then its own pictures, hung like a
// wall (content/culture.ts).
export const revalidate = 300;

export default async function CulturePage() {
  const all = await getHappenings();
  const { upcoming, past } = byTime(all, Date.now());
  // One with several pictures is told in full; the rest stand in a grid
  const told = past.filter((h) => h.images.length > 1);
  const brief = past.filter((h) => h.images.length <= 1);

  return (
    <main id="main">
      <PageHead title="Portfolio & Collaborations">
        <p className="lede">{story.craft}</p>
      </PageHead>

      {upcoming.length > 0 && (
        <section className="wrap co-section" aria-labelledby="next-title">
          <h2 id="next-title" className="display-l">
            Coming up
          </h2>
          <ul className="co-next">
            {upcoming.map((c) => (
              <Collab key={c.id} collab={c} feature coming />
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section className="wrap co-section" aria-labelledby="collab-title">
          <h2 id="collab-title" className="display-l">
            {past.some((h) => h.kind === "Event") ? "Collaborations & events" : "Collaborations"}
          </h2>
          {told.length > 0 && (
            <ul className="co-next">
              {told.map((c) => (
                <Collab key={c.id} collab={c} feature />
              ))}
            </ul>
          )}
          {brief.length > 0 && (
            <ul className="ev-past">
              {brief.map((c) => (
                <Collab key={c.id} collab={c} />
              ))}
            </ul>
          )}
        </section>
      )}

      {upcoming.length + past.length > 0 && (
        <div className="wrap co-section-head">
          <h2 className="display-l">Photographs</h2>
        </div>
      )}
      <section className="wrap cu-wall" aria-label="Photographs">
        {WORKS.map((w, i) => (
          <figure key={w.slug} className={`plate cu-${w.shape}`}>
            <div className="plate-img">
              <Picture src={w.image} alt={w.alt} fill preload={i < 3} sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 32vw" />
            </div>
            <figcaption>
              <span className="cu-title">{w.title}</span>
              <span className="cu-kind">{w.kind}</span>
              <span className="cu-caption">{w.caption}</span>
              {w.product && (
                <Link className="text-link" href={`/shop/${w.product}`}>
                  <PendingBar />
                  See the fragrance
                </Link>
              )}
            </figcaption>
          </figure>
        ))}
      </section>

      <section className="wrap section cu-work" aria-labelledby="work-title">
        <div data-reveal>
          <h2 id="work-title" className="display-l">
            Make something with us
          </h2>
          <p className="lede">Artists, photographers, venues and makers: tell us what you have in mind.</p>
        </div>
        <a className="btn btn-primary" href={`mailto:${site.email}?subject=Working%20with%20Urban%20Virtue`}>
          Write to the house
        </a>
      </section>
    </main>
  );
}
