"use client";

import { Component, Suspense, type ReactNode } from "react";
import { preload } from "react-dom";
import dynamic from "next/dynamic";
import { FLACON_PRELOAD } from "./flaconAssets";

/* Has the browser fetch what the flacon needs at the same time as the page, not after the page
   has come to life and asked for it: its code (Three.js, the largest file on the site) and the
   files it draws from (FLACON_PRELOAD: for the 2026 flacon, its model and its label's print).

   A page cannot name the file itself: its address is only settled when the site is built. But
   when a component loaded through next/dynamic is part of a page, Next lists that component's
   files in the page's <head> as ones to fetch at once. FlaconCode is such a component: it draws
   nothing, and exists only because it imports the flacon. Whoever then asks for the flacon
   (HeroStage does) finds it already on its way, or already there.

   It is only a hint. If the file fails to arrive nothing here is shown or broken: the failure
   stops at Quiet, and the page that wanted the flacon deals with not having one. */

const FlaconCode = dynamic(() => import("./FlaconCode"));

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function FlaconAhead() {
  // fetch() asks for the model in CORS mode, so its preload must too, or it is fetched twice
  FLACON_PRELOAD.forEach(({ href, as }) => preload(href, as === "fetch" ? { as: "fetch", crossOrigin: "anonymous" } : { as: "image" }));
  return (
    <Quiet>
      {/* Its own boundary, so the rest of the page comes to life without waiting for it */}
      <Suspense fallback={null}>
        <FlaconCode />
      </Suspense>
    </Quiet>
  );
}
