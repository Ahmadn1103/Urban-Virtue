import assert from "node:assert/strict";
import { test } from "node:test";
import { byTime, fromItems, parseDetails, parseWhen, withHouse } from "@/lib/happenings";
import { COLLABS } from "@/content/culture";
import { fromCatalog } from "@/lib/products";
import type { CatalogObject } from "@/lib/square";

const PHOTO = "https://items-images-production.s3.us-west-2.amazonaws.com/files/abc/original.jpeg";
const cat = (id: string, name: string): CatalogObject => ({ type: "CATEGORY", id, category_data: { name, category_type: "REGULAR_CATEGORY" } });

type Data = NonNullable<CatalogObject["item_data"]>;
const item = (id: string, name: string, cats: string[], data: Partial<Data> = {}): CatalogObject => ({
  type: "ITEM",
  id,
  present_at_all_locations: true,
  item_data: {
    name,
    categories: cats.map((c) => ({ id: c })),
    variations: [
      {
        type: "ITEM_VARIATION",
        id: id + "_V",
        present_at_all_locations: true,
        item_variation_data: { name: "Regular", pricing_type: "FIXED_PRICING", price_money: { amount: 2500, currency: "USD" } },
      },
    ],
    ...data,
  },
});

const base = [cat("EV", "Events"), cat("CO", "Collaborations 🤝"), cat("WO", "Earthy & Woody"), { type: "IMAGE", id: "IMG", image_data: { url: PHOTO } }];

test("an item in Events or Collaborations becomes one, and never reaches the shop", () => {
  const all = [
    ...base,
    item("E1", "Spring pop-up", ["EV"], {
      description_html:
        "<p>The collection in person &amp; the perfumer on hand.</p><p>Date: March 14, 2027</p><p>Time: 6pm</p><p>Place: The Line Hotel<br>City: Washington, DC</p><p>Link: https://example.com/rsvp</p>",
      image_ids: ["IMG"],
    }),
    item("C1", "GLASS AND OUD", ["CO"], { description_html: "<p>With: Yvette Crocker</p><p>Date: Fall 2026</p><p>Black Oud in cut crystal.</p>" }),
    item("P1", "CEDARWOOD", ["WO"]),
  ];
  const [event, collab] = fromItems(all);
  assert.equal(event.kind, "Event");
  assert.equal(event.summary, "The collection in person & the perfumer on hand.");
  assert.equal(event.dateLabel, "March 14, 2027");
  assert.equal(event.startsAt, "2027-03-14T18:00:00-04:00");
  assert.equal(event.time, "6:00 PM ET");
  assert.equal(event.place, "The Line Hotel");
  assert.equal(event.city, "Washington, DC");
  assert.equal(event.href, "https://example.com/rsvp");
  assert.deepEqual(event.images, [{ src: PHOTO, alt: "" }]);
  assert.equal(collab.kind, "Collaboration");
  assert.equal(collab.title, "Glass and Oud");
  assert.equal(collab.partner, "Yvette Crocker");
  assert.equal(collab.summary, "Black Oud in cut crystal.");
  assert.deepEqual(fromCatalog(all, "LOC1").map((p) => p.name), ["Cedarwood"]);
});

test("a perfume that is also filed under a collaboration stays a perfume", () => {
  const all = [...base, item("P1", "BLACK OUD", ["WO", "CO"])];
  assert.deepEqual(fromItems(all), []);
  assert.equal(fromCatalog(all, "LOC1").length, 1);
});

test("an archived item is not shown, one hidden from Square's own store is", () => {
  assert.deepEqual(fromItems([...base, item("E1", "Gone", ["EV"], { is_archived: true })]), []);
  assert.equal(fromItems([...base, item("E1", "Here", ["EV"], { ecom_visibility: "HIDDEN" })]).length, 1);
});

test("an item with only a name and no price still shows", () => {
  const [e] = fromItems([...base, item("E1", "Market day", ["EV"], { variations: undefined })]);
  assert.deepEqual([e.title, e.summary, e.dateLabel, e.images.length, e.href], ["Market day", "", "", 0, null]);
});

test("details are read even when Square runs the lines together", () => {
  const d = parseDetails("An evening with the house. Date: 3/14/2027 Time: 6:00 PM Where: The Line Hotel");
  assert.deepEqual([d.summary, d.date, d.time, d.place], ["An evening with the house.", "3/14/2027", "6:00 PM", "The Line Hotel"]);
});

test("dates are understood the ways people write them", () => {
  const label = (s: string) => parseWhen(s).dateLabel;
  assert.equal(label("March 14 2027"), "March 14, 2027");
  assert.equal(label("Saturday, Mar 14th, 2027"), "March 14, 2027");
  assert.equal(label("3/14/27"), "March 14, 2027");
  assert.equal(label("2027-03-14"), "March 14, 2027");
  assert.equal(label("March 14-16, 2027"), "March 14 to 16, 2027");
  assert.equal(label("Sept 2027"), "September 2027");
  assert.equal(label("spring 2027"), "Spring 2027");
  assert.equal(label("2027"), "2027");
  assert.equal(label("to be announced"), "");
  assert.equal(label("February 31, 2027"), "");
});

test("daylight saving is kept for the day itself", () => {
  assert.equal(parseWhen("January 9, 2027", "12:30 PM").startsAt, "2027-01-09T12:30:00-05:00");
  assert.equal(parseWhen("July 9, 2027", "12 am").startsAt, "2027-07-09T00:00:00-04:00");
});

test("what is over moves to the past the day after, soonest first ahead and latest first behind", () => {
  const all = fromItems([
    ...base,
    item("A", "Later", ["EV"], { description: "Date: May 2, 2027" }),
    item("B", "Sooner", ["EV"], { description: "Date: April 2, 2027" }),
    item("C", "Today", ["EV"], { description: "Date: March 14, 2027 Time: 10 AM" }),
    item("D", "Old", ["CO"], { description: "Date: 2025" }),
    item("E", "Yesterday", ["EV"], { description: "Date: March 13, 2027" }),
    item("F", "No date event", ["EV"]),
    item("G", "No date collab", ["CO"]),
  ]);
  const { upcoming, past } = byTime(all, Date.parse("2027-03-14T21:00:00-04:00"));
  assert.deepEqual(upcoming.map((h) => h.title), ["Today", "Sooner", "Later", "No date event"]);
  assert.deepEqual(past.map((h) => h.title), ["Yesterday", "Old", "No date collab"]);
});

test("a collaboration written into the site gives way to the same one in Square", () => {
  const square = fromItems([...base, item("C1", "LASSO BY 7SPURS", ["CO"])]);
  const lasso = withHouse(square, COLLABS).filter((h) => /lasso/i.test(h.title));
  assert.deepEqual(lasso.map((h) => h.id), ["C1"]);
  assert.equal(withHouse(square, COLLABS).length, COLLABS.length);
  assert.deepEqual(withHouse([], COLLABS).map((h) => h.title), COLLABS.map((h) => h.title));
});
