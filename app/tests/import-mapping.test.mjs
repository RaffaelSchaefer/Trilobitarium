import test from "node:test";
import assert from "node:assert/strict";
import {
  assign,
  mappedColumns,
  previewFields,
  suggestions,
  reorder,
} from "../src/importMapping.ts";

test("reordering a locality keeps other fields, skipped columns and the original indices", () => {
  const suggested = suggestions({
    columns: ["place", "species", "place", "skip", "place", "value"].map(
      (target) => ({ target }),
    ),
    currency: "DM",
  });
  const selected = { ...suggested, separators: { place: " / " } };
  const moved = reorder(selected, 4, 0);
  assert.deepEqual(
    moved.columns.map((c) => c.index),
    [4, 1, 0, 3, 2, 5],
  );
  assert.deepEqual(
    moved.columns.map((c) => c.target),
    selected.columns.map((c) => c.target),
  );
  assert.equal(moved.currency, "DM");
  assert.equal(moved.separators.place, " / ");
  assert.deepEqual(reorder(moved, 4, 2), selected);
  assert.deepEqual(
    selected.columns.map((c) => c.index),
    [0, 1, 2, 3, 4, 5],
  );
});

test("the selected fields follow the original columns while the preview follows the chosen order", () => {
  const suggested = suggestions({
    columns: ["place", "species", "place", "skip", "photo"].map((target) => ({
      target,
    })),
    currency: "EUR",
  });
  const selected = assign(reorder(suggested, 2, 0), 3, "place");
  const { targets, groups } = mappedColumns(selected);
  assert.deepEqual(targets, ["place", "species", "place", "place", "photo"]);
  assert.deepEqual(groups.get("place"), [2, 0, 3]);
  assert.equal(groups.has("photo"), false);
  assert.deepEqual(previewFields(selected), ["species", "place"]);
  assert.deepEqual(
    mappedColumns(assign(selected, 0, "skip")).groups.get("place"),
    [2, 3],
  );
  assert.equal(suggested.columns[3].target, "skip");
});

test("number alone identifies a fossil and neither photo paths nor currency are repeated in the preview", () => {
  const suggested = suggestions({
    columns: [
      "skip",
      "order",
      "family",
      "formation",
      "bed",
      "photo",
      "photoPaths",
      "value",
      "currency",
    ].map((target) => ({ target })),
    currency: "DM",
  });
  const fixed = assign(suggested, 0, "code");
  assert.deepEqual(previewFields(fixed), [
    "code",
    "order",
    "family",
    "formation",
    "bed",
    "value",
  ]);
  assert.deepEqual(mappedColumns(fixed).groups.get("code"), [0]);
  assert.equal(mappedColumns(fixed).groups.has("photoPaths"), false);
  assert.equal(fixed.currency, "DM");
});
