/* Urban Virtue: turning a bag into a Square order.
   Pure: builds the request body for Square's "create payment link" call (lib/square.ts sends it).
   A fragrance is sent as its Square variation, so Square names and prices it from the same
   catalogue the shop shows and counts it against the house's stock. A custom blend is not in the
   catalogue, so it goes as an ad hoc line priced from the bag, with its recipe in the note. */

import { site } from "@/content/site";
import type { Bag } from "./bag-core";
import { partsLabel } from "./catalog";

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

// What shipping costs for a bag with this subtotal, in dollars (content/site.ts sets the rule)
export function shippingFor(subtotal: number, rule: { fee: number; freeOver: number } = site.shipping): number {
  if (subtotal <= 0) return 0;
  return toCents(subtotal) >= toCents(rule.freeOver) ? 0 : rule.fee;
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
        `Formula No. ${line.formulaNo}. ${partsLabel(line.notes, line.parts).replace(/\.$/, "")}.` +
        (line.inscription ? ` Inscription: ${line.inscription}` : ""),
    };
  });
}

// A tax from the house's Square catalogue, applied to the whole order. Square works out the amount.
export type OrderTax = { uid: string; catalog_object_id: string; scope: "ORDER" };

export type PaymentLinkRequest = {
  idempotency_key: string;
  order: { location_id: string; line_items: OrderLine[]; taxes?: OrderTax[] };
  checkout_options: {
    redirect_url: string;
    ask_for_shipping_address: boolean;
    shipping_fee?: { name: string; charge: { amount: number; currency: "USD" } };
  };
};

export function paymentLinkRequest(input: {
  bag: Bag;
  locationId: string;
  redirectUrl: string;
  idempotencyKey: string;
  taxIds?: string[];
  shipping?: number; // dollars; 0 or absent means none
}): PaymentLinkRequest {
  const taxes = (input.taxIds ?? []).map((id, i): OrderTax => ({
    uid: "tax-" + (i + 1),
    catalog_object_id: id,
    scope: "ORDER",
  }));
  const body: PaymentLinkRequest = {
    idempotency_key: input.idempotencyKey,
    order: { location_id: input.locationId, line_items: orderLines(input.bag) },
    checkout_options: { redirect_url: input.redirectUrl, ask_for_shipping_address: true },
  };
  if (taxes.length) body.order.taxes = taxes;
  if (input.shipping && input.shipping > 0) {
    body.checkout_options.shipping_fee = {
      name: "Shipping",
      charge: { amount: toCents(input.shipping), currency: "USD" },
    };
  }
  return body;
}
