"use client";

/* eslint-disable @next/next/no-img-element -- data-URL snapshot of the 3D flacon (lib/flaconStills) */
import { useEffect, useRef, useState } from "react";
import { SAMPLE_BLEND, formulaName } from "@/lib/catalog";
import { cachedStill, lookKey, renderStills, type FlaconLook } from "@/lib/flaconStills";

// The studio's real flacon as a still image, with a shimmer silhouette until it's drawn.
// Rendering builds a WebGL scene, so it waits until the frame is within a screen of view.
export default function StudioFlacon({ width, className = "" }: { width: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const look: FlaconLook = { size: "50", name: formulaName(SAMPLE_BLEND), notes: SAMPLE_BLEND, width };
    const key = lookKey(look);
    let live = true;
    const draw = () =>
      renderStills([look], (k, url) => {
        if (live && k === key) setSrc(url);
      }).catch(() => {}); // no WebGL: the silhouette stays

    // Already drawn this session: show it straight away, no observer needed
    const hit = cachedStill(look);
    const el = box.current;
    let io: IntersectionObserver | null = null;
    if (hit) setSrc(hit);
    else if (!el || typeof IntersectionObserver === "undefined") draw();
    else {
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io?.disconnect();
          io = null;
          draw();
        },
        { rootMargin: "100% 0px" },
      );
      io.observe(el);
    }
    return () => {
      live = false;
      io?.disconnect();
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
