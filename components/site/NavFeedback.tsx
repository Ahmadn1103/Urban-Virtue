"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/* A tap on a link is answered at once.

   Most pages are fetched ahead and open in a frame or two, but a phone can take a few tenths of
   a second to draw the next page, and until it has, nothing on the old one says the tap was
   felt: the press is over when the finger lifts. So the link that was pressed is marked
   (data-going: it keeps its pressed look, see app/globals.css) and <html data-navigating> runs
   the line along the top of the window, until the new page is there. The line waits a moment
   before it shows, so a page that opens at once gets none.

   components/PendingBar sets the same attribute for a page that has to be fetched first; the
   two agree, and either may take it away. */

// A page that has not come by now is not coming: stop saying it is on its way
const GIVE_UP = 8000;

let going: Element | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function arrived() {
  clearTimeout(timer);
  going?.removeAttribute("data-going");
  going = null;
  document.documentElement.removeAttribute("data-navigating");
}

export default function NavFeedback() {
  const pathname = usePathname();

  // The new page is here
  useEffect(arrived, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      // Another site, or this very page (a filter, a place further down it): nothing to wait for
      if (a.origin !== location.origin || a.pathname === location.pathname) return;
      arrived();
      going = a;
      a.setAttribute("data-going", "");
      document.documentElement.setAttribute("data-navigating", "");
      timer = setTimeout(arrived, GIVE_UP);
    };
    // Heard on the way down, before the link itself hears it and the page starts to change
    window.addEventListener("click", onClick, true);
    // A page brought back by the browser's Back button is as it was left: clear what it said
    window.addEventListener("pageshow", arrived);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", arrived);
      arrived();
    };
  }, []);

  return null;
}
