import type { Metadata } from "next";
import CustomBlend from "@/components/hero/CustomBlend";
import { site } from "@/content/site";
import { toOrgan } from "@/lib/organ";
import { getProducts } from "@/lib/products";
import "./studio.css";

export const metadata: Metadata = {
  title: "Custom blend",
  description:
    "Compose your own Urban Virtue perfume: choose two or three of the house's fragrances, set how much of each goes in, watch the flacon fill, then seal and name it.",
};

// The organ is the house's own collection, read from Square at most every five minutes. The studio
// itself boots in the browser behind its skeletons.
export const revalidate = 300;

export default async function CustomStudioPage() {
  const notes = toOrgan(await getProducts());

  return (
    <main id="main">
      <CustomBlend notes={notes} />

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
