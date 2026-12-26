import assert from "node:assert/strict";
import test from "node:test";
import {
  splitAuthority,
  specimenTabs,
  terrainCenter,
} from "../src/specimenView.ts";

test("the heading keeps subgenera and only sets apart a trailing citation", () => {
  const name = "Phacops (Eldredgeops) rana";
  assert.deepEqual(splitAuthority(name + " (Green, 1832)"), {
    name,
    authority: "(Green, 1832)",
  });
  assert.deepEqual(splitAuthority("Acadoparadoxides briareus (GEYER 1993)"), {
    name: "Acadoparadoxides briareus",
    authority: "(GEYER 1993)",
  });
  for (const label of [
    name,
    "",
    "Trilobita (indet.)",
    "Phacops (Eldredgeops)",
  ]) {
    assert.deepEqual(splitAuthority(label), { name: label });
  }
});

test("only overview and paleobiology are tabs, with overview as the fallback", () => {
  assert.deepEqual(specimenTabs("biology", true), {
    tabs: ["overview", "biology"],
    active: "biology",
  });
  assert.deepEqual(specimenTabs("biology", false), {
    tabs: ["overview"],
    active: "overview",
  });
});

test("regional terrain never replaces coordinates or resolves an ambiguous locality", () => {
  const point = { name: "Tinajdad", lat: 31.50764, lon: -5.03293 };
  const match = { kind: "nearby", point };
  const place = Object.freeze({ lat: null, lon: null });
  assert.deepEqual(terrainCenter(place, match), {
    near: point.name,
    lat: point.lat,
    lon: point.lon,
  });
  assert.deepEqual(terrainCenter({ lat: 0, lon: 0 }, match), {
    lat: 0,
    lon: 0,
  });
  assert.equal(terrainCenter({ lat: null, lon: 8 }, match), undefined);
  assert.equal(terrainCenter(place, { kind: "review", point }), undefined);
  assert.equal(terrainCenter(place), undefined);
});
