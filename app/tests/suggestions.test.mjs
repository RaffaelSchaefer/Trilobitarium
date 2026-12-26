import assert from "node:assert/strict";
import test from "node:test";
import { emptyFossil } from "../src/factFields.ts";
import { contextFor, rankSuggestions } from "../src/suggestions.ts";

const defaults = {
  ...emptyFossil,
  source: "",
  kind: "Eigenfund",
  year: "2026",
};

test("the first field ignores its own text and notes presets", () => {
  const values = { ...defaults, place: "Berg" };
  const ctx = contextFor("place", values, defaults);
  assert.ok(Object.values(ctx).every((s) => s === ""));
  const ranked = rankSuggestions([
    ["Zell", 0, 0],
    ["Berg 10", 0, 0],
    ["Ägypten", 0, 0],
    ["Berg 2", 0, 0],
  ]);
  assert.deepEqual(
    ranked.map(([name]) => name),
    ["Ägypten", "Berg 2", "Berg 10", "Zell"],
  );
});

test("context uses other entries in either direction and recognizes catalog prefixes", () => {
  const fields = {
    ...defaults,
    code: " AV-Phacops-1-2-3 ",
    species: " Phacops ",
    place: "Arvigo",
    kind: "Kauf",
  };
  const species = contextFor("species", fields, defaults);
  assert.equal(species.codePrefix, "AV-Phacops-");
  assert.equal(species.place, "Arvigo");
  assert.equal(species.kind, "Kauf");
  assert.equal(species.species, "");
  const place = contextFor("place", { ...fields, code: "Mz-31" });
  assert.equal(place.codePrefix, "");
  assert.equal(place.species, "Phacops");
  assert.equal(place.year, "2026");
  assert.equal(place.place, "");
});

test("agreement precedes frequency, common values precede rare ones and ties are alphabetical", () => {
  const rows = [
    ["A", 0, 0],
    ["B", 2, 3],
    ["C", 3, 1],
    ["D", 2, 5],
    ["E", 2, 3],
  ];
  assert.deepEqual(
    rankSuggestions(rows).map(([name]) => name),
    ["C", "D", "B", "E", "A"],
  );
});

test("taxonomy and stratigraphy use exact values, with the current field excluded", () => {
  const values = {
    ...defaults,
    code: "TR-E-2-1",
    order: "Phacopida",
    family: "Phacopidae, cf.",
    formation: "Schicht A",
    epoch: "Devon",
  };
  const formation = contextFor("formation", values, defaults);
  assert.equal(formation.formation, "");
  assert.equal(formation.codePrefix, "TR-E-");
  assert.equal(formation.order, "Phacopida");
  assert.equal(formation.family, "Phacopidae, cf.");
  assert.equal(formation.epoch, "Devon");
  assert.equal(contextFor("family", values).family, "");
});

test("metadata supplies the alphabetic remainder without duplicating ranked matches", () => {
  const known = new Map([
    ["Berlin", 300],
    ["Aachen", 1],
    ["Zürich", 2],
  ]);
  const rows = rankSuggestions([["Zürich", 2, 1]], known);
  assert.deepEqual(rows, [
    ["Zürich", 2, 1],
    ["Aachen", 0, 0],
    ["Berlin", 0, 0],
  ]);
});
