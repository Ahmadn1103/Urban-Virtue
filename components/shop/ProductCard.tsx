import { memo } from "react";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import Picture from "@/components/site/Picture";
import CardPending from "./CardPending";
import type { CardProduct } from "@/lib/products";

// Must match the product page's placeholder layer, so the browser reuses the cached file
export const CARD_IMAGE_SIZES = "(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 320px";

type Props = { product: CardProduct; eager?: boolean; sizes?: string };

// One fragrance: its photograph, name, first notes and where its prices start.
// Rendered by both the client-side browser and server pages. Memoised so typing a search re-renders
// only the grid, not the cards that stay in it.
function ProductCard({ product, eager = false, sizes = CARD_IMAGE_SIZES }: Props) {
  const p = product;
  return (
    <Link className="product-card" href={`/shop/${p.slug}`}>
      <span className="product-card-img">
        <Picture src={p.image} alt="" fill sizes={sizes} loading={eager ? "eager" : "lazy"} />
        {p.soldOut && <span className="tag product-badge">Sold out</span>}
        <CardPending />
        <PendingBar />
      </span>
      <span className="product-card-body">
        <span className="product-name">{p.name}</span>
        <span className="product-house">{p.byline}</span>
        {p.preview.length > 0 && <span className="product-preview">{p.preview.join(", ")}</span>}
        <span className="product-price num">{p.priceLabel}</span>
      </span>
    </Link>
  );
}

export default memo(ProductCard);
