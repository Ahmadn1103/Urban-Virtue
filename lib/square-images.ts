/* Urban Virtue: where Square keeps the catalogue's photographs. next.config.ts lets the image
   optimiser fetch from these hosts and no others; lib/products.ts uses a product's photograph only
   if it is on one of them (otherwise the house's emblem stands in), so a page never breaks on an
   address the optimiser would refuse. */

export const SQUARE_IMAGE_HOSTS = [
  "items-images-production.s3.us-west-2.amazonaws.com",
  "items-images-sandbox.s3.us-west-2.amazonaws.com",
];

export function isSquareImage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && SQUARE_IMAGE_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}
