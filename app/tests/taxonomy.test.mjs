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
  const { kind, match, lineage, alias, uncertain } = db.lookup(input);
  assert.equal(kind, "match");
  assert.equal(uncertain, false);
  assert.equal(alias, true);
  assert.equal(match.id, 190457);
  assert.equal(match.name, "Eldredgeops rana");
  assert.equal(db.lookup(fields("eldredgeops RANA")).match, match);
  assert.equal(db.lookup(fields("Eldredgeops rana")).alias, false);
  assert.equal(db.lookup(fields("Phacops rana Green, 1832")).match, match);
  assert.equal(db.lookup(fields("Phacops rana(Green, 1832)")).match, match);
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

test("open determinations keep their original name and only use the identified group", () => {
  for (const name of [
    "Phacops cf. rana",
    "Phacops sp.",
    "Phacops spp.",
    "Phacops aff. rana",
    "Phacops nr. rana",
    "Phacops indet.",
    "Phacops rana?",
    "Phacops rana？",
    "Phacops cf.rana",
    "† Phacops rana (?)",
    "Phacops ? rana",
    "Phacops rana (Green, 1832)?",
    "Phacops rana cf.",
    "Phacops (Phacops)? rana",
  ]) {
    const result = db.lookup(Object.freeze(fields(name)));
    assert.equal(result.kind, "match", name);
    assert.equal(result.uncertain, true, name);
    assert.equal(result.match.name, "Phacops", name);
    assert.equal(result.match.rank, "genus", name);
  }
  const subgenus = db.lookup(fields("Phacops (Phacops) rana?"));
  assert.equal(subgenus.match.rank, "subgenus");
  assert.equal(subgenus.uncertain, true);
  const unknown = db.lookup(fields("Phacops incognita"));
  assert.equal(unknown.match.name, "Phacops");
  assert.equal(unknown.uncertain, false);
  assert.equal(
    db.lookup(fields("Phacops rana/caudatus")).match.name,
    "Phacops",
  );
  assert.equal(
    db.lookup(fields("Phacops (Phacops) rana")).match.name,
    "Eldredgeops rana",
  );
});

test("an uncertain genus requires an independently identified higher rank", () => {
  for (const name of [
    "?Phacops rana",
    "Phacops? rana",
    "Phacops (?)",
    "cf. Phacops rana",
  ]) {
    assert.deepEqual(db.lookup(fields(name)), {
      kind: "uncertain",
      uncertain: true,
    });
    const result = db.lookup({ ...fields(name), family: "Phacopidae" });
    assert.equal(result.uncertain, true);
    assert.equal(result.match.name, "Phacopidae");
  }
  const higher = db.lookup({
    ...fields(""),
    family: "Phacopidae?",
    order: "Phacopida",
  });
  assert.equal(higher.match.rank, "order");
  assert.equal(higher.uncertain, true);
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

test("an explicit rank distinguishes same-named taxa without accepting a mismatched field", () => {
  const bare = db.lookup(fields("Corynexochina"));
  assert.equal(bare.kind, "ambiguous");
  assert.deepEqual(bare.candidates.map((c) => c.match.rank).sort(), [
    "genus",
    "suborder",
  ]);
  assert.equal(bare.fallback.match.name, "Corynexochida");
  const result = db.lookup({
    ...fields(""),
    suborder: "Corynexochina, 1959",
    order: "Corynexochida",
  });
  assert.equal(result.match.rank, "suborder");
  assert.equal(result.match.name, "Corynexochina");
  assert.equal(db.lookup({ ...fields(""), family: "Phacops" }), undefined);
});

test("the suborder/superfamily and family fields also accept superfamilies and subfamilies", () => {
  const superfamily = db.lookup({
    ...fields(""),
    suborder: "Phacopoidea",
    order: "Phacopida",
  });
  assert.equal(superfamily.match.rank, "superfamily");
  assert.equal(superfamily.match.name, "Phacopoidea");
  const subfamily = db.lookup({
    ...fields(""),
    family: "† Phacopinae",
    suborder: "Phacopoidea",
  });
  assert.equal(subfamily.match.rank, "subfamily");
  assert.equal(subfamily.match.name, "Phacopinae");
});

test("ambiguous aliases cannot pick an arbitrary taxon or invent a shared group", () => {
  const records = ["Alpha", "Beta"].map((name, id) => ({
    id: id + 1,
    name,
    rank: "genus",
    parent: 0,
    aliases: ["Homonym", "homonym"],
    motility: ["actively mobile"],
  }));
  const directory = createDirectory({ date: "2026-01-01", records });
  const result = directory.lookup(fields("Homonym"));
  assert.equal(result.kind, "ambiguous");
  assert.equal(result.fallback, undefined);
  assert.deepEqual(
    result.candidates.map((c) => c.match.name),
    ["Alpha", "Beta"],
  );
  assert.equal(directory.lookup(fields("Alpha")).match.range, undefined);
});

test("duplicate names retain their own lineages even for open identifications", () => {
  const result = db.lookup(fields("Cambropallas sp."));
  assert.equal(result.kind, "ambiguous");
  assert.equal(result.uncertain, true);
  assert.deepEqual(
    result.candidates.map((c) => c.match.id).sort((a, b) => a - b),
    [19121, 154091],
  );
  assert.deepEqual(result.candidates.map((c) => c.lineage.at(-2).name).sort(), [
    "Holmiidae",
    "Olenellina",
  ]);
  assert.equal(result.fallback.match.name, "Olenellina");
});

test("ambiguity takes precedence over a canonical name and a partial genus match", () => {
  const result = db.lookup(Object.freeze(fields("Ptychagnostus acidusus")));
  assert.equal(result.kind, "ambiguous");
  assert.equal(result.uncertain, false);
  assert.deepEqual(result.candidates.map((c) => c.match.name).sort(), [
    "Acidusus acidusus",
    "Ptychagnostus acidusus",
    "Ptychagnostus atavus",
  ]);
  assert.equal(result.candidates.filter((c) => !c.alias).length, 1);
  const { match, lineage } = result.fallback;
  assert.equal(match.name, "Ptychagnostidae");
  assert.equal(lineage.at(-1), match);
  for (const candidate of result.candidates) {
    assert.equal(candidate.lineage.at(-1), candidate.match);
    assert.deepEqual(candidate.lineage.slice(0, lineage.length), lineage);
  }
});

test("a missing subgenus leaves alternatives, a specified one resolves directly", () => {
  const result = db.lookup(fields("Parabolina argentina"));
  assert.equal(result.kind, "ambiguous");
  assert.equal(result.candidates.length, 2);
  assert.equal(result.fallback.match.name, "Parabolina");
  const explicit = db.lookup(fields("Parabolina (Neoparabolina) argentina"));
  assert.equal(explicit.kind, "match");
  assert.equal(explicit.match.name, "Parabolina (Neoparabolina) argentina");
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
