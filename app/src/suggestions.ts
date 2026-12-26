import { locale } from "./i18n.ts";
import type { Fields } from "./api";

export type SuggestionField =
  | "species"
  | "place"
  | "family"
  | "source"
  | "order"
  | "suborder"
  | "epoch"
  | "age"
  | "group"
  | "formation"
  | "bed"
  | "provenance";
export type Suggestion = [name: string, matches: number, count: number];

export function contextFor(
  field: SuggestionField,
  f: Fields,
  defaults?: Fields,
) {
  // Nummern wie „TR-Elrathia-1-2“ teilen sich ein Präfix.
  const codePrefix = f.code.trim().match(/^(.+?-)(?:\d+-){1,2}\d+$/)?.[1] ?? "";
  return {
    codePrefix,
    species: f.species.trim(),
    place: f.place.trim(),
    family: f.family.trim(),
    order: f.order.trim(),
    suborder: f.suborder.trim(),
    epoch: f.epoch.trim(),
    age: f.age.trim(),
    group: f.group.trim(),
    formation: f.formation.trim(),
    bed: f.bed.trim(),
    provenance: f.provenance.trim(),
    notes: f.notes.trim(),
    source: f.source.trim(),
    kind: f.kind === defaults?.kind ? "" : f.kind,
    year: f.year === defaults?.year ? "" : f.year,
    [field]: "",
  };
}

export function rankSuggestions(
  rows: Suggestion[],
  known?: ReadonlyMap<string, number>,
) {
  const alphabet = new Intl.Collator(locale(), { numeric: true });
  const candidates = [...rows];
  if (known) {
    const matches = new Set(rows.map(([name]) => name));
    for (const name of known.keys()) {
      if (!matches.has(name)) candidates.push([name, 0, 0]);
    }
  }
  return candidates.sort(
    (a, b) => b[1] - a[1] || b[2] - a[2] || alphabet.compare(a[0], b[0]),
  );
}
