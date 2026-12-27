import { useLayoutEffect, useRef, useState } from "react";
import { Button, Checkbox, SearchBox } from "@fluentui/react-components";
import { ColumnTriple20Regular } from "@fluentui/react-icons";
import { request, type CustomField } from "./api";
import {
  allColumns,
  defaultColumns,
  isIdentity,
  readColumns,
  type Column,
} from "./columns";
import { t } from "./i18n";
import { customKey, searchFieldLabel, type CustomKey } from "./search";
import "./factFields.css";
import "./collectionColumns.css";

type Props = {
  columns: Column[];
  fields: CustomField[];
  change: (next: Column[]) => void;
  refresh: () => void;
};
type Option = { key: Column | CustomKey; label: string };
const optional = allColumns.filter((key) => !isIdentity(key));

function Picker({
  columns,
  fields,
  change,
  refresh,
  close,
}: Props & { close: () => void }) {
  const [selected, setSelected] = useState(
    () =>
      new Set<Column | CustomKey>([
        ...columns.filter((key) => !isIdentity(key)),
        ...fields.filter((f) => f.visible).map(customKey),
      ]),
  );
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const term = search.trim().toLowerCase();
  const match = ({ label }: Option) => label.toLowerCase().includes(term);
  const standard = optional
    .map((key) => ({ key, label: searchFieldLabel(key) }))
    .filter(match);
  const custom = fields
    .map((field) => ({
      key: customKey(field),
      label: field.unit ? `${field.name} (${field.unit})` : field.name,
    }))
    .filter(match);
  const matches = [...standard, ...custom];
  const all = !!matches.length && matches.every(({ key }) => selected.has(key));
  function toggle(options: Option[], checked: boolean) {
    const next = new Set(selected);
    for (const { key } of options) {
      if (checked) next.add(key);
      else next.delete(key);
    }
    setSelected(next);
  }
  async function save() {
    setSaving(true);
    try {
      if (fields.some((f) => selected.has(customKey(f)) !== f.visible)) {
        const ids = fields
          .filter((f) => selected.has(customKey(f)))
          .map((f) => f.id);
        await request("setCustomColumns", { ids });
        refresh();
      }
      change(readColumns([...selected]));
      close();
    } catch (reason) {
      setError(String(reason));
      setSaving(false);
    }
  }
  function group(title: string, options: Option[]) {
    if (!options.length) return null;
    return (
      <fieldset>
        {!!fields.length && <legend>{title}</legend>}
        <div className="columnOptions">
          {options.map((option) => (
            <Checkbox
              key={option.key}
              label={option.label}
              disabled={saving}
              checked={selected.has(option.key)}
              onChange={(_, data) => toggle([option], !!data.checked)}
            />
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <dialog
      className="confirm factPicker columnPicker"
      ref={dialog}
      aria-labelledby="columns-title"
      aria-describedby="columns-description"
      onCancel={(event) => (saving ? event.preventDefault() : close())}
    >
      <h2 id="columns-title">{t("Spalten auswählen", "Choose columns")}</h2>
      <p id="columns-description">
        {t(
          "Nummer und Art bleiben immer sichtbar. Excel enthält alle Felder.",
          "Number and species are always shown. Excel includes all fields.",
        )}
      </p>
      <div className="factPickerActions">
        {!!fields.length && (
          <SearchBox
            placeholder={t("Feld suchen", "Find a field")}
            aria-label={t("Feld suchen", "Find a field")}
            dismiss={
              search
                ? { "aria-label": t("Suche löschen", "Clear search") }
                : null
            }
            value={search}
            onChange={(_, data) => setSearch(data.value)}
          />
        )}
        <Button
          size="small"
          appearance="subtle"
          disabled={!matches.length || (!term && all) || saving}
          onClick={() => toggle(matches, !term || !all)}
        >
          {term
            ? all
              ? t("Treffer abwählen", "Clear matches")
              : t("Treffer auswählen", "Select matches")
            : t("Alle", "All")}
        </Button>
        {!term && (
          <Button
            size="small"
            appearance="subtle"
            disabled={!selected.size || saving}
            onClick={() => setSelected(new Set())}
          >
            {t("Nur Nummer und Art", "Only number and species")}
          </Button>
        )}
        {!term && (
          <Button
            size="small"
            appearance="subtle"
            disabled={saving}
            onClick={() =>
              setSelected(
                new Set(defaultColumns.filter((key) => !isIdentity(key))),
              )
            }
          >
            {t("Standard", "Default")}
          </Button>
        )}
      </div>
      <div className="factPickerGroups scroll">
        {group(t("Eigene Felder", "Custom fields"), custom)}
        {group(t("Fossildaten", "Specimen details"), standard)}
        {!matches.length && <span>{t("Keine Treffer", "No matches")}</span>}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="tools">
        <span aria-live="polite">
          {selected.size} {t("von", "of")} {optional.length + fields.length}{" "}
          {t("ausgewählt", "selected")}
        </span>
        <Button disabled={saving} onClick={close}>
          {t("Abbrechen", "Cancel")}
        </Button>
        <Button disabled={saving} appearance="primary" onClick={save}>
          {t("Übernehmen", "Apply")}
        </Button>
      </div>
    </dialog>
  );
}

export function ColumnPicker(props: Props) {
  const [open, setOpen] = useState(false);
  const title = t("Spalten auswählen", "Choose columns");
  return (
    <>
      <Button
        appearance="subtle"
        icon={<ColumnTriple20Regular />}
        aria-label={title}
        title={title}
        onClick={() => setOpen(true)}
      >
        {t("Spalten", "Columns")}
      </Button>
      {open && <Picker {...props} close={() => setOpen(false)} />}
    </>
  );
}
