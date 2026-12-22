// Urban Virtue: packs the GLB that tools/bottle-2026/model.py writes for the site.
//
//   node tools/bottle-2026/pack.mjs
//
// Blender writes every vertex as six 32-bit floats. The flacon is small and smooth, so
// positions are stored as 16-bit integers and normals as 8-bit (glTF's KHR_mesh_quantization:
// each mesh's node carries the offset and scale that turn them back into lengths), which is
// about a third of the size and looks the same. The measurements in shape.json travel in the
// file (asset.extras.shape), so the site's shader and the meshes can never disagree.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(HERE, "..", "..", "public", "hero", "bottle-2026.glb");
const shape = JSON.parse(readFileSync(path.join(HERE, "shape.json"), "utf8"));

const glb = readFileSync(FILE);
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString("utf8"));
const binStart = 20 + jsonLen + 8;
const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen));

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function read(index) {
  const a = gltf.accessors[index];
  const v = gltf.bufferViews[a.bufferView];
  const n = a.count * COUNT[a.type];
  const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const o = at + i * SIZE[a.componentType];
    out[i] = a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : bin.readUInt16LE(o);
  }
  return { a, data: out };
}

const chunks = [];
let length = 0;
const views = [];
const accessors = [];
function add(typed, target) {
  const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (length % 4)) % 4;
  if (pad) {
    chunks.push(Buffer.alloc(pad));
    length += pad;
  }
  views.push({ buffer: 0, byteOffset: length, byteLength: buf.length, target });
  chunks.push(buf);
  length += buf.length;
  return views.length - 1;
}

const nodes = [];
const meshes = [];
gltf.nodes.forEach((node) => {
  const prim = gltf.meshes[node.mesh].primitives[0];
  const pos = read(prim.attributes.POSITION).data;
  const nor = read(prim.attributes.NORMAL).data;
  const idx = read(prim.indices).data;
  const n = pos.length / 3;
  const lo = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k)));
  const hi = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const mid = lo.map((l, k) => (l + hi[k]) / 2);
  const half = lo.map((l, k) => Math.max((hi[k] - l) / 2, 1e-6));
  const q = new Int16Array(n * 4); // padded to four for alignment, as the extension asks
  const qn = new Int8Array(n * 4);
  let worst = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const v = (pos[i * 3 + k] - mid[k]) / half[k];
      q[i * 4 + k] = Math.round(v * 32767);
      worst = Math.max(worst, Math.abs(q[i * 4 + k] / 32767 - v) * half[k]);
      qn[i * 4 + k] = Math.round(nor[i * 3 + k] * 127);
    }
  }
  const ix = n < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx);
  const pv = add(q, 34962);
  views[pv].byteStride = 8;
  const nv = add(qn, 34962);
  views[nv].byteStride = 4;
  const iv = add(ix, 34963);
  accessors.push({ bufferView: pv, componentType: 5122, normalized: true, count: n, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] });
  accessors.push({ bufferView: nv, componentType: 5120, normalized: true, count: n, type: "VEC3" });
  accessors.push({ bufferView: iv, componentType: ix instanceof Uint16Array ? 5123 : 5125, count: idx.length, type: "SCALAR" });
  const t = node.translation ?? [0, 0, 0];
  meshes.push({ name: node.name, primitives: [{ attributes: { POSITION: accessors.length - 3, NORMAL: accessors.length - 2 }, indices: accessors.length - 1 }] });
  nodes.push({ name: node.name, mesh: meshes.length - 1, translation: mid.map((m, k) => m + t[k]), scale: half });
  console.log(`${node.name}: ${n} vertices, ${idx.length / 3} triangles, worst rounding ${(worst * shape.width_cm * 1e4).toFixed(1)} µm`);
});

const out = {
  asset: { version: "2.0", generator: "tools/bottle-2026 (Blender, then pack.mjs)", extras: { shape } },
  extensionsUsed: ["KHR_mesh_quantization"],
  extensionsRequired: ["KHR_mesh_quantization"],
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes,
  meshes,
  accessors,
  bufferViews: views,
  buffers: [{ byteLength: length }],
};
let json = Buffer.from(JSON.stringify(out));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
let body = Buffer.concat(chunks);
body = Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4)]);
const head = Buffer.alloc(12);
head.write("glTF", 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + json.length + 8 + body.length, 8);
const ch = (len, type) => {
  const b = Buffer.alloc(8);
  b.writeUInt32LE(len, 0);
  b.write(type, 4);
  return b;
};
writeFileSync(FILE, Buffer.concat([head, ch(json.length, "JSON"), json, ch(body.length, "BIN\0"), body]));
console.log(`wrote ${path.relative(process.cwd(), FILE)}: ${(12 + 16 + json.length + body.length) / 1024 | 0} KB`);
