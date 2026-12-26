import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { createDirectory } from "../src/fossils/taxonomy.ts";
import { geologicTime } from "../src/fossils/timeChart.ts";

const snapshot = JSON.parse(
  gunzipSync(
    readFileSync(new URL("../src/fossils/pbdb.json.gz", import.meta.url)),
  ),
);
const db = createDirectory(snapshot);
function fields(species) {
  return { species, family: "", suborder: "", order: "" };
}

test("a former combination resolves to PBDB's current species without rewriting the label", () => {
  const input = Object.freeze(fields("† Phacops   rana (Green, 1832)"));
  const { match, lineage, alias } = db.lookup(input);
  assert.equal(alias, true);
  assert.equal(match.id, 190457);
  assert.equal(match.name, "Eldredgeops rana");
  assert.equal(db.lookup(fields("eldredgeops RANA")).match, match);
  assert.equal(db.lookup(fields("Eldredgeops rana")).alias, false);
  assert.deepEqual(
    lineage.slice(-7).map((d) => d.name),
    [
      "Trilobita",
      "Phacopida",
      "Phacopina",
      "Phacopoidea",
      "Phacopidae",
      "Eldredgeops",
      "Eldredgeops rana",
    ],
  );
  assert.deepEqual(match.range, [419.62, 379, 243]);
  assert.deepEqual(match.motility, ["fast-moving", "Trilobita"]);
  assert.deepEqual(match.environment, ["marine", "Trilobita"]);
  assert.deepEqual(match.composition, ["low Mg calcite, chitin", "Trilobita"]);
});

test("qualified determinations and unknown epithets only use the identified genus", () => {
  for (const name of [
    "Phacops cf. rana",
    "Phacops sp.",
    "Phacops aff. rana",
    "Phacops incognita",
  ]) {
    const { match } = db.lookup(fields(name));
    assert.equal(match.name, "Phacops");
    assert.equal(match.rank, "genus");
  }
  assert.equal(
    db.lookup(fields("Phacops (Phacops) rana")).match.name,
    "Eldredgeops rana",
  );
});

test("higher ranks are explicit fallbacks and Agnostida have their own lineage", () => {
  const fallback = db.lookup({
    ...fields("Unknown"),
    family: "Phacopidae",
    order: "Phacopida",
  });
  assert.equal(fallback.match.rank, "family");
  const result = db.lookup({ ...fields(""), order: "Agnostida" });
  assert.equal(result.match.name, "Agnostida");
  assert.ok(!result.lineage.some((d) => d.name === "Trilobita"));
  assert.equal(result.match.composition, undefined);
  assert.equal(db.lookup(fields("Fossil ohne Zuordnung")), undefined);
  assert.equal(db.lookup(fields("")), undefined);
});

test("ambiguous aliases cannot pick an arbitrary species or invent a range", () => {
  const records = ["Alpha", "Beta"].map((name, id) => ({
    id: id + 1,
    name,
    rank: "genus",
    parent: 0,
    aliases: ["Homonym"],
    motility: ["actively mobile"],
  }));
  const directory = createDirectory({ date: "2026-01-01", records });
  assert.equal(directory.lookup(fields("Homonym")), undefined);
  assert.equal(directory.lookup(fields("Alpha")).match.range, undefined);
});

test("the packaged snapshot has complete, acyclic hierarchies and chartable occurrence ranges", () => {
  const { records } = snapshot;
  const taxa = new Map(records.map((row) => [row.id, row]));
  assert.equal(taxa.size, records.length);
  const ranges = new Map();
  for (const taxon of records) {
    const seen = new Set();
    for (let id = taxon.id; id; id = taxa.get(id).parent) {
      assert.ok(taxa.has(id) && !seen.has(id), taxon.name);
      seen.add(id);
    }
    if (!taxon.range) continue;
    const [older, younger, count] = taxon.range;
    assert.ok(older > younger && count > 0);
    ranges.set(older + "/" + younger, [older, younger]);
  }
  for (const [older, younger] of ranges.values()) {
    const { rows } = geologicTime(older, younger);
    let cursor = younger;
    for (const row of rows) {
      assert.equal(row.younger, cursor);
      cursor = row.older;
    }
    assert.equal(cursor, older);
  }
});
