"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PendingBar from "@/components/PendingBar";
import ProductCard from "@/components/shop/ProductCard";
import PageHead from "@/components/site/PageHead";
import Picture from "@/components/site/Picture";
import BagFlacon from "./BagFlacon";
import type { Bag, BagLine, BlendLine } from "@/lib/bag";
import { MAX_QTY, partsLabel } from "@/lib/catalog";
import { shippingFor } from "@/lib/checkout";
import { site } from "@/content/site";
import { lookKey, lookOfLine, renderStills } from "@/lib/flaconStills";
import type { CardProduct } from "@/lib/products";
import type { CheckoutMode } from "@/lib/square";
import { money } from "@/lib/variants";

const isBlend = (l: BagLine): l is BlendLine => l.kind === "blend";

// A change the shopper made that the server hasn't confirmed yet
type Op = { id: string; qty: number } | { id: string; remove: true };

const cents = (dollars: number) => Math.round(dollars * 100);

// The bag as it will look once the server applies `op`: same arithmetic as lib/bag-core.ts toBag,
// so the numbers don't jump when the real answer arrives.
function applyOp(bag: Bag, op: Op): Bag {
  const items = bag.items.flatMap((l): BagLine[] => {
    if (l.id !== op.id) return [l];
    if ("remove" in op) return [];
    const lineTotal = (cents(l.unitPrice) * op.qty) / 100;
    return [{ ...l, qty: op.qty, lineTotal, lineTotalLabel: money(lineTotal) }];
  });
  const subtotal = items.reduce((sum, l) => sum + cents(l.lineTotal), 0) / 100;
  return { items, count: items.reduce((sum, l) => sum + l.qty, 0), subtotal, subtotalLabel: money(subtotal) };
}

// The bag: every line with its quantity, then one button to pay. Payment happens on a page hosted
// by Square, which also collects the shopper's contact and shipping details, so there is no
// checkout form of our own to fill in.
type Props = { initialBag: Bag; mode: CheckoutMode; picks: CardProduct[] };

export default function BagView({ initialBag, mode, picks }: Props) {
  const [bag, setBag] = useState(initialBag);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [stills, setStills] = useState<Record<string, string>>({});
  const [stillsFailed, setStillsFailed] = useState(false);

  // Quantity and remove are optimistic: the page changes at once and the request follows. What is
  // shown is always the server's last answer with the unconfirmed changes laid over it, so a
  // failed change simply drops out (rolls back) without undoing the others. Requests go one at a
  // time because the bag lives in a cookie: two in flight would each start from the same old
  // cookie and the later answer would overwrite the earlier change.
  const confirmed = useRef(initialBag);
  const pending = useRef<Op[]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());

  // Keep every header badge (the shared store in BagBadge) on the bag's real count
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("uv:bag-count", { detail: bag.count }));
  }, [bag.count]);

  // Flacon pictures come from the session cache when the studio drew them, else render once here
  const blends = bag.items.filter(isBlend);
  const lookKeys = blends.map((l) => lookKey(lookOfLine(l))).join(",");
  useEffect(() => {
    if (!blends.length) return;
    let live = true;
    renderStills(blends.map(lookOfLine), (key, url) => {
      if (live) setStills((s) => (s[key] === url ? s : { ...s, [key]: url }));
    }).catch(() => {
      if (live) setStillsFailed(true);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the set of flacons changes
  }, [lookKeys]);

  const unreachable = "We couldn't reach the server. Check your connection and try again.";

  // The bag on screen, kept here too so quick repeated presses each build on the last one
  const shown = useRef(initialBag);
  const show = () => {
    shown.current = pending.current.reduce(applyOp, confirmed.current);
    setBag(shown.current);
  };

  function bump(id: string, by: number) {
    const line = shown.current.items.find((l) => l.id === id);
    if (!line) return;
    const qty = Math.min(MAX_QTY, Math.max(1, line.qty + by));
    if (qty !== line.qty) change({ id, qty });
  }

  function change(op: Op) {
    if (!shown.current.items.some((l) => l.id === op.id)) return; // already removed (double press)
    setError("");
    pending.current = [...pending.current, op];
    show();
    queue.current = queue.current.then(() => sync(op));
  }

  async function sync(op: Op) {
    const init: RequestInit =
      "remove" in op ? { method: "DELETE" } : { method: "PATCH", body: JSON.stringify({ qty: op.qty }) };
    try {
      const res = await fetch(`/api/bag/${op.id}`, { ...init, headers: { "Content-Type": "application/json" } });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        // Stale tab: the line was removed elsewhere, so resync with the server
        const fresh = await fetch("/api/bag").catch(() => null);
        if (fresh?.ok) confirmed.current = await fresh.json();
      }
      if (!res.ok) throw new Error(data.error || "We couldn't update your bag. Please try again.");
      confirmed.current = data;
    } catch (err) {
      setError(err instanceof TypeError ? unreachable : (err as Error).message);
    } finally {
      pending.current = pending.current.filter((p) => p !== op);
      show();
    }
  }

  async function checkout() {
    setPaying(true);
    setError("");
    try {
      // Let any quantity change still on its way land first, so Square is given the bag on screen
      await queue.current;
      const res = await fetch("/api/checkout", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "We couldn't start checkout. Please try again.");
      // Square's payment page, or our own confirmation page in test mode
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof TypeError ? unreachable : (err as Error).message);
      setPaying(false);
    }
  }

  if (!bag.items.length) {
    return (
      <main id="main" className="bag-page">
        <PageHead title="Your bag">
          <p className="lede">It is empty. Start with the collection, or compose a blend of your own in the studio.</p>
          <div className="bag-empty-actions">
            <Link className="btn btn-primary" href="/shop">
              <PendingBar />
              Shop the collection
            </Link>
            <Link className="btn" href="/custom-studio">
              <PendingBar />
              Compose your own
            </Link>
          </div>
        </PageHead>

        {picks.length > 0 && (
          <section className="wrap" aria-labelledby="picks-title">
            <div className="section-head">
              <h2 id="picks-title" className="display-l">
                The perfumer&rsquo;s choice
              </h2>
            </div>
            <ul className="product-grid product-grid-4">
              {picks.map((p) => (
                <li key={p.slug}>
                  <ProductCard product={p} eager sizes="(max-width: 640px) 50vw, (max-width: 1100px) 25vw, 300px" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    );
  }

  const shipping = shippingFor(bag.subtotal);

  return (
    <main id="main" className="bag-page">
      <PageHead title="Your bag">
        <p className="lede num">
          {bag.count} {bag.count === 1 ? "bottle" : "bottles"}, {bag.subtotalLabel} before shipping and tax.
        </p>
      </PageHead>

      <div className="wrap bag-layout">
        <ul className="bag-lines">
          {bag.items.map((line) => {
            return (
              <li key={line.id} className="bag-line">
                <div className="bag-thumb">
                  {isBlend(line) ? (
                    <BagFlacon line={line} src={stills[lookKey(lookOfLine(line))]} failed={stillsFailed} />
                  ) : (
                    <Link href={`/shop/${line.slug}`} aria-label={line.name}>
                      <Picture src={line.image} alt="" fill sizes="120px" />
                    </Link>
                  )}
                </div>

                <div className="bag-what">
                  <h2>
                    {isBlend(line) ? line.name : <Link href={`/shop/${line.slug}`}>{line.name}</Link>}
                  </h2>
                  <p className="meta">
                    {isBlend(line) ? `Custom blend, formula No. ${line.formulaNo}, ${line.detail}` : line.detail}
                  </p>
                  {isBlend(line) && (
                    <p className="bag-recipe">
                      {line.notes.map((n) => (
                        <i key={n.id} style={{ background: n.color }} aria-hidden="true" />
                      ))}
                      {partsLabel(line.notes, line.parts)}
                    </p>
                  )}
                  <p className="meta num">{line.unitPriceLabel} each</p>
                </div>

                <div className="bag-controls">
                  <div className="qty" role="group" aria-label={`Quantity of ${line.name}`}>
                    <button
                      type="button"
                      aria-label="One fewer"
                      disabled={paying || line.qty <= 1}
                      onClick={() => bump(line.id, -1)}
                    >
                      &minus;
                    </button>
                    <output className="num">{line.qty}</output>
                    <button
                      type="button"
                      aria-label="One more"
                      disabled={paying || line.qty >= MAX_QTY}
                      onClick={() => bump(line.id, 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="bag-remove"
                    disabled={paying}
                    onClick={() => change({ id: line.id, remove: true })}
                  >
                    Remove<span className="sr-only"> {line.name}</span>
                  </button>
                </div>

                <p className="bag-total num">{line.lineTotalLabel}</p>
              </li>
            );
          })}
        </ul>

        <aside className="bag-summary gold" aria-labelledby="summary-title">
          <h2 id="summary-title" className="display-l">
            Summary
          </h2>
          <dl>
            <div>
              <dt>
                Subtotal, {bag.count} {bag.count === 1 ? "bottle" : "bottles"}
              </dt>
              <dd className="num">{bag.subtotalLabel}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd className="num">{shipping ? money(shipping) : "Free"}</dd>
            </div>
            <div>
              <dt>Sales tax</dt>
              <dd>Added at payment</dd>
            </div>
          </dl>
          {shipping > 0 && (
            <p className="bag-secure">Free shipping on orders of {money(site.shipping.freeOver)} or more.</p>
          )}

          <button className="btn btn-primary btn-wide" type="button" disabled={paying} onClick={checkout}>
            {paying ? "Opening payment\u2026" : "Checkout"}
          </button>

          {error && (
            <p className="bag-error" role="alert">
              {error}
            </p>
          )}

          <p className="bag-secure">You pay on a secure page run by Square, which also takes your delivery address.</p>
          {mode !== "live" && (
            <p className="bag-mode">
              {mode === "test"
                ? "Test mode: no payment will be taken and no order placed."
                : "Square sandbox: payments are simulated."}
            </p>
          )}

          <Link className="text-link" href="/shop">
            <PendingBar />
            Keep shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}
