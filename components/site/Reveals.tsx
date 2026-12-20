"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// Sections this has already looked at, so a second pass over the page leaves them alone
const seen = new WeakSet<Element>();

// Entrances. Any element marked data-reveal that is still below the fold when a page opens
// has its parts rise into place, one after another, as it scrolls into view. What is already on
// screen is left alone, nothing is hidden unless this ran, and visitors who prefer reduced
// motion get the page as it is.
//
// A section is held back only once it is within a screen of being seen, not from the start:
// each part held back is a layer of its own for the graphics chip to keep, and a long page had
// dozens of them waiting far below, which a phone felt as it scrolled. It also means a page
// thrown a long way (a hard flick, a link to a place further down) arrives whole: a section
// that is already on screen by the time this hears of it is never hidden first.
//
// The holding back is done with the Web Animations API, not by writing classes or attributes:
// React is still attaching to parts of the page when this runs, and it reports any attribute it
// did not put there itself.
export default function Reveals() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("animate" in Element.prototype)) return;

    // Sections being watched for coming near, and sections held back until they arrive
    const far = new Set<Element>();
    const waiting = new Map<Element, Animation[]>();

    const arrive = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          waiting.get(entry.target)?.forEach((a) => a.play());
          waiting.delete(entry.target);
          arrive.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );

    // Within a screen of the foot of the window: time to hold it back
    const near = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          near.unobserve(el);
          far.delete(el);
          // Already on screen: it stays as it is
          if (entry.boundingClientRect.top < window.innerHeight * 0.94) continue;
          // Each part waits on its first frame until the section arrives
          const parts = Array.from(el.children, (child, i) => {
            const a = child.animate(
              [
                { opacity: 0, transform: "translateY(22px)" },
                { opacity: 1, transform: "none" },
              ],
              { duration: 640, delay: Math.min(i, 4) * 60, easing: EASE, fill: "backwards" },
            );
            a.pause();
            return a;
          });
          waiting.set(el, parts);
          arrive.observe(el);
        }
      },
      { rootMargin: "0px 0px 100% 0px" },
    );

    const scan = () => {
      for (const el of document.querySelectorAll("[data-reveal]")) {
        if (seen.has(el)) continue;
        seen.add(el);
        far.add(el);
        near.observe(el);
      }
    };
    scan();
    // Sections that arrive after the page itself does
    const again = [setTimeout(scan, 700), setTimeout(scan, 2200)];

    return () => {
      again.forEach(clearTimeout);
      near.disconnect();
      arrive.disconnect();
      // Anything still watched or held back is let go, and forgotten, so that if this runs again
      // over the same page (as React does once in development) it is taken up again
      far.forEach((el) => seen.delete(el));
      waiting.forEach((parts, el) => {
        parts.forEach((a) => a.cancel());
        seen.delete(el);
      });
    };
  }, [pathname]);

  return null;
}
