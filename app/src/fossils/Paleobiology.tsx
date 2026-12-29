import { use, useRef, useState } from "react";
import { Button, Link } from "@fluentui/react-components";
import {
  ArrowUndo16Regular,
  ChevronDown16Regular,
  ChevronUp16Regular,
  Eye16Regular,
  Open16Regular,
} from "@fluentui/react-icons";
import { type Fields, type Notice, number, request } from "../api";
import { locale, t } from "../i18n.ts";
import { readGzip } from "../readGzip";
import {
  createDirectory,
  type Directory,
  type Taxon,
  type TaxonMatch,
  type Trait,
} from "./taxonomy";
import file from "./pbdb.json.gz?url";
import { GeologicTime } from "./GeologicTime";
import "./paleobiology.css";

// The detail view loads this chunk once. No collection fields leave the device.
const directory = readGzip<Directory>(file)
  .then(createDirectory)
  .catch(() => null);

const ranks: Record<string, string> = {
  "unranked clade": "Klade",
  kingdom: "Reich",
  phylum: "Stamm",
  class: "Klasse",
  subclass: "Unterklasse",
  order: "Ordnung",
  suborder: "Unterordnung",
  superfamily: "Überfamilie",
  family: "Familie",
  subfamily: "Unterfamilie",
  tribe: "Tribus",
  genus: "Gattung",
  subgenus: "Untergattung",
  species: "Art",
  subspecies: "Unterart",
};

function rankLabel(rank: string) {
  return t(ranks[rank] ?? rank, rank[0].toUpperCase() + rank.slice(1));
}

function ScientificName({
  taxon,
  alternatives,
}: {
  taxon: Taxon;
  alternatives?: TaxonMatch[];
}) {
  const name = alternatives
    ? taxon.name.split(" ").map((word, i) => {
        const shared = alternatives.some(
          ({ match }) =>
            match !== taxon && match.name.split(" ").includes(word),
        );
        return (
          <span key={i}>
            {i > 0 && " "}
            {shared ? word : <strong>{word}</strong>}
          </span>
        );
      })
    : taxon.name;
  return ["species", "subspecies", "genus", "subgenus"].includes(taxon.rank) ? (
    <i>{name}</i>
  ) : (
    name
  );
}

function PossibleMatches({
  candidates,
  preview,
  select,
}: {
  candidates: TaxonMatch[];
  preview?: TaxonMatch;
  select: (id?: number) => void;
}) {
  const active = useRef<HTMLButtonElement>(null);
  return (
    <section className="possibleTaxa">
      <div className="recordSectionHead">
        <h2>{t("Mögliche Zuordnungen", "Possible matches")}</h2>
        {preview && (
          <Button
            size="small"
            appearance="subtle"
            icon={<ArrowUndo16Regular />}
            onClick={() => {
              active.current?.focus();
              select();
            }}
          >
            {t("Vorschau schließen", "Close preview")}
          </Button>
        )}
      </div>
      <p>
        {t(
          "Wähle einen Eintrag zur Vorschau. Die Bestimmung in deiner Sammlung bleibt unverändert.",
          "Select a record to preview it. The identification in your collection stays unchanged.",
        )}
      </p>
      <ul>
        {candidates.map(({ match, lineage }) => {
          const parent =
            lineage.find(
              (taxon) => taxon !== match && taxon.rank === "family",
            ) ?? lineage.at(-2);
          return (
            <li key={match.id}>
              <button
                type="button"
                ref={preview?.match === match ? active : undefined}
                aria-pressed={preview?.match === match}
                onClick={() =>
                  select(preview?.match === match ? undefined : match.id)
                }
              >
                <span className="candidateName">
                  <ScientificName taxon={match} alternatives={candidates} />
                </span>
                <span>{rankLabel(match.rank)}</span>
                <span>
                  {parent && (
                    <>
                      {rankLabel(parent.rank)} <ScientificName taxon={parent} />
                    </>
                  )}
                </span>
                <span className="candidateId">PBDB {match.id}</span>
                <Eye16Regular aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Taxonomy({
  lineage,
  selected,
  select,
}: {
  lineage: Taxon[];
  selected: Taxon;
  select: (taxon: Taxon) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = all
    ? lineage
    : lineage.filter(
        (taxon) => taxon === selected || !!taxon.range || !!taxon.motility,
      );
  return (
    <section className="taxonTree">
      <div className="recordSectionHead">
        <h2>{t("Systematik", "Taxonomy")}</h2>
        <Button
          size="small"
          appearance="subtle"
          aria-expanded={all}
          icon={all ? <ChevronUp16Regular /> : <ChevronDown16Regular />}
          onClick={() => setAll(!all)}
        >
          {all ? t("Kompakt", "Compact") : t("Alle Ränge", "All ranks")}
        </Button>
      </div>
      <ol>
        {rows.map((taxon) => {
          const label = (
            <>
              <span className="taxonRank">{rankLabel(taxon.rank)}</span>
              <span>
                <ScientificName taxon={taxon} />
              </span>
            </>
          );
          return (
            <li key={taxon.id}>
              {taxon.motility || taxon.range ? (
                <button
                  type="button"
                  className="taxonLabel"
                  aria-pressed={selected.id === taxon.id}
                  onClick={() => select(taxon)}
                >
                  {label}
                </button>
              ) : (
                <span className="taxonLabel">{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const traits: Record<string, string> = {
  "fast-moving": "schnell beweglich",
  "slow-moving": "langsam beweglich",
  "actively mobile": "aktiv beweglich",
  marine: "marin",
  "low Mg calcite, chitin": "Magnesiumarmer Calcit und Chitin",
};

function Ecology({ taxon }: { taxon: Taxon }) {
  const rows: [string, Trait | undefined][] = [
    [t("Fortbewegung", "Motility"), taxon.motility],
    [t("Lebensraum", "Environment"), taxon.environment],
    [t("Hartteile", "Composition of remains"), taxon.composition],
  ];
  const sources = new Set(
    rows.filter(([, trait]) => trait).map(([, trait]) => trait?.[1]),
  );
  if (!sources.size) return null;
  const [basisForAll] = sources;
  return (
    <section className="taxonEcology">
      <h2>{t("Lebensweise und Erhaltung", "Ecology and preservation")}</h2>
      <dl>
        {rows.map(([key, trait]) => {
          if (!trait) return null;
          const [value, basis] = trait;
          return (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{t(traits[value] ?? value, value)}</dd>
              {sources.size > 1 && basis && basis !== taxon.name && (
                <dd className="traitBasis">
                  {t("von", "from")} {basis}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
      {sources.size === 1 && basisForAll && basisForAll !== taxon.name && (
        <small>
          {t(
            `Die PBDB übernimmt diese Merkmale von ${basisForAll}.`,
            `PBDB assigns these traits based on ${basisForAll}.`,
          )}
        </small>
      )}
    </section>
  );
}

function Occurrences({ taxon }: { taxon: Taxon }) {
  if (!taxon.range)
    return (
      <p className="recordHint">
        {t(
          "Für dieses Taxon ist kein Fundzeitraum angegeben.",
          "No occurrence range is available for this taxon.",
        )}
      </p>
    );
  const [older, younger, count] = taxon.range;
  return (
    <section>
      <div className="recordSectionHead">
        <h2>{t("Fundzeitraum", "Occurrence range")}</h2>
        <span>
          {number(count)}{" "}
          {count === 1
            ? t("Fundnachweis", "record")
            : t("Fundnachweise", "records")}
        </span>
      </div>
      <GeologicTime key={taxon.id} older={older} younger={younger} />
    </section>
  );
}

export default function Paleobiology({
  fields,
  notify,
}: {
  fields: Fields;
  notify: Notice;
}) {
  const db = use(directory);
  const result = db?.lookup(fields);
  const [previewId, setPreviewId] = useState<number>();
  if (!db)
    return (
      <p role="alert">
        {t(
          "Das lokale PBDB-Verzeichnis konnte nicht geladen werden.",
          "The local PBDB directory could not be loaded.",
        )}
      </p>
    );
  if (!result || result.kind === "uncertain")
    return (
      <section>
        <h2>
          {result
            ? t("Unsichere Bestimmung", "Uncertain identification")
            : t("Kein Treffer im Verzeichnis", "No match in the directory")}
        </h2>
        <p className="recordHint">
          {result
            ? t(
                "Keine Gruppe eindeutig erkannt. Wenn du die Familie oder Ordnung kennst, ergänze sie unter „Bearbeiten“.",
                "No group could be identified. If you know the family or order, add it under Edit.",
              )
            : t(
                "Prüfe unter „Bearbeiten“ die Art, Familie oder Ordnung. Das lokale Verzeichnis enthält Trilobita und Agnostida.",
                "Check the species, family or order under Edit. The local directory covers Trilobita and Agnostida.",
              )}
        </p>
      </section>
    );
  const ambiguous = result.kind === "ambiguous";
  const preview = ambiguous
    ? result.candidates.find(({ match }) => match.id === previewId)
    : undefined;
  const current = ambiguous ? (preview ?? result.fallback) : result;
  const date = new Date(db.date).toLocaleDateString(locale(), {
    timeZone: "UTC",
  });
  return (
    <div className="paleobiology">
      {ambiguous && (
        <PossibleMatches
          candidates={result.candidates}
          preview={preview}
          select={setPreviewId}
        />
      )}
      {current && (
        <TaxonDetails
          key={current.match.id}
          current={current}
          mode={preview ? "preview" : ambiguous ? "common" : "match"}
          uncertain={result.uncertain}
          date={date}
          notify={notify}
        />
      )}
    </div>
  );
}

function TaxonDetails({
  current: { match, lineage, alias },
  mode,
  uncertain,
  date,
  notify,
}: {
  current: TaxonMatch;
  mode: "match" | "common" | "preview";
  uncertain: boolean;
  date: string;
  notify: Notice;
}) {
  const [selected, setChoice] = useState(match);
  const group = !["species", "subspecies"].includes(selected.rank);
  let scope;
  if (mode === "preview" && selected === match)
    scope = t("Vorschau für", "Preview of");
  else if (mode === "common" && selected === match)
    scope = t("Gemeinsame Gruppe", "Shared group");
  else if (group)
    scope = t("Angaben für die gesamte Gruppe", "Data for the entire group");
  else if (selected !== match) scope = rankLabel(selected.rank);
  else if (alias)
    scope = t("Akzeptierter Name laut PBDB", "Accepted name in PBDB");
  return (
    <>
      <div className="pbdbBody">
        <Taxonomy lineage={lineage} selected={selected} select={setChoice} />
        <div className="pbdbFacts">
          <div aria-live="polite">
            {scope && (
              <div className="taxonScope">
                {uncertain && (
                  <>
                    <strong>
                      {t("Unsichere Bestimmung.", "Uncertain identification.")}
                    </strong>{" "}
                  </>
                )}
                {scope}{" "}
                <strong>
                  <ScientificName taxon={selected} />
                </strong>
              </div>
            )}
          </div>
          <Occurrences taxon={selected} />
          <Ecology taxon={selected} />
        </div>
      </div>
      <div className="pbdbSource">
        <Link
          className="atlasLink"
          type="button"
          title={t(
            "Quelldaten im Browser öffnen",
            "Open source data in your browser",
          )}
          onClick={() =>
            request("openPbdb", { taxon: selected.id }).catch((e) =>
              notify(String(e), true),
            )
          }
        >
          Paleobiology Database <Open16Regular />
        </Link>
        <span>CC0</span>
        <span>
          {t("Stand", "Updated")} {date}
        </span>
      </div>
    </>
  );
}
