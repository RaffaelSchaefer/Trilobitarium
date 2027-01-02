import { t } from "./i18n.ts";

// In ODS order. Keep the German headers even when the interface is in English.
export const fossilFields = {
  code: ["Nummer", "Number"],
  photoLink: ["Fotolink", "Photo link"],
  order: ["Ordnung", "Order"],
  suborder: ["Unterordnung/Superfamilie", "Suborder/Superfamily"],
  family: ["Familie", "Family"],
  species: ["Art", "Species"],
  epoch: ["Epoche", "Epoch"],
  age: ["Alter", "Age"],
  group: ["Gruppe", "Group"],
  formation: ["Formation", "Formation"],
  bed: ["Schicht", "Bed"],
  place: ["Fundort", "Locality"],
  matrixSize: ["Größe Matrix", "Matrix size"],
  fossilLength: ["Länge Fossil", "Fossil length"],
  notes: ["Besonderheiten", "Notes"],
  provenance: ["Provenienz", "Provenance"],
} as const;

export type FossilField = keyof typeof fossilFields;
export const importFields = Object.keys(fossilFields) as FossilField[];
export const emptyFossil = Object.fromEntries(
  importFields.map((key) => [key, ""]),
) as Record<FossilField, string>;

// Photo links stay in the imported record for indexing and exports.
const { photoLink: _photoLink, ...specimenFields } = fossilFields;
export { specimenFields };
export type SpecimenField = keyof typeof specimenFields;

export function originalFields(original: Record<string, string>) {
  // Bei freien Überschriften könnten "Art" und "Species" bei der Übersetzung
  // kollidieren. Dann die tatsächlichen Spaltennamen einschließlich Zusätzen zeigen.
  const entries = Object.entries(original);
  if (
    entries.some(
      ([key]) => !Object.values(fossilFields).some(([de]) => de === key),
    )
  ) {
    return Object.fromEntries(
      entries.filter(
        ([key]) =>
          !/^(?:Fotolink|Fotoverweis|Fotopfade|Photo link|Photo paths|Photo reference)(?: \([A-Z]+\))*$/i.test(
            key,
          ),
      ),
    );
  }
  return Object.fromEntries(
    Object.values(specimenFields).map(([de, en]) => [t(de, en), original[de]]),
  );
}

export const fieldGroups = [
  [
    ["Systematik", "Taxonomy"],
    ["order", "suborder", "family"],
  ],
  [
    ["Stratigraphie", "Stratigraphy"],
    ["epoch", "age", "group", "formation", "bed"],
  ],
  [
    ["Maße", "Measurements"],
    ["matrixSize", "fossilLength"],
  ],
] as const satisfies readonly (readonly [
  readonly [string, string],
  readonly FossilField[],
])[];
export type FactField = (typeof fieldGroups)[number][1][number];
export const allFields: FactField[] = fieldGroups.flatMap(([, group]) => [
  ...group,
]);
export const defaultFields = allFields;

export function fieldLabel(field: FossilField) {
  const [de, en] = fossilFields[field];
  return t(de, en);
}

export function readFields(value: unknown): FactField[] {
  if (
    !Array.isArray(value) ||
    !value.every((field) => typeof field === "string")
  ) {
    return defaultFields;
  }
  return allFields.filter((field) => value.includes(field));
}
