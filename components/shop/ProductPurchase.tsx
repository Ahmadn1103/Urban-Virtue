"use client";

import { useState } from "react";
import Link from "next/link";
import { MAX_QTY } from "@/lib/catalog";
import { money, type Variant } from "@/lib/variants";

type Props = { slug: string; name: string; variants: Variant[]; soldOut: boolean };

type Status = { kind: "idle" } | { kind: "adding" } | { kind: "added"; text: string } | { kind: "error"; text: string };

// Size, quantity and Add to bag. The smallest size is chosen to begin with, so buying takes one
// press. The server works out the price again from the catalogue; nothing here is trusted.
export default function ProductPurchase({ slug, name, variants, soldOut }: Props) {
  const [variantId, setVariantId] = useState(variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  if (!variant) return null;
  const total = money((Math.round(variant.price * 100) * qty) / 100);

  // The button turns to "Adding…" on the press itself; the bag (and the header count) change only
  // once the server has accepted the line, since it re-prices and may refuse (sold out, bag full).
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (status.kind === "adding") return;
    setStatus({ kind: "adding" });
    try {
      const res = await fetch("/api/bag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "product", slug, variant: variant.id, qty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't add this to your bag. Please try again.");
      window.dispatchEvent(new CustomEvent("uv:bag-count", { detail: data.count }));
      setStatus({ kind: "added", text: `${qty} × ${name}, ${variant.volume}, added to your bag.` });
    } catch (err) {
      setStatus({
        kind: "error",
        text:
          err instanceof TypeError
            ? "We couldn't reach the server. Check your connection and try again."
            : (err as Error).message,
      });
    }
  }

  return (
    <form className="pd-buy" onSubmit={add}>
      <fieldset className="pd-sizes" disabled={soldOut}>
        <legend>Size</legend>
        {variants.map((v) => (
          <label key={v.id} className="pd-size">
            <input
              type="radio"
              name="size"
              value={v.id}
              checked={v.id === variant.id}
              onChange={() => {
                setVariantId(v.id);
                setStatus({ kind: "idle" });
              }}
            />
            <span className="pd-size-name">{v.label}</span>
            <span className="pd-size-price num">{v.priceLabel}</span>
          </label>
        ))}
      </fieldset>

      <div className="pd-buy-row">
        <div className="qty" role="group" aria-label="Quantity">
          <button type="button" aria-label="One fewer" disabled={soldOut || qty <= 1} onClick={() => setQty(qty - 1)}>
            &minus;
          </button>
          <output className="num" aria-live="polite">
            {qty}
          </output>
          <button
            type="button"
            aria-label="One more"
            disabled={soldOut || qty >= MAX_QTY}
            onClick={() => setQty(qty + 1)}
          >
            +
          </button>
        </div>
        <button
          className="btn btn-primary pd-add"
          type="submit"
          disabled={soldOut || status.kind === "adding"}
          aria-busy={status.kind === "adding"}
        >
          {soldOut ? "Sold out" : status.kind === "adding" ? "Adding\u2026" : `Add to bag, ${total}`}
        </button>
      </div>

      <p className="pd-buy-note" role={status.kind === "error" ? "alert" : "status"} data-state={status.kind}>
        {soldOut && "This fragrance is sold out at the moment."}
        {status.kind === "error" && status.text}
        {status.kind === "added" && (
          <>
            {status.text}{" "}
            <Link className="text-link" href="/bag">
              View your bag
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
