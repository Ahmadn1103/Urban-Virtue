"use client";

/* eslint-disable @next/next/no-img-element -- the still shown where WebGL is unavailable */
import { useEffect, type MouseEvent } from "react";
import { preload } from "react-dom";
import { useRouter } from "next/navigation";
import { ACCORDS } from "@/lib/catalog";
import { FLACON_PRELOAD } from "./flaconAssets";

// The custom blend studio, on gold: the formula on an ivory sheet to the left, the 3D flacon in
// the middle, the note organ on a second sheet to the right. This renders the frame and its
// loading skeletons; blend.js fills and drives it.
export default function CustomBlend() {
  const router = useRouter();
  // What the flacon is drawn from, fetched with the page
  FLACON_PRELOAD.forEach(({ href, as }) => preload(href, as === "fetch" ? { as: "fetch", crossOrigin: "anonymous" } : { as: "image" }));

  // The studio engine (and, after it, three.js) loads in its own chunk, so the page and its
  // skeletons paint first. It stops on unmount, so navigating away and back restarts it cleanly.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    import("./blend").then(({ startCustomBlend }) => {
      if (!cancelled) stop = startCustomBlend();
    });
    // Start fetching three.js alongside, rather than after blend.js asks for it
    import("./flacon");
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // blend.js renders plain <a> tags (such as "View your bag"): route them client-side
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest("a");
    const href = a?.getAttribute("href");
    if (!a || !href?.startsWith("/") || a.target) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };

  return (
    <div className="studio" onClick={onClick}>
      <section className="hero gold" id="custom-studio" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          {/* ---------- Left: the formula */}
          <div className="intro-controls">
            <div className="console-panel ivory" id="blendBox">
              <div className="console-header">
                <h1 id="hero-title" className="console-title">
                  Your blend
                </h1>
                <div className="counter-reset-wrap">
                  <span className="tier-counter" id="count" aria-label="Notes chosen">
                    0 of 3
                  </span>
                  <button className="reset-btn" id="resetBtn" type="button" disabled>
                    Reset
                  </button>
                </div>
              </div>

              <ol className="steps-list" id="steps" aria-label="Progress">
                <li data-step="1" className="is-active">
                  <span className="step-num">1</span>
                  <span className="step-txt">Pick</span>
                </li>
                <li data-step="2">
                  <span className="step-num">2</span>
                  <span className="step-txt">Blend</span>
                </li>
                <li data-step="3">
                  <span className="step-num">3</span>
                  <span className="step-txt">Seal</span>
                </li>
              </ol>

              {/* Each skeleton shows until blend.js fills the container just before it */}
              <ol className="formula-slots" id="slots" />
              <ol className="formula-slots skel-after" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <li key={i}>
                    <div className="slot skel-shimmer" />
                  </li>
                ))}
              </ol>

              <p className="status-narrative" id="status" aria-live="polite">
                Choose your first note from the organ.
              </p>

              <div className="accord-box" id="accordBreakdown" aria-label="Accord balance">
                {ACCORDS.map((a) => (
                  <div key={a.key} className="accord-row">
                    <span className="accord-name">{a.label}</span>
                    <span className="accord-track" />
                    <span className="accord-val">0%</span>
                  </div>
                ))}
              </div>

              <div className="flacon-tier-selector">
                <span className="price-val" id="price">
                  $85.00
                </span>
                <div className="sizes-pill-group" role="group" aria-label="Flacon size" id="sizes" />
                <div className="sizes-pill-group skel-after" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size skel-shimmer skel-pill" />
                  ))}
                </div>
              </div>

              <div className="personalize-box">
                <label htmlFor="customNameInput" className="personalize-label">
                  Name on the label <span>optional</span>
                </label>
                <input
                  className="field"
                  type="text"
                  id="customNameInput"
                  placeholder="We will name it for you"
                  maxLength={24}
                  autoComplete="off"
                />
              </div>

              <div className="actions-cluster" id="actions" />
              <div className="actions-cluster skel-after" aria-hidden="true">
                <span className="btn skel-shimmer skel-btn" />
              </div>
            </div>
          </div>

          {/* ---------- Centre: the flacon */}
          <div className="stage" id="stageContainer">
            {/* The chosen notes, named beside the flacon (filled by blend.js) */}
            <div className="botanical-stage" id="botanicalStage" aria-hidden="true" />

            {/* Real-time 3D render (30 / 50 / 100 ml), mounted by flacon.js */}
            <div className="bottle" id="bottle" role="img" aria-label="Your flacon, in 3D. Drag to turn it.">
              <div className="bottle-frame" id="frame">
                <img className="flacon-fallback" src="/hero/flacon-still-2026-v2.webp" alt="" width={720} height={900} />
              </div>
              {/* Shown until the 3D flacon draws its first frame */}
              <div className="flacon-skeleton bottle-skeleton" aria-hidden="true">
                <span className="flacon-skeleton-cap" />
                <span className="flacon-skeleton-body" />
              </div>
            </div>
          </div>

          {/* ---------- Right: the organ */}
          <aside className="notes-console ivory" aria-labelledby="organ-title">
            <div className="organ-head">
              <h2 id="organ-title">The fragrance organ</h2>
              <button className="btn btn-small surprise-btn" type="button" id="surprise">
                Surprise me
              </button>
            </div>

            <ul className="note-grid" id="noteGrid" />
            <ul className="note-grid skel-after" aria-hidden="true">
              {[0, 1, 2].map((row) => (
                <li key={row} className="note-row-skel">
                  <span className="skel-line skel-line-short skel-shimmer" />
                  <span className="note-row-skel-tiles">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="note skel-shimmer" />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
    </div>
  );
}
