"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import PendingBar from "@/components/PendingBar";
import { site } from "@/content/site";
import { afterIntro } from "@/lib/afterIntro";
import { SIZES, findNote, formulaName, labelNotes, mixColor, tierFills } from "@/lib/catalog";

/* The home page opens on a gold field with "Create your perfect perfume" set as large as the
   screen allows, and the studio's own flacon standing in the middle of the words. The letters are
   cut as blocks, with a depth that swings toward the pointer, and they run on behind the flacon:
   they can be read through its glass and through the perfume itself. As the page arrives the
   flacon composes one blend (lavender, then Taifi rose, then Sudanese sandalwood), then seals it.
   It runs once; after that the flacon can be turned by dragging. With reduced motion it simply
   shows the finished blend, and the letters keep one fixed depth. */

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

const BETWEEN_POURS = 1400;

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

  useEffect(() => {
    const host = frame.current;
    const stageEl = stage.current;
    const titleEl = title.current;
    if (!host || !stageEl || !titleEl) return;

    let cancelled = false;
    let flacon: ReturnType<typeof import("@/components/hero/flacon3d").createFlacon3D> | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The pours begin once the opening has lifted (see afterIntro below)
    const firstPour = 500;
    const colors = NOTES.map((n) => n.color);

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

    // The flacon gets ready while the opening plays, so it is already standing there when the gold
    // lifts: three.js downloads straight away, and the scene is built once the gold has filled the
    // screen. Until the live flacon has drawn its first frame, a still of the very same pose
    // (/hero/flacon-still) stands in its place, so nothing ever waits on a blank.
    const playing = document.documentElement.dataset.intro !== "seen" && !reduceMotion;
    const goldFilled = new Promise<void>((resolve) =>
      setTimeout(resolve, playing ? Math.max(0, 1000 - performance.now()) : 0),
    );
    Promise.all([import("@/components/hero/flacon3d"), goldFilled])
      .then(([{ createFlacon3D }]) => {
        if (cancelled) return;
        flacon = createFlacon3D({
          host,
          // The hero only ever shows the 50 ml flacon: build just that one
          sizes: SIZES.filter((z) => z.id === "50"),
          sizeId: "50",
          logoSrc: "/brand/uv-logo-512.jpg",
          reduceMotion,
          // Thin enough to read the headline through
          liquidOpacity: 0.66,
        });
        flacon.setLabel({ name: NAME, notes: labelNotes(NOTES) });
        const live = flacon as typeof flacon & { ready?: Promise<unknown> };
        (live.ready ?? live.labelsReady).then(() =>
          requestAnimationFrame(() => {
            if (!cancelled) setDrawn(true);
          }),
        );
        return afterIntro();
      })
      .then(() => {
        if (cancelled || !flacon) return;

        if (reduceMotion) {
          fill(NOTES.length);
          flacon.setBlended(true);
          setPoured(NOTES.length);
          setSealed(true);
          return;
        }

        flacon.setCapOpen(true);
        NOTES.forEach((note, i) => {
          later(() => {
            flacon?.pour(note.color);
            // The liquid rises as the stream lands
            later(() => {
              fill(i + 1);
              flacon?.ping();
              setPoured(i + 1);
            }, 520);
          }, firstPour + i * BETWEEN_POURS);
        });
        const done = firstPour + NOTES.length * BETWEEN_POURS;
        later(() => {
          flacon?.setCapOpen(false);
          flacon?.shake();
        }, done + 300);
        later(() => {
          flacon?.setBlended(true);
          flacon?.shine();
          setSealed(true);
        }, done + 1500);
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
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      stageEl.removeEventListener("pointermove", onMove);
      stageEl.removeEventListener("pointerleave", onLeave);
      flacon?.dispose();
    };
  }, []);

  return (
    <section ref={stage} className="hm-hero gold" aria-labelledby="hm-title">
      {/* The flacon's still, fetched with the page so it shows the moment the opening lifts */}
      <link rel="preload" as="image" href="/hero/flacon-still.avif" type="image/avif" fetchPriority="high" />
      <div className="wrap hm-hero-in">
        <h1 ref={title} id="hm-title" className="hm-title">
          <span className="hm-line-1">
            <span>Create your</span> <span>perfect</span>
          </span>
          <span className="hm-line-2">Perfume</span>
        </h1>

        <div className={"hm-flacon" + (drawn ? " is-drawn" : "") + (failed ? " is-flat" : "")}>
          <div
            ref={frame}
            className="hm-flacon-frame"
            role="img"
            aria-label={`A flacon being filled with ${NOTES.map((n) => n.name).join(", ")}`}
          />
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
