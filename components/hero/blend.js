/* Urban Virtue: the custom blend studio.
   Drives the studio markup in CustomBlend.tsx: the organ (every fragrance the house will blend,
   from Square by way of lib/organ.ts), the formula (which of them, and how many parts of each), the
   name on the label, sealing the blend and adding it to the bag.
   The 3D flacon is in flacon.js; the arithmetic (parts, accords, colours) is in lib/catalog.

   This file owns the contents of #slots, #accordBreakdown, #actions, #organGroup, #noteGrid
   and #botanicalStage: React renders those containers empty and never touches what is inside. */

import { afterIntro, whenSettled } from "@/lib/afterIntro";
import {
  ACCORDS,
  MAX,
  MAX_PARTS,
  MIN,
  SIZES,
  accordsOf,
  formulaName,
  formulaNumber,
  labelNotes,
  mixColor,
  partsLabel,
  tierFills,
} from "@/lib/catalog";
import { blendQuery, parseBlendQuery } from "@/lib/blend-link";
import { lookOfLine, renderStills } from "@/lib/flaconStills";

const ALL = "all";

let stopActive = null;

// Boots the studio on the current DOM and returns stop(), which removes every global listener,
// animation loop, timer and the WebGL flacon. Starting again (React remount, StrictMode,
// client-side navigation back to the studio) first stops the previous run.
// `notes`: the fragrances on the organ, in order (lib/organ.ts)
export function startCustomBlend({ notes }) {
  if (stopActive) stopActive();

  let alive = true;
  const cleanups = [];
  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  }
  // Animation loops stop rescheduling once this run is stopped
  function raf(fn) {
    if (alive) requestAnimationFrame(fn);
  }

  const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The organ shows every perfume; only these can be chosen
  const open = notes.filter((n) => !n.off);
  const byId = new Map(open.map((n) => [n.id, n]));
  const groups = [...new Set(notes.map((n) => n.group))];

  // ---------- State
  // A blend can arrive in the address (?notes=…&parts=…&size=…&name=…): see lib/blend-link
  const preset = parseBlendQuery(window.location.search, (id) => byId.has(id));
  const state = {
    picks: preset.notes, // note ids, in the order poured
    parts: Object.fromEntries(preset.notes.map((id, i) => [id, preset.parts[i]])), // id -> 1..MAX_PARTS
    size: preset.size,
    phase: "build", // 'build' | 'mixing' | 'done'
    auto: false, // "Surprise me" is choosing
    full: false,
    added: false,
    adding: false,
    cartError: "",
    customName: preset.name,
    copied: false,
    group: ALL, // the family open on the organ
    search: "",
  };

  let timers = [];
  const $ = (id) => document.getElementById(id);
  const el = {
    slots: $("slots"),
    count: $("count"),
    resetBtn: $("resetBtn"),
    status: $("status"),
    actions: $("actions"),
    grid: $("noteGrid"),
    group: $("organGroup"),
    search: $("organSearch"),
    none: $("organNone"),
    surprise: $("surprise"),
    blendBox: $("blendBox"),
    bottle: $("bottle"),
    frame: $("frame"),
    botanicalStage: $("botanicalStage"),
    accordBreakdown: $("accordBreakdown"),
    customNameInput: $("customNameInput"),
  };
  if (el.customNameInput) el.customNameInput.value = state.customName;

  // Real-time 3D flacon, loaded after the studio controls so the page is usable straight away
  // (the bottle skeleton shows until its first frame). Falls back to a still where WebGL is
  // unavailable. Until it arrives every flacon call is skipped, then it catches up with the state.
  let flacon = null;
  // Building the scene (its shaders above all) is the heaviest step, so it waits until the page
  // has arrived and come to rest: the page's own entrances and the first taps on the note organ
  // are not held up by it. (A browser with no idle callback, Safari, used to build it at once.)
  Promise.all([afterIntro().then(() => import("./flacon")), whenSettled()])
    .then(([{ createFlacon3D }]) => {
      if (!alive) return;
      flacon = createFlacon3D({
        host: el.frame,
        sizes: SIZES,
        sizeId: state.size,
        reduceMotion,
      });
      if (state.phase !== "build") flacon.setBlended(true);
      paintBottle();
    })
    .catch(() => {
      if (alive) el.bottle.classList.add("no-webgl");
    });

  // On wide screens the studio fills exactly one screen below the drop notice and the header
  function measureChrome() {
    const bar = document.querySelector(".announcement-bar");
    const header = document.querySelector(".site-header");
    const h = (bar ? bar.offsetHeight : 0) + (header ? header.offsetHeight : 0);
    document.documentElement.style.setProperty("--chrome-h", h + "px");
  }
  measureChrome();
  on(window, "resize", measureChrome);
  // The notice can be closed, which changes the height
  const chromeWatch = new MutationObserver(measureChrome);
  chromeWatch.observe(document.body, { childList: true });
  cleanups.push(() => chromeWatch.disconnect());

  function find(id) {
    return byId.get(id);
  }
  function chosen() {
    return state.picks.map(find);
  }
  function partsOf(list) {
    return list.map((c) => state.parts[c.id] || 1);
  }
  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }
  function blendName(list) {
    return formulaName(list, state.customName);
  }
  function currentSize() {
    return SIZES.filter((z) => z.id === state.size)[0] || SIZES[0];
  }
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  }

  // ---------- Bottle & stage
  function paintBottle() {
    const list = chosen();
    const n = list.length;
    const parts = partsOf(list);
    const mixed = mixColor(list, parts);

    if (flacon) {
      flacon.setLiquid(
        list.map((c) => c.color),
        tierFills(parts),
        mixed,
      );
      flacon.setCapOpen(state.phase === "build" && n > 0);
      flacon.setSize(state.size);
    }
    paintLabel(list);
  }

  // The label printed on the glass
  function paintLabel(list) {
    if (!flacon) return;
    // An empty flacon carries the house's label as it is; the blend's name is printed on it
    // once there is a blend to name
    flacon.setLabel(list.length ? { name: blendName(list), notes: labelNotes(list) } : { name: "", notes: "" });
  }

  function pour(color) {
    if (flacon) flacon.pour(color);
    later(() => {
      if (flacon) flacon.ping();
    }, 850);
  }

  // ---------- Accord balance
  // The rows are built once and then updated in place, so each bar slides to its new length
  let accordRows = null;
  function renderAccords() {
    if (!el.accordBreakdown) return;
    const list = chosen();
    const accords = accordsOf(list, partsOf(list));
    if (!accordRows) {
      el.accordBreakdown.innerHTML = ACCORDS.map(
        (a) =>
          '<div class="accord-row"><span class="accord-name">' +
          a.label +
          '</span><span class="accord-track"><span></span></span><span class="accord-val">0%</span></div>',
      ).join("");
      accordRows = [].map.call(el.accordBreakdown.children, (row) => ({
        bar: row.querySelector(".accord-track span"),
        val: row.querySelector(".accord-val"),
      }));
    }
    ACCORDS.forEach((a, i) => {
      accordRows[i].bar.style.transform = "scaleX(" + accords[a.key] / 100 + ")";
      accordRows[i].val.textContent = accords[a.key] + "%";
    });
  }

  // The chosen notes, named beside the flacon
  function renderBotanicals() {
    if (!el.botanicalStage) return;
    const list = chosen();
    const places = ["pos-top-left", "pos-top-right", "pos-crown"];
    el.botanicalStage.innerHTML = list
      .map(
        (note, i) =>
          '<div class="botanical-aura-item ' +
          (places[i] || places[0]) +
          '" style="--c:' +
          note.color +
          ";animation-delay:" +
          i * 0.12 +
          's"><span class="botanical-badge"><i class="bead"></i><span class="botanical-tag">' +
          escapeHtml(note.name) +
          "</span></span></div>",
      )
      .join("");
  }

  // ---------- Formula slots
  function renderSlots() {
    const list = chosen();
    const locked = state.phase !== "build" || state.auto;
    let html = "";

    for (let k = 0; k < MAX; k++) {
      const c = list[k];
      if (c) {
        const parts = state.parts[c.id] || 1;
        const name = escapeHtml(c.name);
        html +=
          '<li><div class="slot is-full" style="--c:' +
          c.color +
          '">' +
          '<span class="slot-num">' +
          c.family +
          (locked
            ? ""
            : '<button class="slot-x" type="button" data-remove="' +
              c.id +
              '" aria-label="Remove ' +
              name +
              '">&#10005;</button>') +
          "</span>" +
          '<span class="slot-name"><i class="bead"></i><span>' +
          name +
          "</span></span>" +
          '<span class="slot-parts" role="group" aria-label="How much ' +
          name +
          '">' +
          '<button type="button" data-part="-1" data-id="' +
          c.id +
          '" aria-label="Less ' +
          name +
          '"' +
          (locked || parts <= 1 ? " disabled" : "") +
          ">&minus;</button>" +
          '<span class="slot-count">' +
          parts +
          (parts === 1 ? " part" : " parts") +
          "</span>" +
          '<button type="button" data-part="1" data-id="' +
          c.id +
          '" aria-label="More ' +
          name +
          '"' +
          (locked || parts >= MAX_PARTS ? " disabled" : "") +
          ">+</button>" +
          "</span>" +
          '<span class="slot-bar"></span></div></li>';
      } else {
        html +=
          '<li><div class="slot"><span class="slot-num">Fragrance ' +
          (k + 1) +
          '</span><span class="slot-empty">' +
          (k === MAX - 1 ? "Optional" : "Choose from the organ") +
          '</span><span class="slot-bar"></span></div></li>';
      }
    }

    el.slots.innerHTML = html;
    el.count.textContent = list.length + " of " + MAX;
    if (el.resetBtn) el.resetBtn.disabled = list.length === 0 && !state.customName;
  }

  function statusText() {
    const n = state.picks.length;
    if (state.phase === "done") return blendName(chosen()) + " is sealed and ready.";
    if (state.phase === "mixing") return "Sealing and blending.";
    if (state.auto) return "Choosing three fragrances for you.";
    if (!open.length) return "The organ is being refilled. Please come back shortly.";
    if (state.full) return "The flacon is full. Remove one to change it.";
    if (n === 0) return "Choose your first fragrance from the organ.";
    if (n === 1) return "Add a second fragrance to blend.";
    if (n === 2) return "Ready to blend, or add a third.";
    return "Ready to blend. Use + and − to set how much of each.";
  }

  function renderActions() {
    const n = state.picks.length;
    const list = chosen();

    if (state.phase === "build") {
      // No button until there is enough to blend: the line above says what to do. The empty span
      // keeps the loading skeleton from coming back.
      if (n < MIN) {
        el.actions.innerHTML = "<span hidden></span>";
        return;
      }
      const ready = !state.auto;
      el.actions.innerHTML =
        '<button class="btn btn-primary btn-wide' +
        (ready ? " is-ready" : "") +
        '" type="button" data-act="mix"' +
        (ready ? "" : " disabled") +
        '><span class="btn-text">Blend and seal</span></button>';
      return;
    }

    if (state.phase === "mixing") {
      el.actions.innerHTML =
        '<button class="btn btn-primary btn-wide" type="button" disabled>' +
        '<span class="spinner"></span>Sealing and blending\u2026</button>';
      return;
    }

    const parts = partsOf(list);
    el.actions.innerHTML =
      '<div class="result"><strong>' +
      escapeHtml(blendName(list)) +
      "</strong><p>Formula No. " +
      formulaNumber(list) +
      ", " +
      currentSize().label +
      ". " +
      escapeHtml(partsLabel(list, parts).replace(/\.$/, "")) +
      '.</p><div class="result-bar">' +
      list.map((c, i) => '<span style="flex:' + parts[i] + ";background:" + c.color + '"></span>').join("") +
      "</div></div>" +
      (state.added
        ? '<a class="btn btn-primary btn-wide" href="/bag"><span class="btn-text">Added. View your bag</span></a>'
        : '<button class="btn btn-primary btn-wide is-ready" type="button" data-act="cart"' +
          (state.adding ? " disabled" : "") +
          '><span class="btn-text">' +
          (state.adding ? "Adding to bag\u2026" : "Add to bag, " + currentSize().price) +
          "</span></button>") +
      (state.cartError ? '<p class="cart-error" role="alert">' + escapeHtml(state.cartError) + "</p>" : "") +
      '<div class="btn-row">' +
      '<button class="btn btn-small" type="button" data-act="edit">Adjust</button>' +
      '<button class="btn btn-small" type="button" data-act="share">' +
      (state.copied ? "Link copied" : "Copy link") +
      "</button>" +
      '<button class="btn btn-small" type="button" data-act="reset">Start again</button>' +
      "</div>";
  }

  // ---------- The organ: the family that is open, or whatever the search finds in all of them
  const tiles = {};
  const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const searchable = new Map(notes.map((n) => [n.id, plain([n.name, n.group, n.family, n.detail].join(" "))]));

  function buildNotes() {
    const words = plain(state.search).split(/\s+/).filter(Boolean);
    const shown = notes.filter((n) =>
      words.length ? words.every((w) => searchable.get(n.id).includes(w)) : state.group === ALL || n.group === state.group,
    );
    const headed = words.length > 0 || state.group === ALL;
    let group = null;

    el.grid.innerHTML = shown
      .map((nt) => {
        const head =
          headed && nt.group !== group ? '<li class="note-tier"><span>' + escapeHtml((group = nt.group)) + "</span></li>" : "";
        return (
          head +
          '<li><button class="note' +
          (nt.off ? " is-off" : "") +
          '" type="button" data-id="' +
          escapeHtml(nt.id) +
          '" aria-pressed="false" style="--c:' +
          nt.color +
          '"><span class="note-img"><i class="bead"></i></span><span class="note-meta"><span class="note-name">' +
          escapeHtml(nt.name) +
          '</span><span class="note-fam">' +
          (nt.off || nt.family) +
          '</span><span class="note-origin">' +
          escapeHtml(nt.detail) +
          "</span></span></button></li>"
        );
      })
      .join("");
    el.grid.scrollTop = 0;
    el.none.hidden = shown.length > 0;
    el.none.textContent = notes.length
      ? "Nothing on the organ matches that. Try a note such as rose, amber or leather."
      : "The organ is being refilled. Please come back shortly.";

    Object.keys(tiles).forEach((id) => delete tiles[id]);
    el.grid.querySelectorAll(".note").forEach((b) => (tiles[b.dataset.id] = b));
  }

  function buildGroups() {
    const option = (value, label, count) =>
      '<option value="' + escapeHtml(value) + '">' + escapeHtml(label) + " (" + count + ")</option>";
    el.group.innerHTML =
      option(ALL, "All fragrances", notes.length) +
      groups.map((g) => option(g, g, notes.filter((n) => n.group === g).length)).join("");
    el.group.value = state.group;
  }

  function renderNotes() {
    const n = state.picks.length;
    const locked = state.phase !== "build" || state.auto;

    notes.forEach((nt) => {
      const b = tiles[nt.id];
      if (!b) return;
      const idx = state.picks.indexOf(nt.id);
      const isOn = idx >= 0;
      b.setAttribute("aria-pressed", String(isOn));
      b.classList.toggle("is-dim", !isOn && !nt.off && (n >= MAX || locked));
      b.disabled = locked || Boolean(nt.off);

      const img = b.querySelector(".note-img");
      let badge = img.querySelector(".note-badge");
      const label = String(idx + 1);

      if (isOn && !badge) {
        badge = document.createElement("span");
        badge.className = "note-badge";
        badge.textContent = label;
        img.appendChild(badge);
      } else if (isOn && badge.textContent !== label) {
        badge.textContent = label;
      } else if (!isOn && badge) {
        badge.remove();
      }
    });

    el.surprise.disabled = state.auto || state.phase === "mixing" || open.length < MIN;
  }

  function renderSteps() {
    const n = state.picks.length;
    const active = state.phase === "done" ? 3 : n >= MIN ? 2 : 1;
    [].forEach.call(document.querySelectorAll("#steps li"), (li) => {
      const k = +li.dataset.step;
      li.classList.toggle("is-active", k === active);
      li.classList.toggle("is-done", k < active);
    });
  }

  function render() {
    paintBottle();
    renderBotanicals();
    renderSlots();
    renderNotes();
    renderActions();
    renderSteps();
    renderAccords();
    el.status.textContent = statusText();
  }

  // ---------- Actions
  function add(id) {
    if (state.picks.length >= MAX || state.picks.indexOf(id) >= 0) return;
    const first = state.picks.length === 0;
    state.picks = state.picks.concat([id]);
    if (!state.parts[id]) state.parts[id] = 1;
    state.full = false;

    if (first) {
      // Let the cap lift before the first pour
      render();
      later(() => pour(find(id).color), 250);
    } else {
      pour(find(id).color);
      render();
    }
  }

  function remove(id) {
    if (state.phase !== "build" || state.auto) return;
    state.picks = state.picks.filter((p) => p !== id);
    delete state.parts[id];
    state.full = false;
    render();
  }

  function toggle(id) {
    if (state.phase !== "build" || state.auto) return;
    if (state.picks.indexOf(id) >= 0) {
      remove(id);
    } else if (state.picks.length >= MAX) {
      state.full = true;
      el.status.textContent = statusText();
      el.blendBox.classList.remove("shake-x");
      void el.blendBox.offsetWidth;
      el.blendBox.classList.add("shake-x");
    } else {
      add(id);
    }
  }

  // One part more or less of a note: the flacon's layers and the accords follow at once
  function setPart(id, delta) {
    if (state.phase !== "build" || state.auto || state.picks.indexOf(id) < 0) return;
    const next = Math.min(Math.max((state.parts[id] || 1) + delta, 1), MAX_PARTS);
    if (next === state.parts[id]) return;
    state.parts[id] = next;
    paintBottle();
    renderSlots();
    renderAccords();
    el.status.textContent = statusText();
    // The slot was redrawn: put the keyboard back on the button that was pressed
    const again = el.slots.querySelector('[data-part="' + delta + '"][data-id="' + id + '"]');
    const other = el.slots.querySelector('[data-part="' + -delta + '"][data-id="' + id + '"]');
    (again && !again.disabled ? again : other)?.focus();
  }

  function mix() {
    if (state.picks.length < MIN || state.phase !== "build" || state.auto) return;
    clearTimers();
    state.phase = "mixing";
    state.full = false;
    state.added = false;
    state.cartError = "";
    render();

    if (flacon) flacon.shake();
    later(() => {
      if (flacon) flacon.setBlended(true);
    }, 1050);
    later(() => {
      state.phase = "done";
      render();
      if (flacon) flacon.shine();
    }, 2100);
  }

  function edit() {
    clearTimers();
    state.phase = "build";
    state.added = false;
    state.copied = false;
    state.cartError = "";
    if (flacon) flacon.setBlended(false);
    render();
  }

  function reset() {
    clearTimers();
    flyingAnimations.forEach((a) => {
      try {
        a.cancel();
      } catch (e) {}
    });
    flyingAnimations = [];
    document.querySelectorAll(".drop-fly").forEach((d) => d.remove());
    Object.keys(flying).forEach((k) => delete flying[k]);

    state.picks = [];
    state.parts = {};
    state.phase = "build";
    state.auto = false;
    state.full = false;
    state.added = false;
    state.copied = false;
    state.cartError = "";
    state.customName = "";
    if (el.customNameInput) el.customNameInput.value = "";
    if (flacon) flacon.reset();
    render();
  }

  // Three fragrances chosen at random, each of a different character where there are enough
  function surprise() {
    if (state.auto) return;
    reset();
    const shuffled = open
      .map((n) => [Math.random(), n])
      .sort((a, b) => a[0] - b[0])
      .map(([, n]) => n);
    const pool = [];
    shuffled.forEach((n) => {
      if (pool.length < MAX && !pool.some((p) => p.family === n.family)) pool.push(n);
    });
    shuffled.forEach((n) => {
      if (pool.length < MAX && !pool.includes(n)) pool.push(n);
    });
    state.auto = true;
    render();
    pool.forEach(({ id }, k) => {
      later(() => flyThenAdd(id), 350 + k * 1200);
    });
    later(() => {
      state.auto = false;
      render();
    }, 4500);
  }

  // A drop arcs from the fragrance's tile into the neck of the flacon, then it is added. One in a
  // family that is not open has no tile: its drop leaves from "Surprise me".
  const flying = {};
  let flyingAnimations = [];
  function flyThenAdd(id) {
    const tile = tiles[id];
    const c = find(id);
    if (!c || flying[id]) return;

    if (reduceMotion || !document.body.animate) {
      add(id);
      return;
    }

    const from = (tile ? tile.querySelector(".note-img") : el.surprise).getBoundingClientRect();
    const to = el.frame.getBoundingClientRect();
    const neck = flacon ? flacon.neckPoint() : { x: to.left + to.width / 2, y: to.top + to.height * 0.2 };
    const x0 = from.left + from.width / 2;
    const y0 = from.top + from.height / 2;
    const x1 = neck.x;
    const y1 = neck.y;

    flying[id] = true;
    const d = document.createElement("span");
    d.className = "drop-fly";
    d.style.background = c.color;
    document.body.appendChild(d);

    const mx = (x0 + x1) / 2;
    const my = Math.min(y0, y1) - 130;
    const steps = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * mx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * my + t * t * y1;
      steps.push({
        transform:
          "translate(" + x + "px," + y + "px) rotate(" + (-45 + t * 90) + "deg) scale(" + (1 + Math.sin(t * Math.PI) * 0.6) + ")",
        opacity: t > 0.94 ? 0 : 1,
      });
    }

    const a = d.animate(steps, { duration: 750, easing: "cubic-bezier(.4,0,.3,1)" });
    flyingAnimations.push(a);
    a.onfinish = () => {
      d.remove();
      flying[id] = false;
      const idx = flyingAnimations.indexOf(a);
      if (idx >= 0) flyingAnimations.splice(idx, 1);
      if (state.phase === "build") add(id);
    };
  }

  function pick(id) {
    if (state.phase !== "build" || state.auto) return;
    const inFlight = Object.keys(flying).filter((k) => flying[k]).length;
    if (state.picks.indexOf(id) < 0 && state.picks.length + inFlight < MAX) {
      flyThenAdd(id);
    } else {
      toggle(id);
    }
  }

  // ---------- The bag (server-side, see app/api/bag)
  function setBagCount(n) {
    window.dispatchEvent(new CustomEvent("uv:bag-count", { detail: n }));
  }

  async function addToBag() {
    if (state.adding || state.added || state.phase !== "done") return;
    state.adding = true;
    state.cartError = "";
    renderActions();

    try {
      const res = await fetch("/api/bag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: state.picks,
          parts: partsOf(chosen()),
          size: state.size,
          inscription: state.customName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't add this blend. Please try again.");
      setBagCount(data.count);
      // Draw the bag's picture of this flacon now, so the bag page opens with it ready
      const line = data.items && data.items.find((i) => i.id === data.itemId);
      if (line) setTimeout(() => renderStills([lookOfLine(line)]).catch(() => {}), 300);
      // The formula may have been adjusted or reset while the request was in flight
      if (state.phase === "done") state.added = true;
    } catch (err) {
      state.cartError =
        err instanceof TypeError ? "We couldn't reach the server. Check your connection and try again." : err.message;
    } finally {
      state.adding = false;
      if (state.phase === "done") renderActions();
    }
  }

  // The address of this exact blend, for sharing or coming back to
  function blendUrl() {
    const list = chosen();
    const query = blendQuery({
      notes: state.picks,
      parts: partsOf(list),
      size: state.size,
      name: state.customName.trim(),
    });
    return window.location.origin + "/custom-studio?" + query;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(blendUrl());
    } catch (e) {
      // Clipboard blocked: put the link in the address bar instead, where it can be copied by hand
      window.history.replaceState(null, "", blendUrl());
    }
    state.copied = true;
    if (state.phase === "done") renderActions();
    later(() => {
      state.copied = false;
      if (state.phase === "done") renderActions();
    }, 2400);
  }

  // ---------- Events (delegated: the contents are redrawn often)
  el.grid.addEventListener("click", (e) => {
    const b = e.target.closest(".note");
    if (b) pick(b.dataset.id);
  });
  el.slots.addEventListener("click", (e) => {
    const part = e.target.closest("[data-part]");
    if (part) return setPart(part.dataset.id, Number(part.dataset.part));
    const x = e.target.closest("[data-remove]");
    if (x) remove(x.dataset.remove);
  });
  el.actions.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "mix") mix();
    else if (act === "edit") edit();
    else if (act === "reset") reset();
    else if (act === "cart") addToBag();
    else if (act === "share") copyLink();
  });
  el.surprise.addEventListener("click", surprise);
  el.group.addEventListener("change", () => {
    state.group = el.group.value;
    state.search = el.search.value = "";
    buildNotes();
    renderNotes();
  });
  el.search.addEventListener("input", () => {
    state.search = el.search.value;
    buildNotes();
    renderNotes();
  });
  if (el.resetBtn) el.resetBtn.addEventListener("click", reset);

  // The name on the label
  if (el.customNameInput) {
    el.customNameInput.addEventListener("input", (e) => {
      state.customName = e.target.value;
      paintLabel(chosen());
      if (el.resetBtn) el.resetBtn.disabled = state.picks.length === 0 && !state.customName;
      // A new name is a different flacon, so it can be added to the bag again
      if (state.phase === "done") {
        state.added = false;
        state.cartError = "";
        renderActions();
      }
    });
  }

  buildGroups();
  buildNotes();
  render();

  // ---------- The flacon follows the pointer on the stage
  const stage = document.querySelector(".stage");
  const fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine && stage && el.bottle) {
    stage.addEventListener("pointermove", (e) => {
      const r = el.bottle.getBoundingClientRect();
      if (flacon) flacon.pointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    });
    stage.addEventListener("pointerleave", () => {
      if (flacon) flacon.pointerLeave();
    });
  }

  function stop() {
    alive = false;
    cleanups.forEach((fn) => fn());
    clearTimers();
    flyingAnimations.forEach((a) => {
      try {
        a.cancel();
      } catch (e) {}
    });
    document.querySelectorAll(".drop-fly").forEach((d) => d.remove());
    if (flacon) flacon.dispose();
    if (stopActive === stop) stopActive = null;
  }
  stopActive = stop;
  return stop;
}
