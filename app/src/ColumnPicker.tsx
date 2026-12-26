import {
  Button,
  Checkbox,
  Popover,
  PopoverSurface,
  PopoverTrigger,
} from "@fluentui/react-components";
import { ColumnTriple20Regular } from "@fluentui/react-icons";
import {
  allColumns,
  defaultColumns,
  isIdentity,
  readColumns,
  type Column,
} from "./columns";
import { t } from "./i18n";
import { searchFieldLabel } from "./search";

export function ColumnPicker({
  columns,
  change,
}: {
  columns: Column[];
  change: (next: Column[]) => void;
}) {
  const title = t("Spalten auswählen", "Choose columns");
  return (
    <Popover positioning="below-end">
      <PopoverTrigger disableButtonEnhancement>
        <Button
          appearance="subtle"
          icon={<ColumnTriple20Regular />}
          aria-label={title}
          title={title}
        >
          {t("Spalten", "Columns")}
        </Button>
      </PopoverTrigger>
      <PopoverSurface className="columnPicker" aria-label={title}>
        <h2>{title}</h2>
        <p>
          {t(
            "Nummer und Art bleiben immer sichtbar.",
            "Number and species are always shown.",
          )}
        </p>
        <div className="columnOptions">
          {allColumns
            .filter((key) => !isIdentity(key))
            .map((key) => (
              <Checkbox
                key={key}
                label={searchFieldLabel(key)}
                checked={columns.includes(key)}
                onChange={(_, data) =>
                  change(
                    data.checked
                      ? readColumns([...columns, key])
                      : columns.filter((field) => field !== key),
                  )
                }
              />
            ))}
        </div>
        <div className="tools">
          <Button size="small" onClick={() => change(defaultColumns)}>
            {t("Standard", "Default")}
          </Button>
          <Button size="small" onClick={() => change(readColumns([]))}>
            {t("Nur Nummer und Art", "Only number and species")}
          </Button>
          <Button size="small" onClick={() => change(allColumns)}>
            {t("Alle", "All")}
          </Button>
        </div>
      </PopoverSurface>
    </Popover>
  );
}
