import type { Row } from "./api.ts";
import { fieldGroups, fieldLabel, type FactField } from "./factFields.ts";
import { setLanguage, t, type Language } from "./i18n.ts";

const basic = ["code", "species", "place", "country"] as const;
const groups = ["taxonomy", "stratigraphy", "measurements"] as const;
type Key = (typeof basic)[number] | FactField;
type PublicHtmlRow = Pick<Row, "id" | Key>;
export type PublicHtmlField = {
  group: "basic" | (typeof groups)[number];
  key: Key;
  label: string;
  selected: boolean;
};

export function publicHtmlFields(): PublicHtmlField[] {
  return [
    ...basic.map((key) => ({
      group: "basic" as const,
      key,
      label: key === "country" ? t("Land", "Country") : fieldLabel(key),
      selected: true,
    })),
    ...fieldGroups.flatMap(([, keys], i) =>
      keys.map((key) => ({
        group: groups[i],
        key,
        label: fieldLabel(key),
        selected: key === "family" || key === "epoch" || key === "fossilLength",
      })),
    ),
  ];
}

// Übernimm die Bestimmung genau wie erfasst. Auch Überschriften dürfen keine
// abgewählten Felder oder automatisch aufgelösten Referenznamen verraten.
export function publicHtmlCard(row: PublicHtmlRow, fields: PublicHtmlField[]) {
  const details: [string, string][] = [];
  let title = "";
  let subtitle = "";
  let place = "";
  for (const { key, label } of fields) {
    if (key === "species") title = row.species;
    else if (key === "code") subtitle = row.code;
    else if (key === "place") place = row.place;
    else if (row[key]) details.push([label, row[key]]);
  }
  return { id: row.id, title, subtitle, place, details };
}

// Der eingebettete MCP-Renderer hat denselben öffentlichen Feldkatalog wie die App.
export function htmlCards(input: string): string {
  const {
    language: lang,
    fields,
    rows,
  }: {
    language: Language;
    fields: string[];
    rows: PublicHtmlRow[];
  } = JSON.parse(input);
  setLanguage(lang);
  const selected = publicHtmlFields().filter((f) => fields.includes(f.key));
  return JSON.stringify(rows.map((row) => publicHtmlCard(row, selected)));
}
