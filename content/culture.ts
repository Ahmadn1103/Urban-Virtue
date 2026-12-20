/* Urban Virtue: the portfolio shown on the Art & culture page.

   The "Photograph" entries are real: each is the picture the house made for one of its own
   fragrances, and the one collaboration credit comes from that fragrance's own description.
   Captions say only what the picture shows.

   TO REPLACE: the house has not sent its projects, collaborations and activations yet, so the
   two entries at the end are samples (each shows a "Sample" tag on the site). */

export type Work = {
  slug: string;
  title: string;
  kind: "Photograph" | "Collaboration" | "Activation" | "Project";
  image: string;
  alt: string;
  caption: string;
  product?: string; // slug of the fragrance it was made for
  shape: "tall" | "wide" | "square"; // how it hangs on the wall
  sample?: boolean;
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
  {
    slug: "sample-collaboration",
    title: "A collaboration with a local artist",
    kind: "Collaboration",
    image: "/images/06_pspice-by-urban-virtue.webp",
    alt: "A hand holding a perfume bottle in front of a painted magenta wall",
    caption: "Who it was with, what was made, and when.",
    shape: "square",
    sample: true,
  },
  {
    slug: "sample-activation",
    title: "A pop-up or activation",
    kind: "Activation",
    image: "/images/07_one-and-only-by-gissah.webp",
    alt: "A hand holding a perfume bottle on a city avenue",
    caption: "Where it was held, who came, and what people took home.",
    shape: "square",
    sample: true,
  },
];
