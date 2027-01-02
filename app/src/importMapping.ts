import type { Fields } from "./api";

import type { SpecimenField } from "./factFields";

export type Target =
  | SpecimenField
  | "skip"
  | "kind"
  | "source"
  | "year"
  | "price"
  | "value"
  | "currency"
  | "photo"
  | "photoPaths";

export type Csv = { delimiter: string; encoding: string };
export type Table = {
  name: string;
  sheets: string[];
  sheet: number;
  csv: Csv | null;
  header: number;
  last: number;
  columns: {
    name: string;
    letter: string;
    sample: string;
    target: Target;
    hasLinks: boolean;
  }[];
  preview: { number: number; cells: string[] }[];
  count: number;
  currency: Fields["currency"];
  legacy: boolean;
};

export type Mapping = {
  columns: { index: number; target: Target }[];
  separators: Partial<Record<Target, string>>;
  currency: Fields["currency"];
};

export type Sample = {
  index: number;
  number: number;
  cells: string[];
  fields: Fields | null;
  links: number;
  invalid: boolean;
  acquisition: boolean;
};

export type Review = {
  specimens: number;
  links: number;
  rows: { number: number; fields: Fields }[];
  legacy: boolean;
  missing: number[];
  duplicates: number[];
  invalid: number[];
  acquisition: number[];
};

export function suggestions(table: Table): Mapping {
  return {
    columns: table.columns.map(({ target }, index) => ({ index, target })),
    currency: table.currency,
    separators: {},
  };
}

export function assign(
  mapping: Mapping,
  index: number,
  target: Target,
): Mapping {
  return {
    ...mapping,
    columns: mapping.columns.map((c) =>
      c.index === index ? { index, target } : c,
    ),
  };
}

// Die Tabelle links bleibt in Dateireihenfolge, auch wenn ein Feld die
// Spalten in einer anderen Reihenfolge zusammenführt.
export function mappedColumns(mapping: Mapping) {
  const targets: Target[] = [];
  const groups = new Map<Target, number[]>();
  for (const { index, target } of mapping.columns) {
    targets[index] = target;
    if (target === "skip" || target === "photo" || target === "photoPaths")
      continue;
    if (!groups.has(target)) groups.set(target, []);
    groups.get(target)!.push(index);
  }
  return { targets, groups };
}

export function previewFields(mapping: Mapping) {
  const targets = new Set(mapping.columns.map((c) => c.target));
  return (
    [
      "code",
      "species",
      "place",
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
      "notes",
      "provenance",
      "kind",
      "source",
      "year",
      "price",
      "value",
    ] as const
  ).filter((key) => targets.has(key));
}

// Die Zuordnung bleibt in Tabellenreihenfolge sichtbar. Nur die Reihenfolge
// innerhalb eines gemeinsamen Zielfelds ändert sich.
export function reorder(
  mapping: Mapping,
  index: number,
  position: number,
): Mapping {
  const item = mapping.columns.find((c) => c.index === index)!;
  const group = mapping.columns.filter((c) => c.target === item.target);
  group.splice(group.indexOf(item), 1);
  group.splice(position, 0, item);
  let next = 0;
  return {
    ...mapping,
    columns: mapping.columns.map((c) =>
      c.target === item.target ? group[next++] : c,
    ),
  };
}
