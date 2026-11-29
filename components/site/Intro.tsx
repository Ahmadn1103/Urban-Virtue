import { Fragment, type CSSProperties } from "react";
import { site } from "@/content/site";
import { OPENING } from "./opening";
import { BOX, OVER, WORDMARK } from "./wordmark";
import "@/app/intro.css";

/* The opening. A navy card with the house's name in gold, as on its emblem; one drop of oil forms
   between the two words and falls; where it lands the gold rises and fills the screen, turning
   the name ivory as it passes; then the name draws up into its place in the header and the page
   is there, on the same gold.

   It is on screen from the first paint, while everything behind it loads: the name is drawn from
   outlines (wordmark.ts), not set in a web font, and every movement is a transform or an opacity,
   so it stays smooth while the browser is busy starting the page. The script below is written
   into the page itself and runs before anything is drawn. It plays the opening once per visit,
   never for a visitor who prefers reduced motion, and holds the last frame until the page behind
   is ready to be seen (see `ready`), so the cover lifts on a finished page. With no script there
   is no cover at all. The moves are in app/intro.css, and the times both keep to are in
   opening.ts. */

// A drop of oil, 100 wide and 140 high: the point at the top
const DROP = "M50 0C50 0 7 60 7 93a43 43 0 0 0 86 0C93 60 50 0 50 0Z";

// Everything the script needs is passed in: it is turned into text, so it can see nothing else
type Options = {
  key: string;
  event: string;
  hold: string;
  least: number;
  most: number;
  flood: number;
  out: number;
  settle: number;
  card: string;
  field: string;
  clock: string;
  words: string;
  name: string;
  base: number;
};

function opening(o: Options) {
  const doc = document;
  const root = doc.documentElement;
  const state = (value: string) => root.setAttribute("data-intro", value);

  let played = null;
  try {
    played = sessionStorage.getItem(o.key);
  } catch {}
  // Not a second time this visit, not for a visitor who asks for less motion, and not where the
  // visitor's own colours replace the page's (the opening is nothing but its colours)
  const without = "(prefers-reduced-motion: reduce), (forced-colors: active)";
  if (played || !window.matchMedia || matchMedia(without).matches) return state("seen");

  const start = () => {
    try {
      sessionStorage.setItem(o.key, "1");
    } catch {}
    state("play");

    // The opening's clock starts with the cover's first frame, not when this runs: on a slow
    // connection the stylesheet is still on its way, and nothing is drawn (or moves) until it
    // is in. The cover's own first animation says when that is; the first frame the browser
    // offers stands in for it until then.
    let began = -1;
    let over = false;
    const now = () => performance.now();
    const since = () => (began < 0 ? 0 : now() - began);
    const clock = (e: AnimationEvent) => {
      if (e.animationName !== o.clock) return;
      began = now();
      doc.removeEventListener("animationstart", clock, true);
    };
    doc.addEventListener("animationstart", clock, true);
    requestAnimationFrame(() => {
      if (began < 0) began = now();
    });

    // A phone colours its own bars to match the page: navy for the card, gold once it has filled
    const bars = doc.createElement("meta");
    bars.name = "theme-color";
    bars.content = o.card;
    doc.head.insertBefore(bars, doc.head.firstChild);

    // Ready: the fonts are in, nothing on the page is asking for more time (the home page's
    // flacon does, until it is drawn), and every picture in the first screen has arrived
    const ready = () => {
      if (doc.fonts && doc.fonts.status !== "loaded") return false;
      if (doc.querySelector("[" + o.hold + "]")) return false;
      for (const img of Array.from(doc.images)) {
        if (img.complete) continue;
        const box = img.getBoundingClientRect();
        if (box.width && box.bottom > 0 && box.top < window.innerHeight) return false;
      }
      return true;
    };

    // Where the two words must go to lie exactly on the name in the header: how far each moves
    // and how much it shrinks, left on <html> for the stylesheet. False if the header's name
    // cannot be found on screen, and then the words simply part.
    const landing = ["s", "ax", "ay", "bx", "by"];
    const land = () => {
      const name = doc.querySelector<HTMLElement>(o.name);
      const words = doc.querySelectorAll<HTMLElement>(o.words);
      if (!name || words.length !== 2) return false;
      const to = name.getBoundingClientRect();
      if (!to.width || to.bottom < 0 || to.top > window.innerHeight) return false;
      // An empty box set on the text's baseline says where that is
      const probe = doc.createElement("i");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      name.appendChild(probe);
      const baseline = probe.getBoundingClientRect().top;
      name.removeChild(probe);
      const size = parseFloat(getComputedStyle(name).fontSize);
      const a = words[0].getBoundingClientRect();
      const b = words[1].getBoundingClientRect();
      // The first word ends flush with the name's left edge, the second with its right, and
      // the top of each word's box that far above the baseline
      const top = baseline - o.base * size;
      const moves = [
        size / parseFloat(getComputedStyle(words[0]).fontSize),
        to.left - a.left + "px",
        top - a.top + "px",
        to.right - b.right + "px",
        top - b.top + "px",
      ];
      landing.forEach((k, i) => root.style.setProperty("--intro-" + k, String(moves[i])));
      return true;
    };

    // `how` is "lift" when the gold has filled the screen, "skip" when the visitor would not wait
    const end = (how: string) => {
      if (over) return;
      over = true;
      clearInterval(watch);
      doc.removeEventListener("animationstart", clock, true);
      skips.forEach((type) => removeEventListener(type, skip, true));
      bars.content = o.field;
      state("play " + how + (how === "lift" && land() ? " land" : ""));
      doc.dispatchEvent(new Event(o.event));
      setTimeout(() => {
        // After a lift the page's entrances are still running: "after" lasts until they are done
        state(how === "lift" ? "seen after" : "seen");
        bars.remove();
        landing.forEach((k) => root.style.removeProperty("--intro-" + k));
        if (how === "lift") setTimeout(() => state("seen"), o.settle);
      }, o.out);
    };

    const watch = setInterval(() => {
      const t = since();
      if (t >= o.flood) bars.content = o.field;
      if (t >= o.most || (t >= o.least && ready())) end("lift");
    }, 50);

    // A press, a key or a turn of the wheel means the visitor wants in
    const skips = ["pointerdown", "keydown", "wheel"];
    const skip = () => end(since() >= o.least ? "lift" : "skip");
    skips.forEach((type) => addEventListener(type, skip, true));
  };

  // A page opened in a background tab keeps its opening for when it is looked at
  if (doc.visibilityState === "hidden") {
    const shown = () => {
      if (doc.visibilityState === "hidden") return;
      doc.removeEventListener("visibilitychange", shown);
      start();
    };
    doc.addEventListener("visibilitychange", shown);
  } else start();
}

const OPTIONS: Options = {
  ...OPENING,
  // The animation the cover starts with, which does nothing but mark its first frame
  clock: "intro-clock",
  // The two words of the ivory name, and the name in the header they come to rest on
  words: ".intro-card-oil .intro-word",
  name: ".home-link .lockup-name",
  // How far the baseline lies below the top of a word's box, in ems
  base: (BOX - OVER) / 1000,
};

const SCRIPT = `(${opening.toString()})(${JSON.stringify(OPTIONS)})`;

// The name with the drop between its two words, and a line under it. Drawn twice: in gold on
// the navy card, and in ivory inside the oil, where it shows only as far as the oil has risen.
function Card({ kind }: { kind: "foil" | "oil" }) {
  let n = 0;
  return (
    <div className={"intro-card intro-card-" + kind}>
      <div className="intro-lockup">
        <div className="intro-name">
          {WORDMARK.map((word, w) => (
            <Fragment key={w}>
              {w > 0 && (
                <span className="intro-fall">
                  <svg className="intro-drop" viewBox="0 0 100 140">
                    <path d={DROP} />
                  </svg>
                </span>
              )}
              <span className={"intro-move intro-move-" + (w ? "b" : "a")}>
                <span className="intro-word">
                  {word.map((letter) => (
                    <span
                      key={n}
                      className="intro-letter"
                      style={{ width: letter.w / 1000 + "em", "--n": n++ } as CSSProperties}
                    >
                      <svg viewBox={`0 0 ${letter.w} ${BOX}`}>
                        <path d={letter.d} />
                      </svg>
                    </span>
                  ))}
                </span>
              </span>
            </Fragment>
          ))}
        </div>
        <p className="intro-line">
          <span>A house of fragrance</span>
          <span>{site.city}</span>
        </p>
      </div>
    </div>
  );
}

export default function Intro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div className="intro" aria-hidden="true">
        <div className="intro-rise intro-rise-back">
          <div className="intro-sheet" />
        </div>
        <Card kind="foil" />
        <div className="intro-rise intro-rise-front">
          <div className="intro-sheet">
            <div className="intro-fill" />
            <div className="intro-still-x">
              <div className="intro-still-y">
                <Card kind="oil" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
