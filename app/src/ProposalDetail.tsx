import { lazy, Suspense } from "react";
import {
  Button,
  Spinner,
  MessageBar,
  MessageBarBody,
} from "@fluentui/react-components";
import {
  ChevronRight16Regular,
  Info16Regular,
  LockClosed16Regular,
} from "@fluentui/react-icons";
import { amount, type Fields, type Meta } from "./api";
import { localizeError, t } from "./i18n";
import {
  privateFields,
  publicFields,
  wordChanges,
  type Entry,
  type Review,
} from "./proposalReview";
import { acquisitionKind, searchFieldLabel } from "./search";

const DesignPreview = lazy(() => import("./labels/DesignPreview"));
const PrintProposal = lazy(() => import("./labels/PrintProposal"));

type Field = (typeof publicFields)[number] | (typeof privateFields)[number];

function fieldName(field: Field) {
  switch (field) {
    case "code":
      return t("Nummer", "Number");
    case "source":
      return t("Quelle", "Source");
    case "year":
      return t("Jahr", "Year");
    case "price":
      return t("Preis", "Price");
    case "cents":
      return t("Wert", "Value");
    default:
      return searchFieldLabel(field);
  }
}

function value(fields: Fields, field: Field) {
  if (field === "cents") return amount(fields);
  return field === "kind" ? acquisitionKind(fields.kind) : fields[field];
}

export function specimen(entry: Review) {
  return entry.id === null ? entry.after : entry.before;
}

function emphasize(text: string, changes?: RegExpExecArray[]) {
  if (!changes?.length) return text;
  let start = 0;
  const parts = [];
  for (const word of changes) {
    parts.push(
      text.slice(start, word.index),
      <strong key={word.index}>{word[0]}</strong>,
    );
    start = word.index + word[0].length;
  }
  return [...parts, text.slice(start)];
}

function Comparison({ entry, fields }: { entry: Review; fields: Field[] }) {
  const { before, after, id } = entry;
  if (id === null)
    return (
      <dl className="proposalFacts">
        {fields.map((field) => (
          <div key={field}>
            <dt>{fieldName(field)}</dt>
            <dd>{value(after, field)}</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <table className="proposalComparison">
      <thead>
        <tr>
          <th scope="col">{t("Feld", "Field")}</th>
          <th scope="col">{t("Bisher", "Current")}</th>
          <th scope="col">{t("Vorgeschlagen", "Suggested")}</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((field) => {
          const old = value(before, field);
          const next = value(after, field);
          const changes = wordChanges(old, next);
          return (
            <tr key={field}>
              <th scope="row">{fieldName(field)}</th>
              <td>
                {emphasize(old, changes?.removed) || (
                  <span className="missingValue">
                    {t("Keine Angabe", "Not set")}
                  </span>
                )}
              </td>
              <td>
                {emphasize(next, changes?.added) || (
                  <span className="clearedValue">
                    {t("Wird entfernt", "Will be cleared")}
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ProposalDetail({
  entry,
  meta,
  open,
}: {
  entry: Entry;
  meta: Meta;
  open: (id: number) => void;
}) {
  if (entry.error !== undefined)
    return (
      <div className="proposalIssue">
        <h2>{t("Vorschlag nicht verfügbar", "Suggestion unavailable")}</h2>
        <MessageBar intent="warning">
          <MessageBarBody>{localizeError(entry.error)}</MessageBarBody>
        </MessageBar>
        <p>
          {t(
            "Du kannst diesen Vorschlag verwerfen oder deinen Assistenten um einen neuen bitten.",
            "Discard this suggestion or ask your assistant for a new one.",
          )}
        </p>
      </div>
    );
  if ("design" in entry || "print" in entry)
    return (
      <Suspense fallback={<Spinner />}>
        {"design" in entry ? (
          <DesignPreview layout={entry.design} />
        ) : (
          <PrintProposal job={entry.print} />
        )}
      </Suspense>
    );
  const { id, before, after, duplicate, stale } = entry;
  const { species, code, place } = specimen(entry);
  const changed = (field: Field) => before[field] !== after[field];
  const fields = publicFields.filter(
    (field) =>
      changed(field) &&
      (id !== null || (field !== "code" && field !== "species")),
  );
  const financial = privateFields.filter(changed);
  const newSpecies =
    changed("species") &&
    !!after.species &&
    !meta.species.some(([name]) => name === after.species);
  const newPlace =
    changed("place") &&
    after.place &&
    !meta.places.some(({ name }) => name === after.place);
  return (
    <>
      <div className="reviewIdentity">
        <div className="reviewName">
          <h2>
            {species || t("Ohne Namen", "Unnamed")}
            {code && <span>{code}</span>}
          </h2>
          <p>
            {id === null
              ? t("Neues Fossil", "New specimen")
              : place || t("Ohne Fundort", "No locality")}
          </p>
        </div>
        {id !== null && (
          <Button
            appearance="subtle"
            icon={<ChevronRight16Regular />}
            iconPosition="after"
            onClick={() => open(id)}
          >
            {t("Fossil öffnen", "Open specimen")}
          </Button>
        )}
      </div>
      {(duplicate !== null || stale) && (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>
            {duplicate !== null && (
              <p>
                {t(
                  `Die Nummer „${after.code}“ gehört schon zu „${duplicate}“. Beide Fossilien bleiben getrennt.`,
                  `Number “${after.code}” is already assigned to “${duplicate}”. Both specimens will remain separate.`,
                )}
              </p>
            )}
            {stale && (
              <p>
                {t(
                  "Das Fossil wurde inzwischen geändert. Prüfe, ob der Vorschlag noch passt.",
                  "The specimen has changed since this suggestion was made. Check that it still fits.",
                )}
              </p>
            )}
          </MessageBarBody>
        </MessageBar>
      )}
      {fields.length > 0 && <Comparison entry={entry} fields={fields} />}
      {id !== null && !fields.length && !financial.length && (
        <p>
          {t(
            "Die Angaben stimmen bereits überein.",
            "The details already match.",
          )}
        </p>
      )}
      {financial.length > 0 && (
        <details className="reviewPrivate">
          <summary>
            <LockClosed16Regular />
            {t("Erwerb und Wert", "Acquisition and value")}
            <ChevronRight16Regular />
          </summary>
          <Comparison entry={entry} fields={financial} />
        </details>
      )}
      {(newSpecies || newPlace) && (
        <p className="reviewNote">
          <Info16Regular />
          {newSpecies && newPlace
            ? t(
                "Art und Fundort sind neu in deiner Sammlung.",
                "Both the species and locality are new to your collection.",
              )
            : newSpecies
              ? t(
                  "Diese Art ist neu in deiner Sammlung.",
                  "This species is new to your collection.",
                )
              : t(
                  "Dieser Fundort ist neu in deiner Sammlung.",
                  "This locality is new to your collection.",
                )}
        </p>
      )}
    </>
  );
}
