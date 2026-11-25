import Image from "next/image";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import HeroStage from "@/components/home/HeroStage";
import StudioFlacon from "@/components/shop/StudioFlacon";
import DropBand from "@/components/site/DropBand";
import EventRow, { StandingRow } from "@/components/site/EventRow";
import Seal from "@/components/site/Seal";
import { WORKS } from "@/content/culture";
import { DROPS } from "@/content/drops";
import { EVENTS } from "@/content/events";
import { PERFUMERS_CHOICE, site, visible } from "@/content/site";
import { story } from "@/content/story";
import { SIZES } from "@/lib/catalog";
import { pickDrop } from "@/lib/drops";
import { isPast } from "@/lib/format";
import { getCategories, getProduct, getProducts } from "@/lib/products";
import { money } from "@/lib/variants";
import "./home.css";

// Two of the house's own signatures, shown beside the story
const SIGNATURES = ["araq-al-nabi-by-urban-virtue", "orchid-by-urban-virtue"];

// Every photograph appears once on this page, so each family is given its picture by hand.
// A family added to the catalogue later falls back to its first fragrance's picture.
const FAMILY_PHOTOS: Record<string, string> = {
  "fall-collection": "/images/07_one-and-only-by-gissah.jpeg",
  "gourmand-oriental-and-amber-parfum": "/images/26_baccarat-rouge-540-by-maison-francis-kurkdjian.jpeg",
  "earthy-and-woody-parfum": "/images/06_pspice-by-urban-virtue.jpeg",
  "body-musk": "/images/14_rose-musk-by-urban-virtue.jpeg",
  "the-liquid-grail": "/images/09_orchid-oud-by-urban-virtue.jpeg",
  "floral-and-citrus-parfum": "/images/18_amira-princess-by-urban-virtue.jpeg",
  "aqua-parfum": "/images/27_vetiver-tonic-by-urban-virtue.jpeg",
  "single-notes": "/images/30_taifi-rose-imported.png",
};

// Three pictures from the portfolio for the art & culture section
const WALL = ["sudanese-sandal", "prophetic-musk", "lavender-leather"];

// Shown in the drop section when no drop is on the calendar, or a drop has no picture of its own
const DROP_PHOTO = {
  src: "/images/16_oud-for-greatness-by-initio.jpeg",
  alt: "A cut-crystal decanter of golden perfume oil beside a small roll-on bottle",
};

// Rebuilt hourly, so the featured drop and the next events stay current. The countdown itself
// runs in the browser.
export const revalidate = 3600;

export default function Home() {
  const products = getProducts();
  const now = Date.now();

  // Each family with its picture and where its prices start
  const families = getCategories(products).map((c) => {
    const members = products.filter((p) => p.categories.some((x) => x.id === c.id));
    return {
      ...c,
      image: FAMILY_PHOTOS[c.id] ?? members[0].image,
      from: Math.min(...members.map((p) => p.priceMin)),
    };
  });

  const choice = PERFUMERS_CHOICE.map((slug) => getProduct(slug)).filter((p) => p !== undefined);
  const signatures = SIGNATURES.map((slug) => getProduct(slug)).filter((p) => p !== undefined);
  const drop = pickDrop(visible(DROPS), now);
  const upcoming = visible(EVENTS)
    .filter((e) => !isPast(e.startsAt, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, 2);
  const wall = WALL.map((slug) => WORKS.find((w) => w.slug === slug)).filter((w) => w !== undefined);
  const blendFrom = Math.min(...SIZES.map((z) => z.rawPrice));

  return (
    <main id="main">
      <HeroStage />

      {/* ---------- The perfumer's choice: four fragrances, each in its arch, still on the gold */}
      <section className="gold hm-choice" aria-labelledby="choice-title">
        <div className="wrap hm-choice-in" data-reveal>
          <div className="hm-choice-head">
            <h2 id="choice-title" className="display-l">
              The perfumer&rsquo;s choice
            </h2>
            <Link className="go" href="/shop">
              <PendingBar />
              All {products.length} fragrances
            </Link>
          </div>
          <ul className="hm-arches">
            {choice.map((p) => (
              <li key={p.slug}>
                <Link className="hm-arch" href={`/shop/${p.slug}`}>
                  <PendingBar />
                  <span className="hm-arch-img">
                    <Image src={p.image} alt="" fill sizes="(max-width: 760px) 44vw, 20vw" />
                  </span>
                  <span className="hm-arch-name">{p.name}</span>
                  <span className="num">{p.priceLabel}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="hm-seal">
          <Seal words="Hand blended in Washington DC · A house of fragrance · " />
        </div>
      </section>

      {/* ---------- The house: photographs and words in a chequerboard, the name set across them */}
      <section className="wrap hm-house" aria-labelledby="house-title">
        <div className="plate-img hm-house-a">
          <Image
            src="/images/12_jummah-musk-by-urban-virtue.jpeg"
            alt="A man in a white thobe and cap walking past a pale stone arcade"
            fill
            sizes="(max-width: 900px) 50vw, 30vw"
          />
        </div>
        <p className="display-xl hm-house-name" aria-hidden="true">
          <span>Urban</span>
          <span>Virtue</span>
        </p>
        <div className="plate-img hm-house-b">
          <Image
            src="/images/10_black-oud-by-urban-virtue.jpeg"
            alt="A cut-crystal decanter of dark perfume beside a pair of crystal-studded glasses"
            fill
            sizes="(max-width: 900px) 50vw, 30vw"
          />
        </div>

        <div className="hm-house-words" data-reveal>
          <h2 id="house-title" className="display-m">
            Hand blended in Washington, DC
          </h2>
          <p>{story.about[0]}</p>
          <Link className="go" href="/about">
            <PendingBar />
            Read our story
          </Link>
        </div>
        <div className="plate-img hm-house-c">
          <Image
            src="/images/02_egyptian-vanilla-imported.jpeg"
            alt="A gold-capped bottle of perfume among white flowers and green leaves, with a crystal decanter behind it"
            fill
            sizes="(max-width: 900px) 100vw, 34vw"
          />
        </div>
        <div className="hm-house-side" data-reveal>
          <ul className="hm-capsules">
            {signatures.map((p) => (
              <li key={p.slug}>
                <Link href={`/shop/${p.slug}`}>
                  <PendingBar />
                  <span className="hm-capsule">
                    <Image src={p.image} alt="" fill sizes="(max-width: 900px) 40vw, 12vw" />
                  </span>
                  <span className="hm-capsule-name">{p.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p>{story.belief}</p>
        </div>
      </section>

      {/* ---------- The families: eight round pictures */}
      <section className="section wrap" aria-labelledby="fam-title">
        <div className="section-head" data-reveal>
          <h2 id="fam-title" className="display-l">
            Find your family
          </h2>
          <p className="lede">
            {products.length} fragrances in {families.length} families, from the house signatures to imported
            single-note oils.
          </p>
        </div>
        <ul className="hm-fam" data-reveal>
          {families.map((c) => (
            <li key={c.id}>
              <Link href={`/shop?category=${c.id}`}>
                <PendingBar />
                <span className="hm-fam-img">
                  <Image src={c.image} alt="" fill sizes="(max-width: 760px) 40vw, 180px" />
                </span>
                <span className="hm-fam-name">{c.label}</span>
                <span className="meta num">
                  {c.count} {c.count === 1 ? "fragrance" : "fragrances"}, from {money(c.from)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- The next drop */}
      <DropBand drop={drop} photo={DROP_PHOTO} />

      {/* ---------- The studio: the flacon returns, on gold */}
      <section className="gold hm-return" aria-labelledby="return-title">
        <div className="wrap hm-return-in">
          <div className="hm-return-flacon" aria-hidden="true">
            <StudioFlacon width={420} />
          </div>
          <div className="hm-return-words" data-reveal>
            <h2 id="return-title" className="display-xl">
              Only yours
            </h2>
            <p className="statement">
              Choose two or three notes, set how much of each goes in, and watch the flacon fill. Name it, and it is
              yours.
            </p>
            <p className="num">From {money(blendFrom)}</p>
            <div className="hm-cta">
              <Link className="btn btn-primary" href="/custom-studio">
                <PendingBar />
                Open the studio
              </Link>
              <a className="text-link" href={site.booking} target="_blank" rel="noreferrer">
                Or blend in person in {site.city}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Art & culture: the house's own pictures, overlapping */}
      <section className="section wrap hm-wall" aria-labelledby="wall-title">
        <div className="hm-wall-words" data-reveal>
          <h2 id="wall-title" className="display-xl">
            Art &amp; culture
          </h2>
          <p className="lede">{story.craft}</p>
          <Link className="go" href="/culture">
            <PendingBar />
            See the portfolio
          </Link>
        </div>
        <div className="hm-wall-pics" data-reveal>
          {wall.map((w) => (
            <div key={w.slug} className="plate-img">
              <Image src={w.image} alt={w.alt} fill sizes="(max-width: 900px) 46vw, 24vw" />
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Events */}
      <section className="section wrap" aria-labelledby="events-title">
        <div className="section-head" data-reveal>
          <h2 id="events-title" className="display-l">
            Meet us in person
          </h2>
          <Link className="go" href="/events">
            <PendingBar />
            All events
          </Link>
        </div>
        <ul className="event-list" data-reveal>
          {upcoming.map((e) => (
            <EventRow key={e.slug} event={e} />
          ))}
          <StandingRow />
        </ul>
      </section>

      {/* ---------- Giving */}
      <section className="section wrap hm-giving" data-reveal>
        <p className="statement">{story.giving}</p>
        <Link className="text-link" href="/about#mission">
          <PendingBar />
          Our mission
        </Link>
      </section>
    </main>
  );
}
