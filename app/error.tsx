"use client";

import { useEffect } from "react";
import { site } from "@/content/site";

// Shown when a page cannot be made, which in practice means Square could not be reached for the
// collection or the bag. The shopper's bag is kept (it is a cookie), so trying again is safe.
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="done-page gold">
      <div className="wrap done-in">
        <h1 className="display-xl">One moment</h1>
        <p className="statement">
          We couldn&rsquo;t load this page just now. Your bag is safe. Please try again in a moment, or write to us if it
          keeps happening.
        </p>
        <div className="done-actions">
          <button className="btn btn-primary" type="button" onClick={() => retry()}>
            Try again
          </button>
          <a className="btn" href={"mailto:" + site.email}>
            {site.email}
          </a>
        </div>
      </div>
    </main>
  );
}
