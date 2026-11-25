import assert from "node:assert/strict";
import { test } from "node:test";
import { dayParts, formatDay, formatDayYear, formatTime, isPast } from "@/lib/format";

// Dates are always shown in Washington, DC time, whatever the server's or the visitor's zone

test("formatDay gives the month and day in Washington, DC", () => {
  assert.equal(formatDay("2026-12-19T12:00:00-05:00"), "December 19");
});

test("formatDay does not slip a day for a late evening in Washington", () => {
  // 23:30 in DC on the 19th is already the 20th in UTC
  assert.equal(formatDay("2026-12-19T23:30:00-05:00"), "December 19");
});

test("formatDayYear adds the year", () => {
  assert.equal(formatDayYear("2026-10-03T17:00:00-04:00"), "October 3, 2026");
});

test("formatTime gives the hour and says it is Eastern time", () => {
  assert.equal(formatTime("2026-12-19T12:00:00-05:00"), "12:00 PM ET");
  assert.equal(formatTime("2026-12-19T18:30:00-05:00"), "6:30 PM ET");
});

test("dayParts splits a date for a calendar-style block", () => {
  assert.deepEqual(dayParts("2026-12-12T12:00:00-05:00"), { day: "12", month: "Dec", weekday: "Saturday" });
});

test("isPast compares a date with the moment given", () => {
  const now = Date.parse("2026-11-24T12:00:00-05:00");
  assert.equal(isPast("2026-10-03T17:00:00-04:00", now), true);
  assert.equal(isPast("2026-12-12T12:00:00-05:00", now), false);
});
