import assert from "node:assert/strict";
import { test } from "node:test";
import type { Bag } from "@/lib/bag-core";
import { orderLines, paymentLinkRequest, toCents } from "@/lib/checkout";

const bag: Bag = {
  count: 3,
  subtotal: 164.98,
  subtotalLabel: "$164.98",
  items: [
    {
      kind: "product",
      id: "aaaaaa000001",
      slug: "top-shotta-by-urban-virtue",
      name: "Top Shotta",
      detail: "10 mL Oil Roll-On",
      image: "/images/03_top-shotta-by-urban-virtue.jpeg",
      qty: 2,
      unitPrice: 39.99,
      lineTotal: 79.98,
      unitPriceLabel: "$39.99",
      lineTotalLabel: "$79.98",
    },
    {
      kind: "blend",
      id: "aaaaaa000002",
      name: "Velvet Night",
      detail: "50 ml flacon",
      formulaNo: "09",
      notes: [
        { id: "rose", name: "Taifi Rose", tier: "heart", color: "#e25c80", family: "Floral" },
        { id: "oud", name: "Cambodian Oud", tier: "base", color: "#683925", family: "Woody" },
      ],
      parts: [2, 1],
      size: { id: "50", label: "50 ml", volume: "1.7 FL. OZ.", name: "Signature Flacon" },
      inscription: "Velvet Night",
      qty: 1,
      unitPrice: 85,
      lineTotal: 85,
      unitPriceLabel: "$85.00",
      lineTotalLabel: "$85.00",
    },
  ],
};

test("toCents turns a dollar price into whole cents", () => {
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents(139.99), 13999);
  assert.equal(toCents(85), 8500);
  assert.equal(toCents(0.1 + 0.2), 30);
});

test("a fragrance becomes an order line named for it, with its size and price in cents", () => {
  assert.deepEqual(orderLines(bag)[0], {
    name: "Top Shotta",
    variation_name: "10 mL Oil Roll-On",
    quantity: "2",
    base_price_money: { amount: 3999, currency: "USD" },
  });
});

test("a custom blend's order line carries the recipe the perfumer needs", () => {
  const line = orderLines(bag)[1];
  assert.equal(line.name, "Custom blend: Velvet Night");
  assert.equal(line.variation_name, "50 ml flacon");
  assert.equal(line.quantity, "1");
  assert.deepEqual(line.base_price_money, { amount: 8500, currency: "USD" });
  assert.equal(
    line.note,
    "Formula No. 09. 2 parts Taifi Rose, 1 part Cambodian Oud. Inscription: Velvet Night",
  );
});

test("the payment link request asks Square to collect the shipping address and return to the site", () => {
  const body = paymentLinkRequest({
    bag,
    locationId: "LOC123",
    redirectUrl: "https://www.urbanvirtue.co/checkout/confirmation",
    idempotencyKey: "key-1",
  });
  assert.equal(body.idempotency_key, "key-1");
  assert.equal(body.order.location_id, "LOC123");
  assert.equal(body.order.line_items.length, 2);
  assert.deepEqual(body.checkout_options, {
    redirect_url: "https://www.urbanvirtue.co/checkout/confirmation",
    ask_for_shipping_address: true,
  });
});
