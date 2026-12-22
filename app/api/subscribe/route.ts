import { parseSignup } from "@/lib/signup";
import { SquareError, saveSignup } from "@/lib/square";

// POST /api/subscribe { email, source?: "newsletter" | "drop", drop?: slug }
// Saves the address to the house's Square customer directory. In test mode nothing is saved and
// the response says so, so the form can tell the visitor the truth.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Enter your email address." }, { status: 400 });
  }

  const parsed = parseSignup(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  try {
    const saved = await saveSignup(parsed.signup);
    return Response.json({ ok: true, mode: saved ? "live" : "test" });
  } catch (err) {
    // Covers error replies and no reply at all (network failure, 8 s timeout): see lib/square.ts
    if (err instanceof SquareError) {
      console.error("[subscribe]", err.message, err.cause ?? "");
      return Response.json(
        { error: "We couldn't save your address just now. Please try again in a moment." },
        { status: 502 },
      );
    }
    throw err;
  }
}
