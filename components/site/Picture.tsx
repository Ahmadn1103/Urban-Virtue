"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image, { type ImageProps } from "next/image";
import { OPENING } from "./opening";
import "@/app/pictures.css";

/* A photograph. Every one on the site is set with this, in a box that already has its shape
   (an arch, a circle, a plate): the box holds the picture's place, so nothing moves when it
   arrives, and this sees that it arrives gently.

   Until the picture is here its place is a flat tone that slowly breathes; once it has loaded
   and been decoded it fades in over that. A picture that was already here when the page came
   to life (cached, or it arrived while the scripts were loading, or under the opening's cover)
   is left exactly as it stands: it is never hidden, so it neither waits nor flashes. All of it
   is React's own state: nothing is written onto the page by hand. The moves are in
   app/pictures.css. */

// first:   as the server sent it; the place breathes under the picture, which shows as it comes
// waiting: not here yet when the page came to life; hidden until it is
// in:      here, and fading in
// there:   here, with nothing more to do
type Arrival = "first" | "waiting" | "in" | "there";

type Props = ImageProps & {
  // False where another picture already holds the place: the fragrance page lays its sharp
  // copy over the small one the shop card has already loaded
  held?: boolean;
};

// A picture is shown this long after it has loaded even if the browser never says it is decoded
const DECODE_WAIT = 1500;

export default function Picture({ held = true, className, ...image }: Props) {
  const img = useRef<HTMLImageElement>(null);
  const [arrival, setArrival] = useState<Arrival>("first");

  // Before the first paint after the page comes to life, and again if the picture is changed
  // for another
  useLayoutEffect(() => {
    const el = img.current;
    if (!el) return;
    if (el.complete) {
      setArrival("there");
      return;
    }
    setArrival("waiting");

    let waiting = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      if (!waiting) return;
      waiting = false;
      clearTimeout(timer);
      // Under the opening's cover, and for a visitor who asks for less motion, it is simply there
      const still =
        document.documentElement.hasAttribute(OPENING.hush) || matchMedia("(prefers-reduced-motion: reduce)").matches;
      setArrival(still ? "there" : "in");
    };
    const loaded = () => {
      // Decoded before it is shown, so the fade is not spent on an empty frame
      timer = setTimeout(show, DECODE_WAIT);
      if (typeof el.decode === "function") el.decode().then(show, show);
      else show();
    };
    // A picture that cannot be had leaves its place as it is
    const failed = () => {
      if (waiting) setArrival("there");
      waiting = false;
    };
    el.addEventListener("load", loaded, { once: true });
    el.addEventListener("error", failed, { once: true });
    return () => {
      waiting = false;
      clearTimeout(timer);
      el.removeEventListener("load", loaded);
      el.removeEventListener("error", failed);
    };
  }, [image.src]);

  const classes = ["pic", arrival === "waiting" && "is-waiting", arrival === "in" && "is-in", className];

  return (
    <>
      {held && arrival !== "there" && (
        // Stops breathing where it is as the picture fades in over it
        <span className={arrival === "in" ? "pic-wait is-set" : "pic-wait"} aria-hidden="true" />
      )}
      <Image
        {...image}
        ref={img}
        className={classes.filter(Boolean).join(" ")}
        // The fade is over: the place it was holding can go
        onAnimationEnd={(e) => {
          if (e.animationName === "pic-in") setArrival("there");
          image.onAnimationEnd?.(e);
        }}
      />
    </>
  );
}
