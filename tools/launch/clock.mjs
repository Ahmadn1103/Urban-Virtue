// Urban Virtue: the clock the launch film's footage is filmed by. It is the same clock as
// tools/opening/film.mjs uses (kept in step with it by hand): the page is given a clock that
// only moves when it is told to, so every frame can be photographed however slowly the machine
// draws it, and the film comes out exact and smooth. One difference: an animation is finished
// when the clock is within a hundredth of a millisecond of its end (see setAnimations), which
// the studio's flying drops need.
//
//   await page.addInitScript(virtualClock)          before the page loads
//   await page.evaluate((ms) => window.advanceClock(ms), 1000 / 60)      for each frame

// Runs in the page before any of its own scripts
export function virtualClock() {
  const real = {
    frame: window.requestAnimationFrame.bind(window),
    timeout: window.setTimeout.bind(window),
    date: Date.now.bind(Date),
    now: performance.now.bind(performance),
    pause: Animation.prototype.pause,
    finish: Animation.prototype.finish,
  };
  const epoch = real.date();
  let clock = 0; // ms
  let next = 1;
  const timers = new Map();
  let frames = new Map();
  // A wait this short is somebody asking again in a moment whether a thing is done (the flacon
  // asks every 10 ms whether its shaders have compiled, where the browser cannot tell it). Before
  // the film starts these are let through on the real clock: the film's stands still then, and
  // the page would never finish arriving.
  const SHORT = 60;

  performance.now = () => clock;
  Date.now = () => epoch + clock;
  window.setTimeout = (fn, ms, ...args) => {
    const wait = Math.max(0, +ms || 0);
    timers.set(next, { at: clock + wait, fn, args, wait, set: real.now() });
    return next++;
  };
  window.setInterval = (fn, ms, ...args) => {
    const every = Math.max(1, +ms || 0);
    timers.set(next, { at: clock + every, fn, args, every, wait: every, set: real.now() });
    return next++;
  };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (fn) => {
    frames.set(next, fn);
    return next++;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);

  // An animation the page itself has paused stays where it is until the page plays it
  Animation.prototype.pause = function () {
    this.heldByPage = true;
    real.pause.call(this);
  };
  Animation.prototype.play = function () {
    this.heldByPage = false;
  };

  // Every animation is paused when first seen, and from then on set to where the clock says
  const known = new Map();
  function setAnimations() {
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue; // tied to scrolling, not to time
      let k = known.get(a);
      if (!k) {
        k = { from: clock, heldAt: null, over: false };
        known.set(a, k);
        real.pause.call(a);
        a.currentTime = 0;
      }
      if (k.over) continue;
      if (a.heldByPage) {
        if (k.heldAt === null) k.heldAt = clock;
        continue;
      }
      if (k.heldAt !== null) {
        k.from += clock - k.heldAt;
        k.heldAt = null;
      }
      const at = clock - k.from;
      const end = a.effect ? a.effect.getComputedTiming().endTime : Infinity;
      // The clock is a sum of sixtieths, so it can arrive a hair short of an animation's end
      // (749.9999999999993 for 750): the browser already counts that as over and stops listing
      // the animation, and it would never be finished. A hundredth of a millisecond is near enough.
      if (Number.isFinite(end) && at >= end - 0.01) {
        k.over = true;
        real.finish.call(a);
      } else if (a.currentTime !== at) a.currentTime = at;
    }
  }

  function runTimers() {
    // Everything due by now, in order; a timer may set another that is also due
    for (let guard = 0; guard < 10000; guard++) {
      let due = null;
      let id = 0;
      for (const [key, t] of timers) if (t.at <= clock && (!due || t.at < due.at)) (due = t), (id = key);
      if (!due) return;
      if (due.every) due.at += due.every;
      else timers.delete(id);
      if (typeof due.fn === "function") safely(() => due.fn(...due.args));
    }
  }

  // Before the film starts: the short waits whose time has passed on the real clock
  function runShortWaits() {
    const at = real.now();
    for (const [id, t] of Array.from(timers)) {
      if (t.wait === 0 || t.wait > SHORT || at - t.set < t.wait || !timers.has(id)) continue;
      if (t.every) t.set = at;
      else timers.delete(id);
      if (typeof t.fn === "function") safely(() => t.fn(...t.args));
    }
  }

  function runFrame() {
    const batch = frames;
    frames = new Map();
    for (const fn of batch.values()) safely(() => fn(clock));
  }

  // One of the page's callbacks failing must not stop the others, or the film
  function safely(run) {
    try {
      run();
    } catch (error) {
      console.error(error);
    }
  }

  // Before the film starts the clock stands at zero, but zero-delay timers, short waits and
  // animation frames still run, so the page can arrive and come to life under a frozen first
  // frame
  let filming = false;
  (function idle() {
    if (!filming) {
      runTimers();
      runShortWaits();
      runFrame();
    }
    setAnimations();
    real.frame(idle);
  })();

  // Puts the clock on by `ms`, then waits for the page to have drawn the result
  window.advanceClock = async (ms) => {
    filming = true;
    clock += ms;
    runTimers();
    runFrame();
    setAnimations();
    await new Promise((done) => real.timeout(done, 0));
    setAnimations();
    await new Promise((done) => real.frame(() => real.frame(done)));
    setAnimations();
  };
}
