import type { Metadata } from "next";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import Seal from "@/components/site/Seal";
import { site } from "@/content/site";
import { story } from "@/content/story";
import "../house.css";

export const metadata: Metadata = {
  title: "About",
  description: story.opening,
};

// The house in its own words (content/story.ts), with its own photographs
export default function AboutPage() {
  return (
    <main id="main">
      <PageHead title="Our story">
        <p className="lede">{story.opening}</p>
      </PageHead>

      <section className="wrap ab-story" aria-label="Our story">
        <div className="ab-story-pic">
          <div className="plate-img">
            <Picture
              src="/images/25_petal-mirage-by-urban-virtue.webp"
              alt="A figure in white walking toward a low sun across open scrubland"
              fill
              preload
              sizes="(max-width: 900px) 100vw, 42vw"
            />
          </div>
          <div className="ab-seal">
            <Seal words="Hand blended in Washington DC · A house of fragrance · " />
          </div>
        </div>
        <div className="ab-story-words" data-reveal>
          <p className="statement">{story.about[0]}</p>
          {story.about.slice(1).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className="gold ab-mission" id="mission" aria-labelledby="mission-title">
        <div className="wrap ab-mission-in" data-reveal>
          <h2 id="mission-title" className="display-xl">
            {story.mission.title}
          </h2>
          <p className="statement">{story.mission.body}</p>
        </div>
      </section>

      <section className="wrap section ab-why" aria-labelledby="why-title">
        <div className="ab-why-words" data-reveal>
          <h2 id="why-title" className="display-l">
            {story.why.title}
          </h2>
          <p className="prose">{story.why.body}</p>
          <div className="ab-actions">
            <Link className="btn btn-primary" href="/shop">
              <PendingBar />
              Shop the collection
            </Link>
            <Link className="btn" href="/culture">
              <PendingBar />
              Art &amp; culture
            </Link>
          </div>
        </div>
        <div className="ab-why-pics" data-reveal>
          <div className="plate-img">
            <Picture
              src="/images/05_sudanese-sandal-by-urban-virtue.webp"
              alt="Close portrait of a woman's eye above a gold-beaded veil and bright woven cloth"
              fill
              sizes="(max-width: 900px) 60vw, 28vw"
            />
          </div>
          <div className="plate-img">
            <Picture
              src="/images/11_araq-al-nabi-by-urban-virtue.webp"
              alt="A cut-crystal decanter of Araq Al Nabi, close up"
              fill
              sizes="(max-width: 900px) 54vw, 24vw"
            />
          </div>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="find-title">
        <div className="section-head" data-reveal>
          <h2 id="find-title" className="display-l">
            Find us
          </h2>
        </div>
        <dl className="ab-find" data-reveal>
          <div>
            <dt>In person</dt>
            <dd>
              By appointment in {site.city}.
              <a className="text-link" href={site.booking} target="_blank" rel="noreferrer">
                Book a session
              </a>
            </dd>
          </div>
          <div>
            <dt>Write or call</dt>
            <dd>
              <a href={"mailto:" + site.email}>{site.email}</a>
              <a href={site.phoneHref}>{site.phone}</a>
            </dd>
          </div>
          <div>
            <dt>Follow</dt>
            <dd>
              {site.social.map((s) => (
                <a key={s.href} href={s.href} target="_blank" rel="noreferrer">
                  {s.label} {s.handle}
                </a>
              ))}
            </dd>
          </div>
          <div>
            <dt>Mail</dt>
            <dd>
              {site.mail[0]}
              <br />
              {site.mail[1]}
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
