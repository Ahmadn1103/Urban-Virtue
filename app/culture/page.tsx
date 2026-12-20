import type { Metadata } from "next";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import { WORKS } from "@/content/culture";
import { site, visible } from "@/content/site";
import { story } from "@/content/story";
import "../house.css";

export const metadata: Metadata = {
  title: "Art & culture",
  description:
    "The photographs, collaborations and activations of Urban Virtue: a house of art and expression as much as a perfumery.",
};

// The portfolio: the house's own pictures, hung like a wall (entries are in content/culture.ts)
export default function CulturePage() {
  const works = visible(WORKS);

  return (
    <main id="main">
      <PageHead title="Art & culture">
        <p className="lede">{story.craft}</p>
      </PageHead>

      <section className="wrap cu-wall" aria-label="Portfolio">
        {works.map((w, i) => (
          <figure key={w.slug} className={`plate cu-${w.shape}`}>
            <div className="plate-img">
              <Picture src={w.image} alt={w.alt} fill preload={i < 3} sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 32vw" />
              {w.sample && <span className="tag tag-sample cu-sample">Sample</span>}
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
