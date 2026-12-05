"use client";

/* eslint-disable @next/next/no-img-element -- data-URL snapshot of the 3D flacon (lib/flaconStills) */
import { useEffect, useRef, useState } from "react";
import { SAMPLE_BLEND, formulaName } from "@/lib/catalog";
import { cachedStill, lookKey, renderStills, type FlaconLook } from "@/lib/flaconStills";

// The studio's real flacon as a still image, with a shimmer silhouette until it's drawn
export default function StudioFlacon({ width, className = "" }: { width: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const look: FlaconLook = { size: "50", name: formulaName(SAMPLE_BLEND), notes: SAMPLE_BLEND, width };
    const key = lookKey(look);
    let live = true;
    const draw = () =>
      renderStills([look], (k, url) => {
        if (live && k === key) setSrc(url);
      }).catch(() => {}); // no WebGL: the silhouette stays

    // Drawing a still starts a WebGL renderer of its own, which is heavy work while a page is
    // still arriving. A still already drawn this visit costs nothing, so it is shown at once;
    // otherwise the drawing waits until the flacon is within a screen of being seen. (On the
    // home page it stands far down the page, and this keeps it out of the opening's way.)
    const el = box.current;
    if (!el || cachedStill(look) || !("IntersectionObserver" in window)) {
      draw();
      return () => {
        live = false;
      };
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        draw();
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    return () => {
      live = false;
      near.disconnect();
    };
  }, [width]);

  return (
    <div ref={box} className={"studio-flacon " + className} aria-hidden="true">
      {src ? (
        <img src={src} alt="" width={width} height={Math.round((width * 4) / 3)} />
      ) : (
        <div className="flacon-skeleton">
          <span className="flacon-skeleton-cap" />
          <span className="flacon-skeleton-body" />
        </div>
      )}
    </div>
  );
}
