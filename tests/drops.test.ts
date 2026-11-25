import assert from "node:assert/strict";
import { test } from "node:test";
import { countdownParts, dropPhase, pickDrop, type Drop } from "@/lib/drops";

const at = (iso: string) => Date.parse(iso);
const drop = (slug: string, releaseAt: string): Drop => ({ slug, name: slug, releaseAt, summary: "" });

test("countdownParts splits the time left into days, hours, minutes and seconds", () => {
  const parts = countdownParts(at("2026-12-19T17:00:00Z"), at("2026-12-11T04:55:28Z"));
  assert.deepEqual(parts, { days: 8, hours: 12, minutes: 4, seconds: 32, done: false });
});

test("countdownParts stops at zero once the moment has passed", () => {
  const parts = countdownParts(at("2026-12-19T17:00:00Z"), at("2026-12-20T00:00:00Z"));
  assert.deepEqual(parts, { days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
});

test("a drop is upcoming until its release time", () => {
  assert.equal(dropPhase(drop("a", "2026-12-19T17:00:00Z"), at("2026-12-19T16:59:59Z")), "upcoming");
});

test("a drop is live for fourteen days from its release", () => {
  const d = drop("a", "2026-12-19T17:00:00Z");
  assert.equal(dropPhase(d, at("2026-12-19T17:00:00Z")), "live");
  assert.equal(dropPhase(d, at("2027-01-02T16:59:59Z")), "live");
});

test("a drop is past once its fourteen live days are over", () => {
  assert.equal(dropPhase(drop("a", "2026-12-19T17:00:00Z"), at("2027-01-02T17:00:00Z")), "past");
});

test("pickDrop chooses the soonest upcoming drop", () => {
  const drops = [drop("later", "2027-03-01T17:00:00Z"), drop("sooner", "2026-12-19T17:00:00Z")];
  assert.equal(pickDrop(drops, at("2026-11-24T00:00:00Z"))?.slug, "sooner");
});

test("pickDrop prefers a drop that is live over one that is still to come", () => {
  const drops = [drop("live", "2026-12-19T17:00:00Z"), drop("next", "2027-03-01T17:00:00Z")];
  assert.equal(pickDrop(drops, at("2026-12-21T00:00:00Z"))?.slug, "live");
});

test("pickDrop returns null when every drop is past", () => {
  assert.equal(pickDrop([drop("old", "2026-01-01T17:00:00Z")], at("2026-11-24T00:00:00Z")), null);
});
