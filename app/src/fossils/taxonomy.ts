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

export interface TaxonMatch {
  match: Taxon;
  lineage: Taxon[];
  alias: boolean;
}

export type LookupResult =
  | ({ kind: "match"; uncertain: boolean } & TaxonMatch)
  | {
      kind: "ambiguous";
      uncertain: boolean;
      candidates: TaxonMatch[];
      fallback?: TaxonMatch;
    }
  | { kind: "uncertain"; uncertain: true };

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

const qualifier = /[?？/]|\b(?:cf|aff|sp|spp|indet|nr)\b/;
const groupRanks = {
  family: ["family", "subfamily", "tribe"],
  suborder: ["suborder", "superfamily"],
  order: ["order"],
};

// "Genus (Subgenus) species (Author, 1900)" and open identifications
// such as "Genus cf. species" are common on collection labels.
function* candidates(name: string, uncertain: boolean) {
  const [genus, ...terms] = name.split(/[ .,]/, 4);
  // A leading qualifier or "Genus? species" leaves even the genus open.
  if (
    !/^[a-z-]+$/.test(genus) ||
    qualifier.test(genus) ||
    /^[a-z-]+ \(?[?？]+\)?$/.test(name)
  )
    return;
  const subgenus =
    /^\([a-z-]+\)$/.test(terms[0]) && !qualifier.test(terms[0])
      ? terms.shift()
      : undefined;
  const base = subgenus ? genus + " " + subgenus : genus;
  const [species, subspecies] = terms.map((term) => term.split("(", 1)[0]);
  if (species && !uncertain) {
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

function hasData(taxon: Taxon) {
  return !!taxon.motility || !!taxon.range;
}

// An old binomial may refer to species now placed in different genera.
// Only show data by default for a group that contains every possibility.
function sharedGroup(matches: TaxonMatch[]): TaxonMatch | undefined {
  const first = matches[0].lineage;
  for (let i = first.length - 2; i >= 0; i--) {
    const match = first[i];
    if (
      hasData(match) &&
      matches.every(
        ({ lineage }) => i < lineage.length - 1 && lineage[i] === match,
      )
    ) {
      return { match, lineage: first.slice(0, i + 1), alias: false };
    }
  }
}

export function createDirectory({ records, date }: Directory) {
  const taxa = new Map(records.map((row) => [row.id, row]));
  const names = new Map<string, Taxon[]>();
  function index(name: string, taxon: Taxon) {
    const entries = names.get(name);
    if (!entries) names.set(name, [taxon]);
    else if (!entries.includes(taxon)) entries.push(taxon);
  }
  for (const taxon of records) {
    if (!hasData(taxon)) continue;
    for (const value of [taxon.name, ...(taxon.aliases ?? [])]) {
      const key = normalize(value);
      index(key, taxon);
      const short = key.replace(/ \([a-z-]+\) /, " ");
      if (key !== short) index(short, taxon);
    }
  }

  function resolve(
    key: string,
    uncertain: boolean,
    ranks?: string[],
  ): LookupResult | undefined {
    const entries = names.get(key);
    if (!entries) return;
    const matches = entries
      .filter((entry) => !ranks || ranks.includes(entry.rank))
      .filter(
        (entry) =>
          !uncertain || !["species", "subspecies"].includes(entry.rank),
      )
      .map((match) => {
        const lineage = hierarchy(match, (taxon) => {
          const parent = taxa.get(taxon.parent);
          return parent ? [parent] : [];
        })
          .descendants()
          .reverse()
          .map((node) => node.data);
        return { match, lineage, alias: normalize(match.name) !== key };
      });
    if (!matches.length) return;
    if (matches.length === 1)
      return { kind: "match", uncertain, ...matches[0] };
    return {
      kind: "ambiguous",
      uncertain,
      candidates: matches,
      fallback: sharedGroup(matches),
    };
  }

  return {
    date,
    lookup(fields: Classification): LookupResult | undefined {
      const name = normalize(fields.species).replace(/^†\s*/, "");
      let uncertain = qualifier.test(name);
      for (const key of candidates(name, uncertain)) {
        const result = resolve(key, uncertain);
        if (result) return result;
      }
      for (const rank of ["family", "suborder", "order"] as const) {
        const group = normalize(fields[rank]).replace(/^†\s*/, "");
        if (!group) continue;
        if (qualifier.test(group)) {
          uncertain = true;
          continue;
        }
        const key = group.split(/\s*(?:,|\()/, 1)[0];
        const result = resolve(key, uncertain, groupRanks[rank]);
        if (result) return result;
      }
      if (uncertain) return { kind: "uncertain", uncertain };
    },
  };
}
