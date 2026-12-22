/* Urban Virtue: the calls to Square. Server-only.
   The house already sells through Square, so the collection is read from its Square catalogue
   (lib/products.ts), checkout hands the bag to a Square-hosted payment page (orders then land in
   the Square account they use every day), and email sign-ups are saved to its customer directory.

   Nothing is sent until these are set in the environment (see .env.example):
     SQUARE_ACCESS_TOKEN   an access token for the house's Square account
     SQUARE_LOCATION_ID    the location that online orders belong to
     SQUARE_ENVIRONMENT    "production" to take real payments; anything else uses Square's sandbox
   Without them the site runs in test mode: the shop is empty, and checkout and sign-ups say
   plainly that nothing was charged or saved.

   Checked against Square's reference on 24 Nov 2026 (API version 2026-11-18): the payment-link
   path, the line-item fields, ask_for_shipping_address, the response's payment_link.url and
   CreateCustomer. The redirect_url was confirmed on a live payment link on 19 Dec 2026. The
   confirmation page does not depend on any query parameter Square adds when it sends the buyer
   back: checkout keeps the order's id in a cookie, and the page asks Square whether it was paid
   (orderPaid). Each order names the location's taxes (activeTaxIds) and the shipping fee from
   content/site.ts. */

import { createHash } from "node:crypto";
import type { Bag } from "./bag-core";
import { paymentLinkRequest, shippingFor } from "./checkout";
import type { Signup } from "./signup";

const SQUARE_VERSION = "2026-11-18";

// The Square order the shopper was last sent to pay for (set by /api/checkout). The confirmation
// page reads it, so it does not depend on what Square adds to the address on the way back.
export const ORDER_COOKIE = "uv_order";

export type CheckoutMode = "test" | "sandbox" | "live";

type Config = { token: string; locationId: string; base: string; mode: "sandbox" | "live" };

function config(): Config | null {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!token || !locationId) return null;
  const live = process.env.SQUARE_ENVIRONMENT === "production";
  return {
    token,
    locationId,
    base: live ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com",
    mode: live ? "live" : "sandbox",
  };
}

export function checkoutMode(): CheckoutMode {
  return config()?.mode ?? "test";
}

// Every failure talking to Square: an error response, or no response at all (code NETWORK or
// TIMEOUT, status 0). The routes turn any of them into a calm "try again" message.
export class SquareError extends Error {
  status: number;
  codes: string[];
  constructor(status: number, codes: string[], options?: { cause?: unknown }) {
    super(
      status === 0
        ? `Square unreachable: ${codes.join(", ")}`
        : `Square responded ${status}${codes.length ? ": " + codes.join(", ") : ""}`,
      options,
    );
    this.status = status;
    this.codes = codes;
  }
}

// How long to wait for Square before giving up. Never retried automatically: a payment link or
// customer is created at most once per press.
const TIMEOUT_MS = 8000;

function unreachable(err: unknown, signal: AbortSignal): SquareError {
  const timedOut = signal.aborted || (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError"));
  return new SquareError(0, [timedOut ? "TIMEOUT" : "NETWORK"], { cause: err });
}

async function call<T>(cfg: Config, path: string, init: RequestInit): Promise<T> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(cfg.base + path, {
      ...init,
      headers: {
        Authorization: "Bearer " + cfg.token,
        "Content-Type": "application/json",
        "Square-Version": SQUARE_VERSION,
      },
      signal,
    });
  } catch (err) {
    throw unreachable(err, signal);
  }
  let data: { errors?: { code?: string }[] };
  try {
    data = await res.json();
  } catch (err) {
    // The body stopped arriving (timeout or dropped connection): we can't tell what Square did
    if (signal.aborted || !(err instanceof SyntaxError)) throw unreachable(err, signal);
    data = {};
  }
  if (!res.ok || data.errors?.length) {
    throw new SquareError(res.status, (data.errors ?? []).map((e) => e.code ?? "UNKNOWN"));
  }
  return data as T;
}

function post<T>(cfg: Config, path: string, body: unknown): Promise<T> {
  return call<T>(cfg, path, { method: "POST", body: JSON.stringify(body), cache: "no-store" });
}

// ---------- The catalogue

// The catalogue is kept in Next's data cache and read again from Square at most this often, so a
// price, photograph or new fragrance changed in Square shows on the site within five minutes.
export const CATALOG_REVALIDATE = 300;
export const CATALOG_TAG = "square-catalog";

// The parts of Square's catalogue objects the site reads (Square sends many more fields)
export type CatalogObject = {
  type: string; // "ITEM", "CATEGORY", "IMAGE"
  id: string;
  is_deleted?: boolean;
  present_at_all_locations?: boolean;
  present_at_location_ids?: string[];
  absent_at_location_ids?: string[];
  item_data?: {
    name?: string;
    description?: string;
    description_html?: string;
    description_plaintext?: string;
    is_archived?: boolean;
    ecom_visibility?: string; // "VISIBLE", "HIDDEN", "UNAVAILABLE", "UNINDEXED"
    product_type?: string;
    category_id?: string;
    categories?: { id: string; ordinal?: number }[];
    reporting_category?: { id: string };
    image_ids?: string[];
    variations?: CatalogObject[];
  };
  item_variation_data?: {
    name?: string;
    ordinal?: number;
    pricing_type?: string; // "FIXED_PRICING" or "VARIABLE_PRICING"
    price_money?: { amount?: number; currency?: string };
    sellable?: boolean;
    image_ids?: string[];
    location_overrides?: { location_id?: string; sold_out?: boolean }[];
  };
  category_data?: { name?: string; category_type?: string };
  image_data?: { url?: string; name?: string; caption?: string };
};

export type Catalog = { objects: CatalogObject[]; locationId: string; mode: "sandbox" | "live" };

/* Every item, category and image in the house's Square catalogue, or null in test mode.
   Throws a SquareError if Square cannot be read: during a rebuild that keeps the last good copy of
   each page, rather than replacing the collection with an empty one. */
export async function listCatalog(): Promise<Catalog | null> {
  const cfg = config();
  if (!cfg) return null;
  const objects: CatalogObject[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 50; page++) {
    const query = new URLSearchParams({ types: "ITEM,CATEGORY,IMAGE" });
    if (cursor) query.set("cursor", cursor);
    const data = await call<{ objects?: CatalogObject[]; cursor?: string }>(cfg, "/v2/catalog/list?" + query, {
      method: "GET",
      cache: "force-cache",
      next: { revalidate: CATALOG_REVALIDATE, tags: [CATALOG_TAG] },
    });
    objects.push(...(data.objects ?? []));
    cursor = data.cursor;
    if (!cursor) break;
  }
  return { objects, locationId: cfg.locationId, mode: cfg.mode };
}

// ---------- Checkout

/* The sales taxes switched on in the house's Square account for this location. Square does not add
   them to a payment link by itself, so checkout names them on every order. Read from Square (kept
   for ten minutes) so a change of rate there needs no change here. */
type CatalogTax = {
  id: string;
  is_deleted?: boolean;
  present_at_all_locations?: boolean;
  present_at_location_ids?: string[];
  absent_at_location_ids?: string[];
  tax_data?: { enabled?: boolean };
};

const TAX_TTL_MS = 10 * 60 * 1000;
let taxCache: { ids: string[]; at: number; key: string } | null = null;

async function activeTaxIds(cfg: Config): Promise<string[]> {
  const key = cfg.base + cfg.locationId;
  if (taxCache && taxCache.key === key && Date.now() - taxCache.at < TAX_TTL_MS) return taxCache.ids;
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const data = await call<{ objects?: CatalogTax[]; cursor?: string }>(
      cfg,
      "/v2/catalog/list?types=TAX" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      { method: "GET", cache: "no-store" },
    );
    for (const t of data.objects ?? []) {
      const here = t.present_at_all_locations
        ? !t.absent_at_location_ids?.includes(cfg.locationId)
        : !!t.present_at_location_ids?.includes(cfg.locationId);
      if (!t.is_deleted && t.tax_data?.enabled && here) ids.push(t.id);
    }
    cursor = data.cursor;
  } while (cursor);
  taxCache = { ids, at: Date.now(), key };
  return ids;
}

// Creates the Square-hosted payment page for this bag. Returns null in test mode.
export async function createPaymentLink(
  bag: Bag,
  redirectUrl: string,
): Promise<{ url: string; orderId: string | null; mode: "sandbox" | "live" } | null> {
  const cfg = config();
  if (!cfg) return null;
  const body = paymentLinkRequest({
    bag,
    locationId: cfg.locationId,
    redirectUrl,
    idempotencyKey: crypto.randomUUID(),
    taxIds: await activeTaxIds(cfg),
    shipping: shippingFor(bag.subtotal),
  });
  const data = await post<{ payment_link?: { url?: string; order_id?: string } }>(
    cfg,
    "/v2/online-checkout/payment-links",
    body,
  );
  if (!data.payment_link?.url) throw new SquareError(502, ["NO_PAYMENT_LINK"]);
  return { url: data.payment_link.url, orderId: data.payment_link.order_id ?? null, mode: cfg.mode };
}

/* Whether this order has been paid for. The confirmation page asks, rather than trusting the
   address it was opened at: a shopper who leaves Square's page without paying, or who types the
   address in, is not thanked for an order. null when there is no Square to ask (test mode). */
export async function orderPaid(orderId: string): Promise<boolean | null> {
  const cfg = config();
  if (!cfg) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(orderId)) return false;
  const data = await call<{ order?: { state?: string; tenders?: unknown[]; location_id?: string } }>(
    cfg,
    "/v2/orders/" + orderId,
    { method: "GET", cache: "no-store" },
  );
  const o = data.order;
  if (!o || o.location_id !== cfg.locationId) return false;
  return o.state === "COMPLETED" || (o.state !== "CANCELED" && (o.tenders?.length ?? 0) > 0);
}

/* Saves a newsletter or drop-alert sign-up as a customer in Square, tagged so the house can find
   them ("website-newsletter" or "website-drop-alert"). Returns false in test mode.
   TO CONFIRM with the client: which service they send email from. If it isn't Square, this is
   the one function to replace. */
export async function saveSignup(signup: Signup): Promise<boolean> {
  const cfg = config();
  if (!cfg) return false;
  const tag = signup.source === "drop" ? "website-drop-alert" : "website-newsletter";
  const note =
    signup.source === "drop"
      ? `Asked to be told about the drop "${signup.drop ?? "next"}" on the website.`
      : "Signed up for letters on the website.";

  // Someone who has bought before already has a profile: the sign-up is noted on it, so the house
  // keeps one profile for each person
  const known = await findCustomer(cfg, signup.email);
  if (known) {
    if (known.note?.includes(note)) return true;
    await call(cfg, "/v2/customers/" + encodeURIComponent(known.id), {
      method: "PUT",
      body: JSON.stringify({ note: [known.note, note].filter(Boolean).join("\n") }),
      cache: "no-store",
    });
    return true;
  }

  await post(cfg, "/v2/customers", {
    // The same address signing up for the same thing twice in a row is saved once
    idempotency_key: createHash("sha256").update(`${tag}:${signup.drop ?? ""}:${signup.email}`).digest("hex").slice(0, 45),
    email_address: signup.email,
    reference_id: tag,
    note,
  });
  return true;
}

type Customer = { id: string; note?: string };

// The profile that already has this address. A key that may not read customers (CUSTOMERS_READ)
// still takes sign-ups: each is then saved as a new profile.
async function findCustomer(cfg: Config, email: string): Promise<Customer | undefined> {
  try {
    const found = await post<{ customers?: Customer[] }>(cfg, "/v2/customers/search", {
      query: { filter: { email_address: { exact: email } } },
      limit: 1,
    });
    return found.customers?.[0];
  } catch (err) {
    if (err instanceof SquareError && (err.status === 401 || err.status === 403)) return undefined;
    throw err;
  }
}
