import { whenOpeningLifts } from "@/components/site/opening";

// Resolves once the page can be seen: at once when the opening isn't playing over it, otherwise
// as its cover starts to lift. Heavy work that isn't needed under the cover (flacon stills, the
// studio's scene) waits on this, so on a slow machine it never competes with the opening.
export function afterIntro(): Promise<void> {
  return new Promise((resolve) => {
    whenOpeningLifts(() => resolve());
  });
}

// An entrance is over within this long of the page being seen; anything timed to end later (a
// button's nudge seconds in, a countdown) is not one, and is not waited for
const ENTRANCE = 2500;
// However busy the page stays, nothing is kept waiting longer than this
const MOST = 5000;

const loaded = () =>
  new Promise<void>((resolve) => {
    if (document.readyState === "complete") resolve();
    else addEventListener("load", () => resolve(), { once: true });
  });

// The entrances running now, inside `scope` or on the whole page, have all finished
function entrances(scope?: Element | null): Promise<unknown> {
  const all = scope ? scope.getAnimations({ subtree: true }) : document.getAnimations();
  const running = all.filter((a) => {
    if (a.timeline !== document.timeline || a.playState === "finished" || a.playState === "idle") return false;
    const end = a.effect?.getComputedTiming().endTime;
    return typeof end === "number" && end <= ENTRANCE;
  });
  return Promise.all(running.map((a) => a.finished.catch(() => {})));
}

// A moment in which the page is neither busy nor being scrolled: three frames in a row that
// came on time, with no scrolling among them, and then the browser's own idle moment
function quiet(): Promise<void> {
  return new Promise((resolve) => {
    let last = performance.now();
    let scrolled = -Infinity;
    let calm = 0;
    const onScroll = () => {
      scrolled = performance.now();
    };
    addEventListener("scroll", onScroll, { passive: true, capture: true });
    const frame = () => {
      const now = performance.now();
      calm = now - last < 40 && now - scrolled > 250 ? calm + 1 : 0;
      last = now;
      if (calm < 3) return void requestAnimationFrame(frame);
      removeEventListener("scroll", onScroll, { capture: true });
      if ("requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout: 300 });
      else setTimeout(resolve, 0);
    };
    requestAnimationFrame(frame);
  });
}

/* Resolves once a page that has just arrived has come to rest: the opening has lifted, the
   window has loaded, the entrances that were running (inside `scope`, or anywhere) have
   finished, and there is a quiet moment in which nobody is scrolling.

   Building a flacon is the heaviest thing a page does (a WebGL scene, its shaders). Begun while
   the page was still arriving, it made the arrival stutter: on a phone, a refresh of the home
   page lagged from the first frame. Whatever builds one, and has no cover to build it under,
   waits on this first; a still or a skeleton stands in meanwhile. */
export function whenSettled(scope?: Element | null): Promise<void> {
  return afterIntro().then(
    () =>
      new Promise<void>((resolve) => {
        const cap = setTimeout(resolve, MOST);
        loaded()
          .then(() => entrances(scope))
          .then(quiet)
          .then(() => {
            clearTimeout(cap);
            resolve();
          });
      }),
  );
}
