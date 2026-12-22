/* Urban Virtue: the facts the whole site shares.
   Everything here was read from the house's own pages on 24 Nov 2026 (urbanvirtue.co and its
   Square booking page). Edit this file when a fact changes; nothing else needs touching. */

export const site = {
  name: "Urban Virtue",
  descriptor: "Perfumery",
  legalName: "Urban Virtue LLC",
  city: "Washington, DC",

  // The house's own lines, from its current home page
  motto: "Crafted for those becoming their true selves",
  promise: "Pure. Hand crafted. Rooted in heritage. Designed for your identity.",

  email: "hello@urbanvirtue.co",
  phone: "(571) 621-3916",
  phoneHref: "tel:+15716213916",

  // Shown on the current site under "Location & Hours". It reads as a mailing address, so the
  // site labels it "Mail". TO CONFIRM with the client: the address visitors should be given
  // (Yelp lists 4702 14th St NW) and the opening hours, which no public page states.
  mail: ["1763 Columbia Rd NW, Ste 175 #190552", "Washington, DC 20009"],

  social: [
    { label: "Instagram", handle: "@uvparfums", href: "https://www.instagram.com/uvparfums" },
    { label: "TikTok", handle: "@urbanvirtue", href: "https://www.tiktok.com/@urbanvirtue" },
  ],

  // The house's in-person "Custom Perfume Oil Making" sessions, booked through Square Appointments
  booking: "https://book.squareup.com/appointments/imaratj8bkmlpb/location/LF6KBXEHKBXR2/services",

  /* Sample content
     Drops and letters are waiting on material from the client.
     Until it arrives, entries marked `sample: true` in content/*.ts stand in so each layout can
     be reviewed, and every one of them carries a visible "Sample" tag.
     Set this to false to hide them all: the sections then show their empty states. */
  showSamples: false,

  /* Shipping on website orders, in dollars: a flat fee, waived when the bag's subtotal reaches
     freeOver, so one $100 custom blend ships free. Both amounts are the client's (22 Dec 2026).
     Sales tax is not set here: checkout applies whatever taxes are switched on in the house's
     Square account. */
  shipping: { fee: 9, freeOver: 100 },
} as const;

export type NavItem = { href: string; label: string };

// The header sets the first half to the left of the name and the second half to the right
export const NAV: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/custom-studio", label: "Custom blend" },
  { href: "/drops", label: "Drops" },
  { href: "/about", label: "About" },
  { href: "/culture", label: "Portfolio" },
  { href: "/events", label: "Events" },
];

// Drops entries flagged as samples unless the switch above is off
export function visible<T extends { sample?: boolean }>(items: T[]): T[] {
  return site.showSamples ? items : items.filter((i) => !i.sample);
}

// The four fragrances the house itself features as "Perfumers Choice": shown on the home page,
// and offered again wherever a visitor has nothing in front of them (an empty bag). Each is a
// fragrance's address on the site, /shop/<this>, which is made from its name in Square
// ("Top Shotta By Urban Virtue" is "top-shotta-by-urban-virtue"). Any that are not in the catalogue
// or sold out are skipped, and the first fragrances in stock fill the remaining places.
export const PERFUMERS_CHOICE: string[] = [
  "top-shotta-by-urban-virtue",
  "amberwood-musk-by-urban-virtue",
  "ahoud-bedazzled-by-urban-virtue",
  "petal-mirage-by-urban-virtue",
];

export function perfumersChoice<T extends { slug: string; soldOut: boolean }>(products: T[], count = 4): T[] {
  // A chosen fragrance that has sold out in Square is passed over until it is back
  const chosen = PERFUMERS_CHOICE.map((slug) => products.find((p) => p.slug === slug)).filter(
    (p): p is T => p !== undefined && !p.soldOut,
  );
  const rest = products.filter((p) => !p.soldOut && !chosen.includes(p));
  return [...chosen, ...rest].slice(0, count);
}
