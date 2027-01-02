import type { CustomValues, LabelRow } from "../api";
import { labelValues, type LabelFields } from "./customText.ts";
import { placeholders, type Specimen } from "./design.ts";

const labelKeys = Object.keys(placeholders) as (keyof typeof placeholders)[];

export function specimen(row: LabelRow): Specimen {
  return Object.fromEntries([
    ...labelKeys.map((key) => [key, row[key] ?? ""]),
    ["year", row.year ?? ""],
  ]) as Specimen;
}

// Dieser Pfad ist nur für lokale Designs. Vorschläge und MCP verwenden
// weiterhin specimen(), auch wenn die Eingabe zusätzliche Schlüssel enthält.
export type LocalLabelRow = LabelRow & { customValues?: CustomValues };

export function labelQuery(ids: number[], fields?: LabelFields) {
  return fields?.size
    ? {
        action: "labelRowsWithFields",
        params: { ids, fieldIds: [...fields.keys()] },
      }
    : { action: "labelRows", params: { ids } };
}

export function localSpecimen(
  row: LocalLabelRow,
  fields?: LabelFields,
  photo?: Specimen["photo"],
): Specimen {
  const entry = specimen(row);
  if (photo !== undefined) entry.photo = photo;
  if (fields?.size && row.customValues)
    entry.custom = labelValues(fields, row.customValues);
  return entry;
}
