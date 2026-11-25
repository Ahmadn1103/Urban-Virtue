import "./bag.css";

// Shown at once while the server reads the bag
export default function BagLoading() {
  return (
    <main id="main" className="bag-page" aria-busy="true">
      <header className="page-head gold">
        <div className="wrap">
          <span className="skel-heading skel-shimmer" />
        </div>
      </header>
      <div className="wrap bag-layout" aria-hidden="true">
        <ul className="bag-lines">
          {[0, 1].map((i) => (
            <li key={i} className="bag-line">
              <span className="bag-thumb skel-shimmer" />
              <span className="skel-block skel-shimmer" />
            </li>
          ))}
        </ul>
        <span className="skel-block skel-shimmer" style={{ height: 260 }} />
      </div>
    </main>
  );
}
