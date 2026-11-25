/* Urban Virtue: fragrance drops and the letters archive.
   Add a drop here and the countdown appears on the home page, the Drops page and in the notice
   above the header; fourteen days after its release it retires itself to "past drops".

   TO REPLACE: the house has not sent its release calendar or past newsletters yet, so the entries
   below are samples (each shows a "Sample" tag on the site). Delete them as real ones go in. */

import type { Drop } from "@/lib/drops";

export const DROPS: Drop[] = [
  {
    slug: "winter-release",
    name: "The winter release",
    // Date and time with the Washington, DC offset (-05:00 in winter, -04:00 in summer)
    releaseAt: "2026-12-19T12:00:00-05:00",
    summary: "A limited fragrance for the cold months, in the house's new bottles. Name, notes and price to come.",
    image: "/images/16_oud-for-greatness-by-initio.jpeg",
    imageAlt: "A cut-crystal decanter of golden perfume oil beside a small roll-on bottle",
    shopHref: "/shop",
    sample: true,
  },
];

// A newsletter the house has sent, kept on the site so it can be read and shared
export type Letter = {
  slug: string;
  title: string;
  sentOn: string; // "2026-11-01"
  summary: string;
  href?: string; // the web version of the email, once the house has one
  sample?: boolean;
};

export const LETTERS: Letter[] = [
  {
    slug: "fall-collection",
    title: "The Fall Collection is here",
    sentOn: "2026-10-01",
    summary: "Eight fragrances for the season, from Ahoud (Bedazzled) to Sudanese Sandal.",
    sample: true,
  },
  {
    slug: "custom-perfume-oil-making",
    title: "Make your own perfume oil with us",
    sentOn: "2026-08-15",
    summary: "Thirty minutes at the bench with the perfumer, and a blend that is only yours.",
    sample: true,
  },
];
