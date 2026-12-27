import { t } from "../i18n.ts";
import type { Specimen } from "./design.ts";
import { labelValues, type LabelFields } from "./customText.ts";

export const sample = (): Specimen => ({
  code: "TR-042",
  species: "Elrathia kingii",
  order: "Ptychopariida",
  suborder: "Ptychopariina",
  family: "Alokistocaridae",
  epoch: t("Kambrium", "Cambrian"),
  age: t("ca. 505 Mio. Jahre", "ca. 505 million years"),
  group: "",
  formation: "Wheeler Shale",
  bed: "",
  place: "House Range, Utah",
  country: "USA",
  matrixSize: "65 × 45 mm",
  fossilLength: "27 mm",
  notes: t("Vollständig erhalten", "Complete specimen"),
  year: "2018",
  provenance: t("Sammlung A", "Collection A"),
});

export function localSample(fields: LabelFields): Specimen {
  const values: Record<number, string> = {};
  for (const { id, kind } of fields.values()) {
    values[id] =
      kind === "number"
        ? "12.5"
        : kind === "date"
          ? "2018-05-12"
          : t("Beispieltext", "Sample text");
  }
  return { ...sample(), custom: labelValues(fields, values) };
}
