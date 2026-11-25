/* Urban Virtue: turning a bag into a Square order.
   Pure: builds the request body for Square's "create payment link" call (lib/square.ts sends it).
   Prices come from the bag, which the server has already worked out from the catalogue. */

import type { Bag } from "./bag-core";
import { partsLabel } from "./catalog";

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export type OrderLine = {
  name: string;
  variation_name: string;
  quantity: string; // Square takes quantities as strings
  base_price_money: { amount: number; currency: "USD" };
  note?: string;
};

export function orderLines(bag: Bag): OrderLine[] {
  return bag.items.map((line) => {
    const base: OrderLine = {
      name: line.kind === "blend" ? "Custom blend: " + line.name : line.name,
      variation_name: line.detail,
      quantity: String(line.qty),
      base_price_money: { amount: toCents(line.unitPrice), currency: "USD" },
    };
    if (line.kind === "blend") {
      // Everything the perfumer needs to make it, since a custom blend isn't in Square's catalogue
      base.note =
        `Formula No. ${line.formulaNo}. ${partsLabel(line.notes, line.parts)}.` +
        (line.inscription ? ` Inscription: ${line.inscription}` : "");
    }
    return base;
  });
}

export type PaymentLinkRequest = {
  idempotency_key: string;
  order: { location_id: string; line_items: OrderLine[] };
  checkout_options: { redirect_url: string; ask_for_shipping_address: boolean };
};

export function paymentLinkRequest(input: {
  bag: Bag;
  locationId: string;
  redirectUrl: string;
  idempotencyKey: string;
}): PaymentLinkRequest {
  return {
    idempotency_key: input.idempotencyKey,
    order: { location_id: input.locationId, line_items: orderLines(input.bag) },
    checkout_options: { redirect_url: input.redirectUrl, ask_for_shipping_address: true },
  };
}
