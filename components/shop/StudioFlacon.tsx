/* eslint-disable @next/next/no-img-element -- a fixed picture from public/hero, sized by CSS */

// The studio's flacon, as a picture: the sample blend sealed in the 2026 flacon, drawn once by
// tools/flacon/render-still.mjs (it is the same flacon the studio draws live). A plain image,
// so the shop and the home page build no 3D for it, and the browser keeps it like any other.
// A new look gets a new file name: /hero is kept by browsers for a week (vercel.json).
const SRC = "/hero/studio-flacon-2026-v2";

export default function StudioFlacon({ width, className = "" }: { width: number; className?: string }) {
  return (
    <div className={"studio-flacon " + className} aria-hidden="true">
      <picture>
        <source srcSet={SRC + ".avif"} type="image/avif" />
        <img src={SRC + ".webp"} alt="" width={width} height={Math.round((width * 4) / 3)} loading="lazy" decoding="async" />
      </picture>
    </div>
  );
}
