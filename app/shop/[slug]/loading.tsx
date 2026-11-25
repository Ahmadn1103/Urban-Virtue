// Shown while a fragrance's page loads (rarely: every one is prebuilt and usually prefetched)
export default function ProductLoading() {
  return (
    <main id="main" className="pd" aria-busy="true">
      <div className="pd-layout" aria-hidden="true">
        <div className="pd-media gold">
          <div className="plate-img arch skel-shimmer" />
        </div>
        <div className="pd-info shop-skel-card">
          <span className="skel-heading skel-shimmer" />
          <span className="skel-block skel-shimmer" />
          <span className="skel-block skel-shimmer" />
          <span className="skel-line skel-shimmer" />
        </div>
      </div>
    </main>
  );
}
