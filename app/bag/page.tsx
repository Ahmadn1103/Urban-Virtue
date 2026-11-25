import type { Metadata } from "next";
import BagView from "@/components/bag/BagView";
import { PERFUMERS_CHOICE } from "@/content/site";
import { getBag } from "@/lib/bag";
import { getProduct, toCard } from "@/lib/products";
import { checkoutMode } from "@/lib/square";
import "./bag.css";

export const metadata: Metadata = {
  title: "Your bag",
  description: "Review your fragrances and custom blends, then pay securely with Square.",
  robots: { index: false },
};

// The one page rendered per request: it reads the bag cookie
export default async function BagPage() {
  const bag = await getBag();
  // Somewhere to go from an empty bag
  const picks = PERFUMERS_CHOICE.map((slug) => getProduct(slug))
    .filter((p) => p !== undefined)
    .map(toCard);
  return <BagView initialBag={bag} mode={checkoutMode()} picks={picks} />;
}
