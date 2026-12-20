/* Urban Virtue: the launch film.

   "One drop." The film grows out of the site's own opening: a drop of oil falls, and where it
   lands the next field floods in, with the same wavy surface as the site's.

     0.0   the opening itself, frame for frame (filmed by tools/opening/film.mjs)
     3.9   navy floods in: "Introducing", then "Build your own perfume" with the studio's flacon
           turning in the words
    10.3   the custom blend studio being used (filmed by film-studio.mjs), in a window, with
           the five steps named beside it and the camera moving to whatever is being done
    29.1   gold floods in: the new store, as a wall of pages, the collection, the bag, and the
           house's other pages
    44.3   navy floods in: the house's card, as the opening begins on

   Everything on the page is set from the time alone (window.seek), so any frame can be drawn
   in any order, and tools/launch/render.mjs photographs sixty of them for each second. The
   times the voice and the sounds keep to are in ../script.json, which this reads too.

   Every time written here, and in script.json, is for an opening four seconds long. The
   opening is played at whatever length it was filmed, and everything after it is moved by
   the difference (`shift`): film the opening again, longer or shorter, and the rest follows. */

"use strict";

const FPS = 60;
const W = 1920;
const H = 1080;

const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
// How far through the stretch from a to b the time t is, from 0 to 1
const prog = (t, a, b) => clamp((t - a) / (b - a));

// The curve of a CSS cubic-bezier(), as a function
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const fx = (u) => ((ax * u + bx) * u + cx) * u;
  const fy = (u) => ((ay * u + by) * u + cy) * u;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let u = x;
    for (let i = 0; i < 40; i++) {
      const at = fx(u);
      if (Math.abs(at - x) < 1e-7) break;
      if (at < x) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return fy(u);
  };
}

const E = {
  out: bezier(0.22, 1, 0.36, 1), // the site's own --ease
  inout: bezier(0.65, 0, 0.35, 1),
  leave: bezier(0.5, 0, 0.9, 0.35),
  surge: bezier(0.2, 0.55, 0.7, 0.45), // the oil, as in app/intro.css
  fall: bezier(0.5, 0, 1, 0.6), // the drop
  form: bezier(0.3, 1.5, 0.5, 1),
};

// ---------- Type

// Splits a line into letters that can rise into it one after another
function letters(el) {
  const text = el.textContent;
  el.textContent = "";
  return Array.from(text, (ch) => {
    const span = document.createElement("span");
    span.textContent = ch;
    el.appendChild(span);
    return span;
  });
}

// The letters rise in from `at`, and (if `out` is given) leave upward from then
function rise(spans, t, at, out = null, { each = 0.018, over = 0.55, leave = 0.012, gone = 0.38 } = {}) {
  spans.forEach((span, i) => {
    let y = (1 - E.out(prog(t, at + i * each, at + i * each + over))) * 112;
    if (out !== null) y -= E.leave(prog(t, out + i * leave, out + i * leave + gone)) * 118;
    span.style.transform = "translateY(" + y.toFixed(3) + "%)";
  });
}

// The home page's headline is cut as blocks: hard-edged copies in a deeper colour behind each
// letter. The same cut, for the film's largest words.
function cut(el, colour, steps, step) {
  const copies = [];
  for (let i = 1; i <= steps; i++) copies.push((0.55 * step * i).toFixed(2) + "px " + (0.85 * step * i).toFixed(2) + "px 0 " + colour);
  el.style.textShadow = copies.join(",");
}

// Comes in from below, and (if `out` is given) leaves upward
function enter(el, t, at, out = null, { by = 34, over = 0.6 } = {}) {
  const a = E.out(prog(t, at, at + over));
  const b = out === null ? 0 : E.leave(prog(t, out, out + 0.3));
  el.style.opacity = (a * (1 - b)).toFixed(4);
  el.style.transform = "translateY(" + ((1 - a) * by - b * by * 0.8).toFixed(2) + "px)";
}

function show(el, on) {
  el.style.visibility = on ? "visible" : "hidden";
}

// ---------- The flood: a field rising from under the frame, its top edge the oil's surface

// The surfaces of the site's own flood (tools/opening/waves.mjs)
const BAND = 197;
const SURFACES = {
  front: { rest: 0.3, slope: 0.3, swell: [[1.4, 0.15, 0.6], [3.1, 0.05, 2.1]], drift: [0, -0.07] },
  back: { rest: 0.14, slope: 0.3, swell: [[1.15, 0.12, 3.5], [3.4, 0.05, 0.4]], drift: [-0.06, 0] },
};
const FLOOD = 0.84;

// The outline of a sheet a fifth wider than the frame, `u` of the way through its rise
function sheet(surface, u) {
  const top = H - E.surge(u) * (H + BAND);
  const left = (-0.1 + lerp(surface.drift[0], surface.drift[1], u) * 1.2) * W;
  const points = [];
  for (let i = 0; i <= 32; i++) {
    const x = i / 32;
    let y = surface.rest + surface.slope * x;
    for (const [n, h, phase] of surface.swell) y += h * Math.sin(x * n * Math.PI * 2 + phase);
    points.push((left + x * 1.2 * W).toFixed(1) + "px " + (top + BAND * clamp(y)).toFixed(1) + "px");
  }
  return "polygon(" + points.join(",") + "," + (W + 400) + "px " + (H + 10) + "px,-400px " + (H + 10) + "px)";
}

// The scene floods in at `at`, a paler sheet a moment ahead of it
function flood(scene, lead, t, at) {
  const before = t < at - 0.05;
  const after = t >= at + FLOOD;
  show(scene, !before);
  show(lead, !before && !after);
  if (before) return;
  scene.style.clipPath = after ? "none" : sheet(SURFACES.front, prog(t, at, at + FLOOD));
  if (!after) lead.style.clipPath = sheet(SURFACES.back, prog(t, at - 0.008, at - 0.008 + FLOOD));
}

// The drop that brings a flood: it swells from its point where it hangs (if it has anywhere
// to hang), lets go at `at`, and stretches as it falls
function drop(el, t, at, { x, y, hangs = true, colour }) {
  const formed = hangs ? E.form(prog(t, at - 0.5, at - 0.24)) : 1;
  const fall = E.fall(prog(t, at, at + 0.32));
  show(el, t >= at - 0.5 && t < at + 0.34);
  el.style.fill = colour;
  el.style.transform =
    "translate(" + x + "px," + (y + fall * (H + 160 - y)).toFixed(2) + "px) scale(" + (formed * lerp(1, 0.8, fall)).toFixed(4) + "," + (formed * lerp(1, 1.45, fall)).toFixed(4) + ")";
}

// ---------- Footage: one picture for each frame, set by number

const waiting = [];
function still(img, url) {
  if (img.dataset.at === url) return;
  img.dataset.at = url;
  img.src = url;
  waiting.push(img.decode().catch(() => {}));
}
const frame = (folder, n, kind) => "/" + folder + "/f-" + String(n).padStart(5, "0") + "." + kind;

// ---------- The scenes

let script = null;
let studio = null;
let counts = { opening: 240, flacon: 450 };
// How much longer the opening is than the four seconds the times here were written for
let shift = 0;
const el = {};

// A strip of the wall: whole pages one under another, with the stretches where an email form
// stands left out (capture.mjs notes where they are), and the whole run twice over so the
// strip never comes to an end on screen
async function strip(holder) {
  const width = holder.clientWidth;
  const runs = [];
  for (const page of holder.dataset.pages.split(",")) {
    const url = "/shots/" + page + "/00-full-page.jpg";
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const note = await fetch("/shots/" + page + "/00-full-page.json").then((r) => (r.ok ? r.json() : { forms: [] }));
    const scale = width / picture.naturalWidth;
    let from = 0;
    for (const [top, bottom] of [...note.forms, [picture.naturalHeight, picture.naturalHeight]]) {
      if (top - from > 40) runs.push({ url, y: from * scale, height: (top - from) * scale, size: width });
      from = Math.max(from, bottom);
    }
  }
  for (const run of [...runs, ...runs]) {
    const part = document.createElement("div");
    part.style.height = run.height.toFixed(2) + "px";
    part.style.background = 'url("' + run.url + '") 0 ' + (-run.y).toFixed(2) + "px / " + run.size + "px auto no-repeat";
    holder.appendChild(part);
  }
}

// A card that shows only part of its picture: data-crop="left,top,width" in the picture's own pixels
function crop(img) {
  const [x, y, w] = img.dataset.crop.split(",").map(Number);
  const scale = img.parentElement.clientWidth / w;
  img.style.width = (img.naturalWidth * scale).toFixed(2) + "px";
  img.style.left = (-x * scale).toFixed(2) + "px";
  img.style.top = (-y * scale).toFixed(2) + "px";
}

function build() {
  for (const id of ["intro", "b1", "b2", "h1", "h2", "h3", "countword", "taps", "name", "claim"]) el[id] = letters($(id));
  el.words = Array.from(document.querySelectorAll("#word .rise"), letters);
  el.pages = Array.from(document.querySelectorAll("#s4d .card.pg"));
  el.steps = Array.from(document.querySelectorAll("#steps .step"));
  el.marks = Array.from(document.querySelectorAll("#marks i"));
  el.families = Array.from(document.querySelectorAll("#families .pill"));
  cut($("b2"), "#b08a32", 20, 2.1);
  cut($("h1"), "#b08a32", 14, 1.9);
  cut($("h2"), "#b08a32", 14, 1.9);
  cut($("count"), "#b08a32", 18, 2.1);
  document.querySelectorAll("#word .rise").forEach((w) => cut(w, "#b08a32", 13, 1.8));
  cut($("allin"), "#b08a32", 0, 0);
}

// The site's opening, as filmed and at the length it was filmed, until the navy has covered
// it. `real` is the film's own time; everything else here is given the time less `shift`.
function opening(real) {
  const on = real - shift < script.floods[0].at + FLOOD;
  show($("opening"), on);
  if (on) still($("opening"), frame("opening", Math.min(counts.opening - 1, Math.round(real * FPS)), "png"));
}

// 3.9 to 10.5: the announcement
function announcement(t) {
  const s2 = $("s2");
  const on = t >= 3.8 && t < 10.75;
  show(s2, on);
  if (!on) return;

  // "Introducing", and the line over it
  rise(el.intro, t, 4.55, 6.28);
  enter($("s2over"), t, 4.72, 6.2);

  // "Build your own / Perfume"
  const leave = 9.98;
  rise(el.b1, t, 6.66, leave);
  rise(el.b2, t, 6.8, leave + 0.04, { each: 0.03, over: 0.7 });

  // The flacon stands in the word, filling and turning once round (filmed by film-flacon.mjs,
  // shown here a little faster than it was filmed). As the studio's window arrives it goes to
  // where the flacon stands in that window.
  const flacon = $("flacon");
  const there = t >= 6.45;
  show(flacon, there);
  if (there) {
    still(flacon, frame("flacon", Math.min(counts.flacon - 1, Math.round((t - 6.5) * 1.6 * FPS < 0 ? 0 : (t - 6.5) * 1.6 * FPS)), "png"));
    const a = E.out(prog(t, 6.5, 7.3));
    const go = E.inout(prog(t, 10.0, 10.62));
    const x = lerp(0, 258, go);
    const y = lerp((1 - a) * 220, -232, go);
    const scale = lerp(lerp(0.9, 1, a), 0.5, go);
    flacon.style.transform = "translate(" + x.toFixed(2) + "px," + y.toFixed(2) + "px) scale(" + scale.toFixed(4) + ")";
    flacon.style.opacity = (prog(t, 6.5, 6.8) * (1 - prog(t, 10.4, 10.62))).toFixed(4);
  }

  // The three notes, named as they are in the studio
  const tags = [
    [$("tag1"), 372, 640, 7.35],
    [$("tag2"), 1262, 548, 7.6],
    [$("tag3"), 1232, 706, 7.85],
  ];
  for (const [tag, x, y, at] of tags) {
    const a = E.out(prog(t, at, at + 0.5));
    const b = E.leave(prog(t, leave - 0.1, leave + 0.2));
    tag.style.left = x + "px";
    tag.style.top = y + "px";
    tag.style.opacity = (a * (1 - b)).toFixed(4);
    tag.style.transform = "translateY(" + ((1 - a) * 26).toFixed(2) + "px) scale(" + lerp(0.9, 1, a).toFixed(4) + ")";
  }
  enter($("s2line"), t, 8.1, leave - 0.1);
}

// The camera's view of the studio footage for each stretch of the visit: [seconds into the
// footage it starts to move, seconds it takes, the left, top and width of what it shows]
const VIEWS = [
  [0, 0, 0, 0, 1920],
  [1.0, 0.95, 595, 232, 1325],
  [6.5, 0.95, 40, 170, 1150],
  [10.8, 0.85, 40, 420, 1130],
  [13.2, 0.95, 36, 290, 1212],
  [17.45, 1.15, 0, 0, 1920],
];
// The five steps, by the second of the footage each begins
const STEPS = [0.25, 6.7, 8.95, 10.85, 13.3];

// 10.2 on: the studio, used
function studioScene(t) {
  const s3 = $("s3");
  const on = t >= 10.15 && t < script.floods[1].at + FLOOD;
  show(s3, on);
  if (!on) return;
  const f = t - script.studio.at; // seconds into the footage
  const n = clamp(Math.round(f * FPS), 0, studio.frames - 1);
  still($("studio"), frame("studio", n, "jpg"));

  // The window arrives tilted and settles; it never quite stops moving
  const a = E.out(prog(t, 10.2, 11.5));
  const wrap = $("winwrap");
  const ry = lerp(-15, -4, a) + Math.sin(t * 0.52) * 1.3;
  const rx = lerp(7, 1.6, a) + Math.cos(t * 0.43) * 0.6;
  wrap.style.opacity = prog(t, 10.2, 10.6).toFixed(4);
  wrap.style.transform =
    "perspective(2400px) translateY(" + ((1 - a) * 150).toFixed(2) + "px) rotateY(" + ry.toFixed(3) + "deg) rotateX(" + rx.toFixed(3) + "deg) scale(" + lerp(0.9, 1, a).toFixed(4) + ")";

  // The camera
  let [, , x, y, w] = VIEWS[0];
  for (const [at, over, vx, vy, vw] of VIEWS.slice(1)) {
    const u = E.inout(prog(f, at, at + over));
    x = lerp(x, vx, u);
    y = lerp(y, vy, u);
    w = lerp(w, vw, u);
  }
  const zoom = 1244 / w;
  $("cam").style.transform = "scale(" + zoom.toFixed(5) + ") translate(" + (-x).toFixed(2) + "px," + (-y).toFixed(2) + "px)";

  // The film's own pointer, where the visit's pointer was, and a ring at each press
  const [px, py, down] = studio.pointer[n];
  const k = 4 / 3;
  const size = (1 / Math.sqrt(zoom)) * (down ? 0.86 : 1);
  const cursor = $("cursor");
  cursor.style.transform = "translate(" + (px * k).toFixed(2) + "px," + (py * k).toFixed(2) + "px) scale(" + size.toFixed(4) + ")";
  cursor.style.opacity = (prog(f, 0.7, 1.0) * (1 - prog(f, 18.2, 18.6))).toFixed(4);
  const pulse = $("pulse");
  const press = studio.presses.filter((p) => f >= p.at && f < p.at + 0.5).pop();
  show(pulse, Boolean(press));
  if (press) {
    const u = (f - press.at) / 0.5;
    pulse.style.transform = "translate(" + (press.x * k).toFixed(2) + "px," + (press.y * k).toFixed(2) + "px) scale(" + (lerp(0.25, 1, E.out(u)) / Math.sqrt(zoom)).toFixed(4) + ")";
    pulse.style.opacity = (1 - u).toFixed(4);
  }

  // The steps, named beside the window
  el.steps.forEach((step, i) => {
    const from = script.studio.at + STEPS[i];
    const to = i + 1 < STEPS.length ? script.studio.at + STEPS[i + 1] - 0.28 : null;
    enter(step, t, from, to, { by: 40 });
  });
  el.marks.forEach((mark, i) => {
    const done = prog(f, STEPS[i], STEPS[i] + 0.4);
    mark.style.background = done > 0 ? "#d2a845" : "#22345f";
    mark.style.opacity = (prog(t, 10.5, 11.0) * lerp(1, i + 1 < STEPS.length && f >= STEPS[i + 1] ? 0.45 : 1, 1)).toFixed(3);
    mark.style.transform = "scaleX(" + lerp(0.4, 1, E.out(done)).toFixed(4) + ")";
    mark.style.transformOrigin = "0 50%";
  });
}

// One beat of the store pushes the last off to the left
function push(el_, t, from, to) {
  const a = from === null ? 1 : E.inout(prog(t, from - 0.1, from + 0.5));
  const b = to === null ? 0 : E.inout(prog(t, to - 0.1, to + 0.5));
  const on = a > 0 && b < 1;
  show(el_, on);
  if (on) el_.style.transform = "translateX(" + ((1 - a) * W - b * W).toFixed(2) + "px)";
  return on;
}

function place(card, x, y, scale, turn, opacity = 1) {
  card.style.transform = "translate(" + x.toFixed(2) + "px," + y.toFixed(2) + "px) rotate(" + turn.toFixed(3) + "deg) scale(" + scale.toFixed(4) + ")";
  card.style.opacity = opacity.toFixed(4);
}

// 29.05 to 45.1: the store
function store(t) {
  // The beats of the store, each pushing the last away; the four pages named one after
  // another, by the moment each is named; and the moment every page is gathered
  const [p1, p2, p3] = script.store.pushes;
  const beats = { a: [null, p1], b: [p1, p2], c: [p2, p3], d: [p3, null] };
  const NAMED = script.store.named;
  const GATHER = script.store.gather;
  const from = script.floods[1].at;
  if (t < from - 0.1 || t >= script.floods[2].at + FLOOD) return;

  // A wall of the site's pages, each a strip moving its own way
  if (push($("s4a"), t, ...beats.a)) {
    const u = t - from;
    const wall = $("wall");
    wall.style.transform =
      "perspective(2600px) translateY(" + ((1 - E.out(prog(t, from, from + 1.3))) * 420).toFixed(2) + "px) rotateX(24deg) rotateY(-16deg) rotateZ(-9deg)";
    const strips = [
      [$("strip1"), 0, -260 - u * 118],
      [$("strip2"), 516, -1480 + u * 104],
      [$("strip3"), 1032, -120 - u * 132],
    ];
    for (const [strip, x, y] of strips) strip.style.transform = "translate(" + x + "px," + y.toFixed(2) + "px)";
    rise(el.h1, t, 29.78, 34.02, { each: 0.03 });
    rise(el.h2, t, 29.92, 34.06, { each: 0.03 });
    rise(el.h3, t, 30.2, 34.1, { each: 0.012 });
    enter($("hsub"), t, 32.85, 34.0);
  }

  // The collection: how many, in which families, and the shop itself scrolling by
  if (push($("s4b"), t, ...beats.b)) {
    const count = $("count");
    count.textContent = String(Math.round(47 * E.out(prog(t, 34.35, 35.35))));
    count.style.transform = "translateY(" + ((1 - E.out(prog(t, 34.3, 34.85))) * 60).toFixed(2) + "px)";
    rise(el.countword, t, 34.5);
    el.families.forEach((pill, i) => enter(pill, t, 34.7 + i * 0.05, null, { by: 22, over: 0.45 }));
    const a = E.out(prog(t, 34.3, 35.2));
    place($("shopcard"), 846 + (1 - a) * 260, 100, 1, lerp(5, -1.6, a));
    $("shopstrip").style.transform = "translateY(" + (-(10 + (t - 34.25) * 172)).toFixed(2) + "px)";
  }

  // A fragrance, the bag, and the two presses between them
  if (push($("s4c"), t, ...beats.c)) {
    rise(el.taps, t, 36.5, null, { each: 0.012 });
    const a = E.out(prog(t, 36.4, 37.2));
    const b = E.out(prog(t, 36.72, 37.5));
    place($("fragcard"), 150 - (1 - a) * 120, 292 + (1 - a) * 60, 0.92, lerp(-7, -3, a));
    place($("bagcard"), 770 + (1 - b) * 260, 322 + (1 - b) * 40, 0.92, lerp(8, 2.6, b));
    const tap = (pill, at) => {
      const u = prog(t, at, at + 0.42);
      enter(pill, t, at - 0.25, null, { by: 20, over: 0.4 });
      pill.style.transform += " scale(" + (1 - Math.sin(clamp(u) * Math.PI) * 0.09).toFixed(4) + ")";
    };
    tap($("tap1"), 37.0);
    tap($("tap2"), 37.7);
    const to = $("tapto");
    to.style.transform = "scaleX(" + E.out(prog(t, 37.25, 37.65)).toFixed(4) + ")";
    to.style.transformOrigin = "0 50%";
  }

  // The house's other pages, named one by one; then every page gathered into one frame
  if (push($("s4d"), t, ...beats.d)) {
    let k = 0;
    for (const at of NAMED.slice(1)) k += E.inout(prog(t, at - 0.12, at + 0.42));
    const g = (i) => E.out(prog(t, GATHER + i * 0.035, GATHER + 0.75 + i * 0.035));
    el.pages.forEach((card, i) => {
      // In the row: the page being named in the middle, its neighbours smaller either side
      const off = i - k;
      const rowX = W / 2 - 430 + off * 930;
      const rowY = 238;
      const rowScale = lerp(1, 0.82, clamp(Math.abs(off)));
      // Gathered: four along the top, four along the foot
      const col = i % 4;
      const row = i < 4 ? 0 : 1;
      const cellX = 52 + col * (430 + 32) + 215 - 430;
      const cellY = (row ? 756 : 82) + 121 - 242;
      const u = g(i);
      const fromX = i < 4 ? rowX : W + 200 + (i - 4) * 120;
      const fromY = i < 4 ? rowY : 760;
      place(card, lerp(fromX, cellX, u), lerp(fromY, cellY, u), lerp(i < 4 ? rowScale : 0.6, 0.5, u), lerp(i < 4 ? 0 : 6, 0, u), i < 4 ? lerp(lerp(1, 0.7, clamp(Math.abs(off))), 1, u) : 1);
    });
    el.words.forEach((word, i) => {
      // Each word is gone, all at once, as the next is named
      const next = i + 1 < NAMED.length ? NAMED[i + 1] - 0.3 : GATHER - 0.3;
      rise(word, t, NAMED[i] + 0.02, next, { each: 0.014, over: 0.5, leave: 0, gone: 0.3 });
    });
    const all = $("allin");
    const a = E.out(prog(t, GATHER + 0.12, GATHER + 0.7));
    all.style.opacity = prog(t, GATHER + 0.12, GATHER + 0.35).toFixed(4);
    all.style.transform = "translate(-50%,-50%) scale(" + lerp(0.8, 1, a).toFixed(4) + ")";
  }
}

// 44.3 on: the house's card
function card(t) {
  const from = script.floods[2].at;
  if (t < from - 0.1) return;
  const seal = $("seal");
  const a = E.out(prog(t, from + 0.55, from + 1.2));
  seal.style.opacity = prog(t, from + 0.55, from + 0.85).toFixed(4);
  seal.style.transform = "scale(" + lerp(0.7, 1, a).toFixed(4) + ") rotate(" + lerp(-18, 0, a).toFixed(3) + "deg)";
  rise(el.name, t, from + 0.72);
  enter($("houseline"), t, from + 1.05, null, { by: 12, over: 0.5 });
  rise(el.claim, t, from + 2.75, null, { each: 0.012 });
  const pill = $("addresspill");
  enter(pill, t, from + 3.9, null, { by: 18, over: 0.5 });
  // It never quite stands still
  $("scene-c").style.transform = "scale(" + (1 + 0.022 * E.inout(prog(t, from + 1, script.length))).toFixed(5) + ")";
}

function draw(real) {
  const [a, b, c] = script.floods;
  opening(real);
  const t = real - shift;
  flood($("scene-a"), $("lead-a"), t, a.at);
  announcement(t);
  studioScene(t);
  flood($("scene-b"), $("lead-b"), t, b.at);
  store(t);
  flood($("scene-c"), $("lead-c"), t, c.at);
  card(t);
  // What is wholly covered is not drawn
  show($("scene-a"), t >= a.at - 0.05 && t < b.at + FLOOD);
  show($("scene-b"), t >= b.at - 0.05 && t < c.at + FLOOD);
  // The first drop hangs from the emblem in the site's header; the others fall from above
  drop($("drop-a"), t, a.drop, { x: 832, y: 82, colour: "#101a31" });
  drop($("drop-b"), t, b.drop, { x: 960, y: -90, hangs: false, colour: "#d2a845" });
  drop($("drop-c"), t, c.drop, { x: 960, y: -90, hangs: false, colour: "#101a31" });
}

// Sets the whole film to `ms` and resolves once every picture it shows is ready to be drawn
window.seek = async (ms) => {
  draw(ms / 1000);
  const all = waiting.splice(0);
  await Promise.all(all);
};

window.ready = (async () => {
  [script, studio] = await Promise.all([fetch("/script.json").then((r) => r.json()), fetch("/studio/studio.json").then((r) => r.json())]);
  const sizes = await fetch("/counts.json").then((r) => r.json());
  counts = { ...counts, ...sizes };
  shift = counts.opening / FPS - script.opening.seconds;
  build();
  await document.fonts.ready;
  await Promise.all(Array.from(document.images, (img) => (img.getAttribute("src") ? img.decode().catch(() => {}) : null)));
  await Promise.all(Array.from(document.querySelectorAll(".strip"), strip));
  document.querySelectorAll("img[data-crop]").forEach(crop);
  await window.seek(0);
  return { length: script.length + shift, fps: FPS };
})();
