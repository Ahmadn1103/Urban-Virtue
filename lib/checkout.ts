/* Urban Virtue: turning a bag into a Square order.
   Pure: builds the request body for Square's "create payment link" call (lib/square.ts sends it).
   A fragrance is sent as its Square variation, so Square names and prices it from the same
   catalogue the shop shows and counts it against the house's stock. A custom blend is not in the
   catalogue, so it goes as an ad hoc line priced from the bag, with its recipe in the note. */

import type { Bag } from "./bag-core";
import { partsLabel } from "./catalog";

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export type CatalogLine = {
  catalog_object_id: string;
  quantity: string; // Square takes quantities as strings
};

export type AdHocLine = {
  name: string;
  variation_name: string;
  quantity: string;
  base_price_money: { amount: number; currency: "USD" };
  note: string;
};

export type OrderLine = CatalogLine | AdHocLine;

export function orderLines(bag: Bag): OrderLine[] {
  return bag.items.map((line): OrderLine => {
    if (line.kind === "product") {
      return { catalog_object_id: line.variationId, quantity: String(line.qty) };
    }
    return {
      name: "Custom blend: " + line.name,
      variation_name: line.detail,
      quantity: String(line.qty),
      base_price_money: { amount: toCents(line.unitPrice), currency: "USD" },
      // Everything the perfumer needs to make it
      note:
        `Formula No. ${line.formulaNo}. ${partsLabel(line.notes, line.parts)}.` +
        (line.inscription ? ` Inscription: ${line.inscription}` : ""),
    };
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
