/* The opening's timetable and its two signals to the rest of the site. Shared by the opening
   itself (components/site/Intro.tsx) and by anything on a page that keeps time with it.

   <html data-intro> says where the opening is:
     (not set)     no script has run: there is no opening, the page is simply there
     "play"        the cover is down and playing; nothing under it has started its own entrance
     "play lift"   the gold has filled the screen and the cover is going: entrances begin
                   ("play lift land" when the name is on its way to the header's)
     "play skip"   the visitor pressed something before it finished: the cover fades at once
     "seen after"  the cover has gone and the page's own entrances are still finishing
     "seen"        it has played this visit, or never will (reduced motion, forced colours) */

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
  // Times in ms from the cover's first frame. The gold has filled the screen by this one: keep
  // it in step with the times in app/intro.css (tests/opening.test.ts checks that it is).
  least: 1700,
  // However slowly the page is arriving, the cover goes by now
  most: 3000,
  // When the screen turns from mostly navy to mostly gold, for the phone's own bars
  flood: 1250,
  // How long the cover takes to go, and how long after that the page's entrances have finished
  out: 700,
  settle: 2000,
  // The card and the field, for the phone's bars: --navy-900 and --gold-600 in app/globals.css
  card: "#101a31",
  field: "#d2a845",
} as const;

// Runs `fn` once the page can be seen: at once when there is no cover over it, otherwise as the
// cover starts to lift. Returns a function that calls it off.
export function whenOpeningLifts(fn: () => void): () => void {
  if (document.documentElement.dataset.intro !== "play") {
    fn();
    return () => {};
  }
  document.addEventListener(OPENING.event, fn, { once: true });
  return () => document.removeEventListener(OPENING.event, fn);
}
