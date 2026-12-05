// Resolves once the opening cover (components/site/Intro) has lifted, or at once when it is not
// playing (already seen this visit, or reduced motion). The heavy work (three.js, the WebGL scene,
// shader compiles, flacon stills) waits on this, so on a slow machine it never competes with the
// opening for the main thread and the opening plays smoothly, logo and all.
export function afterIntro(): Promise<void> {
  const d = document.documentElement;
  if (d.dataset.intro === "seen" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      observer.disconnect();
      clearTimeout(fallback);
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (d.dataset.intro === "seen") done();
    });
    observer.observe(d, { attributes: true, attributeFilter: ["data-intro"] });
    // The Intro script marks the page at 2.35s; never wait much past that
    const fallback = setTimeout(done, 3000);
  });
}
