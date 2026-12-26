import { useMemo, useState } from "react";
import {
  Combobox,
  Field,
  Input,
  Link,
  Option,
} from "@fluentui/react-components";
import { number, useQuery, type Detail, type Fields } from "./api";
import { t } from "./i18n.ts";
import { correction } from "./spelling";
import {
  contextFor,
  rankSuggestions,
  type Suggestion,
  type SuggestionField,
} from "./suggestions";

type Props = {
  field: SuggestionField;
  label: string;
  fields: Fields;
  first?: boolean;
  defaults?: Fields;
  original?: Detail;
  known?: Map<string, number>;
  change: (value: string) => void;
};

export function SuggestedInput(props: Props) {
  if (!props.first) return <WithSuggestions {...props} />;

  // Beim ersten Fossil gibt es noch keine Vorschläge aus der Sammlung.
  const { field, fields, label, change } = props;
  const species = field === "species";
  return (
    <Field
      label={label}
      hint={
        species
          ? t(
              "Zum Speichern genügt die Art oder die Nummer.",
              "Enter a species or number to save the specimen.",
            )
          : undefined
      }
    >
      <Input
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- The user explicitly opens the first entry form.
        autoFocus={species}
        autoComplete="off"
        value={fields[field]}
        placeholder={
          species
            ? t("z. B. Elrathia kingii", "e.g. Elrathia kingii")
            : field === "place"
              ? t("z. B. Utah, USA", "e.g. Utah, USA")
              : field === "family"
                ? t("z. B. Phacopidae", "e.g. Phacopidae")
                : undefined
        }
        onChange={(_, d) => change(d.value)}
      />
    </Field>
  );
}

function WithSuggestions({
  field,
  label,
  fields,
  defaults,
  original,
  known,
  change,
}: Props) {
  const [context, setContext] = useState<ReturnType<typeof contextFor>>();
  const [expanded, setExpanded] = useState(false);
  const value = fields[field];
  const query = value.trim().toLowerCase();
  const lookup = context && (!known || Object.values(context).some(Boolean));
  const suggestions = useQuery<Suggestion[]>(
    "suggestions",
    lookup ? { field, id: original?.id, context } : null,
  );
  const ready =
    !!context && (!lookup || !!suggestions.data || !!suggestions.error);
  const ranked = useMemo(
    () => (ready ? rankSuggestions(suggestions.data ?? [], known) : []),
    [ready, suggestions.data, known],
  );
  const names = useMemo(() => ranked.map(([name]) => name), [ranked]);
  const count = known?.get(value.trim());
  const isNew = !count && value !== original?.fields[field];
  const alternative = useMemo(
    () => (isNew ? correction(query, names) : undefined),
    [isNew, query, names],
  );
  const options = [];
  for (const [name] of expanded ? ranked : []) {
    const key = name.toLowerCase();
    if (!key.includes(query)) continue;
    options.push(
      <Option key={name} text={name} value={name} checkIcon={null}>
        {name}
      </Option>,
    );
    if (options.length === 25) break;
  }
  const open = expanded && (!!options.length || !!alternative);
  return (
    <Field
      label={label}
      hint={
        alternative && !open ? (
          <>
            {t("Meintest du", "Did you mean")}{" "}
            <Link as="button" type="button" onClick={() => change(alternative)}>
              {t(`„${alternative}“`, `“${alternative}”`)}
            </Link>
            ?
          </>
        ) : count ? (
          number(count) +
          (count === 1
            ? t(" Fossil", " specimen")
            : t(" Fossilien", " specimens"))
        ) : suggestions.error ? (
          t(
            "Vorschläge sind gerade nicht verfügbar.",
            "Suggestions are currently unavailable.",
          )
        ) : undefined
      }
    >
      <Combobox
        freeform
        autoComplete="off"
        expandIcon={{
          "aria-label": open
            ? t(
                `Vorschläge für ${label} schließen`,
                `Close suggestions for ${label}`,
              )
            : t(
                `Vorschläge für ${label} anzeigen`,
                `Show suggestions for ${label}`,
              ),
        }}
        placeholder={
          field === "family"
            ? t("z. B. Phacopidae", "e.g. Phacopidae")
            : undefined
        }
        positioning={{ autoSize: false, fallbackPositions: ["above"] }}
        value={value}
        selectedOptions={[]}
        open={open}
        disableAutoFocus
        listbox={{ className: "suggestions" }}
        onOpenChange={(_, d) => setExpanded(d.open)}
        onFocus={() => setContext(contextFor(field, fields, defaults))}
        onBlur={() => setExpanded(false)}
        onChange={(e) => {
          change(e.target.value);
          setExpanded(true);
        }}
        onOptionSelect={(e, d) => {
          // Fluent markiert beim Tippen den ersten Treffer. Tab lässt Freitext stehen.
          if ("key" in e && e.key === "Tab") return;
          if (d.optionValue) change(d.optionValue);
        }}
      >
        {alternative && (
          <Option value={alternative} text={alternative} checkIcon={null}>
            <span>
              {t("Meintest du", "Did you mean")}{" "}
              <strong>{t(`„${alternative}“`, `“${alternative}”`)}</strong>?
            </span>
          </Option>
        )}
        {options}
      </Combobox>
    </Field>
  );
}
