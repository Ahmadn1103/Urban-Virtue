import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import ClearBag from "@/components/checkout/ClearBag";
import { site } from "@/content/site";
import { ORDER_COOKIE, orderPaid } from "@/lib/square";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false },
};

// Where Square sends the shopper after payment, and where checkout lands in test mode (?test=1).
// The page asks Square whether the order checkout last opened (kept in a cookie, or named in the
// address) has been paid, so it thanks no one who left the payment page without paying.
export default async function ConfirmationPage({ searchParams }: PageProps<"/checkout/confirmation">) {
  const q = await searchParams;
  const test = q.test === "1";
  const fromSquare = typeof q.orderId === "string" || typeof q.transactionId === "string";
  const orderId = (typeof q.orderId === "string" && q.orderId) || (await cookies()).get(ORDER_COOKIE)?.value;

  let paid = false;
  if (!test && orderId) {
    try {
      // null: no Square to ask, so trust the address Square sent the shopper back with
      paid = (await orderPaid(orderId)) ?? fromSquare;
      // Square can take a moment to record the payment against the order: ask once more
      if (!paid) {
        await new Promise((r) => setTimeout(r, 1500));
        paid = (await orderPaid(orderId)) ?? fromSquare;
      }
    } catch (err) {
      // Square didn't answer: thank a shopper Square sent back rather than tell them nothing was ordered
      console.error("[confirmation]", err instanceof Error ? err.message : err);
      paid = fromSquare;
    }
  }

  if (!test && !paid) {
    return (
      <main id="main" className="done-page gold">
        <div className="wrap done-in">
          <h1 className="display-xl">No order</h1>
          <p className="statement">
            This page appears after a payment. If you were charged and expected to see it, write to us.
          </p>
          <div className="done-actions">
            <Link className="btn btn-primary" href="/bag">
              <PendingBar />
              Go to your bag
            </Link>
            <a className="btn" href={"mailto:" + site.email}>
              {site.email}
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="done-page gold">
      <ClearBag />
      <div className="wrap done-in">
        {test ? (
          <>
            <h1 className="display-xl">Test order</h1>
            <p className="statement">
              Test mode: no payment was taken and no order was placed. Checkout goes live once the house&rsquo;s
              Square keys are added to the site.
            </p>
          </>
        ) : (
          <>
            <h1 className="display-xl">Thank you</h1>
            <p className="statement">
              Your order is in, and Square is emailing your receipt now. If anything about it needs changing, write
              to{" "}
              <a className="text-link" href={"mailto:" + site.email}>
                {site.email}
              </a>
              .
            </p>
          </>
        )}
        <div className="done-actions">
          <Link className="btn btn-primary" href="/shop">
            <PendingBar />
            Back to the collection
          </Link>
        </div>
      </div>
    </main>
  );
}
