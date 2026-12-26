import { useMemo, useState, type SyntheticEvent } from "react";
import {
  Button,
  Field,
  Input,
  RadioGroup,
  Radio,
  Textarea,
  Badge,
  MessageBar,
  MessageBarBody,
} from "@fluentui/react-components";
import {
  Add20Regular,
  ImageAdd20Regular,
  Edit20Regular,
  Delete20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  Location20Regular,
  Tag20Regular,
  Dismiss16Regular,
  Warning16Regular,
} from "@fluentui/react-icons";
import {
  number,
  pickPhotos,
  request,
  safeName,
  useQuery,
  type Detail,
  type Fields,
  type Meta,
  type Notice,
  type Place,
  type Prefs,
} from "./api";
import { Acquisition, Confirm, Crumb, Facts } from "./shared";
import { t } from "./i18n.ts";
import { PlaceAtlas } from "./Atlas";
import {
  emptyFossil,
  fossilFields,
  fieldGroups,
  fieldLabel,
  importFields,
} from "./factFields";
import FactFieldPicker from "./FactFieldPicker";
import type { SuggestionField } from "./suggestions";
import {
  labelInput,
  labelValue,
  SpecimenLabelFields,
  sizeText,
} from "./labels/SpecimenLabelFields";
import { SpecimenPhotos } from "./SpecimenPhotos";
import { PlaceResults } from "./PlaceResults";
import { coordinateLabel } from "./coordinates";
import { SuggestedInput } from "./SuggestionField";
import { measurementWarning, priceCents, priceInput } from "./measurements";
import {
  acquisitionKind,
  acquisitionKinds,
  conditions,
  searchFieldLabel,
  type Search,
} from "./search";
import { createHighlights } from "./Highlight";
import type { Country } from "./countries";
import "./reference.css";
import "./firstSpecimen.css";

function originalFields(original: Record<string, string>) {
  return Object.fromEntries(
    importFields.map((field) => [
      fieldLabel(field),
      original[fossilFields[field][0]],
    ]),
  );
}

type DetailProps = {
  data: Detail;
  search: Search;
  parent: string;
  place?: Place;
  prefs: Prefs;
  setFactFields: (fields: Prefs["factFields"]) => void;
  back: () => void;
  position: number;
  total: number;
  step: (direction: -1 | 1) => void;
  moveToTrash: () => void;
  labels: () => void;
  edit: () => void;
  map: () => void;
  countryTotal?: Country;
  related: (target: Place | string) => void;
  notify: Notice;
  refresh: () => void;
};
export function Specimen({
  data,
  search,
  parent,
  back,
  place,
  prefs,
  setFactFields,
  position,
  total,
  step,
  moveToTrash,
  labels,
  edit,
  map,
  countryTotal,
  related,
  notify,
  refresh,
}: DetailProps) {
  const [deleting, setDeleting] = useState(false);
  const { fields: f, original } = data;
  const title =
    f.species || f.code || t("Ohne Artangabe", "Species unspecified");
  const identifier = title + (f.code && f.species ? ` (${f.code})` : "");
  const highlights = useMemo(
    () => createHighlights(conditions(search)),
    [search],
  );
  const species = highlights.field("species", f.species);
  const code = highlights.field("code", f.code);
  const site = highlights.field("place", f.place, data.placeId);
  const country = highlights.field("country", data.country);
  const lastComma = f.place.lastIndexOf(",");
  const includesCountry =
    !!data.country && f.place.slice(lastComma + 1).trim() === data.country;
  const locality =
    includesCountry && lastComma > 0
      ? highlights.field(
          "place",
          f.place.slice(0, lastComma).trimEnd(),
          data.placeId,
        )
      : site;
  return (
    <section className="sheet">
      <div className="detailNav">
        <Crumb parent={parent} title={title} back={back} />
        {position >= 0 && (
          <div className="tools">
            <Button
              icon={<ChevronLeft20Regular />}
              disabled={position === 0}
              title={t("Vorheriges Fossil (←)", "Previous specimen (←)")}
              aria-label={t("Vorheriges Fossil", "Previous specimen")}
              aria-keyshortcuts="ArrowLeft ArrowUp"
              onClick={() => step(-1)}
            />
            <span aria-live="polite">
              {number(position + 1)} {t("von", "of")} {number(total)}
            </span>
            <Button
              icon={<ChevronRight20Regular />}
              disabled={position === total - 1}
              title={t("Nächstes Fossil (→)", "Next specimen (→)")}
              aria-label={t("Nächstes Fossil", "Next specimen")}
              aria-keyshortcuts="ArrowRight ArrowDown"
              onClick={() => step(1)}
            />
          </div>
        )}
      </div>
      <div className="title">
        <h1>{species || code || title}</h1>
        {f.code && f.species && (
          <Badge
            appearance="tint"
            color="informative"
            size="large"
            shape="rounded"
          >
            {code}
          </Badge>
        )}
      </div>
      <div className="sub">
        {site}
        {site && country && !includesCountry && " · "}
        {!includesCountry && country}
      </div>
      <div className="tools detailActions">
        <Button icon={<Edit20Regular />} onClick={edit}>
          {t("Bearbeiten", "Edit")}
        </Button>
        {prefs.labelsEnabled && (
          <Button appearance="subtle" icon={<Tag20Regular />} onClick={labels}>
            {t("Zur Etikettenliste", "Add to label list")}
          </Button>
        )}
        {prefs.mapEnabled && place && (
          <Button
            appearance="subtle"
            icon={<Location20Regular />}
            onClick={map}
          >
            {place.lat === null
              ? t("Fundort verorten", "Locate on map")
              : t("Auf Karte zeigen", "Show on map")}
          </Button>
        )}
        <Acquisition
          fields={f}
          highlights={highlights}
          convert={prefs.convert}
        />
        <Button
          appearance="subtle"
          className="delete"
          icon={<Delete20Regular />}
          onClick={() => setDeleting(true)}
        >
          {t("Löschen", "Delete")}
        </Button>
      </div>
      <div className="columns details">
        <div className="stack">
          <SpecimenPhotos
            data={data}
            title={title}
            notify={notify}
            refresh={refresh}
          />
          <article>
            <div className="detailHeading">
              <h2>{searchFieldLabel("place")}</h2>
              {prefs.atlas && place && (
                <PlaceAtlas place={place} notify={notify} />
              )}
            </div>
            <Facts
              entries={{
                [t("Fundstelle", "Site")]:
                  locality || t("Unbekannt", "Unknown"),
                [searchFieldLabel("country")]:
                  includesCountry && lastComma < 0 ? undefined : country,
                [t("Koordinaten", "Coordinates")]:
                  place?.lat != null && place.lon != null
                    ? coordinateLabel(place.lat, place.lon)
                    : undefined,
              }}
            />
            {place && (place.count > 1 || (countryTotal?.count ?? 0) > 1) && (
              <div className="placeResults">
                <PlaceResults
                  place={place.count > 1 ? place : undefined}
                  country={countryTotal}
                  related={related}
                />
              </div>
            )}
          </article>
          {(f.photoLink || data.photoTargets.length > 0) && (
            <article>
              <details>
                <summary>{fieldLabel("photoLink")}</summary>
                <Facts
                  entries={{
                    [t("Beschriftung", "Link text")]: highlights.field(
                      "photoLink",
                      f.photoLink,
                    ),
                    [t("Dateinamen", "File names")]:
                      data.photoTargets.join("\n"),
                  }}
                />
              </details>
            </article>
          )}
        </div>
        <div className="stack">
          <article>
            <div className="detailHeading">
              <h2>{t("Fossil", "Specimen")}</h2>
              {prefs.fossilFacts && (
                <FactFieldPicker
                  compact
                  fields={prefs.factFields}
                  save={setFactFields}
                />
              )}
            </div>
            <Facts
              entries={{
                [fieldLabel("species")]:
                  species || t("Ohne Artangabe", "Species unspecified"),
                [fieldLabel("code")]: code,
                [fieldLabel("notes")]: highlights.field("notes", f.notes),
                [fieldLabel("provenance")]: highlights.field(
                  "provenance",
                  f.provenance,
                ),
                [t("Dosengröße", "Box size")]:
                  prefs.labelsEnabled &&
                  data.label?.size &&
                  sizeText(data.label.size),
              }}
            />
            {prefs.fossilFacts &&
              fieldGroups.map(([heading, keys]) => {
                const visible = keys.filter((key) =>
                  prefs.factFields.includes(key),
                );
                const entries = Object.fromEntries(
                  visible.map((key) => [
                    fieldLabel(key),
                    highlights.field(key, f[key]),
                  ]),
                );
                if (!Object.values(entries).some(Boolean)) return null;
                return (
                  <div key={heading[0]} className="fossilGroup">
                    <h3>{t(heading[0], heading[1])}</h3>
                    <Facts entries={entries} />
                  </div>
                );
              })}
          </article>
          {original && (
            <article>
              <details>
                <summary>
                  {t("Originaldaten des Imports", "Original import data")}
                </summary>
                <Facts entries={originalFields(original)} />
              </details>
            </article>
          )}
        </div>
      </div>
      {deleting && (
        <Confirm
          title={t("Fossil löschen?", "Delete specimen?")}
          text={t(
            `Möchtest du „${identifier}“ wirklich in den Papierkorb verschieben? Nach drei Monaten wird das Fossil endgültig gelöscht. Deine Fotodateien bleiben erhalten.`,
            `Move “${identifier}” to Trash? The specimen will be permanently deleted after three months. Your photo files will be kept.`,
          )}
          action={t("In den Papierkorb", "Move to Trash")}
          cancel={() => setDeleting(false)}
          accept={moveToTrash}
        />
      )}
    </section>
  );
}

function Caution({ children }: { children: string }) {
  return (
    <output className="caution">
      <Warning16Regular />
      {children}
    </output>
  );
}

const empty: Fields = {
  ...emptyFossil,
  kind: "",
  source: "",
  year: "",
  price: "",
  cents: null,
  currency: "EUR",
};

function revealFields({ currentTarget }: SyntheticEvent<HTMLDetailsElement>) {
  if (currentTarget.open) currentTarget.scrollIntoView({ block: "nearest" });
}

type Props = {
  data?: Detail;
  meta: Meta;
  back: () => void;
  saved: (id: number, queued: boolean) => void;
  labelsEnabled: boolean;
  dirty: () => void;
};
export function Editor({
  data,
  meta,
  back,
  saved,
  dirty,
  labelsEnabled,
}: Props) {
  const [label, setLabel] = useState(() => labelInput(data?.label));
  const labelData = labelsEnabled ? labelValue(label) : undefined;
  const labelFields = labelsEnabled && (
    <details className="specimenLabel" onToggle={revealFields}>
      <summary>
        {t("Etikett", "Label")}
        {labelData === undefined && (
          <Caution>{t("Maße prüfen", "Check dimensions")}</Caution>
        )}
      </summary>
      <div className="form">
        <SpecimenLabelFields
          isNew={!data}
          value={label}
          change={(next) => {
            setLabel(next);
            dirty();
          }}
        />
      </div>
    </details>
  );
  const first = !data && meta.count === 0;
  const [f, set] = useState(data?.fields ?? empty);
  const [editedPrice, setPrice] = useState<string>();
  const price = editedPrice ?? priceInput(f.cents);
  const [paths, attach] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const changed =
    !data || data.fields.code.toLowerCase() !== f.code.trim().toLowerCase();
  const check = useQuery<string | null>(
    "duplicate",
    f.code.trim() ? { code: f.code.trim(), id: data?.id } : null,
    0,
    160,
  );
  const duplicate = check.data;
  const needsConfirmation = changed && !!duplicate;
  const checking = !!f.code.trim() && duplicate === undefined;
  const species = useMemo(() => new Map(meta.species), [meta]);
  const places = useMemo(
    () => new Map(meta.places.map((p) => [p.name, p.count])),
    [meta],
  );
  const field = (k: keyof Fields) => (val: string) => {
    set((v) => ({ ...v, [k]: val }));
    dirty();
  };
  const suggest = {
    fields: f,
    first,
    defaults: data ? undefined : empty,
    original: data,
  };
  const title = data
    ? t("Fossil bearbeiten", "Edit specimen")
    : first
      ? t("Dein erstes Fossil", "Your first specimen")
      : t("Neues Fossil", "New specimen");
  const cents = priceCents(price);
  const invalid = cents === undefined;
  const invalidYear = f.year !== "" && !/^\d{4}$/.test(f.year);
  const future = !invalidYear && Number(f.year) > Number(empty.year);
  const highValue =
    cents != null &&
    meta.valueLimit != null &&
    cents > meta.valueLimit * (f.currency === "DM" ? 1.95583 : 1);
  const blocked =
    saving ||
    checking ||
    (!f.species.trim() && !f.code.trim()) ||
    invalid ||
    invalidYear ||
    (labelsEnabled && !labelData);
  async function save(confirmed: boolean) {
    if (blocked) return;
    setSaving(true);
    setError("");
    try {
      const id = await request<number>("save", {
        id: data?.id,
        fields: { ...f, cents },
        label: labelData,
        confirmed,
        paths,
      });
      saved(id, !!labelData?.enqueue);
    } catch (e) {
      setError(String(e));
      setSaving(false);
    }
  }
  async function choose() {
    try {
      const files = await pickPhotos();
      if (files.length) {
        attach([...new Set([...paths, ...files])]);
        dirty();
      }
    } catch (e) {
      setError(String(e));
    }
  }
  const speciesField = (
    <SuggestedInput
      {...suggest}
      field="species"
      label={fieldLabel("species")}
      known={species}
      change={field("species")}
    />
  );
  const numberField = (
    <Field
      label={fieldLabel("code")}
      hint={
        duplicate ? (
          <Caution>
            {t(
              `Bereits für „${duplicate}“ vergeben. Beide Fossilien bleiben getrennt.`,
              `Already assigned to “${duplicate}”. Both specimens will remain separate.`,
            )}
          </Caution>
        ) : undefined
      }
    >
      <Input
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- The user explicitly opens the editor to enter a specimen number.
        autoFocus={!first}
        value={f.code}
        onChange={(_, d) => field("code")(d.value)}
      />
    </Field>
  );
  const placeField = (
    <SuggestedInput
      {...suggest}
      field="place"
      label={searchFieldLabel("place")}
      known={places}
      change={field("place")}
    />
  );
  function suggested(key: Exclude<SuggestionField, "source">) {
    return (
      <SuggestedInput
        key={key}
        {...suggest}
        label={fieldLabel(key)}
        field={key}
        change={field(key)}
      />
    );
  }
  const taxonomy = (
    <>
      <div className="fossilPair">
        {suggested("order")}
        {suggested("suborder")}
      </div>
      {suggested("family")}
    </>
  );
  const stratigraphy = (
    <>
      <div className="fossilPair">
        {suggested("epoch")}
        {suggested("age")}
        {suggested("group")}
        {suggested("formation")}
      </div>
      {suggested("bed")}
    </>
  );
  const description = (
    <>
      <div className="fossilPair">
        {(["matrixSize", "fossilLength"] as const).map((key) => {
          const warning = measurementWarning(f[key]);
          return (
            <Field
              key={key}
              label={fieldLabel(key)}
              hint={warning ? <Caution>{warning}</Caution> : undefined}
            >
              <Input
                placeholder={key === "matrixSize" ? "52 mm × 34 mm" : "24 mm"}
                value={f[key]}
                onChange={(_, d) => field(key)(d.value)}
              />
            </Field>
          );
        })}
      </div>
      <Field label={fieldLabel("notes")}>
        <Textarea
          resize="vertical"
          rows={3}
          placeholder={t(
            "z. B. eingerollt, beide Augen erhalten",
            "e.g. enrolled, both eyes preserved",
          )}
          value={f.notes}
          onChange={(_, d) => field("notes")(d.value)}
        />
      </Field>
      {suggested("provenance")}
    </>
  );
  const photoLink = (
    <Field
      label={fieldLabel("photoLink")}
      hint={t(
        "Der Fotoindex sucht nach diesen Dateinamen im gewählten Ordner.",
        "The photo index looks for these file names in your selected folder.",
      )}
    >
      <Textarea
        resize="vertical"
        rows={2}
        value={f.photoLink}
        onChange={(_, d) => field("photoLink")(d.value)}
      />
    </Field>
  );
  const acquisition = (
    <>
      <Field label={t("Erwerbsart", "Acquisition type")}>
        <RadioGroup
          layout="horizontal"
          value={f.kind}
          onChange={(_, d) => field("kind")(d.value)}
        >
          {[...acquisitionKinds, ""].map((k) => (
            <Radio
              key={k}
              value={k}
              label={acquisitionKind(k) || t("Unbekannt", "Unknown")}
            />
          ))}
        </RadioGroup>
      </Field>
      <Field
        label={t("Jahr", "Year")}
        hint={
          future ? (
            <Caution>
              {t(
                "Das Jahr liegt in der Zukunft.",
                "This year is in the future.",
              )}
            </Caution>
          ) : undefined
        }
        validationMessage={
          invalidYear
            ? t("Bitte vier Ziffern eingeben.", "Enter a four-digit year.")
            : undefined
        }
      >
        <Input
          value={f.year}
          inputMode="numeric"
          onChange={(_, d) => field("year")(d.value)}
        />
      </Field>
      {(f.kind === "Kauf" || f.kind === "Tausch" || f.source || f.price) && (
        <>
          <SuggestedInput
            {...suggest}
            label={t("Quelle", "Source")}
            field="source"
            change={field("source")}
          />
          <Field
            label={t(
              "Kauf- oder Tauschpreis mit Währung",
              "Purchase or trade price with currency",
            )}
          >
            <Input
              value={f.price}
              onChange={(_, d) => field("price")(d.value)}
            />
          </Field>
        </>
      )}
      <Field
        label={
          f.currency === "DM"
            ? t("Wert in D-Mark", "Value in Deutsche marks")
            : t("Wert in Euro", "Value in euros")
        }
        validationMessage={
          invalid
            ? t(
                "Bitte einen Betrag mit höchstens zwei Nachkommastellen eingeben.",
                "Enter an amount with up to two decimal places.",
              )
            : undefined
        }
        hint={
          highValue ? (
            <Caution>
              {t(
                "Ungewöhnlich hoher Wert für diese Sammlung. Stimmt das Komma?",
                "This value is unusually high for your collection. Check the decimal point.",
              )}
            </Caution>
          ) : f.currency === "DM" ? (
            t(
              "Alte Werte bleiben in D-Mark.",
              "Existing values stay in Deutsche marks.",
            )
          ) : undefined
        }
      >
        <Input
          inputMode="decimal"
          value={price}
          onChange={(_, d) => {
            setPrice(d.value);
            dirty();
          }}
        />
      </Field>
    </>
  );
  const addPhotos = (
    <Button
      type="button"
      icon={first ? <ImageAdd20Regular /> : <Add20Regular />}
      onClick={choose}
    >
      {first
        ? t("Fotos hinzufügen", "Add photos")
        : t("Fotos hinzufügen …", "Add photos …")}
    </Button>
  );
  const photoFiles = paths.map((path) => (
    <div className="file" key={path}>
      <span title={path}>{safeName(path)}</span>
      <Button
        type="button"
        aria-label={t(
          `${safeName(path) || path} aus der Auswahl entfernen`,
          `Remove ${safeName(path) || path} from selection`,
        )}
        appearance="subtle"
        size="small"
        icon={<Dismiss16Regular />}
        onClick={() => attach(paths.filter((p) => p !== path))}
      />
    </div>
  ));
  return (
    <section className={first ? "sheet firstSpecimen" : "sheet"}>
      {!first && (
        <Crumb
          parent={
            data
              ? data.fields.species || data.fields.code
              : t("Sammlung", "Collection")
          }
          title={title}
          back={back}
        />
      )}
      <h1>{title}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!needsConfirmation) void save(false);
        }}
      >
        {first ? (
          <div className="firstFields form">
            {speciesField}
            <div className="firstLocation">
              {numberField}
              {placeField}
            </div>
            <div>
              <div className="firstPhotos">
                {addPhotos}
                <span>
                  {t(
                    "Die Bilder bleiben in ihrem Ordner und behalten ihre Dateinamen.",
                    "Photos keep their original names and stay in their folder.",
                  )}
                </span>
              </div>
              {photoFiles}
            </div>
            <div className="firstDetails">
              <details onToggle={revealFields}>
                <summary>
                  {t(
                    "Systematik und Stratigraphie",
                    "Taxonomy and stratigraphy",
                  )}
                </summary>
                <div className="form">
                  {taxonomy}
                  {stratigraphy}
                </div>
              </details>
              <details onToggle={revealFields}>
                <summary>
                  {t(
                    "Maße, Besonderheiten und Provenienz",
                    "Measurements, notes and provenance",
                  )}
                </summary>
                <div className="form">
                  {description}
                  {photoLink}
                </div>
              </details>
              <details onToggle={revealFields}>
                <summary>
                  {t("Erwerb und Wert", "Acquisition and value")}
                  {(invalid || invalidYear) && (
                    <Caution>
                      {invalidYear
                        ? t("Jahr prüfen", "Check the year")
                        : t("Wert prüfen", "Check the value")}
                    </Caution>
                  )}
                </summary>
                <div className="form">{acquisition}</div>
              </details>
              {labelFields}
            </div>
          </div>
        ) : (
          <div className="columns fossilEditor">
            <div className="stack">
              <article className="form">
                <h2>{t("Fossil und Systematik", "Specimen and taxonomy")}</h2>
                {numberField}
                {speciesField}
                {taxonomy}
              </article>
              <article className="form">
                <h2>{t("Beschreibung", "Description")}</h2>
                {description}
              </article>
            </div>
            <div className="stack">
              <article className="form">
                <h2>
                  {t("Fundort und Stratigraphie", "Locality and stratigraphy")}
                </h2>
                {placeField}
                {stratigraphy}
              </article>
              <article className="form">
                <h2>{t("Fotos", "Photos")}</h2>
                {photoLink}
                {addPhotos}
                {photoFiles}
              </article>
              <article className="form">
                <details onToggle={revealFields}>
                  <summary>
                    {t("Erwerb und Wert", "Acquisition and value")}
                  </summary>
                  <div className="form">{acquisition}</div>
                </details>
                {labelFields}
              </article>
            </div>
          </div>
        )}
        {(error || check.error) && (
          <MessageBar intent="error">
            <MessageBarBody>{error || check.error}</MessageBarBody>
          </MessageBar>
        )}
        <div className="tools buttons">
          <Button
            type={needsConfirmation ? "button" : "submit"}
            appearance="primary"
            disabled={blocked}
            onClick={needsConfirmation ? () => void save(true) : undefined}
          >
            {needsConfirmation
              ? t("Trotzdem speichern", "Save anyway")
              : t("Speichern", "Save")}
          </Button>
          <Button type="button" disabled={saving} onClick={back}>
            {t("Abbrechen", "Cancel")}
          </Button>
        </div>
      </form>
    </section>
  );
}
