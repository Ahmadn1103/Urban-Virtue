// Shared by every page (see app/layout.tsx): links either side of the name, as the reference
// design has it. Every link is a client-side <Link>: pages are prefetched, so most open at once;
// PendingBar runs a line along the top for any that don't, and NavFeedback (mounted here, since
// the header is on every page) answers every tap on a link the moment it lands.
import Link from "next/link";
import BagBadge from "@/components/BagBadge";
import PendingBar from "@/components/PendingBar";
import { NAV } from "@/content/site";
import Lockup from "./Lockup";
import NavFeedback from "./NavFeedback";
import { BagLink, SiteMenu, SiteNav } from "./SiteNav";

export default function SiteHeader() {
  const half = Math.ceil(NAV.length / 2);

  return (
    <header className="site-header gold">
      <NavFeedback />
      <div className="wrap site-header-in">
        <SiteNav items={NAV.slice(0, half)} label="Shop" />

        {/* The emblem and name are the way home from every page */}
        <Link className="home-link" href="/" aria-label="Urban Virtue, home" title="Home">
          <PendingBar />
          <Lockup />
        </Link>

        <div className="header-actions">
          <SiteNav items={NAV.slice(half)} label="The house" />
          <div className="header-tools">
            {/* The count is shared across pages (BagBadge reads a cookie in the browser) */}
            <BagLink>
              <BagBadge />
            </BagLink>
            <SiteMenu items={NAV} />
          </div>
        </div>
      </div>
    </header>
  );
}
