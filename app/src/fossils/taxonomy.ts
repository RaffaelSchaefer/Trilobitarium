import { hierarchy } from "d3";
import type { Fields } from "../api.ts";

export type Trait = [value: string, basis?: string];

export interface Taxon {
  id: number;
  name: string;
  rank: string;
  parent: number;
  aliases?: string[];
  range?: [older: number, younger: number, occurrences: number];
  environment?: Trait;
  motility?: Trait;
  composition?: Trait;
}

export type Directory = { date: string; records: Taxon[] };
type Classification = Pick<Fields, "species" | "order" | "suborder" | "family">;

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

// "Genus (Subgenus) species (Author, 1900)" and open identifications
// such as "Genus cf. species" are common on collection labels.
function* candidates(fields: Classification) {
  const name = normalize(fields.species).replace(/^†\s*/, "");
  const parts =
    /^([a-z-]+)(?: \(([a-z-]+)\))?(?: ([a-z-]+))?(?: ([a-z-]+))?/.exec(name);
  if (parts) {
    const [, genus, subgenus, species, subspecies] = parts;
    const base = subgenus ? genus + " (" + subgenus + ")" : genus;
    if (species && !/^(?:cf|aff|sp|spp|indet|nr)$/.test(species)) {
      for (const epithet of subspecies
        ? [species + " " + subspecies, species]
        : [species]) {
        yield base + " " + epithet;
        if (subgenus) yield genus + " " + epithet;
      }
    }
    if (subgenus) yield base;
    yield genus;
  }
  for (const value of [fields.family, fields.suborder, fields.order]) {
    const key = normalize(value).split(",")[0];
    if (key) yield key;
  }
}

export function createDirectory({ records, date }: Directory) {
  const taxa = new Map(records.map((row) => [row.id, row]));
  const names = new Map<string, Taxon | null>();
  function index(name: string, taxon: Taxon) {
    // Homonyms do not establish a unique identification.
    names.set(
      name,
      names.has(name) && names.get(name) !== taxon ? null : taxon,
    );
  }
  for (const taxon of records) {
    if (!taxon.motility && !taxon.range) continue;
    for (const value of [taxon.name, ...(taxon.aliases ?? [])]) {
      const key = normalize(value);
      index(key, taxon);
      const short = key.replace(/ \([a-z-]+\) /, " ");
      if (key !== short) index(short, taxon);
    }
  }

  return {
    date,
    lookup(fields: Classification) {
      for (const candidate of candidates(fields)) {
        const match = names.get(candidate);
        if (!match) continue;
        const lineage = hierarchy(match, (taxon) => {
          const parent = taxa.get(taxon.parent);
          return parent ? [parent] : [];
        })
          .descendants()
          .reverse()
          .map((node) => node.data);
        return { match, lineage, alias: normalize(match.name) !== candidate };
      }
    },
  };
}
