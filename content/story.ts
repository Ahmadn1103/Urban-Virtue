/* Urban Virtue: the house's story, in its own words.
   Copied word for word from the About page of urbanvirtue.co (24 Nov 2026). The agreement has the
   client supplying the copy, so the sentences here are theirs, not ours: replace them when they
   send a new version. */

export const story = {
  opening: "Urban Virtue Perfumery crafts intentional fragrance rooted in heritage and personal identity.",

  about: [
    "Hand blended in Washington DC, our perfume oils honor traditional methods refined over twenty five years, creating scents that carry memory, depth, and quiet confidence.",
    "We believe fragrance should reflect who you are becoming — not who the world tells you to be. Every bottle is made in small batches, balancing history, art, and travel to support self expression with purpose.",
    "Urban Virtue is more than scent. It is a commitment to intentional living, refinement, and community.",
  ],

  belief: "We believe fragrance should reflect who you are becoming — not who the world tells you to be.",

  craft: "Every bottle is made in small batches, balancing history, art, and travel to support self expression with purpose.",

  mission: {
    title: "Our mission",
    body: "Our mission is to craft intentional perfume oils grounded in Sudanese and Islamic heritage, elevating personal identity while strengthening community. We invest in the empowerment of youth and direct a portion of our proceeds to humanitarian efforts in Sudan, Palestine, and the DMV. Through scent, culture, and collaboration, we create presence with purpose.",
  },

  why: {
    title: "Why choose Urban Virtue?",
    body: "Our expertise is not recent or borrowed. It comes from twenty five years of refining technique, sourcing with intention, and hand blending in small batches to preserve depth, balance, and integrity. We build identity through scent, giving each wearer a fragrance that resonates beyond the bottle and supports who they are becoming. Choosing Urban Virtue means choosing a perfumer with lineage, discipline, and authority, a house committed to craft, culture, and community rather than mass production or imitation.",
  },

  // Three things the copy above states outright, for the short version on the home page.
  // The titles are ours; each body is a phrase lifted from the paragraphs above.
  facts: [
    { title: "Hand blended in Washington, DC", body: "Every bottle is made in small batches." },
    { title: "Twenty five years", body: "Traditional methods refined over twenty five years." },
    { title: "Heritage", body: "Intentional perfume oils grounded in Sudanese and Islamic heritage." },
  ],

  giving:
    "We direct a portion of our proceeds to humanitarian efforts in Sudan, Palestine, and the DMV.",
} as const;
