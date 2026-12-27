import type { CustomField } from "./api";
import type { SpecimenField } from "./factFields.ts";
import { customKey, searchFieldLabel, type CustomKey } from "./search.ts";

export type Column = SpecimenField | "country";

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

type TableColumn = { label: string; width: number } & (
  | { key: Column; field?: never }
  | { key: CustomKey; field: CustomField }
);

const minimumWidth = { number: 8, date: 10, text: 13, multiline: 18 };

// Standardspalten gehören zu den Geräteeinstellungen, eigene Felder zur Sammlung.
// Direkt nach den fixierten Spalten sind Messwerte auch bei wenig Platz sichtbar.
export function collectionColumns(
  columns: Column[],
  fields: CustomField[],
): TableColumn[] {
  const standard = columns.map((key) => ({
    key,
    label: searchFieldLabel(key),
    width: columnWidths[key],
  }));
  const custom = fields
    .filter((field) => field.visible)
    .map((field) => ({
      field,
      key: customKey(field),
      label: field.name,
      width: Math.min(
        22,
        Math.max(
          minimumWidth[field.kind],
          Math.ceil(field.name.length * 0.6) + 3,
          6 + Math.ceil(field.unit.length * 0.6),
        ),
      ),
    }));
  return [
    ...standard.filter(({ key }) => isIdentity(key)),
    ...custom,
    ...standard.filter(({ key }) => !isIdentity(key)),
  ];
}
