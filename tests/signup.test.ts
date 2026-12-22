import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSignup } from "@/lib/signup";

test("a newsletter sign-up needs only an email address", () => {
  assert.deepEqual(parseSignup({ email: "amira@example.com" }), {
    signup: { email: "amira@example.com", source: "newsletter", drop: null },
  });
});

test("the email is trimmed and lower-cased", () => {
  const parsed = parseSignup({ email: "  Amira@Example.COM " });
  assert.ok("signup" in parsed);
  assert.equal(parsed.signup.email, "amira@example.com");
});

test("a drop alert remembers which drop it is for", () => {
  assert.deepEqual(parseSignup({ email: "a@b.co", source: "drop", drop: "winter-release" }), {
    signup: { email: "a@b.co", source: "drop", drop: "winter-release" },
  });
});

test("something that is not an email address is turned away with a reason", () => {
  for (const email of ["", "amira", "amira@", "@example.com", "a b@example.com", "amira@example"]) {
    const parsed = parseSignup({ email });
    assert.ok("error" in parsed, `expected "${email}" to be rejected`);
  }
});

test("an unknown source falls back to the newsletter", () => {
  const parsed = parseSignup({ email: "a@b.co", source: "spam-list", drop: "<script>" });
  assert.deepEqual(parsed, { signup: { email: "a@b.co", source: "newsletter", drop: null } });
});

test("a body that is not an object is turned away", () => {
  assert.ok("error" in parseSignup(null));
  assert.ok("error" in parseSignup("amira@example.com"));
});
