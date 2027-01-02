import { fieldLabel } from "./factFields";
import { amount, type Fields } from "./api";
import { t } from "./i18n";
import { acquisitionKind } from "./search";
import type { Target, previewFields } from "./importMapping";

export function targetLabels(): Record<Target, string> {
  return {
    skip: t("Nur Originaldaten", "Original data only"),
    code: fieldLabel("code"),
    species: fieldLabel("species"),
    place: fieldLabel("place"),
    order: fieldLabel("order"),
    suborder: fieldLabel("suborder"),
    family: fieldLabel("family"),
    epoch: fieldLabel("epoch"),
    age: fieldLabel("age"),
    group: fieldLabel("group"),
    formation: fieldLabel("formation"),
    bed: fieldLabel("bed"),
    matrixSize: fieldLabel("matrixSize"),
    fossilLength: fieldLabel("fossilLength"),
    notes: fieldLabel("notes"),
    provenance: fieldLabel("provenance"),
    kind: t("Erwerbsart", "Acquisition type"),
    source: t("Quelle", "Source"),
    year: t("Jahr", "Year"),
    price: t("Kauf-/Tauschpreis", "Purchase or trade price"),
    value: t("Wert", "Value"),
    currency: t("Währung", "Currency"),
    photoPaths: t("Fotopfade", "Photo paths"),
    photo: t("Fotoverweis", "Photo reference"),
  };
}

export function fieldValue(
  f: Fields,
  key: ReturnType<typeof previewFields>[number],
) {
  if (key === "value") return amount(f);
  return key === "kind" ? acquisitionKind(f.kind) : f[key];
}
