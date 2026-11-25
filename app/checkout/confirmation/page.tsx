import type { Metadata } from "next";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import ClearBag from "@/components/checkout/ClearBag";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false },
};

// Where Square sends the shopper after payment (it adds the order's id to the address), and where
// checkout lands in test mode (?test=1). Arriving with neither means no order was just placed.
export default async function ConfirmationPage({ searchParams }: PageProps<"/checkout/confirmation">) {
  const q = await searchParams;
  const test = q.test === "1";
  const paid = typeof q.orderId === "string" || typeof q.transactionId === "string";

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
