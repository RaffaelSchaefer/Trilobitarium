import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { language, localizeError, setLanguage, t } from "../src/i18n.ts";
import { defaultPrefs } from "../src/preferences.ts";
import { settingsGroups, tabLabel } from "../src/settingsSearch.ts";
import { tutorialSteps } from "../src/tutorialSteps.ts";
import {
  allFields,
  fieldLabel,
  importFields,
  fossilFields,
  originalFields,
} from "../src/factFields.ts";

afterEach(() => setLanguage("de"));

test("switching display language preserves the search result and tab key in both directions", () => {
  const context = { count: 42, unassigned: 0, mapEnabled: true, mcp: false };
  for (const [id, label, tab] of [
    ["de", "Sprache", "Allgemein"],
    ["en", "Language", "General"],
    ["de", "Sprache", "Allgemein"],
  ]) {
    setLanguage(id);
    assert.equal(language(), id);
    assert.equal(t("Sprache", "Language"), label);
    for (const query of ["Sprache", "Language", "Deutsch", "English"]) {
      const results = settingsGroups(query, "Fotos", context);
      const match = results.find((group) =>
        group.rows.some((row) => row.id === "language"),
      );
      assert.equal(match.tab, "Allgemein");
      assert.equal(tabLabel(match.tab), tab);
      assert.equal(
        match.rows.find((row) => row.id === "language").title,
        label,
      );
    }
    assert.equal(
      settingsGroups("", "Allgemein", context)[0].rows[0].id,
      "language",
    );
  }
});

test("setup tutorial localizes all steps without changing their targets or feature flags", () => {
  const steps = () =>
    tutorialSteps(
      { count: 0, photos: 0 },
      { ...defaultPrefs, mapEnabled: false },
    );
  const german = steps();
  setLanguage("en");
  const english = steps();
  assert.equal(english[0].title, "Your first specimen");
  assert.deepEqual(
    english.map((s) => s.target),
    german.map((s) => s.target),
  );
  assert.ok(
    english.every(
      (step, i) =>
        step.text !== german[i].text && step.title !== german[i].title,
    ),
  );
  assert.ok(!english.some((s) => s.target === "Fundstellenkarte"));
});

test("native errors preserve technical details and can be translated after a switch", () => {
  const message =
    "Die ODS-Datei konnte nicht geöffnet werden.: Bad zip: test.ods";
  assert.equal(localizeError(message), message);
  setLanguage("en");
  assert.equal(
    localizeError(message),
    "Could not open the ODS file: Bad zip: test.ods",
  );
  assert.equal(
    localizeError("Datenbank nicht verfügbar."),
    "Database unavailable.",
  );
  assert.equal(localizeError("test.ods"), "test.ods");
  assert.equal(
    localizeError(
      "Wiederherstellung fehlgeschlagen. KI-Freigaben sind deaktiviert und vorhandene Vorschläge archiviert. Sicherheitskopie: /tmp/Vor-Wiederherstellung-123.sqlite: database is locked",
    ),
    "Restore failed. AI permissions are off and any pending suggestions have been archived. Safety backup: /tmp/Vor-Wiederherstellung-123.sqlite: database is locked",
  );
});

test("all ODS headers and field names retain their order when switching language", () => {
  const keys = [...importFields];
  const headers =
    "Nummer|Fotolink|Ordnung|Unterordnung/Superfamilie|Familie|Art|Epoche|Alter|Gruppe|Formation|Schicht|Fundort|Größe Matrix|Länge Fossil|Besonderheiten|Provenienz".split(
      "|",
    );
  assert.deepEqual(importFields.map(fieldLabel), headers);
  setLanguage("en");
  assert.deepEqual(
    importFields.map(fieldLabel),
    "Number|Photo link|Order|Suborder/Superfamily|Family|Species|Epoch|Age|Group|Formation|Bed|Locality|Matrix size|Fossil length|Notes|Provenance".split(
      "|",
    ),
  );
  assert.deepEqual(importFields, keys);
  assert.deepEqual(
    Object.values(fossilFields).map(([de]) => de),
    headers,
  );
  assert.deepEqual(allFields, [
    "order",
    "suborder",
    "family",
    "epoch",
    "age",
    "group",
    "formation",
    "bed",
    "matrixSize",
    "fossilLength",
  ]);
});

test("the detail view hides photo references without changing imported data", () => {
  const original = Object.freeze({
    Art: "Phacops rana",
    Fotolink: "photo.jpg",
  });
  for (const code of ["de", "en"]) {
    setLanguage(code);
    const entries = originalFields(original);
    assert.deepEqual(
      Object.keys(entries),
      importFields.filter((field) => field !== "photoLink").map(fieldLabel),
    );
    assert.equal(entries[fieldLabel("species")], original.Art);
    assert.ok(!Object.values(entries).includes(original.Fotolink));
  }
});

test("mixed original headings retain duplicate, unknown and unnamed columns without translation collisions", () => {
  const extra = {
    Art: "Sao",
    Species: "Asaphus",
    "Art (B)": "cf. Sao",
    Regal: "R12",
    Q: "Los 23",
  };
  setLanguage("en");
  assert.deepEqual(
    originalFields({ ...extra, Fotolink: "private", "Photo paths": "ignored" }),
    extra,
  );
});
