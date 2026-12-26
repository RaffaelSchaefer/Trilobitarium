import { use, useState } from "react";
import { Button, Link } from "@fluentui/react-components";
import {
  ChevronDown16Regular,
  ChevronUp16Regular,
  Open16Regular,
} from "@fluentui/react-icons";
import { type Fields, type Notice, number, request } from "../api";
import { locale, t } from "../i18n.ts";
import { readGzip } from "../readGzip";
import {
  createDirectory,
  type Directory,
  type Taxon,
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

function ScientificName({ taxon }: { taxon: Taxon }) {
  return ["species", "subspecies", "genus", "subgenus"].includes(taxon.rank) ? (
    <i>{taxon.name}</i>
  ) : (
    taxon.name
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
  const [choice, setChoice] = useState<Taxon>();
  if (!db)
    return (
      <p role="alert">
        {t(
          "Das lokale PBDB-Verzeichnis konnte nicht geladen werden.",
          "The local PBDB directory could not be loaded.",
        )}
      </p>
    );
  if (!result)
    return (
      <section>
        <h2>{t("Keine eindeutige Zuordnung", "No unique match")}</h2>
        <p className="recordHint">
          {t(
            "Prüfe unter „Bearbeiten“ die Art, Familie oder Ordnung. Das lokale Verzeichnis enthält Trilobita und Agnostida.",
            "Check the species, family or order under Edit. The local directory covers Trilobita and Agnostida.",
          )}
        </p>
      </section>
    );
  const { match, lineage, alias } = result;
  const selected = choice && lineage.includes(choice) ? choice : match;
  const group = !["species", "subspecies"].includes(selected.rank);
  const date = new Date(db.date).toLocaleDateString(locale(), {
    timeZone: "UTC",
  });
  return (
    <div className="paleobiology">
      <div className="pbdbBody">
        <Taxonomy lineage={lineage} selected={selected} select={setChoice} />
        <div className="pbdbFacts">
          <div aria-live="polite">
            {(group || alias || selected !== match) && (
              <div className="taxonScope">
                {group
                  ? t(
                      "Angaben für die gesamte Gruppe",
                      "Data for the entire group",
                    )
                  : selected === match
                    ? t("Akzeptierter Name laut PBDB", "Accepted name in PBDB")
                    : rankLabel(selected.rank)}{" "}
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
    </div>
  );
}
