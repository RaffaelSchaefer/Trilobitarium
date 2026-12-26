// Run from app/ with Node 22+. Uses only fixed public PBDB queries, never a collection.
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

async function download(group, query) {
  const url =
    "https://paleobiodb.org/data1.2/taxa/list.json?" +
    query.replace("GROUP", group) +
    "&vocab=pbdb&datainfo&rowcount";
  const response = await fetch(url, { signal: AbortSignal.timeout(240000) });
  if (!response.ok) throw new Error(response.statusText);
  const data = await response.json();
  if (
    data.warnings?.length ||
    !data.records?.length ||
    data.records_found !== data.records.length ||
    data.license_url !== "https://creativecommons.org/publicdomain/zero/1.0/"
  ) {
    throw new Error("Check PBDB license, query and completeness for " + url);
  }
  console.log(data.records.length, url);
  return data.records;
}

// PBDB places Agnostida alongside Trilobita within Artiopoda.
const rows = [];
for (const group of ["Trilobita", "Agnostida"]) {
  rows.push(...(await download(group, "name=GROUP&rel=all_parents")));
  rows.push(
    ...(await download(
      group,
      "base_name=GROUP&rel=all_children&variant=all&status=all&show=app,ecospace,taphonomy,etbasis&limit=all",
    )),
  );
}

const accepted = new Map(rows.map((r) => [r.orig_no, r.accepted_no]));
const taxa = new Map();
for (const r of rows) {
  // A variant can have its own taxon_no, rank and parent. Follow the
  // accepted concept and prefer the current spelling when it is available.
  if (
    r.orig_no !== r.accepted_no ||
    (taxa.has(r.orig_no) && r.flags?.includes("V"))
  )
    continue;
  const trait = (value, basis) => (value ? [value, basis] : undefined);
  taxa.set(r.orig_no, {
    id: Number(r.orig_no),
    name: r.accepted_name,
    rank: r.accepted_rank,
    parent: Number(accepted.get(r.parent_no) ?? r.parent_no),
    range:
      r.firstapp_max_ma > r.lastapp_min_ma && r.n_occs > 0
        ? [r.firstapp_max_ma, r.lastapp_min_ma, r.n_occs]
        : undefined,
    environment: trait(r.taxon_environment, r.environment_basis),
    motility: trait(r.motility, r.motility_basis),
    composition: trait(r.composition, r.taphonomy_basis),
  });
}

for (const r of rows) {
  const taxon = taxa.get(r.accepted_no);
  if (!taxon) throw new Error("Missing concept " + r.accepted_no);
  if (
    r.taxon_name === taxon.name ||
    /nomen |invalid subgroup|not entered/.test(r.difference)
  )
    continue;
  const aliases = (taxon.aliases ??= []);
  if (!aliases.includes(r.taxon_name)) aliases.push(r.taxon_name);
}

const records = [...taxa.values()].sort((a, b) => a.id - b.id);
for (const row of records) {
  row.aliases?.sort();
  const visited = new Set([row.id]);
  let parent = row.parent;
  while (parent !== 0) {
    if (visited.has(parent) || !taxa.has(String(parent)))
      throw new Error("Invalid parent " + parent);
    visited.add(parent);
    parent = taxa.get(String(parent)).parent;
  }
}
const date = new Date().toISOString().slice(0, 10);
await writeFile(
  new URL("../src/fossils/pbdb.json.gz", import.meta.url),
  gzipSync(JSON.stringify({ date, records }), { level: 9 }),
);
console.log(date, records.length, "taxa");
