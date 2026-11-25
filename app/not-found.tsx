import Link from "next/link";
import PendingBar from "@/components/PendingBar";

export default function NotFound() {
  return (
    <main id="main" className="done-page gold">
      <div className="wrap done-in">
        <h1 className="display-xl">Page not found</h1>
        <p className="statement">The address may be mistyped, or the fragrance may have left the collection.</p>
        <div className="done-actions">
          <Link className="btn btn-primary" href="/shop">
            <PendingBar />
            Shop the collection
          </Link>
          <Link className="btn" href="/">
            <PendingBar />
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
