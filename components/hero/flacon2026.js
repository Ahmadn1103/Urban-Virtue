/* Urban Virtue: the 2026 flacon, in real time.
   The house's square flint flacon as photographed in December 2026 (assests/bottle 2026): clear
   glass with a thick base, a polished gold cap, and a frosted film label printed with the
   emblem, the name and four carnations. Its shape was measured from the eight photographs and
   built in Blender (tools/bottle-2026); its label's print was lifted from the same photographs.

   Only the outside of the glass and the gold are meshes. Everything seen through the glass
   (the inside walls, the thick base, the dip tube, the perfume in its layers, the label from
   behind) is traced in the glass's shader, ray by ray, from the measurements the model file
   carries, so the walls bend what is behind them as the real ones do.

   It answers to the same calls as the first flacon (flacon3d.js, kept as it was), so the hero,
   the studio and the stills drive either. Which one the site shows is set in flacon.js. */

import * as THREE from "three";
import { BOTTLE_2026 } from "./flaconAssets";
import { loadRoom, roomTexture } from "./flacon3d";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const SWAP_TIME = 1.15; // seconds for one half-turn of the size carousel
const CAP_TIME = 0.9; // seconds for the cap to glide off, or back on

// How large each size stands in the frame. The house bottles its blends in the 60 ml alone (the
// photographed flacon), drawn at the scale the site's stills were rendered at, so the live flacon
// lines up with them. FRAME is the scale the camera leaves room for.
const SCALE = { 60: Math.cbrt(50 / 30), FRAME: Math.cbrt(100 / 30) };

// How many of the screen's own pixels a flacon may fill. It is drawn at the screen's full
// density, and more when the page is zoomed (browser zoom, or a pinch), so the label stays sharp
// up close; within this many pixels. Where the pixels are coarse each is traced with four rays,
// where they are fine with one: the work stays about the same, the picture gets sharper.
const FINE = 4.5e6;

/* ---------- The model
   A GLB written by tools/bottle-2026 (Blender, then pack.mjs): four meshes in widths of the
   flacon, positions as 16-bit and normals as 8-bit integers, and the measurements themselves in
   asset.extras.shape. Read here directly: it is all this file needs of glTF. Loaded once a page. */
let modelLoading = null;

function loadModel() {
  modelLoading ??= fetch(BOTTLE_2026.model)
    .then((r) => {
      if (!r.ok) throw new Error("The flacon's model did not arrive");
      return r.arrayBuffer();
    })
    .then((buf) => {
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Not the flacon's model");
      const jsonLen = dv.getUint32(12, true);
      const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
      const bin = 20 + jsonLen + 8;
      const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
      const MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
      const read = (i) => {
        const a = gltf.accessors[i];
        const v = gltf.bufferViews[a.bufferView];
        const T = ARRAYS[a.componentType];
        const comps = a.type === "VEC3" ? 3 : 1;
        const stride = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : comps;
        const src = new T(buf, bin + (v.byteOffset || 0) + (a.byteOffset || 0), (a.count - 1) * stride + comps);
        const out = comps === 1 ? (a.componentType === 5125 ? new Uint32Array(a.count) : new Uint16Array(a.count)) : new Float32Array(a.count * 3);
        const k = a.normalized ? 1 / MAX[a.componentType] : 1;
        for (let n = 0; n < a.count; n++) for (let c = 0; c < comps; c++) out[n * comps + c] = a.normalized ? Math.max(-1, src[n * stride + c] * k) : src[n * stride + c];
        return out;
      };
      const parts = {};
      for (const node of gltf.nodes) {
        const prim = gltf.meshes[node.mesh].primitives[0];
        const pos = read(prim.attributes.POSITION);
        const nor = read(prim.attributes.NORMAL);
        const s = node.scale || [1, 1, 1];
        const t = node.translation || [0, 0, 0];
        for (let n = 0; n < pos.length; n += 3) {
          for (let c = 0; c < 3; c++) pos[n + c] = pos[n + c] * s[c] + t[c];
          const l = Math.hypot(nor[n], nor[n + 1], nor[n + 2]) || 1;
          nor[n] /= l;
          nor[n + 1] /= l;
          nor[n + 2] /= l;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        g.setIndex(new THREE.BufferAttribute(read(prim.indices), 1));
        g.computeBoundingSphere();
        parts[node.name] = g;
      }
      return { parts, shape: gltf.asset.extras.shape };
    });
  return modelLoading;
}

let artLoading = null;
function loadArt() {
  artLoading ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    // AVIF first; a browser that cannot read it gets the smaller WebP
    img.onerror = () => {
      if (img.src.endsWith(BOTTLE_2026.labelFallback)) reject(new Error("The label's print did not arrive"));
      else img.src = BOTTLE_2026.labelFallback;
    };
    img.src = BOTTLE_2026.label;
  });
  return artLoading;
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function damp(a, b, lambda, dt) {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

/* ---------- Light
   The flacon was photographed in a silver light tent: bright all round and overhead, with the
   dark opening the camera looked through in front of it. That dark opening is the black band
   down the middle of the gold cap in every photograph, and the dark lines in the glass's edges.
   The same tent is written here as a function of direction (in the world, +z toward the
   viewer), so it costs no download and is as sharp as the cap's polish asks. */
export const ENV = /* glsl */ `
// smoothstep that may run either way (GLSL leaves a reversed smoothstep undefined)
float sstep(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
vec3 tent(vec3 d, float k) {
  float az = abs(atan(d.x, d.z));      // 0 toward the viewer, PI behind
  float up = d.y;
  vec3 c = vec3(0.5, 0.5, 0.49);       // the tent's silver walls, in its shade
  // strip lights down either side, a little behind
  c += vec3(1.5) * sstep(0.30 + k, 0.0, abs(az - 1.9)) * sstep(-0.5, -0.1, up);
  // the softbox overhead
  c = mix(c, vec3(2.2, 2.18, 2.14), sstep(0.6 - k, 0.85 + k * 0.5, up));
  // the floor, lit and a little warmer
  c = mix(c, vec3(0.5, 0.48, 0.45), sstep(-0.22 + k, -0.48 - k, up));
  // the opening in front, where the camera stood: a soft, warm shadow (darkest low down), not
  // a black hole, so the cap's middle reads as deep gold rather than a black stripe
  float hole = sstep(0.95 + k, 0.4 - k * 0.5, az) * sstep(-0.5 - k, -0.25, up) * sstep(0.95 + k, 0.75, up);
  c = mix(c, vec3(0.2, 0.17, 0.13) * (0.75 + 0.5 * sstep(-0.3, 0.8, up)), hole);
  // two tall strip lights either side of the opening, as in a product shoot: they draw the
  // bright lines that run down a polished cap either side of its darker middle
  float strip = sstep(0.11 + k, 0.03, abs(az - 0.82)) * sstep(-0.4, -0.15, up) * sstep(0.85, 0.6, up);
  c = mix(c, vec3(2.6, 2.55, 2.45), strip);
  return c;
}
`;

const COMMON_VERT = /* glsl */ `
varying vec3 vPos;
varying vec3 vNor;
varying vec3 vEye;
varying vec3 vRx;
varying vec3 vRy;
varying vec3 vRz;
varying vec3 vWPos;
varying vec3 vWNor;
void main() {
  vPos = position;
  vNor = normal;
  // The camera in the flacon's own space, and its axes in the world's, for the shader's tracing
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  mat3 m = mat3(modelMatrix);
  vRx = normalize(m[0]);
  vRy = normalize(m[1]);
  vRz = normalize(m[2]);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWPos = w.xyz;
  vWNor = normalize(m * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const OUTPUT = /* glsl */ `
vec3 toneMap(vec3 x) {
  // ACES, as the first flacon's renderer used, at its exposure
  x *= 1.05 * 0.6;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

const GLASS_FRAG = /* glsl */ `
uniform vec3 uCavC;
uniform vec3 uCavS;
uniform float uCavR;
uniform vec3 uOutC;
uniform vec3 uOutS;
uniform float uOutR;
uniform vec4 uLabel;        // x0, y0, x1, y1
uniform float uLabelR;
uniform float uFront;
uniform sampler2D uArt;
uniform vec4 uLevels;       // the liquid's bottom and the tops of its three layers
uniform vec3 uTier0;
uniform vec3 uTier1;
uniform vec3 uTier2;
uniform float uLiquid;      // how solid the perfume is
uniform vec3 uTube[6];
uniform float uTubeR;
uniform vec3 uPumpA;
uniform vec3 uPumpB;
uniform float uShine;
uniform int uSamples;

varying vec3 vPos;
varying vec3 vNor;
varying vec3 vEye;
varying vec3 vRx;
varying vec3 vRy;
varying vec3 vRz;
${ENV}
${OUTPUT}

vec3 toWorld(vec3 d) { return normalize(vRx * d.x + vRy * d.y + vRz * d.z); }

float fresnel(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }

// Where a ray meets a rounded box from outside (Inigo Quilez's analytic intersection)
float roundBox(vec3 ro, vec3 rd, vec3 size, float rad) {
  vec3 m = 1.0 / rd;
  vec3 n = m * ro;
  vec3 k = abs(m) * (size + rad);
  vec3 t1 = -n - k;
  vec3 t2 = -n + k;
  float tN = max(max(t1.x, t1.y), t1.z);
  float tF = min(min(t2.x, t2.y), t2.z);
  if (tN > tF || tF < 0.0) return -1.0;
  float t = tN;
  vec3 pos = ro + t * rd;
  vec3 s = sign(pos);
  ro *= s;
  rd *= s;
  pos *= s;
  pos -= size;
  pos = max(pos.xyz, pos.yzx);
  if (min(min(pos.x, pos.y), pos.z) < 0.0) return t;
  vec3 oc = ro - size;
  vec3 dd = rd * rd;
  vec3 oo = oc * oc;
  vec3 od = oc * rd;
  float ra2 = rad * rad;
  t = 1e20;
  float b = od.x + od.y + od.z;
  float c = oo.x + oo.y + oo.z - ra2;
  float h = b * b - c;
  if (h > 0.0) t = -b - sqrt(h);
  float a;
  a = dd.y + dd.z; b = od.y + od.z; c = oo.y + oo.z - ra2; h = b * b - a * c;
  if (h > 0.0) { h = (-b - sqrt(h)) / a; if (h > 0.0 && h < t && abs(ro.x + rd.x * h) < size.x) t = h; }
  a = dd.z + dd.x; b = od.z + od.x; c = oo.z + oo.x - ra2; h = b * b - a * c;
  if (h > 0.0) { h = (-b - sqrt(h)) / a; if (h > 0.0 && h < t && abs(ro.y + rd.y * h) < size.y) t = h; }
  a = dd.x + dd.y; b = od.x + od.y; c = oo.x + oo.y - ra2; h = b * b - a * c;
  if (h > 0.0) { h = (-b - sqrt(h)) / a; if (h > 0.0 && h < t && abs(ro.z + rd.z * h) < size.z) t = h; }
  return t > 1e19 ? -1.0 : t;
}
vec3 roundBoxNormal(vec3 p, vec3 size) {
  vec3 q = max(abs(p) - size, 0.0);
  return sign(p) * normalize(q + 1e-6);
}
// From inside a rounded box, the distance to where the ray leaves it
float roundBoxExit(vec3 ro, vec3 rd, vec3 size, float rad) {
  float far = 4.0;
  float t = roundBox(ro + rd * far, -rd, size, rad);
  return t < 0.0 ? 0.0 : far - t;
}
// Where a ray meets a capsule (Inigo Quilez)
float capsule(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float ra) {
  vec3 ba = pb - pa;
  vec3 oa = ro - pa;
  float baba = dot(ba, ba);
  float bard = dot(ba, rd);
  float baoa = dot(ba, oa);
  float rdoa = dot(rd, oa);
  float oaoa = dot(oa, oa);
  float a = baba - bard * bard;
  float b = baba * rdoa - baoa * bard;
  float c = baba * oaoa - baoa * baoa - ra * ra * baba;
  float h = b * b - a * c;
  if (h >= 0.0) {
    float t = (-b - sqrt(h)) / a;
    float y = baoa + t * bard;
    if (y > 0.0 && y < baba) return t;
    vec3 oc = (y <= 0.0) ? oa : ro - pb;
    b = dot(rd, oc);
    c = dot(oc, oc) - ra * ra;
    h = b * b - c;
    if (h > 0.0) return -b - sqrt(h);
  }
  return -1.0;
}
vec3 capsuleNormal(vec3 p, vec3 a, vec3 b, float r) {
  vec3 ba = b - a;
  float h = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0);
  return (p - a - h * ba) / r;
}

// How wide a pixel is on the flacon, for the label's soft edge (set in main, where it is the
// same for every ray of a pixel)
float gAA = 0.001;

// The label's print where the point p lies on the front face (white where there is no ink),
// and how much of it is film: 0 outside the label
vec4 labelAt(vec2 p) {
  vec2 lo = uLabel.xy;
  vec2 hi = uLabel.zw;
  vec2 c = (lo + hi) * 0.5;
  vec2 q = abs(p - c) - (hi - lo) * 0.5 + uLabelR;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uLabelR;
  float w = gAA + 1e-5;
  float on = 1.0 - smoothstep(-w, w, sd);
  if (on <= 0.0) return vec4(1.0, 1.0, 1.0, 0.0);
  vec2 uv = (p - lo) / (hi - lo);
  // a little sharper than the GPU would choose: the print is small, and its type should stay crisp
  return vec4(texture2D(uArt, uv, -0.6).rgb, on);
}

// The perfume met on a ray from p along d over a length len: its colour (premultiplied) and
// what it lets through. Each layer is as long as the ray stays within its heights.
vec4 perfume(vec3 p, vec3 d, float len) {
  if (uLevels.w <= uLevels.x + 1e-4) return vec4(0.0, 0.0, 0.0, 1.0);
  float y0 = p.y;
  float y1 = p.y + d.y * len;
  float lo = min(y0, y1);
  float hi = max(y0, y1);
  float span = max(hi - lo, 1e-4);
  float slope = len / span;
  float l0 = max(0.0, min(hi, uLevels.y) - max(lo, uLevels.x));
  float l1 = max(0.0, min(hi, uLevels.z) - max(lo, uLevels.y));
  float l2 = max(0.0, min(hi, uLevels.w) - max(lo, uLevels.z));
  // a level ray: wholly in one layer, or none
  if (abs(d.y) * len < 1e-4) {
    l0 = (y0 >= uLevels.x && y0 < uLevels.y) ? 1.0 : 0.0;
    l1 = (y0 >= uLevels.y && y0 < uLevels.z) ? 1.0 : 0.0;
    l2 = (y0 >= uLevels.z && y0 < uLevels.w) ? 1.0 : 0.0;
    slope = len;
  }
  float L = (l0 + l1 + l2) * slope;
  if (L <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  vec3 col = (uTier0 * l0 + uTier1 * l1 + uTier2 * l2) / (l0 + l1 + l2);
  // A long path through the oil deepens its colour, as a thick glass of tea is darker than a
  // thin one; the light comes from above, so the oil is brighter near its surface
  float depth = clamp(L / 0.45, 0.0, 1.0);
  col = pow(max(col, vec3(1e-4)), vec3(1.0 + 0.9 * depth)) * (1.0 + 0.35 * (1.0 - depth));
  float mid = 0.5 * (y0 + y1);
  col *= 0.78 + 0.34 * sstep(uLevels.x, uLevels.w, mid);
  float a = uLiquid * (1.0 - exp(-L / 0.07));
  return vec4(col * a, 1.0 - a);
}

// Traces what is seen through the glass from the outside surface point p, the ray having
// entered along d. Returns the light that comes back (premultiplied) and how much of what lies
// behind the flacon (the page) still shows. Written out step by step rather than as one loop:
// a ray crosses the hollow at most once, and a short program compiles quickly everywhere.
vec4 through(vec3 p, vec3 d, vec3 v0, float thr) {
  vec3 col = vec3(0.0);
  float tc = roundBox(p - uCavC, d, uCavS, uCavR);
  float to = roundBoxExit(p - uOutC, d, uOutS, uOutR);
  // Glass is a little dense: light loses some of itself on a long way through it
  thr *= exp(-1.1 * ((tc > 1e-4 && tc < to) ? tc : to));
  if (tc > 1e-4 && tc < to) {
    // Into the hollow: perfume below its level, air above
    p += d * tc;
    vec3 n = roundBoxNormal(p - uCavC, uCavS);
    bool wet = p.y < uLevels.w;
    vec3 d2 = refract(d, n, wet ? 1.5 / 1.42 : 1.5);
    if (dot(d2, d2) < 1e-6) {
      // turned back by the wall: on through the glass
      d = reflect(d, n);
    } else {
      float F = fresnel(-dot(d, n), wet ? 0.002 : 0.04);
      col += thr * F * tent(toWorld(reflect(d, n)), 0.1) * 0.6;
      thr *= 1.0 - F;
      d = normalize(d2);
      float te = roundBoxExit(p - uCavC, d, uCavS, uCavR);
      // The dip tube and the pump's housing, if the ray meets them before the far wall
      float tt = 1e9;
      vec3 ta = uPumpA;
      vec3 tb = uPumpB;
      float tr = 0.055;
      float h = capsule(p, d, uPumpA, uPumpB, 0.055);
      if (h > 0.0) tt = h;
      h = capsule(p, d, uTube[0], uTube[1], uTubeR); if (h > 0.0 && h < tt) { tt = h; ta = uTube[0]; tb = uTube[1]; tr = uTubeR; }
      h = capsule(p, d, uTube[1], uTube[2], uTubeR); if (h > 0.0 && h < tt) { tt = h; ta = uTube[1]; tb = uTube[2]; tr = uTubeR; }
      h = capsule(p, d, uTube[2], uTube[3], uTubeR); if (h > 0.0 && h < tt) { tt = h; ta = uTube[2]; tb = uTube[3]; tr = uTubeR; }
      h = capsule(p, d, uTube[3], uTube[4], uTubeR); if (h > 0.0 && h < tt) { tt = h; ta = uTube[3]; tb = uTube[4]; tr = uTubeR; }
      h = capsule(p, d, uTube[4], uTube[5], uTubeR); if (h > 0.0 && h < tt) { tt = h; ta = uTube[4]; tb = uTube[5]; tr = uTubeR; }
      float seg = min(te, tt);
      // The oil's surface: a ray crossing it catches the tent overhead, brightest at a glance
      float tl = abs(d.y) > 1e-4 ? (uLevels.w - p.y) / d.y : -1.0;
      if (uLevels.w > uLevels.x + 0.01 && tl > 0.0 && tl < seg) {
        float glance = pow(1.0 - abs(d.y), 3.0);
        col += thr * (0.06 + 0.5 * glance) * tent(toWorld(reflect(d, vec3(0.0, sign(-d.y), 0.0))), 0.15) * 0.7;
      }
      vec4 liq = perfume(p, d, seg);
      col += thr * liq.rgb;
      thr *= liq.a;
      if (tt < te) {
        vec3 q = p + d * tt;
        vec3 tn = capsuleNormal(q, ta, tb, tr);
        float rim = pow(1.0 - abs(dot(tn, d)), 2.0);
        float sub = q.y < uLevels.w ? 0.35 : 1.0; // in the perfume the tube all but disappears
        float a = (0.16 + 0.6 * rim) * sub;
        col += thr * a * mix(vec3(0.92), tent(toWorld(reflect(d, tn)), 0.2), 0.5);
        thr *= 1.0 - a;
        vec4 rest = perfume(q, d, te - tt);
        col += thr * rest.rgb;
        thr *= rest.a;
      }
      p += d * te;
      vec3 n2 = -roundBoxNormal(p - uCavC, uCavS);
      d = normalize(refract(d, n2, p.y < uLevels.w ? 1.42 / 1.5 : 1.0 / 1.5) + 1e-6);
    }
  }
  // Out through the outside surface; a ray turned back inside gets two more tries
  for (int i = 0; i < 3; i++) {
    to = roundBoxExit(p - uOutC, d, uOutS, uOutR);
    if (i > 0 || tc > 1e-4) thr *= exp(-1.1 * to);
    p += d * to;
    vec3 n = roundBoxNormal(p - uOutC, uOutS);
    // The label from behind, seen through the glass
    if (n.z > 0.9) {
      vec4 lab = labelAt(p.xy);
      if (lab.a > 0.0) {
        col += thr * lab.a * vec3(0.62) * mix(vec3(1.0), lab.rgb, 0.85);
        thr *= 1.0 - lab.a * 0.72;
      }
    }
    // Over the neck the gold collar shows through the shoulder
    if (n.y > 0.5 && length(p.xz) < 0.2) {
      col += thr * vec3(0.5, 0.34, 0.12) * tent(toWorld(reflect(d, vec3(0.0, -1.0, 0.0))), 0.3);
      return vec4(col, 0.0);
    }
    vec3 d2 = refract(d, -n, 1.5);
    if (dot(d2, d2) < 1e-6) {
      d = reflect(d, -n);
      continue;
    }
    thr *= 1.0 - fresnel(dot(d, n), 0.04);
    vec3 w = toWorld(normalize(d2));
    // What lies straight on behind is the page; a ray bent aside sees the room instead
    float page = smoothstep(0.86, 0.985, dot(w, v0));
    col += thr * (1.0 - page) * tent(w, 0.12);
    return vec4(col, thr * page);
  }
  // Light lost between the walls
  return vec4(col + thr * vec3(0.3), 0.0);
}

// Everything one ray from the eye through the point p of the outside meets: the light it
// brings back (premultiplied) and how much of the page behind still shows
vec4 shade(vec3 p, vec3 n) {
  vec3 v = normalize(p - vEye);
  if (dot(n, v) > 0.0) n = normalize(n - 2.0 * dot(n, v) * v);
  vec3 v0 = toWorld(v);
  float c = -dot(v, n);
  // Glass is nearly clear: a little green in its thickness, as flint is
  vec3 col = vec3(0.0);
  float F = fresnel(c, 0.04);
  col += F * tent(toWorld(reflect(v, n)), 0.02) * 1.5;
  vec4 behind = through(p, normalize(refract(v, n, 1.0 / 1.5)), v0, 1.0 - F);

  vec3 outC = col + behind.rgb;
  float outT = behind.a;
  // The film on the front is a thin, lightly frosted sheet: most of what is behind it (the
  // walls, the hollow, the perfume, the page) still shows through, a little dimmed and
  // whitened; it has a satin sheen of its own, and it carries the print, which is opaque
  if (p.z > uFront - 0.004 && n.z > 0.97) {
    vec4 lab = labelAt(p.xy);
    if (lab.a > 0.0) {
      vec3 ink = lab.rgb;
      float filled = clamp(1.0 - behind.a, 0.0, 1.0);
      vec3 tint = behind.rgb / max(filled, 1e-3);
      float wet = ((uLevels.w - uLevels.x) > 0.0 ? 1.0 : 0.0) * sstep(0.25, 0.75, filled);
      // How much dark print is near: the print's own picture, blurred (a coarse mip). The film
      // is kept pale there, so the emblem and the lettering always stand clear of the perfume.
      vec2 luv = (p.xy - uLabel.xy) / (uLabel.zw - uLabel.xy);
      vec3 near = texture2D(uArt, luv, 4.5).rgb;
      float printNear = clamp((1.0 - min(min(near.r, near.g), near.b)) * 2.2, 0.0, 1.0);
      // A frosted film over perfume stays mostly white, the perfume only tinting it: the fuller
      // the flacon, the more the film scatters and the less it lets the colour through as it is
      float veil = wet * (0.55 + 0.35 * printNear);
      // light the film scatters toward the eye: a little of the room, and the perfume's glow
      vec3 haze = mix(vec3(0.27, 0.275, 0.285), vec3(0.62, 0.62, 0.63), veil) * mix(vec3(1.0), tint * 1.6, 0.5 * wet);
      float through_ = mix(0.62, 0.2, veil);
      vec3 sheen = (0.035 + F) * tent(toWorld(reflect(v, n)), 0.22);
      // The print is opaque ink at its own colour: how much ink there is, from how far the
      // picture falls from white, and the ink's colour with the white taken out
      float cover = clamp((1.0 - min(min(ink.r, ink.g), ink.b)) / 0.76, 0.0, 1.0);
      vec3 pure = clamp(1.0 - (1.0 - ink) / max(cover, 1e-3), 0.0, 1.0);
      vec3 printed = pure * vec3(0.92, 0.91, 0.9) * (0.9 + 0.1 * v0.y);
      vec3 filmC = mix(behind.rgb * through_ + haze, printed, cover) + sheen * (1.0 - 0.6 * cover);
      float filmT = behind.a * through_ * (1.0 - cover);
      outC = mix(outC, filmC, lab.a);
      outT = mix(outT, filmT, lab.a);
    }
  }
  return vec4(outC, outT);
}

void main() {
  vec3 n = normalize(vNor);
  if (dot(n, normalize(vPos - vEye)) > 0.0) discard;
  gAA = length(fwidth(vPos.xy));
  // Several rays a pixel where the screen's own pixels are coarse: the glass bends what is
  // behind it into fine lines, which one ray a pixel draws with stepped edges
  vec3 dx = dFdx(vPos);
  vec3 dy = dFdy(vPos);
  // (A loop whose count is only known when it runs: unrolled, four copies of the tracer took
  // a graphics driver twenty seconds to compile)
  vec4 sum = vec4(0.0);
  for (int i = 0; i < uSamples; i++) {
    vec2 o = uSamples > 1 ? vec2(float((i * 3) % 4) - 1.5, float(i) - 1.5) * 0.25 : vec2(0.0);
    sum += shade(vPos + dx * o.x + dy * o.y, n);
  }
  sum /= float(uSamples);
  vec3 outC = sum.rgb;
  float outT = sum.a;
  if (uShine > 0.0) {
    float band = exp(-pow((vPos.x + vPos.y * 0.35) - (uShine - 0.5) * 3.0, 2.0) * 30.0);
    outC += vec3(1.6) * band * uShine * (1.0 - uShine) * 4.0 * 0.35;
  }
  float a = clamp(1.0 - outT, 0.0, 1.0);
  vec3 straight = outC / max(a, 1e-4);
  gl_FragColor = vec4(toSRGB(toneMap(straight)) * a, a);
}
`;

// The dip tube, from the pump down and across to the back of the right-hand corner (as seen
// from the front), as in the photographs: six points along it
function tubePoints(sh) {
  const top = sh.glass.cavityTop - 0.02;
  const base = sh.glass.base + 0.03;
  const p0 = new THREE.Vector3(0, top - 0.12, 0);
  const p1 = new THREE.Vector3(0, top - 0.42, 0);
  const p2 = new THREE.Vector3(0.14, 0.52, 0.03);
  const p3 = new THREE.Vector3(0.3, base, 0.06);
  const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
  return Array.from({ length: 6 }, (_, i) => curve.getPoint(i / 5));
}

// The cap's gold: polished, under a clear lacquer, with the faint ripple of drawn metal running
// round it (as in the photographs, where the reflections waver a little down its length)
function polishedGold() {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xdcae4c,
    metalness: 1,
    roughness: 0.11,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.15,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float ang = atan(vObj.z, vObj.x);
          float rip = sin(ang * 96.0 + sin(vObj.y * 9.0) * 1.4) * 0.6 + sin(ang * 251.0 + vObj.y * 3.0) * 0.4;
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 side = normalize(cross(upV, normal) + 1e-5);
          normal = normalize(normal + side * rip * 0.022 * (1.0 - abs(dot(normal, upV))));
        }`,
      );
  };
  return m;
}

function buildFlacon(id, model, shared) {
  const sh = model.shape;
  const u = sh.width_cm * SCALE[id]; // centimetres to a width of the flacon
  const root = new THREE.Group();
  const body = new THREE.Group(); // scales in / out on a change of size
  const bottle = new THREE.Group();
  bottle.scale.setScalar(u);
  root.add(body);
  body.add(bottle);

  const glass = new THREE.Mesh(model.parts.glass, shared.glass);
  glass.renderOrder = 5;
  const cap = new THREE.Mesh(model.parts.cap, shared.gold);
  const collar = new THREE.Mesh(model.parts.collar, shared.gold);
  const actuator = new THREE.Mesh(model.parts.actuator, shared.gold);
  const capPivot = new THREE.Group();
  capPivot.add(cap);
  bottle.add(collar, actuator, capPivot, glass);

  const capSeat = sh.cap.bottom * u;
  const capH = (sh.cap.top - sh.cap.bottom) * u;
  // The real cap is larger than the first flacon's: it rises higher and steps less far aside,
  // so it stays inside the studio's narrow frame
  const lift = 1.0 + capH * 0.14;
  const cavBottom = sh.glass.base * u;
  const fullH = (sh.glass.cavityTop - sh.glass.base) * 0.9 * u;
  return {
    id,
    u,
    a: { capSeat, capH, lift, cavBottom, fullH, neck: (sh.cap.bottom + 0.1) * u, frameH: capSeat + capH + lift + 0.4 },
    capR: sh.cap.radius * u,
    root,
    body,
    bottle,
    capPivot,
    theta: Math.PI,
    from: Math.PI,
    to: Math.PI,
    t0: 0,
  };
}

// Frame height of a size before its model has arrived (the camera frames by it)
function frameOf(id, sh) {
  const u = 4.15 * SCALE[id];
  const capSeat = (sh ? sh.cap.bottom : 1.3272) * u;
  const capH = (sh ? sh.cap.top - sh.cap.bottom : 0.861) * u;
  return capSeat + capH + 1.0 + capH * 0.14 + 0.4;
}

export function createFlacon3D({ host, sizes, sizeId, reduceMotion, still = false, liquidOpacity = 0.92 }) {
  const canvas = document.createElement("canvas");
  canvas.className = "flacon-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const dpr = window.devicePixelRatio || 1;
  // Read again on every resize: browser zoom changes the density, a pinch the viewport's scale
  const ratioFor = (w, h) => {
    const zoom = window.visualViewport ? Math.max(1, window.visualViewport.scale) : 1;
    // Never under twice the CSS pixel, as the stills are drawn: the label's small black type
    // stays as crisp live as in the still that stands in before it
    const wanted = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * (still ? 1 : zoom)));
    const within = Math.sqrt(FINE / Math.max(1, w * h));
    return Math.max(1, Math.min(wanted, within));
  };
  const touch = !!window.matchMedia && matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: still || dpr < 1.5 || touch,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: "default",
  });
  renderer.setClearColor(0x000000, 0);
  // As the first flacon's: its gold is lit and toned the same way. (The glass's shader writes
  // its own tone and sRGB, and is not touched by these.)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const box = host.getBoundingClientRect();
  renderer.setPixelRatio(ratioFor(box.width, box.height));
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 3 / 4, 0.5, 300);

  // The cap, collar and actuator are polished gold in the light tent they were photographed in
  // (baked by tools/bottle-2026/bake-tent.mjs, read as flacon3d.js reads its room), with the
  // first flacon's three lamps. Should the tent not arrive, the first flacon's room stands in.
  let roomMap = null;
  let roomTarget = null;
  const lit = loadRoom(BOTTLE_2026.env).catch(() => loadRoom()).then(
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
  const key = new THREE.DirectionalLight(0xfff1dc, 1.6);
  key.position.set(-6, 14, 9);
  const rim = new THREE.DirectionalLight(0xffe2b8, 1.1);
  rim.position.set(8, 6, -6);
  const sweep = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(key, rim, sweep, new THREE.AmbientLight(0xffffff, 0.25));

  // ---------- The label: the photographed print, and the blend's name where the house would write it
  // The label is laid out in the print's own pixels (1024 wide) and drawn half as large again,
  // so type set on it stays sharp when the flacon is seen up close
  const LABEL_W = 1024;
  const LABEL_H = 1447;
  // twice on a desktop, where the page can be zoomed far in; half as large again on a phone
  const LABEL_SCALE = touch ? 1.5 : 2;
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = Math.round(LABEL_W * LABEL_SCALE);
  labelCanvas.height = Math.round(LABEL_H * LABEL_SCALE);
  const labelCtx = labelCanvas.getContext("2d");
  labelCtx.fillStyle = "#fff";
  labelCtx.fillRect(0, 0, LABEL_W, LABEL_H);
  const art = new THREE.CanvasTexture(labelCanvas);
  art.colorSpace = THREE.SRGBColorSpace;
  art.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  art.generateMipmaps = true;
  art.minFilter = THREE.LinearMipmapLinearFilter;

  const shared = {
    gold: polishedGold(),
    glass: new THREE.ShaderMaterial({
      vertexShader: COMMON_VERT,
      fragmentShader: GLASS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,

      uniforms: {
        uCavC: { value: new THREE.Vector3() },
        uCavS: { value: new THREE.Vector3() },
        uCavR: { value: 0 },
        uOutC: { value: new THREE.Vector3() },
        uOutS: { value: new THREE.Vector3() },
        uOutR: { value: 0 },
        uLabel: { value: new THREE.Vector4() },
        uLabelR: { value: 0.03 },
        uFront: { value: 0 },
        uArt: { value: art },
        uLevels: { value: new THREE.Vector4() },
        uTier0: { value: new THREE.Color() },
        uTier1: { value: new THREE.Color() },
        uTier2: { value: new THREE.Color() },
        uLiquid: { value: liquidOpacity },
        uTube: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
        uTubeR: { value: 0.019 },
        uPumpA: { value: new THREE.Vector3() },
        uPumpB: { value: new THREE.Vector3() },
        uShine: { value: 0 },
        // Rays a pixel: four where the screen's pixels are coarse, one on a dense phone screen
        uSamples: { value: 4 },
      },
    }),
  };
  const U = shared.glass.uniforms;

  const turn = new THREE.Group(); // pointer / drag / shake rotation, pivoting on the base
  scene.add(turn);

  // Pour stream from above into the neck
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 1, 14).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xc88a55, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  stream.renderOrder = 4;
  stream.visible = false;
  turn.add(stream);

  // ---------- Live state (as in flacon3d.js)
  const timer = new THREE.Timer();
  let life = 0;
  let time = 0;
  let pace = 1;
  let ahead = 0;
  let raf = 0;
  const order = sizes.map((z) => z.id);
  const volumes = {};
  sizes.forEach((z) => (volumes[z.id] = z.label.toUpperCase() + " · " + z.volume));
  const flacons = {};
  let activeId = flacons[sizeId] !== undefined || order.includes(sizeId) ? sizeId : order[0];
  let active = null;
  let shape = null;

  const tiers = [0, 1, 2].map(() => ({ h: 0, target: 0, color: new THREE.Color(0xc88a55), goal: new THREE.Color(0xc88a55) }));
  let liquidColors = [];
  let mixedColor = new THREE.Color(0xc88a55);
  let blended = false;
  let capOpen = false;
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

  let frameH = frameOf(activeId, null);
  let labelText = { name: "", notes: "" };

  const REST_AFTER = 12;
  let lastActivity = 0;
  let woke = true;
  const POINTER_TAIL = 1.5;
  let pointerAt = -Infinity;
  let pointerWoke = false;

  let compiled = false;
  let disposed = false;
  let frameWaiters = [];
  let held = false;
  let owed = false;

  // ---------- Printing the label
  const fontBody = (() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-jost").trim();
    return v || "Jost, Futura, 'Segoe UI', sans-serif";
  })();
  let artImg = null;

  // Fit a line of type into a width, shrinking it as far as `least`
  function fit(text, size, least, maxW, weight, spacing) {
    let s = size;
    labelCtx.letterSpacing = spacing + "px";
    labelCtx.font = `${weight} ${s}px ${fontBody}`;
    while (labelCtx.measureText(text).width > maxW && s > least) {
      s -= 1;
      labelCtx.font = `${weight} ${s}px ${fontBody}`;
    }
    return s;
  }

  function printLabel() {
    labelCtx.setTransform(LABEL_SCALE, 0, 0, LABEL_SCALE, 0, 0);
    labelCtx.fillStyle = "#fff";
    labelCtx.fillRect(0, 0, LABEL_W, LABEL_H);
    if (artImg) labelCtx.drawImage(artImg, 0, 0, LABEL_W, LABEL_H);
    labelCtx.textAlign = "center";
    labelCtx.textBaseline = "alphabetic";
    // "Extrait de Parfum" is set again in type where the photographs had it, so it is as sharp
    // as the rest of the lettering however close the flacon is seen
    labelCtx.fillStyle = "#fff";
    labelCtx.fillRect(272, 1322, 454, 66);
    labelCtx.fillStyle = "#1c1c1e";
    fit("Extrait de Parfum", 62, 30, 431, 500, 0);
    labelCtx.fillText("Extrait de Parfum", 498, 1374);

    // A blend of one's own carries its name on a navy tag in the clear space between
    // "Perfumery" and "Extrait de Parfum", in gold, as large as the space allows: the name only,
    // so it can be read at the size the flacon is seen (its notes are named beside it). The
    // house's own flacon, unnamed, is left as it is printed.
    const name = (labelText.name || "").trim().toUpperCase();
    if (name) {
      const cx = 505;
      const w = 556;
      // One line if it can be set large; otherwise two, broken at the space nearest the middle
      let lines = [name];
      if (fit(name, 84, 24, w - 52, 600, 3) < 60 && name.includes(" ")) {
        const spaces = [...name.matchAll(/ /g)].map((m) => m.index);
        const at = spaces.reduce((best, i) => (Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2) ? i : best));
        lines = [name.slice(0, at), name.slice(at + 1)];
      }
      const size = Math.min(...lines.map((l) => fit(l, lines.length > 1 ? 62 : 84, 24, w - 52, 600, 3)));
      const lead = size * 1.08;
      const h = 30 + lead * lines.length + 16;
      const top = 1318 - 14 - h;
      labelCtx.beginPath();
      labelCtx.roundRect(cx - w / 2, top, w, h, 20);
      labelCtx.fillStyle = "#14213d";
      labelCtx.fill();
      labelCtx.fillStyle = "#e4bf5f";
      labelCtx.letterSpacing = "3px";
      labelCtx.font = `600 ${size}px ${fontBody}`;
      lines.forEach((l, i) => labelCtx.fillText(l, cx, top + 22 + lead * (i + 0.8)));
    }
    labelCtx.setTransform(1, 0, 0, 1, 0, 0);
    art.needsUpdate = true;
    wake();
  }
  const artReady = loadArt()
    .then((img) => {
      artImg = img;
    })
    .catch(() => {});
  const fontsReady =
    document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load("600 84px " + fontBody), document.fonts.load("500 62px " + fontBody)]).catch(() => {})
      : Promise.resolve();
  const labelsReady = Promise.all([artReady, fontsReady]).then(printLabel);

  // ---------- The model
  const built = loadModel().then((model) => {
    if (disposed) return;
    shape = model.shape;
    const sh = shape;
    // The cap turns about its rim as it lifts: its mesh is moved to stand on the origin (once,
    // as the geometry is shared by every flacon on the page)
    if (!model.parts.cap.userData.seated) {
      model.parts.cap.translate(0, -sh.cap.bottom, 0);
      model.parts.cap.userData.seated = true;
    }
    const g = sh.glass;
    const D = sh.depth;
    const top = sh.shoulder.height + sh.shoulder.arch + sh.shoulder.dome;
    // The hollow: a rounded box inside the walls
    const cy0 = g.base;
    const cy1 = g.cavityTop;
    U.uCavR.value = g.cavityRadius;
    U.uCavC.value.set(0, (cy0 + cy1) / 2, 0);
    U.uCavS.value.set(0.5 - g.wall - g.cavityRadius, (cy1 - cy0) / 2 - g.cavityRadius, D / 2 - g.wallDepth - g.cavityRadius);
    // The outside, as the rays leave it
    U.uOutR.value = sh.edgeRadius;
    U.uOutC.value.set(0, top / 2, 0);
    U.uOutS.value.set(0.5 - sh.edgeRadius, top / 2 - sh.edgeRadius, D / 2 - sh.edgeRadius);
    // The label, set straight (on the photographed sample it was stuck on 1.35° askew)
    const L = sh.label;
    U.uLabel.value.set(-L.width / 2, L.bottom, L.width / 2, L.top);
    U.uLabelR.value = L.cornerRadius;
    U.uFront.value = D / 2;
    tubePoints(sh).forEach((p, i) => U.uTube.value[i].copy(p));
    U.uTubeR.value = sh.tube.radius;
    U.uPumpA.value.set(0, g.cavityTop + 0.06, 0);
    U.uPumpB.value.set(0, g.cavityTop - 0.12, 0);

    sizes.forEach((z) => {
      const f = buildFlacon(z.id, model, shared);
      f.root.visible = false;
      turn.add(f.root);
      flacons[z.id] = f;
    });
    active = flacons[activeId] || flacons[order[0]];
    active.theta = active.from = active.to = 0;
    frameH = frameOf(active.id, sh);
    resetCap();
  });

  // ---------- Sizing & visibility
  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ratio = ratioFor(r.width, r.height);
    // four rays a pixel where the pixels are coarse; one where they are fine
    U.uSamples.value = ratio < 1.9 ? 4 : 1;
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    owed = true;
    wake();
  }
  const ro = new ResizeObserver(resize);
  // Browser zoom and a pinch change the density without always changing the box
  const rezoom = () => resize();
  window.addEventListener("resize", rezoom);
  window.visualViewport?.addEventListener("resize", rezoom);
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
  function wake() {
    woke = true;
    kick();
  }
  function pointerWake() {
    pointerWoke = true;
    kick();
  }
  function nextDrawnFrame() {
    return new Promise((resolve) => {
      frameWaiters.push(resolve);
      owed = true;
      kick();
    });
  }

  let drawn = false;
  let firstFrameUp;
  const firstFrame = new Promise((resolve) => {
    firstFrameUp = resolve;
  });

  function tick() {
    raf = 0;
    if (!visible) return;
    timer.update();
    const real = Math.min(timer.getDelta(), 1 / 30);
    const dt = real * pace;
    ahead += dt - real;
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
      drawn = true;
      canvas.classList.add("is-drawn");
      firstFrameUp();
    }
    if (frameWaiters.length) {
      const waiting = frameWaiters;
      frameWaiters = [];
      waiting.forEach((resolve) => resolve());
    }
    if (!held && (dragging || life - lastActivity < REST_AFTER + 1.5 || life - pointerAt < POINTER_TAIL)) {
      raf = requestAnimationFrame(tick);
    }
  }

  function resetCap() {
    Object.keys(flacons).forEach((id) => {
      const f = flacons[id];
      f.capPivot.position.set(0, shape.cap.bottom, 0);
      f.capPivot.rotation.z = 0;
    });
  }

  function step(dt) {
    if (!active) return;
    const motion = reduceMotion ? 0 : 1;
    const sway = 1 - THREE.MathUtils.smoothstep(life - lastActivity, REST_AFTER - 4, REST_AFTER);

    const own = active.a.frameH;
    frameH = damp(frameH, frameOf("FRAME", shape) * 0.25 + own * 0.75, 5, dt);
    const viewH = frameH / 0.86;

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

    // Liquid tiers rise, drain and blend: the shader is told where each layer starts and ends,
    // in widths of the flacon from its base
    let stack = 0;
    const g = shape.glass;
    const full = (g.cavityTop - g.base) * 0.9;
    const levels = [g.base];
    tiers.forEach((tier, k) => {
      tier.h = damp(tier.h, tier.target, reduceMotion ? 60 : 2.6, dt);
      tier.color.lerp(tier.goal, 1 - Math.exp(-(blended ? 2.2 : 6) * dt));
      stack += tier.h;
      levels.push(g.base + stack * full);
      U["uTier" + k].value.copy(tier.color);
    });
    U.uLevels.value.set(levels[0], levels[1], levels[2], levels[3] - (stack > 0.003 ? 0 : 1));

    if (capLift !== capTo) {
      const u = reduceMotion ? 1 : Math.min(1, (time - capT0) / CAP_TIME);
      capLift = u >= 1 ? capTo : capFrom + (capTo - capFrom) * easeInOutCubic(u);
    }
    Object.keys(flacons).forEach((id) => {
      const f = flacons[id];
      const bob = Math.sin(life * 2.1) * 0.06 * motion * sway * capLift;
      // In the flacon's own widths: aside, up and tilted, as the first flacon's cap moved
      f.capPivot.position.set(
        (capLift * (f.capR * 1.25 + 0.35)) / f.u,
        shape.cap.bottom + (capLift * f.a.lift + bob) / f.u,
        0,
      );
      f.capPivot.rotation.z = -capLift * 0.2;
    });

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

    let shine = 0;
    if (shineAt >= 0) {
      const u = (time - shineAt) / 1.4;
      if (u >= 1) shineAt = -1;
      else shine = u;
    }
    U.uShine.value = shine;
    if (shine > 0) {
      sweep.position.set(-12 + 24 * shine, 8, 10);
      sweep.intensity = Math.sin(shine * Math.PI) * 2.6;
    } else sweep.intensity = 0;
  }

  // Compile both shaders without blocking on the driver, once the model is in; nothing is drawn
  // until they are, so whatever sits behind the canvas shows meanwhile
  const compiledReady = Promise.all([built, lit])
    .then(nextTask)
    .then(() => {
      if (disposed) return undefined;
      // Hidden flacons are compiled too
      Object.values(flacons).forEach((f) => (f.root.visible = true));
      try {
        return renderer.compileAsync(scene, camera);
      } catch {
        return undefined;
      }
    })
    .catch(() => {})
    .then(() => {
      if (!active) throw new Error("The flacon could not be built");
      step(0);
      compiled = true;
      kick();
    });
  const ready = Promise.all([compiledReady, labelsReady]).then(() => (still || disposed ? undefined : nextDrawnFrame()));
  // A caller that awaits nothing still hears of a failure through `ready`; this keeps an
  // unawaited copy from being reported as unhandled
  compiledReady.catch(() => {});

  // ---------- Public handle (as flacon3d.js)
  return {
    setSize(id) {
      if (!flacons[id]) {
        activeId = id;
        return;
      }
      const next = flacons[id];
      if (next === active) return;
      const dir = order.indexOf(id) > order.indexOf(active.id) ? 1 : -1;
      const prev = active;
      prev.from = prev.theta;
      prev.to = -dir * Math.PI;
      prev.t0 = time;
      next.from = Math.abs(next.theta) > Math.PI * 0.98 ? dir * Math.PI : next.theta;
      next.to = 0;
      next.t0 = time;
      active = next;
      activeId = id;
      wake();
    },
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
      if (shape) resetCap();
      wake();
    },
    setLabel(text) {
      if (text.name === labelText.name && text.notes === labelText.notes) return;
      labelText = text;
      printLabel();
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
    setPace(times) {
      pace = times;
      wake();
    },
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
    settle() {
      if (!active) return;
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
      frameH = frameOf("FRAME", shape) * 0.25 + active.a.frameH * 0.75;
      pourAt = shakeAt = pingAt = shineAt = -1;
      stream.visible = false;
      step(0);
    },
    // Turn the flacon to a pose at once (for stills): yaw and pitch in radians
    pose(y = 0, p = 0) {
      yaw = y;
      pitch = p;
      dragYaw = y;
      pointerOn = true;
      pointerYaw = y;
      pointerPitch = p;
      step(0);
    },
    labelsReady,
    ready,
    firstFrame,
    snapshot(type = "image/webp", quality = 0.9) {
      resize();
      step(0);
      renderer.render(scene, camera);
      return canvas.toDataURL(type, quality);
    },
    dispose() {
      disposed = true;
      visible = false;
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      window.removeEventListener("resize", rezoom);
      window.visualViewport?.removeEventListener("resize", rezoom);
      io.disconnect();
      // The model's geometry is shared by every flacon on the page and kept with it
      stream.geometry.dispose();
      stream.material.dispose();
      shared.gold.dispose();
      shared.glass.dispose();
      art.dispose();
      roomMap?.dispose();
      roomTarget?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    neckPoint() {
      if (!active) {
        const r = canvas.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height * 0.3 };
      }
      const v = new THREE.Vector3(0, active.a.neck, 0);
      active.root.localToWorld(v);
      v.project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
  };
}
