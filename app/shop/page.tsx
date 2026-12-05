import type { Metadata } from "next";
import ShopBrowser from "@/components/shop/ShopBrowser";
import PageHead from "@/components/site/PageHead";
import { getCategories, getProducts, toCard } from "@/lib/products";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Every Urban Virtue fragrance: house signatures, body musks and imported single-note oils, as perfume oil roll-ons and extrait de parfum sprays.",
};

// Static: the unfiltered collection is prerendered and hydrated in place; the family, search and sort
// in the address (?category=…&q=…&sort=…) are applied in the browser, only when present.
export default function ShopPage() {
  const products = getProducts().map(toCard);
  const categories = getCategories();

  return (
    <main id="main">
      <PageHead title="The collection">
        <p className="lede">
          {products.length} fragrances in {categories.length} families. Most come as a perfume oil roll-on or an
          extrait de parfum spray.
        </p>
      </PageHead>

      <div className="wrap">
        <ShopBrowser products={products} categories={categories} />
      </div>
    </main>
  );
}
