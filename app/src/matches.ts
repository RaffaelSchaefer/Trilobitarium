import { isCustom, type conditions, type SearchField } from "./search.ts";

type Range = [number, number];
export type ResultField = Exclude<SearchField, "text" | "kind"> | "code";

// Pro Suchanfrage einmal vorbereiten. Auch „Fe3+“ und „01.2023“ sind wörtlich gemeint.
export function matchTerms(terms: string[]) {
  const patterns = terms
    .filter(Boolean)
    .map(
      (term) => new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu"),
    );
  return (value: string): Range[] => {
    const ranges: Range[] = [];
    for (const pattern of patterns) {
      for (const match of value.matchAll(pattern)) {
        ranges.push([match.index, match.index + match[0].length]);
      }
    }
    if (ranges.length < 2) return ranges;
    // Überlappungen wie „Trilo“ und „lobit“ nur einmal darstellen.
    ranges.sort(([a], [b]) => a - b);
    const merged: Range[] = [];
    for (const range of ranges) {
      const last = merged.at(-1);
      if (last && last[1] > range[0]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range);
    }
    return merged;
  };
}

// In der Volltextsuche sind beide Anzeigeformate und das Speicherformat gültig.
function customTerms(term: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(term);
  if (iso)
    return [
      term,
      `${iso[3]}.${iso[2]}.${iso[1]}`,
      `${iso[2]}/${iso[3]}/${iso[1]}`,
    ];
  const date = /^(\d{2})([./])(\d{2})\2(\d{4})$/.exec(term);
  if (date)
    return [
      term,
      [date[3], date[1], date[4]].join(date[2] === "." ? "/" : "."),
    ];
  if (/^-?\d+[.,]\d+(?:\s|$)/.test(term))
    return [term, term.replace(/[.,]/, (sep) => (sep === "," ? "." : ","))];
  return [term];
}

export function resultMatches({
  required,
  rules,
}: ReturnType<typeof conditions>) {
  const included = rules.filter((r) => !r.exclude);
  const exact = (key: SearchField, value: string) =>
    included.some((r) => r.field === key && r.value === value);
  const words = (key: SearchField) =>
    included
      .filter((r) => r.field === key && r.value)
      .map((r) => r.value.trim());
  const full = [...required, ...words("text")];
  const fullText = matchTerms(full);
  const customFull = full.flatMap(customTerms);
  const customText =
    customFull.length === full.length ? fullText : matchTerms(customFull);
  const byField = new Map<ResultField, ReturnType<typeof matchTerms>>();
  function field(
    key: ResultField,
    value: string,
    placeId?: number | null,
  ): Range[] {
    const id = key === "place" ? String(placeId ?? "") : value;
    if (exact(key, id)) return [[0, value.length]];
    if (key === "country") return [];
    // A selected species is an exact value. Localities are selected by ID.
    if (key === "species" || key === "place") return fullText(value);
    let match = byField.get(key);
    if (!match) {
      const fieldWords = words(key);
      if (isCustom(key))
        match = fieldWords.length
          ? matchTerms([...customFull, ...fieldWords.flatMap(customTerms)])
          : customText;
      else
        match = fieldWords.length
          ? matchTerms([...full, ...fieldWords])
          : fullText;
      byField.set(key, match);
    }
    return match(value);
  }

  // Der Index verbindet Erwerbsart, Quelle und Jahr. Auch eine Suche nach
  // „01.2023“ muss die beiden getrennten Angaben „01.“ und „2023“ markieren.
  function acquisition(kind: string, source: string, year: string) {
    const prefix = kind + " ";
    const beforeYear = prefix + source + (source.endsWith(".") ? "" : " ");
    const ranges = fullText(beforeYear + year);
    function part(start: number, value: string): Range[] {
      return ranges
        .filter(([a, b]) => a < start + value.length && b > start)
        .map(([a, b]) => [
          Math.max(0, a - start),
          Math.min(value.length, b - start),
        ]);
    }
    const kindHits: Range[] = exact("kind", kind)
      ? [[0, kind.length]]
      : part(0, kind);
    return {
      kind: kindHits,
      source: part(prefix.length, source),
      year: part(beforeYear.length, year),
    };
  }
  return { field, acquisition };
}
