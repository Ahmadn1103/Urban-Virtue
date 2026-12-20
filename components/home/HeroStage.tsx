"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import FlaconAhead from "@/components/hero/FlaconAhead";
import { OPENING, openingAge, openingIsDown, whenOpeningLifts } from "@/components/site/opening";
import { site } from "@/content/site";
import { whenSettled } from "@/lib/afterIntro";
import { SIZES, findNote, formulaName, labelNotes, mixColor, tierFills } from "@/lib/catalog";

/* The home page opens on a gold field with "Create your perfect perfume" set as large as the
   screen allows, and the studio's own flacon standing in the middle of the words. The letters are
   cut as blocks, with a depth that swings toward the pointer, and they run on behind the flacon:
   they can be read through its glass and through the perfume itself. Once the page has arrived
   the flacon composes one blend (lavender, then Taifi rose, then Sudanese sandalwood), then
   seals it: one unhurried gesture, a little under five seconds long. It runs once; after that
   the flacon can be turned by dragging. With reduced motion it simply shows the finished blend,
   and the letters keep one fixed depth.

   On the first page of a visit all of this is made ready under the opening (components/site/
   Intro.tsx): the section asks the drop to hang and the cover to stay down until the flacon is
   drawn, the flacon is already standing there as the cover goes, and the first pour follows.

   Under the cover the flacon is held: it draws one frame, cap off and ready to be poured into,
   and then nothing until the cover starts to go. Drawing it sixty times a second where nobody
   can see it took those frames from the opening, on a phone most of all.

   With no cover over the page (a refresh, a visit's second look at the home page) there is
   nothing to build the flacon under, and building it is the heaviest thing the page does. So
   the page arrives first, with a still of the flacon standing in the words; the flacon itself
   is built once the page has come to rest and the hero is on screen, takes the still's place
   unseen, lifts its cap and is filled. Built as the page arrived, it made a refresh lag. */

// The house sells all three of these as single-note oils
const BLEND = [
  { note: findNote("lavender")!, parts: 1 },
  { note: findNote("rose")!, parts: 2 },
  { note: findNote("sandalwood")!, parts: 2 },
];
const NOTES = BLEND.map((b) => b.note);
const PARTS = BLEND.map((b) => b.parts);
const NAME = formulaName(NOTES);
const STUDIO_LINK = `/custom-studio?notes=${NOTES.map((n) => n.id).join(",")}&parts=${PARTS.join(",")}`;

// The flacon composes the blend a little quicker than life, and no quicker: it once ran at five
// times life's pace, to fit the whole arrival into three seconds, and at that pace it read as a
// rattle, not a pour. The times after it are the flacon's own, in seconds, as it would move at
// life's pace (a pour's stream lasts 1.25 of them): PACE fits them to the clock. Each stream
// follows the last as it ends, so the three read as one pouring.
const PACE = 1.3;
const POUR_EVERY = 1.3;
// The liquid rises as the stream lands
const POUR_LANDS = 0.5;
// The cap sets off back once the last stream has gone in, and the blend is sealed as it lands
// (the cap's glide takes 0.9: CAP_TIME in flacon3d.js). Nothing is shaken: the cap settles, the
// layers turn into one colour, and a light crosses the glass.
const CAP_ON = 1.3;
const SEALED = 0.9;
// The light across the glass; then the flacon is back at life's pace
const GLINT = 1.4;
// How long after the flacon can be seen the first pour starts, in ms. Behind the opening it is
// standing there, cap off, as the cover goes. Otherwise it has just taken the place of its
// still, cap on, and the cap lifts first.
const FIRST_POUR = { opened: 200, plain: 750 };

// On a phone the flacon is not built while the cover's letters are still rising: building it is
// the graphics chip's heaviest job on the page, and the letters would stutter under it. They are
// in by this long after the cover's first frame (ms); the drop is hanging by then, and waits.
const CARD_IN = 450;

// The emblem printed on the flacon's label
const LOGO = "/brand/uv-logo-512.jpg";

// The flacon's code (Three.js) is the largest thing this page loads. It is asked for as soon as
// this file runs, so it downloads alongside the rest of the page and not after the page has come
// to life. A failed download is dealt with where the flacon is made.
const flaconCode = typeof window === "undefined" ? null : import("@/components/hero/flacon3d");
flaconCode?.catch(() => {});

// Which way the letters' depth runs when nothing is steering it (see --ex and --ey in home.css)
const REST = { x: 0.55, y: 0.85 };

export default function HeroStage() {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // How many notes are in the flacon so far; `sealed` once they have been blended
  const [poured, setPoured] = useState(0);
  const [sealed, setSealed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [failed, setFailed] = useState(false);
  // The flacon's first frame is on screen with its label printed: nothing left to wait for
  const [ready, setReady] = useState(false);
  // The opening was over this page when it came to life, so the flacon needs no entrance of
  // its own: it is uncovered with the rest of the page
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const host = frame.current;
    const stageEl = stage.current;
    const titleEl = title.current;
    if (!host || !stageEl || !titleEl) return;

    let cancelled = false;
    let flacon: ReturnType<typeof import("@/components/hero/flacon3d").createFlacon3D> | null = null;
    let stopWaiting = () => {};
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = NOTES.map((n) => n.color);
    const underOpening = openingIsDown();
    if (underOpening) setOpened(true);

    // Pour the first `count` notes, sharing the volume poured so far by their parts
    const fill = (count: number) => {
      const parts = PARTS.slice(0, count);
      flacon?.setLiquid(colors.slice(0, count), tierFills(parts), mixColor(NOTES.slice(0, count), parts));
    };

    // The letters' depth eases toward wherever the pointer is, as if it were the eye looking at them
    const depth = { ...REST };
    const aim = { ...REST };
    let raf = 0;
    const lean = () => {
      raf = 0;
      depth.x += (aim.x - depth.x) * 0.12;
      depth.y += (aim.y - depth.y) * 0.12;
      titleEl.style.setProperty("--ex", depth.x.toFixed(2));
      titleEl.style.setProperty("--ey", depth.y.toFixed(2));
      // Stop as soon as the change is too small to see: every step repaints the giant letters
      if (Math.abs(aim.x - depth.x) + Math.abs(aim.y - depth.y) > 0.015) raf = requestAnimationFrame(lean);
    };
    const steer = (x: number, y: number) => {
      aim.x = x;
      aim.y = y;
      if (!raf) raf = requestAnimationFrame(lean);
    };

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      flacon?.pointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      if (reduceMotion) return;
      const t = titleEl.getBoundingClientRect();
      const x = ((e.clientX - t.left) / t.width - 0.5) * 2;
      const y = ((e.clientY - t.top) / t.height - 0.5) * 2;
      // Never quite face on: a little of the letters' depth always shows
      steer(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y * 0.7 + 0.35)));
    };
    const onLeave = () => {
      flacon?.pointerLeave();
      steer(REST.x, REST.y);
    };

    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      stageEl.addEventListener("pointermove", onMove);
      stageEl.addEventListener("pointerleave", onLeave);
    }

    // Resolves once the cover's card is in (see CARD_IN): at once anywhere but on a phone under
    // the opening. Counted in frames as well as time, so it ends even where the clock stands still.
    const cardIn = new Promise<void>((resolve) => {
      if (!underOpening || !matchMedia("(pointer: coarse)").matches) return resolve();
      let frames = 0;
      const wait = () => {
        if (cancelled || !openingIsDown() || openingAge() >= CARD_IN || ++frames >= 60) resolve();
        else requestAnimationFrame(wait);
      };
      wait();
    });

    // With no cover to build it under, the flacon waits until the page has come to rest and the
    // hero is on screen: a page refreshed half way down builds no flacon until it is scrolled
    // back to. The still stands in the words meanwhile.
    let stopLooking = () => {};
    const inView = () =>
      new Promise<void>((resolve) => {
        if (!("IntersectionObserver" in window)) return resolve();
        const seen = new IntersectionObserver((entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          seen.disconnect();
          resolve();
        });
        seen.observe(stageEl);
        stopLooking = () => seen.disconnect();
      });
    const timeToBuild = underOpening ? cardIn : whenSettled(stageEl).then(inView);

    Promise.all([flaconCode ?? import("@/components/hero/flacon3d"), timeToBuild])
      .then(([{ createFlacon3D }]) => {
        if (cancelled) return;
        const made = createFlacon3D({
          host,
          // The hero only ever shows the 50 ml flacon: build just that one
          sizes: SIZES.filter((z) => z.id === "50"),
          sizeId: "50",
          logoSrc: LOGO,
          reduceMotion,
          // Thin enough to read the headline through
          liquidOpacity: 0.66,
        });
        flacon = made;
        made.setLabel({ name: NAME, notes: labelNotes(NOTES) });
        setDrawn(true);
        Promise.all([made.firstFrame, made.labelsReady]).then(() => {
          if (!cancelled) setReady(true);
        });

        if (reduceMotion) {
          fill(NOTES.length);
          made.setBlended(true);
          setPoured(NOTES.length);
          setSealed(true);
          return;
        }

        // The cap is already off when the page is first seen; the pouring starts then
        made.setCapOpen(true);
        if (underOpening) {
          // Behind the cover: the one frame it draws has the cap already up, and it waits there
          made.settle();
          made.setHeld(true);
        }
        // The pouring starts once the flacon can be seen: drawn, and with no cover over it
        let uncovered = false;
        let shown = false;
        let composing = false;
        const compose = () => {
          if (cancelled || composing || !uncovered || !shown) return;
          composing = true;
          const first = underOpening ? FIRST_POUR.opened : FIRST_POUR.plain;
          // A moment in the flacon's own time, as ms from now on the clock
          const at = (seconds: number) => first + (seconds * 1000) / PACE;
          later(() => flacon?.setPace(PACE), first);
          NOTES.forEach((note, i) => {
            later(() => flacon?.pour(note.color), at(i * POUR_EVERY));
            later(() => {
              fill(i + 1);
              setPoured(i + 1);
            }, at(i * POUR_EVERY + POUR_LANDS));
          });
          const capOn = (NOTES.length - 1) * POUR_EVERY + CAP_ON;
          later(() => flacon?.setCapOpen(false), at(capOn));
          later(() => {
            flacon?.setBlended(true);
            flacon?.shine();
            setSealed(true);
          }, at(capOn + SEALED));
          later(() => flacon?.setPace(1), at(capOn + SEALED + GLINT));
        };
        stopWaiting = whenOpeningLifts(() => {
          made.setHeld(false);
          uncovered = true;
          compose();
        });
        made.ready.then(() => {
          shown = true;
          compose();
        });
      })
      .catch(() => {
        // No WebGL: a still of the flacon stands in, and the words still say what it is
        if (cancelled) return;
        setFailed(true);
        setPoured(NOTES.length);
        setSealed(true);
      });

    return () => {
      cancelled = true;
      stopWaiting();
      stopLooking();
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      stageEl.removeEventListener("pointermove", onMove);
      stageEl.removeEventListener("pointerleave", onLeave);
      flacon?.dispose();
    };
  }, []);

  return (
    <section
      ref={stage}
      className="hm-hero gold"
      aria-labelledby="hm-title"
      // Keeps the opening's cover down until the flacon can be seen (or cannot be drawn at all)
      {...(ready || failed ? null : { [OPENING.hold]: "" })}
    >
      <FlaconAhead logo={LOGO} />
      {/* The flacon's still, fetched with the page so it is there the moment the page is seen */}
      <link rel="preload" as="image" href="/hero/flacon-still.avif" type="image/avif" fetchPriority="high" />
      <div className="wrap hm-hero-in">
        <h1 ref={title} id="hm-title" className="hm-title">
          <span className="hm-line-1">
            <span>Create your</span> <span>perfect</span>
          </span>
          <span className="hm-line-2">Perfume</span>
        </h1>

        <div
          className={
            "hm-flacon" +
            (drawn ? " is-drawn" : "") +
            (ready ? " is-ready" : "") +
            (failed ? " is-flat" : "") +
            (opened ? " is-there" : "")
          }
        >
          <div
            ref={frame}
            className="hm-flacon-frame"
            role="img"
            aria-label={`A flacon being filled with ${NOTES.map((n) => n.name).join(", ")}`}
          />
          {/* No skeleton: a still of the same pose (globals.css) shows until the flacon is ready */}
        </div>

        {/* The two ways into the studio are the page's main actions; the shop is the quiet one */}
        <div className="hm-foot">
          <div className="hm-lead">
            <p>
              Fine perfume oils, hand blended in small batches in {site.city}.{" "}
              <Link className="text-link" href="/shop">
                <PendingBar />
                Shop the collection
              </Link>
            </p>
            <Link className="btn btn-primary btn-xl" href="/custom-studio">
              <PendingBar />
              Create your own blend
            </Link>
          </div>

          <div className="hm-note">
            <p className="hm-beads" aria-hidden="true">
              {NOTES.map((n, i) => (
                <i key={n.id} className={poured > i ? "is-on" : ""} style={{ background: n.color }} />
              ))}
            </p>
            <p>
              <strong>{NAME}</strong>: {NOTES[0].name.toLowerCase()}, {NOTES[1].name} and {NOTES[2].name},{" "}
              {sealed ? "sealed and blended." : "poured as you watch."}
            </p>
            <Link className="btn btn-ivory btn-xl" href={STUDIO_LINK}>
              <PendingBar />
              Start from this blend
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
