import assert from "node:assert/strict";
import { test } from "node:test";
import type { Bag } from "@/lib/bag-core";
import { orderLines, paymentLinkRequest, shippingFor, toCents } from "@/lib/checkout";

const bag: Bag = {
  count: 3,
  subtotal: 164.98,
  subtotalLabel: "$164.98",
  items: [
    {
      kind: "product",
      id: "aaaaaa000001",
      slug: "top-shotta-by-urban-virtue",
      variationId: "VAR_TOP_SHOTTA_10",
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

test("a fragrance is sent as its Square variation, so Square names and prices it from its catalogue", () => {
  assert.deepEqual(orderLines(bag)[0], { catalog_object_id: "VAR_TOP_SHOTTA_10", quantity: "2" });
});

test("a custom blend's order line carries the recipe the perfumer needs", () => {
  const line = orderLines(bag)[1];
  assert.ok("name" in line);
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

test("shipping is the flat fee below the free threshold and nothing from it up", () => {
  const rule = { fee: 8, freeOver: 100 };
  assert.equal(shippingFor(19.99, rule), 8);
  assert.equal(shippingFor(99.99, rule), 8);
  assert.equal(shippingFor(100, rule), 0);
  assert.equal(shippingFor(164.98, rule), 0);
  assert.equal(shippingFor(0, rule), 0);
});

test("the payment link request carries the house's taxes and the shipping fee", () => {
  const body = paymentLinkRequest({
    bag,
    locationId: "LOC123",
    redirectUrl: "https://www.urbanvirtue.co/checkout/confirmation",
    idempotencyKey: "key-2",
    taxIds: ["TAX_DC"],
    shipping: 8,
  });
  assert.deepEqual(body.order.taxes, [{ uid: "tax-1", catalog_object_id: "TAX_DC", scope: "ORDER" }]);
  assert.deepEqual(body.checkout_options.shipping_fee, {
    name: "Shipping",
    charge: { amount: 800, currency: "USD" },
  });
});

test("free shipping and no taxes leave those fields out of the request", () => {
  const body = paymentLinkRequest({
    bag,
    locationId: "LOC123",
    redirectUrl: "https://example.com/c",
    idempotencyKey: "key-3",
    taxIds: [],
    shipping: 0,
  });
  assert.equal("taxes" in body.order, false);
  assert.equal("shipping_fee" in body.checkout_options, false);
});
