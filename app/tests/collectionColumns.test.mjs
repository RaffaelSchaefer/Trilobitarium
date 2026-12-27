import assert from "node:assert/strict";
import test from "node:test";
import {
  collectionColumns,
  columnWidths,
  defaultColumns,
  readColumns,
} from "../src/columns.ts";
import { setLanguage } from "../src/i18n.ts";

const weight = {
  id: 21,
  name: "Gewicht",
  kind: "number",
  unit: "g",
  visible: true,
  count: 3,
};

test("hidden fields leave standard preferences and table widths unchanged", () => {
  const standard = collectionColumns(defaultColumns, []);
  assert.deepEqual(
    standard.map(({ key }) => key),
    defaultColumns,
  );
  assert.deepEqual(
    standard.map(({ width }) => width),
    defaultColumns.map((key) => columnWidths[key]),
  );
  assert.deepEqual(
    collectionColumns(defaultColumns, [{ ...weight, visible: false }]),
    standard,
  );
});

test("custom columns follow pinned fields, keep device preferences and sort keys on rename", (context) => {
  context.after(() => setLanguage("de"));
  const note = {
    ...weight,
    id: 22,
    kind: "multiline",
    unit: "",
    name: "Beschreibung",
  };
  const columns = readColumns([
    "bed",
    "order",
    "custom:21",
    "custom:22",
    "photoLink",
  ]);
  assert.deepEqual(columns, ["code", "species", "order", "bed"]);
  const initial = collectionColumns(columns, [weight, note]);
  assert.deepEqual(
    initial.map((c) => c.key),
    ["code", "species", "custom:21", "custom:22", "order", "bed"],
  );
  assert.equal(initial[2].label, "Gewicht");
  setLanguage("en");
  const changed = collectionColumns(columns, [
    { ...weight, name: "Masse" },
    note,
  ]);
  assert.equal(changed[0].label, "Number");
  assert.equal(changed[1].label, "Species");
  assert.equal(changed[2].label, "Masse");
  assert.equal(changed[2].key, initial[2].key);
  assert.equal(changed[3].label, note.name);
  assert.equal(changed[4].label, "Order");
  assert.equal(changed[5].label, "Bed");
});

test("many long custom fields do not change pinned widths or expand columns without limit", () => {
  const fields = Array.from({ length: 34 }, (_, id) => ({
    ...weight,
    id: id + 1,
    name: "Messung".repeat(12) + id,
    unit: "u".repeat(30),
  }));
  const columns = collectionColumns(readColumns([]), fields);
  assert.equal(columns.length, 36);
  assert.deepEqual(
    columns.slice(0, 2).map((c) => c.width),
    [columnWidths.code, columnWidths.species],
  );
  assert.ok(columns.slice(2).every((c) => c.width <= 22));
});
