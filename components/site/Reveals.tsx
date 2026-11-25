"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// Sections this has already looked at, so a second pass over the page leaves them alone
const seen = new WeakSet<Element>();

// Entrances. Any element marked data-reveal that is still below the fold when a page opens is
// held back, then its parts rise into place one after another as it scrolls into view. What is
// already on screen is left alone, nothing is hidden unless this ran, and visitors who prefer
// reduced motion get the page as it is.
//
// The holding back is done with the Web Animations API, not by writing classes or attributes:
// React is still attaching to parts of the page when this runs, and it reports any attribute it
// did not put there itself.
export default function Reveals() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("animate" in Element.prototype)) return;

    const waiting = new Map<Element, Animation[]>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          waiting.get(entry.target)?.forEach((a) => a.play());
          waiting.delete(entry.target);
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );

    const scan = () => {
      for (const el of document.querySelectorAll("[data-reveal]")) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (el.getBoundingClientRect().top < window.innerHeight * 0.9) continue;
        // Each part waits on its first frame until the section arrives
        const parts = Array.from(el.children, (child, i) => {
          const a = child.animate(
            [
              { opacity: 0, transform: "translateY(28px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 800, delay: Math.min(i, 4) * 80, easing: EASE, fill: "backwards" },
          );
          a.pause();
          return a;
        });
        waiting.set(el, parts);
        io.observe(el);
      }
    };
    scan();
    // Sections that arrive after the page itself does
    const again = [setTimeout(scan, 700), setTimeout(scan, 2200)];

    return () => {
      again.forEach(clearTimeout);
      io.disconnect();
      // Anything still held back is let go, and forgotten, so that if this runs again over the
      // same page (as React does once in development) it is held back again
      waiting.forEach((parts, el) => {
        parts.forEach((a) => a.cancel());
        seen.delete(el);
      });
    };
  }, [pathname]);

  return null;
}
