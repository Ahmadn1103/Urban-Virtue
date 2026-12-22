/* Urban Virtue: the pictures on the Portfolio & Collaborations page. The
   collaborations above them are added by the house in Square: see lib/happenings.ts.

   The "Photograph" entries are real: each is the picture the house made for one of its own
   fragrances, and the one collaboration credit comes from that fragrance's own description.
   Captions say only what the picture shows. */

import type { Happening } from "@/lib/happenings";

// Collaborations sent to us directly, in the house's own words. New ones can go in Square instead.
export const COLLABS: Happening[] = [
  {
    id: "al-faris",
    kind: "Collaboration",
    title: "Al Faris by Urban Virtue & SAFY Riding Company",
    summary:
      "A collaboration between Urban Virtue’s Hisham Elhag and SAFY Riding Company’s Mohamed El Mahdi, uniting the art of fragrance with the tradition of Sudanese horsemanship, culture, and manhood. Together, we aim to create a limited-edition fragrance, visual story, and experience that celebrates our lineage and inspires brotherhood.",
    // Some time in 2027: it moves to the past when that year ends
    startsAt: "2027-01-01T00:00:00-05:00",
    endsAt: "2027-12-31T23:59:59-05:00",
    precision: "period",
    dateLabel: "2027",
    time: "",
    place: "",
    city: "",
    partner: "",
    href: null,
    images: [
      {
        src: "/images/al-faris-conversation.webp",
        alt: "Two men in traditional dress talking on red wooden stools in a field at dusk, a saddled horse beside them",
      },
      { src: "/images/safy-riding-company.webp", alt: "SAFY Riding Company" },
      {
        src: "/images/al-faris-rider.webp",
        alt: "A man in white robes and turban on a bay horse, with the crew around him",
      },
      {
        src: "/images/al-faris-filming.webp",
        alt: "The two men and the horse being filmed at sunset",
      },
      {
        src: "/images/al-faris-horses.webp",
        alt: "Two horses in blankets behind a wooden fence at sunset",
      },
    ],
  },
  {
    id: "lasso-by-7spurs",
    kind: "Collaboration",
    title: "Lasso by 7Spurs",
    summary:
      "Urban Virtue partnered with Romóne Penny to create a distinct Wild West fragrance for the independent film 7Spurs. This collaboration highlighted the ingenuity and creativity of the entire team, tying in Art x Culture x Film x Music and Sports. With an honorable mention from NBA Legend Andre Ingram.",
    startsAt: null,
    endsAt: null,
    precision: "none",
    dateLabel: "",
    time: "",
    place: "",
    city: "",
    partner: "Romóne Penny",
    href: "https://www.7spursfilm.com/",
    images: [
      {
        src: "/images/lasso-7spurs-bottles.webp",
        alt: "Two bottles of Lasso, their gold caps wrapped in braided leather, with two riders at sunset on the 7Spurs label",
      },
      {
        src: "/images/lasso-7spurs-team.webp",
        alt: "Four people smiling behind the 7Spurs film poster, one of them holding up a bottle of Lasso",
      },
      {
        src: "/images/lasso-7spurs-first-bottle.webp",
        alt: "A bottle of Lasso beside an Urban Virtue card and a tag marked 1 of 7",
      },
    ],
  },
];

export type Work = {
  slug: string;
  title: string;
  kind: "Photograph" | "Collaboration";
  image: string;
  alt: string;
  caption: string;
  product?: string; // slug of the fragrance it was made for
  shape: "tall" | "wide" | "square"; // how it hangs on the wall
};

export const WORKS: Work[] = [
  {
    slug: "top-shotta",
    title: "Top Shotta",
    kind: "Photograph",
    image: "/images/03_top-shotta-by-urban-virtue.webp",
    alt: "A black and white street mural of three portraits on a warehouse wall",
    caption: "A mural wall, photographed for Top Shotta.",
    product: "top-shotta-by-urban-virtue",
    shape: "wide",
  },
  {
    slug: "sudanese-sandal",
    title: "Sudanese Sandal",
    kind: "Photograph",
    image: "/images/05_sudanese-sandal-by-urban-virtue.webp",
    alt: "Close portrait of a woman's eye above a gold-beaded veil and bright woven cloth",
    caption: "Gold beadwork and woven cloth, photographed for Sudanese Sandal.",
    product: "sudanese-sandal-by-urban-virtue",
    shape: "tall",
  },
  {
    slug: "black-oud",
    title: "Black Oud",
    kind: "Collaboration",
    image: "/images/10_black-oud-by-urban-virtue.webp",
    alt: "A cut-crystal decanter of dark perfume beside a pair of crystal-studded glasses",
    caption: "Black Oud in cut crystal. Glasses by Yvette Crocker.",
    product: "black-oud-by-urban-virtue",
    shape: "square",
  },
  {
    slug: "jummah-musk",
    title: "Jummah Musk",
    kind: "Photograph",
    image: "/images/12_jummah-musk-by-urban-virtue.webp",
    alt: "A man in a white thobe and cap walking past a pale stone arcade",
    caption: "Friday dress, photographed for Jummah Musk.",
    product: "jummah-musk-by-urban-virtue",
    shape: "square",
  },
  {
    slug: "petal-mirage",
    title: "Petal Mirage",
    kind: "Photograph",
    image: "/images/25_petal-mirage-by-urban-virtue.webp",
    alt: "A figure in white walking toward a low sun across open scrubland",
    caption: "Walking into the sun, photographed for Petal Mirage.",
    product: "petal-mirage-by-urban-virtue",
    shape: "wide",
  },
  {
    slug: "prophetic-musk",
    title: "Prophetic Musk",
    kind: "Photograph",
    image: "/images/15_prophetic-musk.webp",
    alt: "A mosque with tall lit minarets at night, with people gathered in the square below",
    caption: "Minarets at night, photographed for Prophetic Musk.",
    product: "prophetic-musk-by-urban-virtue",
    shape: "tall",
  },
  {
    slug: "lavender-leather",
    title: "Lavender Leather",
    kind: "Photograph",
    image: "/images/04_lavender-leather-by-urban-virtue.webp",
    alt: "A perfume bottle standing in a gap in an old red brick wall",
    caption: "Old brick, photographed for Lavender Leather.",
    product: "lavender-leather-by-urban-virtue",
    shape: "square",
  },
  {
    slug: "va-tobacco-co",
    title: "VA Tobacco Co.",
    kind: "Photograph",
    image: "/images/17_va-tobacco-co-by-urban-virtue.webp",
    alt: "A figure in deep blue light wearing a cap with the letters VA",
    caption: "Blue light and a Virginia cap, photographed for VA Tobacco Co.",
    product: "va-tobacco-co-by-urban-virtue",
    shape: "square",
  },
];
