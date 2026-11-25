/* Urban Virtue: newsletter and drop-alert sign-ups. Pure validation; lib/square.ts stores them. */

export type Signup = {
  email: string;
  source: "newsletter" | "drop";
  drop: string | null; // which drop the alert is for
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseSignup(body: unknown): { signup: Signup } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Enter your email address." };
  const b = body as Record<string, unknown>;

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!email) return { error: "Enter your email address." };
  if (email.length > 254 || !EMAIL.test(email)) {
    return { error: "That doesn't look like an email address. Check it and try again." };
  }

  const source = b.source === "drop" ? "drop" : "newsletter";
  const drop = source === "drop" && typeof b.drop === "string" && /^[a-z0-9-]{1,60}$/.test(b.drop) ? b.drop : null;
  return { signup: { email, source, drop } };
}
