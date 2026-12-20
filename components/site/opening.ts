/* The opening's timetable and its two signals to the rest of the site. Shared by the opening
   itself (components/site/Intro.tsx) and by anything on a page that keeps time with it.

   <html data-intro> says where the opening is:
     (not set)          no script has run: there is no opening, the page is simply there
     "play"             the cover is down: the name is on its navy card and the drop hangs,
                        while the page behind it gets ready; nothing under it has started its
                        own entrance
     "play drop"        the drop has let go and the gold is filling the screen
     "play drop lift"   the gold has filled the screen and the cover is going: entrances begin
                        ("play drop lift land" when the name is on its way to the header's)
     "play skip"        the visitor pressed something before it finished: the cover fades at
                        once ("play drop skip" if the drop had let go)
     "seen after"       the cover has gone and the page's own entrances are still finishing
     "seen"             it has played this visit, or never will (reduced motion, forced colours) */

export const OPENING = {
  // sessionStorage: set once the opening has started, so it plays once per visit
  key: "uv_intro",
  // Sent to `document` as the cover starts to go
  event: "uv:intro-lift",
  // An element carrying this attribute asks the cover to stay down until the attribute is gone
  hold: "data-intro-hold",
  // On <html> while the page's own entrances are held: from the start until two frames after
  // the cover starts to go (see app/intro.css)
  hush: "data-hush",
  // Times in ms. The drop lets go this long after the cover's first frame, if nothing on the
  // page is asking it to wait by then (see `hold`): the heavy work of starting a page (the home
  // page's flacon above all) is done under a card that is standing still, and the gold then
  // fills a screen that has nothing else to do. A phone cannot do both at once without
  // dropping frames. It never hangs longer than `wait`.
  drop: 520,
  wait: 2400,
  // From the moment the drop lets go, the gold has filled the screen by this one, and the cover
  // may lift: keep it in step with the times in app/intro.css (tests/opening.test.ts checks).
  filled: 1180,
  // From the cover's first frame again: however slowly the page is arriving, the cover goes by now
  most: 3800,
  // From the drop: when the screen turns from mostly navy to mostly gold, for the phone's own
  // bars (--intro-turn in app/intro.css is the same moment)
  flood: 730,
  // How long the cover takes to go, and how long after that the page's entrances have finished
  out: 700,
  settle: 2000,
  // The card and the field, for the phone's bars: --navy-900 and --gold-600 in app/globals.css
  card: "#101a31",
  field: "#d2a845",
} as const;

// True while the cover is down and has not started to go
export function openingIsDown(): boolean {
  const state = (document.documentElement.dataset.intro ?? "").split(" ");
  return state.includes("play") && !state.includes("lift") && !state.includes("skip");
}

// How long the cover has been up, in ms: 0 where there is none, or before its first frame
export function openingAge(): number {
  const first = performance.getEntriesByName(OPENING.key, "mark")[0];
  return first ? performance.now() - first.startTime : 0;
}

// Runs `fn` once the page can be seen: at once when there is no cover over it, otherwise as the
// cover starts to lift. Returns a function that calls it off.
export function whenOpeningLifts(fn: () => void): () => void {
  if (!openingIsDown()) {
    fn();
    return () => {};
  }
  document.addEventListener(OPENING.event, fn, { once: true });
  return () => document.removeEventListener(OPENING.event, fn);
}
