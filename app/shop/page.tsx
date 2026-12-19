import type { Metadata } from "next";
import ShopBrowser from "@/components/shop/ShopBrowser";
import PageHead from "@/components/site/PageHead";
import { getCategories, getProducts, toCard } from "@/lib/products";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Every Urban Virtue fragrance: house signatures, body musks and imported single-note oils, as perfume oil roll-ons and extrait de parfum sprays.",
};

// Static, rebuilt from the Square catalogue at most every five minutes. The unfiltered collection is
// prerendered and hydrated in place; the family, search and sort in the address
// (?category=…&q=…&sort=…) are applied in the browser, only when present.
export const revalidate = 300;

export default async function ShopPage() {
  const all = await getProducts();
  const products = all.map(toCard);
  const categories = getCategories(all);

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
