"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import CustomBlendCard from "./CustomBlendCard";
import ProductCard from "./ProductCard";
import type { CardProduct, Category } from "@/lib/products";
import { DEFAULT_QUERY, SORTS, parseShopQuery, shopQueryString, type ShopQuery, type SortKey } from "./shopQuery";

type Props = {
  products: CardProduct[];
  categories: Category[];
};

// Reads the filters from the URL once, before paint. The shop page is static, so useSearchParams
// renders this (and only this) on the client: it sits in its own <Suspense>, which keeps the
// prerendered grid around it in the HTML and hydrates it in place rather than rendering it again.
function UrlQuery({ categoryIds, onRead }: { categoryIds: string[]; onRead: (q: ShopQuery) => void }) {
  const search = useSearchParams().toString();
  const read = useRef(false);
  // Once: later URL changes come from the browser's own replaceState
  useLayoutEffect(() => {
    if (read.current) return;
    read.current = true;
    onRead(parseShopQuery(search, categoryIds));
  }, [search, categoryIds, onRead]);
  return null;
}

// Keep the URL shareable without a navigation (Next syncs replaceState with its router)
function writeUrl(query: ShopQuery) {
  const qs = shopQueryString(query);
  const next = "/shop" + (qs ? "?" + qs : "");
  if (next !== window.location.pathname + window.location.search) {
    window.history.replaceState(null, "", next);
  }
}

// The collection: families down the side, search and sort above the grid. It renders unfiltered
// (prerendered), then applies any ?category=…&q=…&sort=… from the address; with none, nothing re-renders.
export default function ShopBrowser({ products, categories }: Props) {
  const [category, setCategory] = useState(DEFAULT_QUERY.category);
  const [q, setQ] = useState(DEFAULT_QUERY.q);
  const [sort, setSort] = useState<SortKey>(DEFAULT_QUERY.sort);

  const categoryIds = useMemo(() => categories.map((c) => c.id), [categories]);
  // The address is only written once it has been read, so a shared link isn't wiped on load
  const urlRead = useRef(false);
  const onUrlRead = useCallback((query: ShopQuery) => {
    urlRead.current = true;
    setCategory(query.category);
    setQ(query.q);
    setSort(query.sort);
    writeUrl(query); // tidies unknown params even when the filters stay at their defaults
  }, []);

  const shown = useMemo(() => {
    // Each term must start a word, so "oud" finds Black Oud but not Ahoud
    const terms = q
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => new RegExp("(^|[^a-z0-9])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    const list = products.filter(
      (p) =>
        (!category || p.categories.some((c) => c.id === category)) &&
        terms.every((t) => t.test(p.searchText)),
    );
    const by: Record<SortKey, (a: CardProduct, b: CardProduct) => number> = {
      featured: (a, b) => a.order - b.order,
      "price-asc": (a, b) => a.priceMin - b.priceMin || a.order - b.order,
      "price-desc": (a, b) => b.priceMax - a.priceMax || a.order - b.order,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return list.sort(by[sort]);
  }, [products, category, q, sort]);

  useEffect(() => {
    if (urlRead.current) writeUrl({ category, q, sort });
  }, [category, q, sort]);

  // The custom blend leads the unfiltered collection, and answers searches for it
  const showCustom = !category && (!q.trim() || /\b(custom|bespoke|blend|studio|own)/i.test(q));

  const active = categories.find((c) => c.id === category);
  const clear = () => {
    setCategory("");
    setQ("");
  };

  return (
    <div className="shop-layout">
      <Suspense fallback={null}>
        <UrlQuery categoryIds={categoryIds} onRead={onUrlRead} />
      </Suspense>
      <nav className="shop-rail" aria-label="Families">
        <ul>
          <li>
            <button type="button" aria-pressed={!category} onClick={() => setCategory("")}>
              <span>All fragrances</span>
              <small className="num">{products.length}</small>
            </button>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(category === c.id ? "" : c.id)}
              >
                <span>{c.label}</span>
                <small className="num">{c.count}</small>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shop-main">
        <div className="shop-tools">
          <label className="shop-search">
            <span className="sr-only">Search the collection</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              className="field"
              type="search"
              placeholder="Search by name or note: oud, rose, vanilla…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <label className="shop-sort">
            <span className="sr-only">Sort by</span>
            <select className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="shop-count meta" aria-live="polite">
          {shown.length === products.length
            ? `${products.length} fragrances`
            : `${shown.length} of ${products.length} fragrances`}
          {active && <> in {active.label}</>}
          {q.trim() && <> matching &ldquo;{q.trim()}&rdquo;</>}
        </p>

        {shown.length || showCustom ? (
          <ul className="product-grid">
            {showCustom && (
              <li>
                <CustomBlendCard />
              </li>
            )}
            {shown.map((p, i) => (
              <li key={p.slug}>
                <ProductCard product={p} eager={i < 6} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-note">
            <p>
              Nothing matches that yet. Try another note or family, or{" "}
              <button type="button" className="text-link" onClick={clear}>
                clear the filters
              </button>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
