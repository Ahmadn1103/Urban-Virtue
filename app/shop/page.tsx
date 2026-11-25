import type { Metadata } from "next";
import { Suspense } from "react";
import ShopBrowser, { ShopBrowserFromUrl } from "@/components/shop/ShopBrowser";
import PageHead from "@/components/site/PageHead";
import { getCategories, getProducts, toCard } from "@/lib/products";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Every Urban Virtue fragrance: house signatures, body musks and imported single-note oils, as perfume oil roll-ons and extrait de parfum sprays.",
};

// Static: the family, search and sort in the address (?category=…&q=…&sort=…) are applied in the
// browser, and the unfiltered collection is what gets prerendered.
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
        <Suspense fallback={<ShopBrowser products={products} categories={categories} />}>
          <ShopBrowserFromUrl products={products} categories={categories} />
        </Suspense>
      </div>
    </main>
  );
}
