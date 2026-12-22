import assert from "node:assert/strict";
import { test } from "node:test";
import { blendQuery, parseBlendQuery as parse } from "@/lib/blend-link";

const ORGAN = ["lavender", "rose", "sandalwood", "oud", "amber", "vanilla", "bergamot"];
const parseBlendQuery = (search: string) => parse(search, (id) => ORGAN.includes(id));

test("a blend link carries the notes, their parts, the flacon size and the name", () => {
  assert.deepEqual(parseBlendQuery("?notes=lavender,rose,sandalwood&parts=1,2,2&size=60&name=Night+Garden"), {
    notes: ["lavender", "rose", "sandalwood"],
    parts: [1, 2, 2],
    size: "60",
    name: "Night Garden",
  });
});

test("a link without parts, size or name gets equal parts, the house's flacon and no name", () => {
  assert.deepEqual(parseBlendQuery("?notes=rose,oud"), {
    notes: ["rose", "oud"],
    parts: [1, 1],
    size: "60",
    name: "",
  });
});

test("a link to a size no longer made opens in the one that is", () => {
  assert.equal(parseBlendQuery("?notes=rose,oud&size=50").size, "60");
});

test("notes the organ does not have, repeats and extras beyond three are left out", () => {
  assert.deepEqual(parseBlendQuery("?notes=rose,moonlight,rose,oud,amber,vanilla").notes, ["rose", "oud", "amber"]);
});

test("parts that do not fit the notes are replaced by equal parts", () => {
  assert.deepEqual(parseBlendQuery("?notes=rose,oud&parts=9,1").parts, [1, 1]);
  assert.deepEqual(parseBlendQuery("?notes=rose,oud&parts=2").parts, [1, 1]);
});

test("the name is tidied and cut to the length the label can print", () => {
  const name = parseBlendQuery("?notes=rose,oud&name=" + encodeURIComponent("  A   very long name for a small label  ")).name;
  assert.equal(name, "A very long name for a s");
});

test("a link with no usable notes describes an empty flacon", () => {
  assert.deepEqual(parseBlendQuery("?notes=&size=30"), { notes: [], parts: [], size: "60", name: "" });
  assert.deepEqual(parseBlendQuery(""), { notes: [], parts: [], size: "60", name: "" });
});

test("blendQuery writes a link that reads back as the same blend", () => {
  const blend = { notes: ["bergamot", "amber", "oud"], parts: [2, 1, 3], size: "60", name: "Golden Hour" };
  assert.deepEqual(parseBlendQuery("?" + blendQuery(blend)), blend);
});

test("blendQuery leaves out what is already the default", () => {
  assert.equal(blendQuery({ notes: ["rose", "oud"], parts: [1, 1], size: "60", name: "" }), "notes=rose%2Coud");
});
