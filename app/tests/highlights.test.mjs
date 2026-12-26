import assert from "node:assert/strict";
import test from "node:test";
import { conditions } from "../src/search.ts";
import { matchTerms, resultMatches } from "../src/matches.ts";

const rule = (field, value, exclude = false) => ({ field, value, exclude });
const matches = (q, ...rules) => resultMatches(conditions({ q, rules }));

test("full text marks literal phrases, word parts and positive alternatives only", () => {
  const { field } = matches(
    'Silber "Grube Clara" +Fe3+ -Quarz',
    rule("text", "Gold"),
  );
  assert.deepEqual(field("species", "Quecksilber"), [[5, 11]]);
  assert.deepEqual(field("place", "Grube Clara, Wolfach"), [[0, 11]]);
  assert.deepEqual(field("notes", "Fe3+ Fe33"), [[0, 4]]);
  assert.deepEqual(field("family", "Gold, Quarz"), [[0, 4]]);
  assert.deepEqual(field("country", "Gold"), []);
  assert.deepEqual(matches("").field("code", "A-10"), []);
});

test("literal matches preserve punctuation, case, repeats and overlapping terms", () => {
  assert.deepEqual(matchTerms(["ä.", "[x]"])("Ä. (ä.) [x] Ä!"), [
    [0, 2],
    [4, 6],
    [8, 11],
  ]);
  assert.deepEqual(matchTerms(["quarz", "Rauch", "chquarz"])("Rauchquarz"), [
    [0, 10],
  ]);
});

test("description filters scope their matches and honor the last sign", () => {
  const { field } = matches(
    "Fe",
    rule("family", "Quarz"),
    rule("notes", "Zwilling"),
  );
  assert.deepEqual(field("family", "Quarz, FE"), [
    [0, 5],
    [7, 9],
  ]);
  assert.deepEqual(field("notes", "Quarz als Zwilling"), [[10, 18]]);
  assert.deepEqual(field("species", "Quarz"), []);
  const changed = matches(
    "",
    rule("notes", "Zwilling"),
    rule("notes", "ZWILLING", true),
  );
  assert.deepEqual(changed.field("notes", "Zwilling"), []);
  assert.deepEqual(matches("", rule("notes", "")).field("notes", ""), [[0, 0]]);
});

test("exact filters only mark matching fields, including places by ID", () => {
  const { field } = matches(
    "",
    rule("place", "17"),
    rule("species", "Silber"),
    rule("country", "Schweiz"),
  );
  assert.deepEqual(field("place", "Harz", 17), [[0, 4]]);
  assert.deepEqual(field("place", "Harz", 18), []);
  assert.deepEqual(field("species", "Quecksilber"), []);
  assert.deepEqual(field("country", "Schweiz"), [[0, 7]]);
  assert.deepEqual(field("family", "Silber"), []);
});

test("acquisition matches can span the source and year in the search index", () => {
  assert.deepEqual(
    matches("01.2023", rule("kind", "Kauf")).acquisition(
      "Kauf",
      "Müller 01.",
      "2023",
    ),
    {
      kind: [[0, 4]],
      source: [[7, 10]],
      year: [[0, 4]],
    },
  );
});
