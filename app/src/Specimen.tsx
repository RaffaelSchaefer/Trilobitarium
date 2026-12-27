import {
  lazy,
  Suspense,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";
import {
  Button,
  Field,
  Input,
  RadioGroup,
  Radio,
  Select,
  Textarea,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
  Dialog,
  DialogSurface,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogBody,
  TabList,
  Tab,
  Spinner,
  MessageBar,
  MessageBarBody,
} from "@fluentui/react-components";
import {
  Add20Regular,
  ImageAdd20Regular,
  BarcodeScanner20Regular,
  ArrowLeft20Regular,
  MoreHorizontal20Regular,
  Map20Regular,
  Wallet20Regular,
  TableSimple20Regular,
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
  type CustomField,
  type CustomValues,
  type Detail,
  type Fields,
  type Meta,
  type Notice,
  type Place,
  type Prefs,
} from "./api";
import { AcquisitionFacts, Confirm, Crumb, Facts } from "./shared";
import { t } from "./i18n.ts";
import { PlaceAtlas } from "./Atlas";
import {
  emptyFossil,
  fieldGroups,
  type FactField,
  fieldLabel,
  originalFields,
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
  customKey,
  searchFieldLabel,
  type Search,
} from "./search";
import { createHighlights } from "./Highlight";
import {
  customInputValue,
  customValueError,
  formatCustomValue,
} from "./customFields";
import type { Country } from "./countries";
import type { Match } from "./locationMatch";
import { splitAuthority, specimenTabs, terrainCenter } from "./specimenView";
import type { SpecimenTab } from "./navigation";
import "./reference.css";
import "./specimen.css";
import "./firstSpecimen.css";
import "./specimenCustomFields.css";

const Terrain = lazy(() => import("./terrain/Terrain"));
const Paleobiology = lazy(() => import("./fossils/Paleobiology"));

type DetailProps = {
  tab: SpecimenTab;
  selectTab: (tab: SpecimenTab) => void;
  data: Detail;
  customFields: CustomField[];
  search: Search;
  parent: string;
  place?: Place;
  region?: Match;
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
  tab,
  selectTab,
  data,
  customFields,
  search,
  parent,
  back,
  place,
  region,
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
  const [dialog, setDialog] = useState<"delete" | "acquisition" | "original">();
  const actionButton = useRef<HTMLButtonElement>(null);
  function closeDialog() {
    setDialog(undefined);
    // The menu item that opened the dialog is no longer mounted.
    requestAnimationFrame(() =>
      actionButton.current?.focus({ preventScroll: true }),
    );
  }
  const { fields: f, original } = data;
  const filled = customFields.filter(({ id }) => data.customValues[id]);
  const { tabs, active } = specimenTabs(tab, prefs.fossilFacts);
  const title =
    f.species || f.code || t("Ohne Artangabe", "Species unspecified");
  const identifier = title + (f.code && f.species ? ` (${f.code})` : "");
  const highlights = useMemo(
    () => createHighlights(conditions(search)),
    [search],
  );
  const { name, authority } = splitAuthority(f.species);
  const code = highlights.field("code", f.code);
  const site = highlights.field("place", f.place, data.placeId);
  const country = highlights.field("country", data.country);
  const comma = f.place.lastIndexOf(",");
  const includesCountry =
    !!data.country && f.place.slice(comma + 1).trim() === data.country;
  const locality =
    includesCountry && comma > 0
      ? highlights.field(
          "place",
          f.place.slice(0, comma).trimEnd(),
          data.placeId,
        )
      : site;
  const showRelated =
    place && (place.count > 1 || (countryTotal?.count ?? 0) > 1);
  const showMap = prefs.mapEnabled && place;
  const center = showMap ? terrainCenter(showMap, region) : undefined;
  const terrainLabel =
    center &&
    (center.near
      ? t(
          `Höhenlinien der Umgebung von ${center.near} (Ortsvorschlag) · NOAA ETOPO 2022`,
          `Contours around ${center.near} (suggested locality) · NOAA ETOPO 2022`,
        )
      : t(
          "Höhenlinien um den gespeicherten Fundort · NOAA ETOPO 2022",
          "Contours around the saved locality · NOAA ETOPO 2022",
        ));
  const showLocation = locality || country || place;
  const photo = (
    <SpecimenPhotos
      data={data}
      title={title}
      notify={notify}
      refresh={refresh}
    />
  );
  const illustrated = data.photos.length > 0;
  const [systematics, stratigraphy, dimensions] = fieldGroups;
  function entriesFor(keys: readonly FactField[]) {
    if (!prefs.fossilFacts) return {};
    return Object.fromEntries(
      keys
        .filter((key) => prefs.factFields.includes(key))
        .map((key) => [fieldLabel(key), highlights.field(key, f[key])]),
    );
  }
  function section([heading, keys]: (typeof fieldGroups)[number]) {
    const entries = entriesFor(keys);
    if (!Object.values(entries).some(Boolean)) return null;
    return (
      <section className="recordGroup" data-field={keys[0]}>
        <h2>{t(heading[0], heading[1])}</h2>
        <Facts entries={entries} />
      </section>
    );
  }
  const specimenEntries = {
    [fieldLabel("notes")]: highlights.field("notes", f.notes),
    [fieldLabel("provenance")]: highlights.field("provenance", f.provenance),
    ...entriesFor(dimensions[1]),
    [t("Dosengröße", "Box size")]:
      prefs.labelsEnabled && data.label?.size && sizeText(data.label.size),
  };
  const hasEntries = Object.values(specimenEntries).some(Boolean);
  const tabNames = {
    overview: t("Übersicht", "Overview"),
    biology: t("Paläobiologie", "Paleobiology"),
  };
  const specimen = (!illustrated || hasEntries) && (
    <section className="recordSpecimen">
      <div className="recordSectionHead">
        <h2>{t("Exemplar", "Specimen")}</h2>
        {!illustrated && photo}
      </div>
      {hasEntries ? (
        <Facts entries={specimenEntries} />
      ) : !filled.length ? (
        <p className="recordHint">
          {t(
            "Über „Bearbeiten“ kannst du Maße und Besonderheiten eintragen.",
            "Choose Edit to add measurements and notes.",
          )}
        </p>
      ) : null}
    </section>
  );
  const customFacts = filled.length > 0 && (
    <section className="recordGroup specimenCustomFacts">
      <h2>{t("Eigene Felder", "Custom fields")}</h2>
      <dl>
        {filled.map((field) => (
          <div
            key={field.id}
            className={
              field.kind === "multiline" ? "customLongText" : undefined
            }
          >
            <dt>{field.name}</dt>
            <dd>
              {highlights.field(
                customKey(field),
                formatCustomValue(field, data.customValues[field.id]),
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
  const location = showLocation && (
    <section className="recordSite" title={terrainLabel}>
      {center && terrainLabel && (
        <Suspense fallback={null}>
          <Terrain lat={center.lat} lon={center.lon} label={terrainLabel} />
        </Suspense>
      )}
      <div className="recordSectionHead">
        <h2>
          <Location20Regular />
          {searchFieldLabel("place")}
        </h2>
        {prefs.atlas && place && <PlaceAtlas place={place} notify={notify} />}
      </div>
      <div className="siteText">
        <strong>{locality || country}</strong>
        {locality && country && !(includesCountry && comma < 0) && (
          <span>{country}</span>
        )}
        {place?.lat != null && place.lon != null && (
          <small>{coordinateLabel(place.lat, place.lon)}</small>
        )}
      </div>
      {(showMap || showRelated) && (
        <div className="siteLinks">
          {showMap && (
            <Button
              icon={<Map20Regular />}
              appearance="transparent"
              onClick={map}
            >
              {place.lat === null
                ? t("Fundort verorten", "Locate on map")
                : t("Auf Karte zeigen", "Show on map")}
            </Button>
          )}
          {showRelated && (
            <PlaceResults
              compact
              place={place.count > 1 ? place : undefined}
              country={countryTotal}
              related={related}
            />
          )}
        </div>
      )}
    </section>
  );
  const taxonomy = section(systematics);
  const strata = section(stratigraphy);
  const acquisition = t("Erwerb und Wert", "Acquisition and value");
  const importRecord = dialog === "original" ? original : null;
  return (
    <section className="sheet specimenSheet">
      <div className="recordBody">
        <div className="detailNav">
          <Button
            className="recordBack"
            appearance="transparent"
            icon={<ArrowLeft20Regular />}
            onClick={back}
          >
            {parent}
          </Button>
          {position >= 0 && (
            <div className="tools">
              <Button
                appearance="subtle"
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
                appearance="subtle"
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
        <div className="recordHeading">
          <div className="recordIdentity">
            <h1>
              {f.species ? (
                <>
                  {highlights.field("species", name)}
                  {authority && (
                    <>
                      {" "}
                      <span className="recordAuthority">
                        {highlights.field("species", authority)}
                      </span>
                    </>
                  )}
                </>
              ) : (
                code || title
              )}
            </h1>
            {f.species && code && (
              <div className="recordNumber">
                <BarcodeScanner20Regular aria-label={fieldLabel("code")} />
                {code}
              </div>
            )}
          </div>
          <div className="recordActions">
            <Button
              appearance="primary"
              icon={<Edit20Regular />}
              onClick={edit}
            >
              {t("Bearbeiten", "Edit")}
            </Button>
            <Menu positioning="below-end">
              <MenuTrigger disableButtonEnhancement>
                <Button
                  appearance="subtle"
                  ref={actionButton}
                  icon={<MoreHorizontal20Regular />}
                  aria-label={t("Weitere Aktionen", "More actions")}
                  title={t("Weitere Aktionen", "More actions")}
                />
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  {prefs.labelsEnabled && (
                    <MenuItem icon={<Tag20Regular />} onClick={labels}>
                      {t("Zur Etikettenliste", "Add to label list")}
                    </MenuItem>
                  )}
                  <MenuItem
                    icon={<Wallet20Regular />}
                    onClick={() => setDialog("acquisition")}
                  >
                    {acquisition}
                  </MenuItem>
                  {original && (
                    <MenuItem
                      icon={<TableSimple20Regular />}
                      onClick={() => setDialog("original")}
                    >
                      {t("Importdaten", "Import data")}
                    </MenuItem>
                  )}
                  <MenuDivider />
                  <MenuItem
                    icon={<Delete20Regular />}
                    onClick={() => setDialog("delete")}
                  >
                    {t("Löschen …", "Delete…")}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </div>
        </div>
        {tabs.length > 1 && (
          <div className="recordSwitcher">
            <TabList
              aria-label={t("Ansicht des Fossils", "Specimen view")}
              selectedValue={active}
              onTabSelect={(_, { value }) => selectTab(value as SpecimenTab)}
            >
              {tabs.map((key) => (
                <Tab
                  key={key}
                  id={"record-" + key}
                  value={key}
                  aria-controls="specimen-panel"
                >
                  {tabNames[key]}
                </Tab>
              ))}
            </TabList>
            {prefs.fossilFacts && active === "overview" && (
              <FactFieldPicker
                compact
                fields={prefs.factFields}
                save={setFactFields}
              />
            )}
          </div>
        )}
        <div
          id="specimen-panel"
          role={tabs.length > 1 ? "tabpanel" : undefined}
          aria-labelledby={tabs.length > 1 ? "record-" + active : undefined}
          className="recordPanel"
        >
          {active === "overview" &&
            (illustrated ? (
              <div className="recordColumns withGallery">
                <div>
                  {photo}
                  {specimen}
                  {customFacts}
                </div>
                <div>
                  {location}
                  {taxonomy}
                  {strata}
                </div>
              </div>
            ) : (
              <div className="recordColumns">
                {specimen}
                {location}
                {customFacts}
                {taxonomy}
                {strata}
              </div>
            ))}
          {active === "biology" && (
            <Suspense
              fallback={
                <Spinner
                  label={t(
                    "Paläobiologie wird geladen …",
                    "Loading paleobiology…",
                  )}
                />
              }
            >
              <Paleobiology fields={f} notify={notify} />
            </Suspense>
          )}
        </div>
      </div>
      {(dialog === "acquisition" || importRecord) && (
        <Dialog
          open
          onOpenChange={(_, state) => {
            if (!state.open) closeDialog();
          }}
        >
          <DialogSurface>
            <DialogBody>
              <DialogTitle>
                {importRecord
                  ? t("Originaldaten des Imports", "Original import data")
                  : acquisition}
              </DialogTitle>
              {importRecord ? (
                <DialogContent className="recordOriginal" tabIndex={0}>
                  <Facts entries={originalFields(importRecord)} />
                </DialogContent>
              ) : (
                <DialogContent>
                  <AcquisitionFacts
                    fields={f}
                    highlights={highlights}
                    convert={prefs.convert}
                  />
                </DialogContent>
              )}
              <DialogActions>
                <Button onClick={closeDialog}>{t("Schließen", "Close")}</Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      )}
      {dialog === "delete" && (
        <Confirm
          title={t("Fossil löschen?", "Delete specimen?")}
          text={t(
            `Möchtest du „${identifier}“ wirklich in den Papierkorb verschieben? Nach drei Monaten wird das Fossil endgültig gelöscht. Deine Fotodateien bleiben erhalten.`,
            `Move “${identifier}” to Trash? The specimen will be permanently deleted after three months. Your photo files will be kept.`,
          )}
          action={t("In den Papierkorb", "Move to Trash")}
          cancel={closeDialog}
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

function focusCustomField(id: string) {
  const input = document.getElementById("specimen-custom-" + id);
  input?.focus({ preventScroll: true });
  input?.scrollIntoView({ block: "center" });
}

// Das native Datumsfeld meldet für leere und für teilweise ausgefüllte
// Angaben jeweils "". Beim Löschen des letzten Teils fehlt das input-Ereignis.
function dateValidity({ currentTarget }: SyntheticEvent<HTMLInputElement>) {
  currentTarget.setCustomValidity(
    currentTarget.validity.badInput
      ? t(
          "Bitte das Datum vollständig eingeben oder ganz leeren.",
          "Enter a complete date or clear it entirely.",
        )
      : "",
  );
}
const dateProps = {
  type: "date",
  min: "0001-01-01",
  max: "9999-12-31",
  onKeyUp: dateValidity,
  onInput: dateValidity,
  onBlur: dateValidity,
  onInvalid: dateValidity,
} as const;

function CustomInputs({
  fields,
  original,
  edits,
  change,
}: {
  fields: CustomField[];
  original?: CustomValues;
  edits: CustomValues;
  change: (id: number, value: string) => void;
}) {
  return (
    <div className="specimenCustomInputs">
      <div className="recordSectionHead">
        <h2>{t("Eigene Felder", "Custom fields")}</h2>
        {fields.length > 10 && (
          <Select
            aria-label={t("Zum Feld springen", "Jump to field")}
            value=""
            onChange={(_, d) => focusCustomField(d.value)}
          >
            <option value="">
              {t("Zum Feld springen …", "Jump to field…")}
            </option>
            {fields.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </div>
      <div
        className="customInputGrid"
        onFocus={(event) => event.target.scrollIntoView({ block: "nearest" })}
      >
        {fields.map((field) => {
          const { id, name, kind, unit } = field;
          const value = edits[id] ?? customInputValue(field, original?.[id]);
          const controlId = "specimen-custom-" + id;
          return (
            <Field
              key={id}
              className={kind === "multiline" ? "customMultiline" : undefined}
              label={{
                htmlFor: controlId,
                children: unit ? `${name} (${unit})` : name,
              }}
              validationMessage={customValueError(field, value)}
            >
              {kind === "multiline" ? (
                <Textarea
                  id={controlId}
                  resize="vertical"
                  rows={3}
                  value={value}
                  onChange={(_, d) => change(id, d.value)}
                />
              ) : (
                <Input
                  id={controlId}
                  {...(kind === "date" && dateProps)}
                  inputMode={kind === "number" ? "decimal" : undefined}
                  value={value}
                  onChange={(_, d) => change(id, d.value)}
                />
              )}
            </Field>
          );
        })}
      </div>
    </div>
  );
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
  // Nur geänderte Felder übermitteln. Eine leere Eingabe entfernt ihren Wert.
  const [customValues, setCustomValues] = useState<CustomValues>({});
  const invalidCustom = meta.customFields.find((field) =>
    customValueError(field, customValues[field.id] ?? ""),
  );
  const customInputs = meta.customFields.length > 0 && (
    <CustomInputs
      fields={meta.customFields}
      original={data?.customValues}
      edits={customValues}
      change={(id, value) => {
        setCustomValues((prev) => ({ ...prev, [id]: value }));
        dirty();
      }}
    />
  );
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
    !!invalidCustom ||
    (labelsEnabled && !labelData);
  async function save(confirmed: boolean) {
    if (blocked) return;
    setSaving(true);
    setError("");
    try {
      const id = await request<number>("save", {
        id: data?.id,
        fields: { ...f, cents },
        customValues,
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
                <div className="form">{description}</div>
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
            {customInputs}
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
        {!first && customInputs && (
          <article className="form customInputsCard">{customInputs}</article>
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
            onClick={
              needsConfirmation
                ? (event) => {
                    // Auch „Trotzdem speichern“ muss unvollständige Datumsangaben abweisen.
                    if (event.currentTarget.form?.reportValidity())
                      void save(true);
                  }
                : undefined
            }
          >
            {needsConfirmation
              ? t("Trotzdem speichern", "Save anyway")
              : t("Speichern", "Save")}
          </Button>
          <Button type="button" disabled={saving} onClick={back}>
            {t("Abbrechen", "Cancel")}
          </Button>
          {invalidCustom && (
            <Button
              type="button"
              appearance="subtle"
              icon={<Warning16Regular />}
              onClick={() => focusCustomField(String(invalidCustom.id))}
            >
              {t(
                `„${invalidCustom.name}“ prüfen`,
                `Check “${invalidCustom.name}”`,
              )}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
