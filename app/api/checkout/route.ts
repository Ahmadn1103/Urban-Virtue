import { cookies } from "next/headers";
import { getBag } from "@/lib/bag";
import { ORDER_COOKIE, SquareError, createPaymentLink } from "@/lib/square";

// POST /api/checkout: turns the bag into a Square-hosted payment page and says where to send the
// shopper. In test mode (no Square keys) it points straight at the confirmation page instead.
export async function POST(request: Request) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;

  try {
    const bag = await getBag();
    if (!bag.items.length) {
      return Response.json({ error: "Your bag is empty." }, { status: 400 });
    }
    const link = await createPaymentLink(bag, origin + "/checkout/confirmation");
    if (!link) return Response.json({ mode: "test", url: "/checkout/confirmation?test=1" });
    if (link.orderId) {
      (await cookies()).set(ORDER_COOKIE, link.orderId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 2,
      });
    }
    return Response.json({ mode: link.mode, url: link.url });
  } catch (err) {
    // Covers error replies and no reply at all (network failure, 8 s timeout): see lib/square.ts
    if (err instanceof SquareError) {
      console.error("[checkout]", err.message, err.cause ?? "");
      return Response.json(
        { error: "We couldn't open the payment page. Nothing was charged. Please try again in a moment." },
        { status: 502 },
      );
    }
    throw err;
  }
}
