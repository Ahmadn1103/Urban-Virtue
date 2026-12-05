/* Urban Virtue: the calls to Square. Server-only.
   The house already sells through Square, so checkout hands the bag to a Square-hosted payment
   page (orders then land in the Square account they use every day), and email sign-ups are saved
   to its customer directory.

   Nothing is sent until these are set in the environment (see .env.example):
     SQUARE_ACCESS_TOKEN   an access token for the house's Square account
     SQUARE_LOCATION_ID    the location that online orders belong to
     SQUARE_ENVIRONMENT    "production" to take real payments; anything else uses Square's sandbox
   Without them the site runs in test mode: checkout and sign-ups say plainly that nothing was
   charged or saved.

   Checked against Square's reference on 24 Nov 2026 (API version 2026-11-18): the payment-link
   path, the line-item fields, ask_for_shipping_address, the response's payment_link.url and
   CreateCustomer. Two details could not be re-read that day and should be confirmed in the first
   sandbox run: the checkout_options.redirect_url field, and the orderId query parameter Square
   adds when it sends the buyer back. */

import { createHash } from "node:crypto";
import type { Bag } from "./bag-core";
import { paymentLinkRequest } from "./checkout";
import type { Signup } from "./signup";

const SQUARE_VERSION = "2026-11-18";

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

async function post<T>(cfg: Config, path: string, body: unknown): Promise<T> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(cfg.base + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + cfg.token,
        "Content-Type": "application/json",
        "Square-Version": SQUARE_VERSION,
      },
      body: JSON.stringify(body),
      cache: "no-store",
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
  });
  const data = await post<{ payment_link?: { url?: string; order_id?: string } }>(
    cfg,
    "/v2/online-checkout/payment-links",
    body,
  );
  if (!data.payment_link?.url) throw new SquareError(502, ["NO_PAYMENT_LINK"]);
  return { url: data.payment_link.url, orderId: data.payment_link.order_id ?? null, mode: cfg.mode };
}

/* Saves a newsletter or drop-alert sign-up as a customer in Square, tagged so the house can find
   them ("website-newsletter" or "website-drop-alert"). Returns false in test mode.
   TO CONFIRM with the client: which service they send email from. If it isn't Square, this is
   the one function to replace. */
export async function saveSignup(signup: Signup): Promise<boolean> {
  const cfg = config();
  if (!cfg) return false;
  const tag = signup.source === "drop" ? "website-drop-alert" : "website-newsletter";
  await post(cfg, "/v2/customers", {
    // The same address signing up for the same thing again is not saved twice
    idempotency_key: createHash("sha256").update(`${tag}:${signup.drop ?? ""}:${signup.email}`).digest("hex").slice(0, 45),
    email_address: signup.email,
    reference_id: tag,
    note:
      signup.source === "drop"
        ? `Asked to be told about the drop "${signup.drop ?? "next"}" on the website.`
        : "Signed up for letters on the website.",
  });
  return true;
}
