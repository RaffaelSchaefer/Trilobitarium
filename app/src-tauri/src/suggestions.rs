use anyhow::Result;
use rusqlite::{named_params, Connection};
use serde::Deserialize;
use std::collections::HashMap;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Field {
    Species,
    Place,
    Family,
    Order,
    Suborder,
    Epoch,
    Age,
    Group,
    Formation,
    Bed,
    Provenance,
    Source,
}

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Context {
    pub code_prefix: String,
    pub species: String,
    pub place: String,
    pub family: String,
    pub notes: String,
    pub order: String,
    pub suborder: String,
    pub epoch: String,
    pub age: String,
    pub group: String,
    pub formation: String,
    pub bed: String,
    pub provenance: String,
    pub source: String,
    pub kind: String,
    pub year: String,
}

/// Der Editor fragt einmal beim Feldwechsel. Die Texteingabe filtert anschließend lokal.
/// Je Vorschlag zählen die Fossilien mit der besten Übereinstimmung. Die vollständigen
/// Listen der Arten und Fundorte hat der Editor bereits aus den Metadaten.
pub fn suggestions(
    db: &Connection,
    field: Field,
    id: Option<i64>,
    context: Context,
) -> Result<Vec<(String, usize, usize)>> {
    let column = match field {
        Field::Species => "species",
        Field::Place => "name",
        Field::Family => "family",
        Field::Order => "taxon_order",
        Field::Suborder => "suborder",
        Field::Epoch => "epoch",
        Field::Age => "age",
        Field::Group => "strat_group",
        Field::Formation => "formation",
        Field::Bed => "bed",
        Field::Provenance => "provenance",
        Field::Source => "source",
    };
    // Art und Fundort sind aussagekräftiger als Jahr und Erwerbsart.
    // Das aktive Feld selbst und unberührte Vorgaben bleiben im Kontext leer.
    let mut stmt = db.prepare(&format!(
        "WITH candidates AS (
        SELECT {column} AS value, (
            2 * (:prefix <> '' AND instr(lower(code), lower(:prefix)) = 1) +
            2 * (:species <> '' AND species = :species COLLATE NOCASE) +
            2 * (:place <> '' AND coalesce(name,'') = :place COLLATE NOCASE) +
            2 * (:family <> '' AND family = :family COLLATE NOCASE) +
            2 * (:notes <> '' AND notes = :notes COLLATE NOCASE) +
            2 * (:order <> '' AND taxon_order = :order COLLATE NOCASE) +
            2 * (:suborder <> '' AND suborder = :suborder COLLATE NOCASE) +
            2 * (:epoch <> '' AND epoch = :epoch COLLATE NOCASE) +
            2 * (:age <> '' AND age = :age COLLATE NOCASE) +
            2 * (:group <> '' AND strat_group = :group COLLATE NOCASE) +
            2 * (:formation <> '' AND formation = :formation COLLATE NOCASE) +
            2 * (:bed <> '' AND bed = :bed COLLATE NOCASE) +
            2 * (:provenance <> '' AND provenance = :provenance COLLATE NOCASE) +
            2 * (:source <> '' AND source = :source COLLATE NOCASE) +
                (:kind <> '' AND kind = :kind) +
                (:year <> '' AND year = :year)
        ) AS score
        FROM active_specimen s LEFT JOIN place p ON s.place_id=p.id
        WHERE s.id IS NOT :id AND {column} <> ''
        )
        SELECT value, score, count(*) FROM candidates
        WHERE :include_all OR score > 0
        GROUP BY value, score"
    ))?;
    let mut rows = stmt.query(named_params! {
        ":include_all": !matches!(field, Field::Species | Field::Place),
        ":id": id, ":prefix": context.code_prefix, ":species": context.species,
        ":place": context.place, ":family": context.family, ":notes": context.notes,
        ":order": context.order,
        ":suborder": context.suborder,
        ":epoch": context.epoch,
        ":age": context.age,
        ":group": context.group,
        ":formation": context.formation,
        ":bed": context.bed,
        ":provenance": context.provenance,
        ":source": context.source, ":kind": context.kind, ":year": context.year,
    })?;
    let mut counts = HashMap::<String, (usize, usize)>::new();
    while let Some(row) = rows.next()? {
        let text = row.get_ref(0)?.as_str()?;
        let matches = row.get::<_, usize>(1)?;
        let count = row.get::<_, usize>(2)?;
        let value = text.trim();
        if value.is_empty() {
            continue;
        }
        let (best, frequency) = counts.entry(value.to_owned()).or_default();
        if matches > *best {
            *best = matches;
            *frequency = count;
        } else if matches == *best && matches > 0 {
            *frequency += count;
        }
    }
    Ok(counts
        .into_iter()
        .map(|(name, (best, n))| (name, best, n))
        .collect())
}
