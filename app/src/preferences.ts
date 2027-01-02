import { readLanguage } from "./i18n.ts";
import { defaultColumns, readColumns } from "./columns.ts";
import type { Prefs } from "./api";
import { defaultFields, readFields } from "./factFields.ts";

export const defaultPrefs: Prefs = {
  galleryEnabled: true,
  mapEnabled: true,
  labelsEnabled: true,
  excelEnabled: true,
  htmlEnabled: true,
  language: "de",
  theme: "light",
  size: 1,
  convert: true,
  atlas: false,
  fossilFacts: true,
  factFields: defaultFields,
  columns: defaultColumns,
  locationSuggestions: true,
};

export function getPrefs(): Prefs {
  try {
    const stored = JSON.parse(localStorage.getItem("prefs") ?? "{}");
    return {
      ...defaultPrefs,
      ...stored,
      language: readLanguage(stored?.language),
      size: [0, 1, 2].includes(stored?.size) ? stored.size : defaultPrefs.size,
      factFields: readFields(stored?.factFields),
      columns: readColumns(stored?.columns),
    };
  } catch {
    return defaultPrefs;
  }
}
