import type { Metadata } from "next";
import CustomBlend from "@/components/hero/CustomBlend";
import { site } from "@/content/site";
import "./studio.css";

export const metadata: Metadata = {
  title: "Custom blend",
  description:
    "Compose your own Urban Virtue perfume: choose two or three notes, set how much of each goes in, watch the flacon fill, then seal and name it.",
};

// Static: the studio boots in the browser behind its skeletons
export default function CustomStudioPage() {
  return (
    <main id="main">
      <CustomBlend />

      <section className="wrap section studio-more" aria-labelledby="inperson-title">
        <div data-reveal>
          <h2 id="inperson-title" className="display-l">
            Prefer to blend in person?
          </h2>
          <p className="lede">
            The house runs custom perfume oil making sessions in {site.city}: about thirty minutes with the
            perfumer, by appointment.
          </p>
        </div>
        <a className="btn btn-primary" href={site.booking} target="_blank" rel="noreferrer">
          Book a session
        </a>
      </section>
    </main>
  );
}
