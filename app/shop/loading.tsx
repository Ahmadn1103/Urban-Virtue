// Shown while the collection loads (rarely: the page is static and usually prefetched)
export default function ShopLoading() {
  return (
    <main id="main" aria-busy="true">
      <header className="page-head gold">
        <div className="wrap">
          <span className="skel-heading skel-shimmer" />
        </div>
      </header>
      <div className="wrap">
        <ul className="product-grid shop-skel-grid" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="shop-skel-card">
              <span className="shop-skel-img skel-shimmer" />
              <span className="skel-line skel-shimmer" />
              <span className="skel-line skel-line-short skel-shimmer" />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
