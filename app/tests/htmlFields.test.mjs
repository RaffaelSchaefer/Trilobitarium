import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { allFields } from "../src/factFields.ts";
import { htmlCard, htmlFields } from "../src/htmlFields.ts";
import { setLanguage } from "../src/i18n.ts";
import { listOrder } from "../src/navigation.ts";
import { htmlCards } from "../src/publicHtml.ts";

afterEach(() => setLanguage("de"));

const meta = {
  customFields: [
    { id: 8, name: "Gewicht", kind: "number", unit: "g", visible: true },
    { id: 9, name: "Quelle", kind: "multiline", unit: "", visible: false },
  ],
  places: [{ id: 5, lat: 0, lon: 12.3456789 }],
};
const row = {
  id: 42,
  code: "TR-2",
  species: "Phacops cf. rana ?",
  place: "Berg",
  country: "Land",
  placeId: 5,
  order: "Phacopida",
  suborder: "Phacopina",
  family: "Phacopidae",
  epoch: "Devon",
  age: "Givetium",
  group: "Gruppe A",
  formation: "Formation B",
  bed: "Schicht C",
  matrixSize: "25 mm",
  fossilLength: "18 mm",
  notes: "private-note",
  photoLink: "private-photo",

  kind: "Kauf",
  source: "Privat",
  year: "2001",
  price: "2 DM",
  cents: 1225,
  currency: "EUR",
  provenance: "Sammlung A",
  customValues: { 8: "2.5", 9: "Notiz\n</script>", 10: "Unbekannt" },
  photo: 421,
  original: "/Users/secret/original.jpg",
};
function choose(...keys) {
  return htmlFields(meta).filter((f) => keys.includes(f.key));
}

test("HTML defaults never include acquisition, previous owner, coordinates or custom columns", () => {
  const fields = htmlFields(meta);
  assert.equal(new Set(fields.map((f) => f.key)).size, fields.length);
  const selected = fields.filter((f) => f.selected);
  assert.ok(selected.every((f) => !["private", "custom"].includes(f.group)));
  assert.deepEqual(htmlCard(row, meta, selected), {
    id: 42,
    title: "Phacops cf. rana ?",
    subtitle: "TR-2",
    place: "Berg",
    details: [
      ["Land", "Land"],
      ["Familie", "Phacopidae"],
      ["Epoche", "Devon"],
      ["Länge Fossil", "18 mm"],
    ],
  });
  assert.deepEqual(htmlCard(row, meta, []), {
    id: 42,
    title: "",
    subtitle: "",
    place: "",
    details: [],
  });
});

test("the location caption only contains the explicitly selected place", () => {
  const country = htmlCard(row, meta, choose("country"));
  assert.equal(country.place, "");
  assert.deepEqual(country.details, [["Land", "Land"]]);
  const place = htmlCard(row, meta, choose("place"));
  assert.equal(place.place, "Berg");
  assert.deepEqual(place.details, []);
});

test("private fields are independent even with duplicate labels, hidden columns and a zero coordinate", () => {
  assert.deepEqual(htmlCard(row, meta, choose("custom:9")).details, [
    ["Quelle", "Notiz\n</script>"],
  ]);
  assert.deepEqual(htmlCard(row, meta, choose("source")).details, [
    ["Quelle", "Privat"],
  ]);
  assert.deepEqual(
    htmlCard({ ...row, placeId: null }, meta, choose("coordinates")).details,
    [],
  );
  setLanguage("en");
  const fields = htmlFields(meta).filter(
    (f) => f.group === "private" || f.key === "custom:8",
  );
  assert.deepEqual(htmlCard(row, meta, fields).details, [
    ["Acquisition type", "Purchase"],
    ["Source", "Privat"],
    ["Year", "2001"],
    ["Price", "2 DM"],
    ["Value", "€12.25"],
    ["Provenance", "Sammlung A"],
    ["Notes", "private-note"],
    ["Exact coordinates", "0, 12.3456789"],
    ["Gewicht", "2.5 g"],
  ]);
});

test("three marked specimens or all twenty results keep Excel list order", () => {
  const ids = Array.from({ length: 20 }, (_, i) => 20 - i);
  const selection = new Set([2, 19, 11]);
  const fields = choose("code");
  const cards = () =>
    listOrder(ids, selection).map(
      (id) => htmlCard({ ...row, id, code: String(id) }, meta, fields).subtitle,
    );
  assert.deepEqual(cards(), ["19", "11", "2"]);
  selection.clear();
  assert.deepEqual(cards(), ids.map(String));
});

test("each fossil field can be selected individually without leaking the identification or private data", () => {
  const keys = htmlFields(meta)
    .filter((f) => !["private", "custom", "basic"].includes(f.group))
    .map((f) => f.key);
  assert.deepEqual(keys, allFields);
  for (const key of keys) {
    const fields = choose(key);
    assert.deepEqual(htmlCard(row, meta, fields), {
      id: 42,
      title: "",
      subtitle: "",
      place: "",
      details: [[fields[0].label, row[key]]],
    });
  }
  assert.deepEqual(choose("photo", "photoLink", "original", "cents", "id"), []);
});

test("MCP and app keep recorded names and the original order in both languages and exclude private fields", () => {
  const rows = [
    "? Phacops rana",
    "Phacops cf. rana",
    "Sao aff. hirsuta",
    "",
  ].map((species, i) => ({ ...row, species, id: 100 - i, code: String(i) }));
  for (const language of ["de", "en"]) {
    setLanguage(language);
    const fields = htmlFields(meta).filter(
      (f) => !["private", "custom"].includes(f.group),
    );
    const result = JSON.parse(
      htmlCards(
        JSON.stringify({
          language,
          fields: htmlFields(meta).map((f) => f.key),
          rows,
        }),
      ),
    );
    assert.deepEqual(
      result,
      rows.map((data) => htmlCard(data, meta, fields)),
    );
    assert.deepEqual(
      result.map((card) => card.title),
      rows.map((r) => r.species),
    );
    assert.ok(
      result[0].details.some(
        ([label]) => label === (language === "de" ? "Schicht" : "Bed"),
      ),
    );
    assert.doesNotMatch(
      JSON.stringify(result),
      /secret|private|Privat|Sammlung A|12.3456789/,
    );
  }
});
