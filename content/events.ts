/* Urban Virtue: events and activations.
   Upcoming dates show on the home page and the Events page; once a date passes, the event moves
   itself to "Past events".

   TO REPLACE: the house has not sent its events yet, so the dated entries below are samples
   (each shows a "Sample" tag on the site). The standing offer at the bottom is real. */

export type HouseEvent = {
  slug: string;
  title: string;
  kind: "Pop-up" | "Activation" | "Workshop" | "Collaboration";
  startsAt: string; // ISO date and time with the Washington, DC offset
  venue: string;
  city: string;
  summary: string;
  href?: string; // tickets, RSVP or more information
  image?: string; // shown for past events
  sample?: boolean;
};

export const EVENTS: HouseEvent[] = [
  {
    slug: "winter-pop-up",
    title: "Winter pop-up",
    kind: "Pop-up",
    startsAt: "2026-12-12T12:00:00-05:00",
    venue: "Venue to be announced",
    city: "Washington, DC",
    summary: "The collection in person, with the perfumer on hand to help you find your scent.",
    sample: true,
  },
  {
    slug: "release-evening",
    title: "An evening for the winter release",
    kind: "Activation",
    startsAt: "2026-12-19T18:00:00-05:00",
    venue: "Venue to be announced",
    city: "Washington, DC",
    summary: "First wear of the new fragrance, among friends of the house.",
    sample: true,
  },
  {
    slug: "fall-collection-launch",
    title: "Fall Collection launch",
    kind: "Activation",
    startsAt: "2026-10-03T17:00:00-04:00",
    venue: "Washington, DC",
    city: "Washington, DC",
    summary: "The eight fragrances of the Fall Collection, shown together for the first time.",
    image: "/images/04_lavender-leather-by-urban-virtue.jpeg",
    sample: true,
  },
  {
    slug: "summer-market",
    title: "Summer market",
    kind: "Pop-up",
    startsAt: "2026-07-18T11:00:00-04:00",
    venue: "Washington, DC",
    city: "Washington, DC",
    summary: "A day of perfume oils and conversation at a neighbourhood market.",
    image: "/images/27_vetiver-tonic-by-urban-virtue.jpeg",
    sample: true,
  },
];

// Real, and always available: the house's bookable session (the link is in content/site.ts)
export const STANDING = {
  title: "Custom perfume oil making",
  detail: "By appointment, Washington, DC. About thirty minutes.",
  summary: "Sit with the perfumer and compose a perfume oil of your own.",
};
