import type { FossilField } from "./factFields.ts";

export type Column = FossilField | "country";

// The widths double as relative weights when more room is available.
export const columnWidths: Record<Column, number> = {
  code: 10,
  species: 13,
  order: 9,
  suborder: 14,
  family: 8,
  epoch: 7,
  age: 7,
  group: 8,
  formation: 8,
  bed: 8,
  place: 11,
  country: 8,
  matrixSize: 9,
  fossilLength: 9,
  notes: 14,
  provenance: 10,
  photoLink: 14,
};

export const allColumns = Object.keys(columnWidths) as Column[];
export const defaultColumns: Column[] = [
  "code",
  "species",
  "family",
  "epoch",
  "formation",
  "place",
];

export const isIdentity = (key: Column) => key === "code" || key === "species";

export function readColumns(value: unknown): Column[] {
  if (!Array.isArray(value)) return defaultColumns;
  return allColumns.filter((key) => isIdentity(key) || value.includes(key));
}
