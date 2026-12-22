import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import HeroStage from "@/components/home/HeroStage";
import StudioFlacon from "@/components/shop/StudioFlacon";
import { collabMeta } from "@/components/site/Collab";
import DropBand from "@/components/site/DropBand";
import EventRow, { StandingRow } from "@/components/site/EventRow";
import Picture from "@/components/site/Picture";
import Seal from "@/components/site/Seal";
import { WORKS } from "@/content/culture";
import { DROPS } from "@/content/drops";
import { perfumersChoice, site, visible } from "@/content/site";
import { story } from "@/content/story";
import { SIZES } from "@/lib/catalog";
import { pickDrop } from "@/lib/drops";
import { byTime, getHappenings } from "@/lib/happenings";
import { NO_PHOTO, getCategories, getProducts } from "@/lib/products";
import { money } from "@/lib/variants";
import "./home.css";

// Two of the house's own signatures, shown beside the story: their addresses on the site, as for
// PERFUMERS_CHOICE in content/site.ts. Any not in the Square catalogue are left out.
const SIGNATURES = ["araq-al-nabi-by-urban-virtue", "orchid-by-urban-virtue"];

// Three pictures from the portfolio for the portfolio section
const WALL = ["sudanese-sandal", "prophetic-musk", "lavender-leather"];

// Shown in the drop section when no drop is on the calendar, or a drop has no picture of its own
const DROP_PHOTO = {
  src: "/images/16_oud-for-greatness-by-initio.webp",
  alt: "A cut-crystal decanter of golden perfume oil beside a small roll-on bottle",
};

// Rebuilt from the Square catalogue at most every five minutes, which also keeps the featured drop
// and the next events current. The countdown itself runs in the browser.
export const revalidate = 300;

export default async function Home() {
  const products = await getProducts();
  const now = Date.now();

  // Each family with a picture from Square (a different fragrance's for each family where it can be)
  // and where its prices start
  const used = new Set<string>();
  const families = getCategories(products).map((c) => {
    const members = products.filter((p) => p.categories.some((x) => x.id === c.id));
    const photographed = members.filter((p) => p.image !== NO_PHOTO);
    const pick = photographed.find((p) => !used.has(p.image)) ?? photographed[0] ?? members[0];
    used.add(pick.image);
    return { ...c, image: pick.image, from: Math.min(...members.map((p) => p.priceMin)) };
  });

  const choice = perfumersChoice(products);
  const signatures = SIGNATURES.map((slug) => products.find((p) => p.slug === slug)).filter((p) => p !== undefined);
  const drop = pickDrop(visible(DROPS), now);
  const happenings = await getHappenings();
  const upcoming = byTime(happenings.filter((h) => h.kind === "Event"), now).upcoming.slice(0, 2);
  const collabs = byTime(happenings.filter((h) => h.kind === "Collaboration"), now);
  const collab = collabs.upcoming[0] ?? collabs.past[0];
  // The next one may have no photograph yet: then the latest that has
  const shown = [...collabs.upcoming, ...collabs.past].find((c) => c.images[0])?.images[0];
  const wall = WALL.map((slug) => WORKS.find((w) => w.slug === slug)).filter((w) => w !== undefined);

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
              {products.length ? `All ${products.length} fragrances` : "The collection"}
            </Link>
          </div>
          {choice.length > 0 && <ul className="hm-arches">
            {choice.map((p) => (
              <li key={p.slug}>
                <Link className="hm-arch" href={`/shop/${p.slug}`}>
                  <PendingBar />
                  <span className="hm-arch-img">
                    <Picture src={p.image} alt="" fill sizes="(max-width: 760px) 44vw, 20vw" />
                  </span>
                  <span className="hm-arch-name">{p.name}</span>
                  <span className="num">{p.priceLabel}</span>
                </Link>
              </li>
            ))}
          </ul>}
        </div>
        <div className="hm-seal">
          <Seal words="Hand blended in Washington DC · A house of fragrance · " />
        </div>
      </section>

      {/* ---------- The house: photographs and words in a chequerboard, the name set across them */}
      <section className="wrap hm-house" aria-labelledby="house-title">
        <div className="plate-img hm-house-a">
          <Picture
            src="/images/12_jummah-musk-by-urban-virtue.webp"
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
          <Picture
            src="/images/10_black-oud-by-urban-virtue.webp"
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
          <Picture
            src="/images/02_egyptian-vanilla-imported.webp"
            alt="A gold-capped bottle of perfume among white flowers and green leaves, with a crystal decanter behind it"
            fill
            sizes="(max-width: 900px) 100vw, 34vw"
          />
        </div>
        <div className="hm-house-side" data-reveal>
          {signatures.length > 0 && <ul className="hm-capsules">
            {signatures.map((p) => (
              <li key={p.slug}>
                <Link href={`/shop/${p.slug}`}>
                  <PendingBar />
                  <span className="hm-capsule">
                    <Picture src={p.image} alt="" fill sizes="(max-width: 900px) 40vw, 12vw" />
                  </span>
                  <span className="hm-capsule-name">{p.name}</span>
                </Link>
              </li>
            ))}
          </ul>}
          <p>{story.belief}</p>
        </div>
      </section>

      {/* ---------- The families: a round picture for each family in the Square catalogue */}
      {families.length > 0 && <section className="section wrap" aria-labelledby="fam-title">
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
                  <Picture src={c.image} alt="" fill sizes="(max-width: 760px) 40vw, 180px" />
                </span>
                <span className="hm-fam-name">{c.label}</span>
                <span className="meta num">
                  {c.count} {c.count === 1 ? "fragrance" : "fragrances"}, from {money(c.from)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>}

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
              Choose two or three of our fragrances, set how much of each goes in, and watch the flacon fill. Name
              it, and it is yours.
            </p>
            <p className="num">{money(SIZES[0].rawPrice)}, {SIZES[0].label}</p>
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

      {/* ---------- Portfolio: the next collaboration if there is one, and the house's own pictures, overlapping */}
      <section className="section wrap hm-wall" aria-labelledby="wall-title">
        <div className="hm-wall-words" data-reveal>
          <h2 id="wall-title" className="display-xl">
            Portfolio
          </h2>
          <p className="lede">{story.craft}</p>
          {collab && (
            <p>
              {collabs.upcoming.length ? "Coming up" : "Latest collaboration"}: <strong>{collab.title}</strong>
              {collabMeta(collab) && `, ${collabMeta(collab)}`}
            </p>
          )}
          <Link className="go" href="/culture">
            <PendingBar />
            Portfolio and collaborations
          </Link>
        </div>
        <div className="hm-wall-pics" data-reveal>
          {shown && (
            <div className="plate-img">
              <Picture src={shown.src} alt={shown.alt} fill sizes="(max-width: 900px) 56vw, 30vw" />
            </div>
          )}
          {wall.slice(0, shown ? 2 : 3).map((w) => (
            <div key={w.slug} className="plate-img">
              <Picture src={w.image} alt={w.alt} fill sizes="(max-width: 900px) 46vw, 24vw" />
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
        </div>
        <ul className="event-list" data-reveal>
          {upcoming.map((e) => (
            <EventRow key={e.id} event={e} />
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
