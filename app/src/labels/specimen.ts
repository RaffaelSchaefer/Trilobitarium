import type { LabelRow } from "../api";
import { placeholders, type Specimen } from "./design.ts";

const labelKeys = Object.keys(placeholders) as (keyof typeof placeholders)[];

export function specimen(row: LabelRow): Specimen {
  return Object.fromEntries([
    ...labelKeys.map((key) => [key, row[key] ?? ""]),
    ["year", row.year ?? ""],
  ]) as Specimen;
}
