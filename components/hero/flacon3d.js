/* Urban Virtue: Real-time 3D Flacon
   A WebGL model of the house's rectangular glass flacon in its three volumes
   (30 / 50 / 100 ml): thick glass walls and base, a gold sprayer and tall gold
   cap, a layered liquid fill and the Urban Virtue emblem printed on the glass.
   Driven imperatively by blend.js through the handle createFlacon3D returns.
   It is lit and coloured to stand on the site's gold fields, with no ground under
   it: the flacon hangs in front of whatever is behind its transparent canvas.
*/

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ROOM_SRC } from "./room";

// Physical proportions in centimetres, modelled on the boutique's flacons
const FLACONS = {
  30: { w: 3.5, h: 5.8, d: 2.2, capR: 0.62, capH: 3.0 },
  50: { w: 4.2, h: 6.9, d: 2.6, capR: 0.72, capH: 3.6 },
  60: { w: 4.2, h: 6.9, d: 2.6, capR: 0.72, capH: 3.6 },
  100: { w: 5.2, h: 8.8, d: 3.3, capR: 0.88, capH: 4.4 },
};
const LARGEST = FLACONS[100];

const SWAP_TIME = 1.15; // seconds for one half-turn of the size carousel
const CAP_TIME = 0.9; // seconds for the cap to glide off, or back on

const LABEL_W = 800;
const LABEL_H = 980;

// How many of the screen's own pixels a live flacon may fill. A phone's canvas is small, so
// within this it is drawn at the screen's full density (it was drawn at half of an iPhone's,
// and looked it: stepped edges, a soft label). A desktop's is large, and is held to about what
// it always was (1.5 times the CSS pixel).
const FINE = 1.3e6;

/* ---------- The room

   The flacon's glass and gold are lit by a small studio room (three.js's RoomEnvironment),
   filtered into the blurred copies a physically based material reads from. Working that out
   in the browser was the heaviest part of building a flacon, and on a phone it held the page
   still. It always comes out the same, so tools/flacon/bake-room.mjs works it out once and
   the result is loaded as a picture: public/hero/room-env.webp. The picture is read once per
   page, however many flacons are built.

   The room's lamps are far brighter than white. Each pixel is three mantissas (the picture's
   top half) and one shared power of two (the bottom half, as a grey), which are put back
   together here as the half floats the materials sample. */
const roomLoading = {};

// Shared with flacon2026.js, which loads its light tent (baked the same way) through it
export function loadRoom(src = ROOM_SRC) {
  roomLoading[src] ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onerror = () => reject(new Error("The room's picture did not arrive"));
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight / 2;
        // The map is four faces high, and a face is a power of two
        if (!w || !Number.isInteger(Math.log2(h))) throw new Error("Not the room's picture");
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h * 2;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, w, h * 2).data;
        const data = new Uint16Array(w * h * 4);
        const one = THREE.DataUtils.toHalfFloat(1);
        // For each power of two in the picture, the half float of every mantissa
        const tables = {};
        for (let i = 0; i < w * h; i++) {
          const at = i * 4;
          const power = px[(w * h + i) * 4];
          let table = tables[power];
          if (!table) {
            table = tables[power] = new Uint16Array(256);
            const scale = Math.pow(2, power - 128) / 255;
            for (let m = 1; m < 256; m++) table[m] = THREE.DataUtils.toHalfFloat(m * scale);
          }
          data[at] = table[px[at]];
          data[at + 1] = table[px[at + 1]];
          data[at + 2] = table[px[at + 2]];
          data[at + 3] = one;
        }
        resolve({ data, width: w, height: h });
      } catch (err) {
        reject(err);
      }
    };
    img.src = src;
  });
  return roomLoading[src];
}

// The room as a texture for one renderer, laid out as three.js lays out its filtered maps
export function roomTexture(room) {
  const texture = new THREE.DataTexture(room.data, room.width, room.height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.CubeUVReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// A turn of the page's own between two pieces of work, so neither holds it still for long
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function damp(a, b, lambda, dt) {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

// Wall, base and shoulder thicknesses of a flacon, plus the inner cavity
function anatomy(spec) {
  const t = 0.11 + spec.w * 0.012;
  const base = spec.h * 0.1;
  const shoulder = 0.32;
  const cavBottom = base + 0.04;
  const cavTop = spec.h - shoulder;
  const capSeat = spec.h + 0.12;
  const lift = 0.9 + spec.capH * 0.12;
  return {
    t,
    base,
    cavBottom,
    cavTop,
    fullH: (cavTop - cavBottom) * 0.88,
    capSeat,
    lift,
    // Height the camera frames: body + seated cap + room for the lifted cap
    frameH: capSeat + spec.capH + lift + 0.4,
  };
}

// Edge-weighted glass: nearly clear face-on, denser and paler at grazing angles, with
// specular highlights kept bright regardless of the base opacity.
function glassMaterial({ side, opacity, edge, tint = 0xfff4dc }) {
  const m = new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0,
    roughness: 0.03,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.6,
    transparent: true,
    opacity,
    depthWrite: false,
    side,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float uvFres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.0, 0.98, 0.93), uvFres);
      float uvSpec = dot(totalSpecular, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.a = clamp(max(diffuseColor.a + uvFres * ${edge.toFixed(2)}, uvSpec * 1.3), 0.0, 0.94);
      #include <opaque_fragment>`
    );
  };
  return m;
}

function cssFont(varName, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

// Draw text shrunk to fit maxW
function printText(ctx, text, x, y, size, maxW, font, color, spacing) {
  let s = size;
  ctx.letterSpacing = spacing + "px";
  ctx.font = font.replace("{s}", s);
  while (ctx.measureText(text).width > maxW && s > 12) {
    s -= 1;
    ctx.font = font.replace("{s}", s);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Split "A · B · C" over two lines when one line would force the type too small
function splitNotes(ctx, notes, maxW) {
  if (ctx.measureText(notes).width <= maxW) return [notes];
  const parts = notes.split(" · ");
  if (parts.length < 2) return [notes];
  const cut = Math.ceil(parts.length / 2);
  return [parts.slice(0, cut).join(" · "), parts.slice(cut).join(" · ")];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A flat navy plate in the emblem's colours with large ivory and gold lettering, so the
// print reads at a glance over any liquid colour behind the glass
function drawLabel(ctx, logo, fonts, text, volume) {
  const cx = LABEL_W / 2;
  const navy = "#14213d";
  const ivory = "#fbf7ec";
  const gold = "#dfb35e";
  const plateTop = 250;
  ctx.clearRect(0, 0, LABEL_W, LABEL_H);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Plate
  roundRect(ctx, 14, plateTop, LABEL_W - 28, LABEL_H - plateTop - 20, 44);
  ctx.fillStyle = navy;
  ctx.fill();

  // Official emblem medallion, overlapping the top of the plate
  const r = 150;
  const ey = 160;
  ctx.beginPath();
  ctx.arc(cx, ey, r, 0, Math.PI * 2);
  ctx.fillStyle = navy;
  ctx.fill();
  if (logo && logo.complete && logo.naturalWidth) {
    const n = logo.naturalWidth;
    const sr = n * 0.47;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, ey, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, n / 2 - sr, logo.naturalHeight / 2 - sr, sr * 2, sr * 2, cx - r, ey - r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, ey, r, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = gold;
  ctx.stroke();

  const maxW = LABEL_W - 120;
  printText(ctx, text.name.toUpperCase(), cx, 462, 124, maxW, "600 {s}px " + fonts.display, ivory, 1);

  // Notes: one or two lines, kept large
  const notesFont = "500 {s}px " + fonts.body;
  ctx.letterSpacing = "2px";
  ctx.font = notesFont.replace("{s}", 50);
  const lines = splitNotes(ctx, text.notes.toUpperCase(), maxW);
  let y = lines.length > 1 ? 540 : 556;
  lines.forEach((line) => {
    printText(ctx, line, cx, y, 50, maxW, notesFont, gold, 2);
    y += 60;
  });

  // A short gold rule
  const dy = lines.length > 1 ? 656 : 628;
  ctx.fillStyle = gold;
  ctx.fillRect(cx - 70, dy - 3, 140, 6);

  printText(ctx, "EXTRAIT DE PARFUM", cx, dy + 112, 66, maxW, "500 {s}px " + fonts.display, ivory, 5);
  printText(ctx, volume, cx, dy + 190, 50, maxW, "500 {s}px " + fonts.body, gold, 3);
}

function buildFlacon(spec, shared) {
  const { w, h, d, capR, capH } = spec;
  const a = anatomy(spec);
  const root = new THREE.Group();
  const body = new THREE.Group(); // everything that scales in / out on a size change
  root.add(body);

  // Glass body: far walls first, liquid, then near walls so the fill reads through the glass
  const outerGeo = new RoundedBoxGeometry(w, h, d, 6, Math.min(0.34, d * 0.14));
  outerGeo.translate(0, h / 2, 0);
  const glassBack = new THREE.Mesh(outerGeo, shared.glassBack);
  glassBack.renderOrder = 1;
  const glassFront = new THREE.Mesh(outerGeo, shared.glassFront);
  glassFront.renderOrder = 5;

  const baseGeo = new RoundedBoxGeometry(w - a.t * 2, a.base, d - a.t * 2, 4, 0.14);
  baseGeo.translate(0, a.base / 2 + 0.04, 0);
  const base = new THREE.Mesh(baseGeo, shared.glassBase);
  base.renderOrder = 2;

  // Liquid: three stacked tiers, one per poured note, each as tall as its share of the blend
  const liqGeo = new THREE.BoxGeometry(w - a.t * 2 - 0.03, 1, d - a.t * 2 - 0.03);
  liqGeo.translate(0, 0.5, 0);
  const tiers = shared.liquid.map((mat) => {
    const m = new THREE.Mesh(liqGeo, mat);
    m.renderOrder = 3;
    m.visible = false;
    body.add(m);
    return m;
  });

  // Neck, crimped collar, sprayer actuator and dip tube
  const neckR = capR * 0.62;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(neckR, neckR, 0.34, 40), shared.glassFront);
  neck.position.y = h + 0.13;
  neck.renderOrder = 5;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(capR * 0.8, capR * 0.84, 0.46, 48), shared.gold);
  collar.position.y = h + 0.38;
  const actR = capR * 0.52;
  const actuator = new THREE.Mesh(new THREE.CylinderGeometry(actR, actR, 0.46, 40), shared.gold);
  actuator.position.y = h + 0.84;
  const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), shared.nozzle);
  nozzle.position.set(0, h + 0.88, actR + 0.002);
  const tubeH = h - a.cavBottom - 0.15;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, tubeH, 10), shared.tube);
  tube.position.y = a.cavBottom + 0.15 + tubeH / 2;
  tube.renderOrder = 4;

  // Tall gold cap with a softened top edge
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(capR - 0.03, 0),
    new THREE.Vector2(capR, 0.04),
    new THREE.Vector2(capR, capH - 0.14),
  ];
  for (let i = 1; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2);
    profile.push(new THREE.Vector2(capR - 0.14 + Math.cos(t) * 0.14, capH - 0.14 + Math.sin(t) * 0.14));
  }
  profile.push(new THREE.Vector2(0, capH));
  const cap = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), shared.gold);
  const capPivot = new THREE.Group();
  capPivot.position.y = a.capSeat;
  capPivot.add(cap);

  // Printed emblem label on the front face
  const canvas = document.createElement("canvas");
  canvas.width = LABEL_W;
  canvas.height = LABEL_H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = shared.anisotropy;
  const lw = w * 0.82;
  const lh = lw * (LABEL_H / LABEL_W);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(lw, lh),
    // Unlit and outside tone mapping so the print keeps its exact colours and contrast
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  label.position.set(0, a.cavBottom + (a.cavTop - a.cavBottom) * 0.5, d / 2 + 0.006);
  label.renderOrder = 6;

  body.add(glassBack, base, tube, glassFront, neck, collar, actuator, nozzle, capPivot, label);

  return {
    spec,
    a,
    root,
    body,
    tiers,
    capPivot,
    canvas,
    ctx: canvas.getContext("2d"),
    texture,
    label,
    // Position on the size carousel: 0 = front and centre, ±PI = hidden at the back
    theta: Math.PI,
    from: Math.PI,
    to: Math.PI,
    t0: 0,
  };
}

// still: no render loop or observers; the caller poses the flacon, then settle() + snapshot()
// liquidOpacity: how solid the perfume is; lower it where something behind the flacon should
// show through (the home page's headline)
export function createFlacon3D({ host, sizes, sizeId, logoSrc, reduceMotion, still = false, liquidOpacity = 0.92 }) {
  const canvas = document.createElement("canvas");
  canvas.className = "flacon-canvas";
  canvas.setAttribute("aria-hidden", "true");

  // How many of the screen's pixels to each CSS pixel. Live: as many as the screen has, up to
  // three, while the canvas stays within FINE; never fewer than 1.5 on a dense screen. A phone
  // gets its full density; a desktop's large canvas about what it always had. Stills are drawn
  // once, so they are drawn finely (and no larger than a phone can snapshot quickly).
  const dpr = window.devicePixelRatio || 1;
  const ratioFor = (w, h) => {
    const within = Math.sqrt((still ? FINE * 2 : FINE) / Math.max(1, w * h));
    if (still) return Math.min(3, Math.max(2, dpr), Math.max(2, within));
    return Math.max(1, Math.min(dpr, 3, Math.max(1.5, within)));
  };
  // Edges are smoothed on screens whose pixels do not hide them, on a phone or tablet (whose
  // graphics chip smooths at little cost, and where the flacon is small and its edges fine),
  // and on stills. A dense desktop screen is left as it was: there it costs more than it shows.
  // "default" lets laptops stay on the integrated GPU instead of waking the discrete one.
  const touch = !!window.matchMedia && matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: still || dpr < 1.5 || touch,
    alpha: true,
    powerPreference: "default",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const box = host.getBoundingClientRect();
  renderer.setPixelRatio(ratioFor(box.width, box.height));
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  // The room it reflects arrives as a picture (see "The room" above); until it has, nothing is
  // compiled or drawn. Should the picture fail, the room is worked out here, as it used to be.
  let roomMap = null;
  let roomTarget = null;
  const lit = loadRoom().then(
    (room) => {
      if (disposed) return;
      roomMap = roomTexture(room);
      scene.environment = roomMap;
    },
    () => {
      if (disposed) return;
      const pmrem = new THREE.PMREMGenerator(renderer);
      roomTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = roomTarget.texture;
      pmrem.dispose();
    },
  );

  const camera = new THREE.PerspectiveCamera(24, 3 / 4, 0.5, 300);

  const key = new THREE.DirectionalLight(0xfff1dc, 1.6);
  key.position.set(-6, 14, 9);
  const rim = new THREE.DirectionalLight(0xffe2b8, 1.1);
  rim.position.set(8, 6, -6);
  const sweep = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(key, rim, sweep, new THREE.AmbientLight(0xffffff, 0.25));

  const shared = {
    anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()),
    glassBack: glassMaterial({ side: THREE.BackSide, opacity: 0.07, edge: 0.2 }),
    glassFront: glassMaterial({ side: THREE.FrontSide, opacity: 0.1, edge: 0.4 }),
    glassBase: glassMaterial({ side: THREE.FrontSide, opacity: 0.22, edge: 0.24, tint: 0xfff0cc }),
    gold: new THREE.MeshPhysicalMaterial({
      color: 0xd2a347,
      metalness: 1,
      roughness: 0.24,
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.3,
    }),
    nozzle: new THREE.MeshBasicMaterial({ color: 0x1a1208 }),
    tube: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.32, depthWrite: false }),
    liquid: [0, 1, 2].map(
      () =>
        new THREE.MeshPhysicalMaterial({
          color: 0xc88a55,
          emissive: 0xc88a55,
          emissiveIntensity: 0.6,
          roughness: 0.14,
          clearcoat: 0.5,
          envMapIntensity: 0.22,
          transparent: true,
          opacity: liquidOpacity,
          // Outside tone mapping, like the label, so a note keeps the colour it has on the page
          toneMapped: false,
          depthWrite: false,
        })
    ),
  };

  const turn = new THREE.Group(); // pointer / drag / shake rotation, pivoting on the base
  scene.add(turn);

  const flacons = {};
  sizes.forEach((z) => {
    const f = buildFlacon(FLACONS[z.id], shared);
    f.volume = z.label.toUpperCase() + " · " + z.volume;
    f.root.visible = false;
    turn.add(f.root);
    flacons[z.id] = f;
  });

  // Pour stream from above into the neck
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 1, 14).translate(0, 0.5, 0),
    new THREE.MeshPhysicalMaterial({ color: 0xc88a55, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, depthWrite: false })
  );
  stream.renderOrder = 4;
  stream.visible = false;
  turn.add(stream);

  // ---------- Live state
  const timer = new THREE.Timer();
  // Two clocks, in seconds. `life` is the wall's. `time` is the flacon's own, which every move
  // below is timed by: it keeps with the wall's until a caller asks for a faster pace, and then
  // runs `pace` times as fast, so a whole sequence (pour, fill, seal) can be hurried without
  // retiming each move. `ahead` is how far it has run on.
  let life = 0;
  let time = 0;
  let pace = 1;
  let ahead = 0;
  let raf = 0;
  // sizes may be any subset (the home hero builds only the 50 ml): fall back to the first built
  const order = sizes.map((z) => z.id);
  let active = flacons[sizeId] || flacons[50] || flacons[order[0]];
  active.theta = active.from = active.to = 0;

  const tiers = [0, 1, 2].map(() => ({ h: 0, target: 0, color: new THREE.Color(0xc88a55), goal: new THREE.Color(0xc88a55) }));
  let liquidColors = [];
  let mixedColor = new THREE.Color(0xc88a55);
  let blended = false;
  let capOpen = false;
  // How far the cap has lifted, 0 to 1, and the glide it is on: from, to, and when it set off
  let capLift = 0;
  let capFrom = 0;
  let capTo = 0;
  let capT0 = 0;
  let pourAt = -1;
  let pourColor = new THREE.Color();
  let shakeAt = -1;
  let pingAt = -1;
  let shineAt = -1;

  let pointerOn = false;
  let pointerYaw = 0;
  let pointerPitch = 0;
  let yaw = 0;
  let pitch = 0;
  let dragYaw = 0;
  let dragVel = 0;
  let dragging = false;
  let lastDragAt = -10;
  let lastX = 0;

  let frameH = anatomy(active.spec).frameH;
  let labelText = { name: "Your Blend", notes: "Pick 2 to 3 notes" };

  // The flacon sways while something is happening and for a while after. Then it comes to rest
  // facing front and stops drawing, until wake() says something has changed.
  const REST_AFTER = 12; // seconds of quiet before it is at rest
  let lastActivity = 0;
  let woke = true;
  // Pointer follow only needs frames while the tilt eases toward the cursor (damp rate 5:
  // under 0.1% left after 1.5 s), not the full sway-and-rest cycle a real change gets
  const POINTER_TAIL = 1.5;
  let pointerAt = -Infinity;
  let pointerWoke = false;

  // Shaders compile in the background (KHR_parallel_shader_compile) before the first frame,
  // so building the flacon doesn't freeze the page; the canvas stays transparent until then
  let compiled = false;
  let disposed = false;
  let frameWaiters = [];

  // Held: the flacon is behind something that hides it (the opening's cover), and whatever it
  // drew there would be taken from the frames of what is in front. It draws the frames it owes
  // (the first, which says it is ready, and one after a change of size) and no others, until
  // setHeld(false).
  let held = false;
  let owed = false;

  // ---------- Label printing
  const fonts = {
    display: cssFont("--font-oswald", "Oswald, 'Arial Narrow', sans-serif"),
    body: cssFont("--font-jost", "Jost, Futura, 'Segoe UI', sans-serif"),
  };
  const logo = new Image();
  logo.decoding = "async";
  logo.src = logoSrc;

  function printLabels() {
    Object.keys(flacons).forEach((id) => {
      const f = flacons[id];
      drawLabel(f.ctx, logo, fonts, labelText, f.volume);
      f.texture.needsUpdate = true;
    });
    wake();
  }
  printLabels();
  const logoReady = new Promise((resolve) => {
    logo.onload = logo.onerror = resolve;
  }).then(printLabels);
  const fontsReady =
    document.fonts && document.fonts.ready
      ? Promise.all([
          document.fonts.load("600 124px " + fonts.display),
          document.fonts.load("500 66px " + fonts.display),
          document.fonts.load("500 50px " + fonts.body),
        ])
          .catch(() => {})
          .then(printLabels)
      : Promise.resolve();
  // Resolves once the label can print with its real fonts and emblem
  const labelsReady = Promise.all([logoReady, fontsReady]);

  // ---------- Sizing & visibility
  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ratio = ratioFor(r.width, r.height);
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    // A change of size empties the canvas: it is owed a frame even while held
    owed = true;
    wake();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) wake();
  });
  io.observe(host);

  // ---------- Drag to spin
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    dragVel = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("is-dragging");
    wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    dragYaw += dx * 0.012;
    dragVel = dx * 0.012 * 60;
    lastDragAt = time;
    wake();
  });
  const endDrag = () => {
    dragging = false;
    lastDragAt = time;
    canvas.classList.remove("is-dragging");
    wake();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // ---------- Render loop
  function kick() {
    if (!still && compiled && !disposed && !raf && (!held || owed)) raf = requestAnimationFrame(tick);
  }

  // Something changed: draw again, and count the quiet from now
  function wake() {
    woke = true;
    kick();
  }

  // The pointer moved: draw until the tilt has caught up, without restarting the quiet count
  function pointerWake() {
    pointerWoke = true;
    kick();
  }

  // Resolves once a frame has been drawn after this call
  function nextDrawnFrame() {
    return new Promise((resolve) => {
      frameWaiters.push(resolve);
      owed = true;
      kick();
    });
  }

  function tick() {
    raf = 0;
    if (!visible) return;
    timer.update();
    const real = Math.min(timer.getDelta(), 1 / 30);
    const dt = real * pace;
    ahead += dt - real;
    // The wall's clock counts only what is drawn: the time a flacon spends being built, held
    // behind the opening or out of sight is not lived through in one jump when it next draws
    life += real;
    time = life + ahead;
    if (woke) {
      lastActivity = life;
      woke = false;
    }
    if (pointerWoke) {
      pointerAt = life;
      pointerWoke = false;
    }
    step(dt);
    renderer.render(scene, camera);
    owed = false;
    if (!drawn) {
      // First real frame is up: lets the page fade out its loading skeleton
      drawn = true;
      canvas.classList.add("is-drawn");
      firstFrameUp();
    }
    if (frameWaiters.length) {
      const waiting = frameWaiters;
      frameWaiters = [];
      waiting.forEach((resolve) => resolve());
    }
    // At rest nothing is moving, so there is nothing to draw until wake(). Held, nothing is
    // drawn that is not owed.
    if (!held && (dragging || life - lastActivity < REST_AFTER + 1.5 || life - pointerAt < POINTER_TAIL)) {
      raf = requestAnimationFrame(tick);
    }
  }

  // Advance every animation by dt seconds and pose the scene
  function step(dt) {
    const motion = reduceMotion ? 0 : 1;
    // The sway dies away over the last four seconds before rest. It keeps the wall's time, as
    // the cap's bob does: neither hurries when the rest of the flacon is asked to.
    const sway = 1 - THREE.MathUtils.smoothstep(life - lastActivity, REST_AFTER - 4, REST_AFTER);

    // Camera framing eases between sizes so larger flacons genuinely read larger
    const own = anatomy(active.spec).frameH;
    frameH = damp(frameH, anatomy(LARGEST).frameH * 0.25 + own * 0.75, 5, dt);
    // Headroom so the floating cap (bob + pointer tilt) never touches the canvas top
    const viewH = frameH / 0.86;

    // Size carousel: flacons ride a turntable behind the stage. On a size change the
    // current one swings out along the arc to the back while the next swings in from
    // the opposite side, each turning as it travels and shrinking toward the back.
    const radius = viewH * camera.aspect * 0.3;
    Object.keys(flacons).forEach((id) => {
      const f = flacons[id];
      const u = reduceMotion ? 1 : Math.min(1, (time - f.t0) / SWAP_TIME);
      f.theta = f.from + (f.to - f.from) * easeInOutCubic(u);
      const near = (1 + Math.cos(f.theta)) / 2;
      const s = Math.pow(near, 0.7);
      f.root.visible = s > 0.02;
      f.root.position.set(Math.sin(f.theta) * radius, 0, (Math.cos(f.theta) - 1) * radius);
      f.root.rotation.y = f.theta * 0.75;
      f.body.scale.setScalar(Math.max(s, 0.0001));
    });
    const lookY = frameH * 0.45;
    const dist = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, lookY + viewH * 0.16, dist);
    camera.lookAt(0, lookY, 0);

    // Liquid tiers rise, drain and blend
    let stack = 0;
    tiers.forEach((tier, k) => {
      tier.h = damp(tier.h, tier.target, reduceMotion ? 60 : 2.6, dt);
      tier.color.lerp(tier.goal, 1 - Math.exp(-(blended ? 2.2 : 6) * dt));
      // Mostly self-lit, so each layer keeps the colour of its note instead of bleaching under the lamps
      shared.liquid[k].color.copy(tier.color).multiplyScalar(0.28);
      shared.liquid[k].emissive.copy(tier.color);
      Object.keys(flacons).forEach((id) => {
        const f = flacons[id];
        const m = f.tiers[k];
        const hh = tier.h * f.a.fullH;
        m.visible = hh > 0.01;
        m.scale.y = Math.max(hh, 0.001);
        m.position.y = f.a.cavBottom + stack * f.a.fullH;
      });
      stack += tier.h;
    });

    // Cap floats aside while pouring. It glides there and back, setting off gently and
    // settling gently (it used to start at full speed), and bobs only as far as it has lifted.
    if (capLift !== capTo) {
      const u = reduceMotion ? 1 : Math.min(1, (time - capT0) / CAP_TIME);
      capLift = u >= 1 ? capTo : capFrom + (capTo - capFrom) * easeInOutCubic(u);
    }
    Object.keys(flacons).forEach((id) => {
      const f = flacons[id];
      const bob = Math.sin(life * 2.1) * 0.06 * motion * sway * capLift;
      f.capPivot.position.set(capLift * (f.spec.capR * 2.4 + 0.3), f.a.capSeat + capLift * f.a.lift + bob, 0);
      f.capPivot.rotation.z = -capLift * 0.32;
    });

    // Pour stream: grows down from above, holds, then falls in from the top
    if (pourAt >= 0) {
      const u = (time - pourAt) / 1.25;
      if (u >= 1) {
        pourAt = -1;
        stream.visible = false;
      } else {
        const top = active.a.frameH + 6;
        const surface = active.a.cavBottom + stack * active.a.fullH;
        const span = top - surface;
        let lo = surface;
        let hi = top;
        if (u < 0.42) lo = top - span * (u / 0.42);
        else if (u > 0.58) hi = top - span * ((u - 0.58) / 0.42);
        stream.visible = true;
        stream.position.y = lo;
        stream.scale.y = Math.max(hi - lo, 0.001);
        stream.material.color.copy(pourColor);
      }
    }

    // Orientation: idle sway, pointer follow, drag spin with inertia and spring home
    if (!dragging) {
      dragYaw += dragVel * dt;
      dragVel = damp(dragVel, 0, 3.5, dt);
      if (time - lastDragAt > 1.4) {
        const home = Math.round(dragYaw / (Math.PI * 2)) * Math.PI * 2;
        dragYaw = damp(dragYaw, home, 2.2, dt);
      }
    }
    const idle = pointerOn ? 0 : Math.sin(life * 0.45) * 0.38 * motion * sway;
    yaw = damp(yaw, (pointerOn ? pointerYaw : idle) + dragYaw, 5, dt);
    pitch = damp(pitch, pointerOn ? pointerPitch : 0, 5, dt);

    let roll = 0;
    let shiftX = 0;
    if (shakeAt >= 0 && motion) {
      const u = (time - shakeAt - 0.55) / 1.0;
      if (u >= 1) shakeAt = -1;
      else if (u > 0) {
        const env = Math.pow(1 - u, 1.3);
        roll = Math.sin(u * Math.PI * 2 * 3.2) * 0.09 * env;
        shiftX = Math.sin(u * Math.PI * 2 * 3.2 + 0.6) * -0.18 * env;
      }
    }
    let bump = 1;
    if (pingAt >= 0) {
      const u = (time - pingAt) / 0.5;
      if (u >= 1) pingAt = -1;
      else bump = 1 + Math.sin(u * Math.PI) * 0.025 * motion;
    }
    turn.rotation.set(pitch, yaw, roll);
    turn.position.x = shiftX;
    turn.scale.setScalar(bump);

    // Light sweep across the glass after blending
    if (shineAt >= 0) {
      const u = (time - shineAt) / 1.4;
      if (u >= 1) {
        shineAt = -1;
        sweep.intensity = 0;
      } else {
        sweep.position.set(-12 + 24 * u, 8, 10);
        sweep.intensity = Math.sin(u * Math.PI) * 2.6;
      }
    }

  }
  let drawn = false;
  // Resolves once the first frame is on screen (never for a still, which has no render loop)
  let firstFrameUp;
  const firstFrame = new Promise((resolve) => {
    firstFrameUp = resolve;
  });

  // Compile every material up front (hidden meshes included) without blocking on the driver;
  // nothing is drawn until it's done, so whatever sits behind the canvas shows meanwhile. It
  // starts once the room is in (a material is compiled for the light it has), and in a turn of
  // the page's own after the scene was built: building and compiling are the two long pieces
  // of work here, and apart neither holds the page still for as long as both did together.
  const compiledReady = lit
    .then(nextTask)
    .then(() => {
      if (disposed) return undefined;
      try {
        return renderer.compileAsync(scene, camera);
      } catch {
        return undefined; // the first render compiles instead
      }
    })
    .catch(() => {})
    .then(() => {
      compiled = true;
      kick();
    });
  // Live: resolves once the flacon is on screen with its real label (a placeholder can go).
  // Still: resolves once settle() + snapshot() will draw without a shader stall.
  const ready = Promise.all([compiledReady, labelsReady]).then(() =>
    still || disposed ? undefined : nextDrawnFrame(),
  );

  // ---------- Public handle
  return {
    setSize(id) {
      const next = flacons[id];
      if (!next || next === active) return;
      // Larger sizes enter from the right, smaller from the left
      const dir = order.indexOf(id) > order.indexOf(order.find((k) => flacons[k] === active)) ? 1 : -1;
      const prev = active;
      prev.from = prev.theta;
      prev.to = -dir * Math.PI;
      prev.t0 = time;
      next.from = Math.abs(next.theta) > Math.PI * 0.98 ? dir * Math.PI : next.theta;
      next.to = 0;
      next.t0 = time;
      active = next;
      wake();
    },
    // fills[k]: the fraction of the flacon layer k takes up (see tierFills in lib/catalog)
    setLiquid(colors, fills, mixed) {
      liquidColors = colors;
      mixedColor = new THREE.Color(mixed);
      tiers.forEach((tier, k) => {
        tier.target = k < colors.length ? fills[k] : 0;
        if (k < colors.length) tier.goal.set(blended ? mixed : colors[k]);
        if (tier.h < 0.002 && k < colors.length) tier.color.set(colors[k]);
      });
      wake();
    },
    setBlended(on) {
      blended = on;
      tiers.forEach((tier, k) => {
        if (k < liquidColors.length) tier.goal.set(on ? mixedColor : liquidColors[k]);
      });
      wake();
    },
    setCapOpen(open) {
      if (capOpen === open) return;
      capOpen = open;
      capFrom = capLift;
      capTo = open ? 1 : 0;
      capT0 = time;
      wake();
    },
    reset() {
      capOpen = false;
      capLift = capFrom = capTo = 0;
      blended = false;
      liquidColors = [];
      tiers.forEach((tier) => {
        tier.h = 0;
        tier.target = 0;
      });
      Object.keys(flacons).forEach((id) => {
        const f = flacons[id];
        f.capPivot.position.set(0, f.a.capSeat, 0);
        f.capPivot.rotation.z = 0;
      });
      wake();
    },
    setLabel(text) {
      if (text.name === labelText.name && text.notes === labelText.notes) return;
      labelText = text;
      printLabels();
    },
    pour(color) {
      pourColor = new THREE.Color(color);
      pourAt = time;
      wake();
    },
    shake() {
      shakeAt = time;
      wake();
    },
    ping() {
      pingAt = time;
      wake();
    },
    shine() {
      shineAt = time;
      wake();
    },
    // How many times faster than life the flacon moves from now on (1 is life's own pace)
    setPace(times) {
      pace = times;
      wake();
    },
    // Held, the flacon draws its first frame and then stands as drawn; let go, it comes to life
    setHeld(on) {
      held = on;
      if (!on) wake();
    },
    pointer(px, py) {
      pointerOn = true;
      pointerYaw = px * 0.9;
      pointerPitch = py * 0.16;
      pointerWake();
    },
    pointerLeave() {
      pointerOn = false;
      pointerWake();
    },
    // Jump every animation to its resting state: no carousel swing, pour or fill
    settle() {
      Object.keys(flacons).forEach((id) => {
        const f = flacons[id];
        f.theta = f.from = f.to = f === active ? 0 : Math.PI;
        f.t0 = -Infinity;
      });
      tiers.forEach((tier) => {
        tier.h = tier.target;
        tier.color.copy(tier.goal);
      });
      capLift = capFrom = capTo = capOpen ? 1 : 0;
      frameH = anatomy(LARGEST).frameH * 0.25 + anatomy(active.spec).frameH * 0.75;
      pourAt = shakeAt = pingAt = shineAt = -1;
      stream.visible = false;
      sweep.intensity = 0;
      step(0);
    },
    labelsReady,
    // Shaders compiled, label printed and (live) the first frame drawn; see above
    ready,
    firstFrame,
    // Render the current pose once and return it as an image URL
    snapshot(type = "image/webp", quality = 0.9) {
      resize();
      renderer.render(scene, camera);
      return canvas.toDataURL(type, quality);
    },
    // Stop rendering and free the GPU context (the bag page mounts one flacon per item)
    dispose() {
      disposed = true;
      visible = false;
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) [].concat(obj.material).forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      });
      roomMap?.dispose();
      roomTarget?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    // Client coordinates of the active flacon's neck, for the droplet flight
    neckPoint() {
      const v = new THREE.Vector3(0, active.spec.h + 0.4, 0);
      active.root.localToWorld(v);
      v.project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
  };
}
