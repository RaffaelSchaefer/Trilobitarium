use super::{cents, reader::Row, Fields, PhotoLink, PhotoSource, HEADER};
use crate::{files, Language};
use anyhow::{ensure, Result};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

#[derive(Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Target {
    Skip,
    Code,
    Species,
    Order,
    Suborder,
    Family,
    Epoch,
    Age,
    Group,
    Formation,
    Bed,
    Place,
    MatrixSize,
    FossilLength,
    Notes,
    Provenance,
    Kind,
    Source,
    Year,
    Price,
    Value,
    Currency,
    Photo,
    PhotoPaths,
}

#[derive(Serialize, Deserialize)]
pub struct Column {
    pub index: usize,
    pub target: Target,
}

#[derive(Deserialize)]
pub struct Mapping {
    pub columns: Vec<Column>,
    pub separators: HashMap<Target, String>,
    pub currency: String,
}

fn normalized(name: &str) -> String {
    name.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

fn suggest(name: &str) -> Target {
    use Target::*;
    match normalized(name).as_str() {
        "code" | "nr" | "nummer" | "fossilnummer" | "sammlungsnummer" | "inventarnummer"
        | "inventarnr" | "id" | "number" | "specimennumber" | "cataloguenumber"
        | "catalognumber" => Code,
        "art"
        | "fossil"
        | "name"
        | "species"
        | "wissenschaftlichername"
        | "scientificname"
        | "taxon"
        | "bestimmung"
        | "identification"
        | "bezeichnung" => Species,
        "ordnung" | "order" => Order,
        "unterordnung"
        | "superfamilie"
        | "unterordnungsuperfamilie"
        | "suborder"
        | "superfamily"
        | "subordersuperfamily" => Suborder,
        "familie" | "family" => Family,
        "epoche" | "epoch" | "periode" | "period" => Epoch,
        "alter" | "age" | "geologischesalter" | "geologicalage" => Age,
        "gruppe" | "group" | "stratigraphischegruppe" => Group,
        "formation" => Formation,
        "schicht" | "bed" | "layer" | "horizont" | "horizon" => Bed,
        "fundort" | "fundstelle" | "lokalität" | "locality" | "location" | "ort" | "grube"
        | "steinbruch" | "quarry" | "land" | "region" | "mine" | "town" | "country" | "city" => {
            Place
        }
        "größematrix" | "groessematrix" | "matrixgröße" | "matrixgroesse" | "matrixsize" => {
            MatrixSize
        }
        "längefossil" | "fossillänge" | "fossillaenge" | "laengefossil" | "fossillength"
        | "length" | "länge" => FossilLength,
        "besonderheiten" | "notiz" | "notizen" | "bemerkungen" | "notes" | "note" | "remarks" => {
            Notes
        }
        "provenienz" | "vorbesitz" | "provenance" | "previousowner" => Provenance,
        "erwerb" | "erwerbsart" | "acquisition" | "acquisitiontype" => Kind,
        "quelle" | "verkäufer" | "source" | "seller" | "dealer" => Source,
        "jahr" | "erwerbsjahr" | "year" => Year,
        "preis" | "kaufpreis" | "kauftauschpreis" | "price" | "purchaseortradeprice" => Price,
        "wert" | "wertdm" | "werteur" | "werteuro" | "value" | "valuedm" | "valueeur" => Value,
        "währung" | "waehrung" | "currency" => Currency,
        "fotopfade" | "photopaths" => PhotoPaths,
        "fotolink" | "fotoverweis" | "foto" | "fotos" | "fotopfad" | "bild" | "bildpfad"
        | "photo" | "photos" | "photolink" | "photoreference" | "photopath" => Photo,
        _ => Skip,
    }
}

pub(super) fn letter(mut index: usize) -> String {
    let mut name = String::new();
    loop {
        name.insert(0, (b'A' + (index % 26) as u8) as char);
        if index < 26 {
            return name;
        }
        index = index / 26 - 1;
    }
}

pub(super) struct Layout {
    pub names: Vec<String>,
    pub keys: Vec<String>,
    pub legacy: bool,
    pub suggested: Mapping,
    locality: Option<usize>,
    countries: HashSet<usize>,
}

fn includes_country(row: &Row, place: usize, country: &str) -> bool {
    let Some(value) = row.cells.get(place) else {
        return false;
    };
    let last = value.rsplit(',').map(str::trim).find(|s| !s.is_empty());
    last.is_some_and(|s| {
        s.eq_ignore_ascii_case(country) || s.to_lowercase() == country.to_lowercase()
    })
}

impl Layout {
    pub fn new(rows: &[Row]) -> Result<Self> {
        let width = rows.iter().map(|r| r.cells.len()).max().unwrap_or(0);
        // Originaldaten und Zuordnung dürfen eine dünn besetzte Tabelle nicht
        // unbegrenzt zu einem Rechteck vervielfachen.
        ensure!(
            width.saturating_mul(rows.len()) <= 8_388_608,
            "Die Tabelle ist zu groß."
        );
        let mut names = rows.first().map(|r| r.cells.clone()).unwrap_or_default();
        names.resize(width, String::new());
        for name in &mut names {
            *name = name.trim().to_owned();
        }
        // Die frühere ODS-Vorlage endet mit Besonderheiten. Provenienz steht
        // ggf. ohne Überschrift in P. Zusätzliche Spalten bleiben verfügbar.
        let required = HEADER.len() - 1;
        let legacy = names.len() >= required
            && names
                .iter()
                .zip(HEADER)
                .take(required)
                .all(|(name, expected)| name.to_lowercase() == expected.to_lowercase());
        if legacy {
            for (name, expected) in names.iter_mut().zip(HEADER) {
                if name.is_empty() || name.to_lowercase() == expected.to_lowercase() {
                    *name = expected.to_owned();
                }
            }
        }
        // In eigenen Exporten ist das Land aus dem vollständigen Fundort abgeleitet.
        // Eigene Felder nach den Standardspalten können ebenfalls „Ort“ oder „Name“ heißen.
        let exported = ["de", "en"].into_iter().find_map(|language| {
            let columns = files::export_columns(Language::from_code(Some(language)));
            (names.len() >= columns.len()
                && columns
                    .iter()
                    .zip(&names)
                    .all(|((label, _), name)| label == name))
            .then_some(columns.len())
        });
        let legacy = legacy || exported.is_some();
        // Bei fremden Tabellen kann „Fundort“ bereits das Land enthalten.
        // Nur dann überspringen, wenn alle ausgefüllten Länder schon enthalten sind.
        let locality = names.iter().position(|name| {
            matches!(
                normalized(name).as_str(),
                "fundort" | "locality" | "location" | "ort"
            )
        });
        let redundant_country = |index: usize| {
            let Some(place) = locality else { return false };
            let mut found = false;
            for row in rows.iter().skip(1) {
                let country = row.cells.get(index).map_or("", |s| s.trim());
                if country.is_empty() {
                    continue;
                }
                if !includes_country(row, place, country) {
                    return false;
                }
                found = true;
            }
            found
        };
        let mut keys = Vec::new();
        let mut used = HashSet::new();
        let mut columns = Vec::new();
        let mut countries = HashSet::new();
        let mut currency = "EUR";
        for (index, name) in names.iter().enumerate() {
            let mut target = suggest(name);
            let country = matches!(normalized(name).as_str(), "land" | "country");
            if country {
                countries.insert(index);
            }
            if exported.is_some_and(|standard| index >= standard)
                || (country && (exported.is_some() || redundant_country(index)))
            {
                target = Target::Skip;
            }
            if target == Target::Value && normalized(name).ends_with("dm") {
                currency = "DM";
            }
            columns.push(Column { index, target });
            let mut key = if name.is_empty() {
                letter(index)
            } else {
                name.clone()
            };
            while !used.insert(key.clone()) {
                key.push_str(&format!(" ({})", letter(index)));
            }
            keys.push(key);
        }
        // Wiederholen sich sehr lange Überschriften in jeder Originalzeile,
        // kann schon eine kleine Quelldatei die Datenbank unverhältnismäßig vergrößern.
        let key_bytes = keys.iter().map(String::len).sum::<usize>();
        ensure!(
            key_bytes.saturating_mul(rows.len()) <= 256 * 1024 * 1024,
            "Die Tabelle ist zu groß."
        );
        Ok(Self {
            names,
            keys,
            legacy,
            locality,
            countries,
            suggested: Mapping {
                columns,
                separators: HashMap::new(),
                currency: currency.into(),
            },
        })
    }
}

pub(super) struct Record {
    pub index: usize,
    pub fields: Fields,
    pub links: Vec<PhotoLink>,
}

#[derive(Default, Serialize)]
pub(super) struct Warnings {
    pub missing: Vec<usize>,
    pub invalid: Vec<usize>,
    pub duplicates: Vec<usize>,
    pub acquisition: Vec<usize>,
}

impl Mapping {
    pub(super) fn apply(
        &self,
        rows: &[Row],
        layout: &Layout,
        ods: bool,
    ) -> Result<(Vec<Record>, Warnings)> {
        let mut seen = HashSet::new();
        ensure!(
            matches!(self.currency.as_str(), "DM" | "EUR")
                && self.columns.len() == layout.names.len()
                && self
                    .columns
                    .iter()
                    .all(|c| c.index < layout.names.len() && seen.insert(c.index))
                && self.separators.values().all(|s| s.len() <= 64),
            "Bitte die Spaltenzuordnung prüfen."
        );
        ensure!(
            self.columns
                .iter()
                .any(|c| matches!(c.target, Target::Code | Target::Species)),
            "Bitte eine Spalte für Art oder Nummer wählen."
        );
        let mut targets = vec![Target::Skip; self.columns.len()];
        for column in &self.columns {
            targets[column.index] = column.target;
        }
        let locality = layout.locality.filter(|&i| targets[i] == Target::Place);
        let mut warnings = Warnings::default();
        let mut records = Vec::with_capacity(rows.len());
        let mut codes = HashMap::new();
        for (index, row) in rows.iter().enumerate() {
            let mut fields = Fields {
                currency: self.currency.clone(),
                ..Fields::default()
            };
            let mut value = String::new();
            let mut currency = String::new();
            for column in &self.columns {
                use Target::*;
                let text = row.cells.get(column.index).map_or("", |s| s.trim());
                // Bei gemischten Tabellen sind nur manche Fundorte vollständig.
                // Die Spaltenreihenfolge darf am Ergebnis nichts ändern.
                if column.target == Place
                    && layout.countries.contains(&column.index)
                    && locality.is_some_and(|i| includes_country(row, i, text))
                {
                    continue;
                }
                let dest = match column.target {
                    Skip | PhotoPaths => continue,
                    Code => &mut fields.code,
                    Species => &mut fields.species,
                    Order => &mut fields.order,
                    Suborder => &mut fields.suborder,
                    Family => &mut fields.family,
                    Epoch => &mut fields.epoch,
                    Age => &mut fields.age,
                    Group => &mut fields.group,
                    Formation => &mut fields.formation,
                    Bed => &mut fields.bed,
                    Place => &mut fields.place,
                    MatrixSize => &mut fields.matrix_size,
                    FossilLength => &mut fields.fossil_length,
                    Notes => &mut fields.notes,
                    Provenance => &mut fields.provenance,
                    Photo => &mut fields.photo_link,
                    Currency => &mut currency,
                    Kind => &mut fields.kind,
                    Year => &mut fields.year,
                    Source => &mut fields.source,
                    Price => &mut fields.price,
                    Value => &mut value,
                };
                if !text.is_empty() {
                    if !dest.is_empty() {
                        dest.push_str(
                            self.separators
                                .get(&column.target)
                                .map_or(", ", String::as_str),
                        );
                    }
                    dest.push_str(text);
                }
            }
            if fields.species.is_empty() && fields.code.is_empty() {
                warnings.missing.push(row.number);
                if !layout.legacy {
                    continue;
                }
            }
            let links = photos(row, &targets, ods);
            // Die Einzelwährung des eigenen Excel-Exports hat Vorrang. Unbekannte
            // Währungen nie zu einem scheinbar gültigen EUR- oder DM-Wert machen.
            let row_currency = match currency.to_ascii_uppercase().as_str() {
                "" => Some(self.currency.as_str()),
                "DM" | "DEM" => Some("DM"),
                "EUR" | "€" => Some("EUR"),
                _ => None,
            };
            if let Some(unit) = row_currency {
                fields.currency = unit.to_owned();
                fields.cents = amount(&value, unit);
            }
            if row_currency.is_none() || (!value.is_empty() && fields.cents.is_none()) {
                warnings.invalid.push(row.number);
            }
            if !acquisition(&mut fields) {
                warnings.acquisition.push(row.number);
            }
            if !fields.code.is_empty() {
                *codes.entry(fields.code.to_ascii_lowercase()).or_insert(0) += 1;
            }
            records.push(Record {
                index,
                fields,
                links,
            });
        }
        warnings.duplicates = records
            .iter()
            .filter(|r| {
                codes
                    .get(&r.fields.code.to_ascii_lowercase())
                    .is_some_and(|n| *n > 1)
            })
            .map(|r| rows[r.index].number)
            .collect();
        Ok((records, warnings))
    }
}

// Die Reihenfolge der Fotoverweise bestimmt das erste Bild. Auch mitten im
// Namen kann ein Foto verlinkt sein. Die Beschriftung ist dann kein Pfad.
fn photos(row: &Row, targets: &[Target], ods: bool) -> Vec<PhotoLink> {
    let mut candidates = Vec::new();
    let source = if ods {
        PhotoSource::OdsLink
    } else {
        PhotoSource::ExcelLink
    };
    let photo_column = |i: usize| matches!(targets[i], Target::Photo | Target::PhotoPaths);
    for (col, href) in &row.links {
        if photo_column(*col) && !href.is_empty() {
            if let Some(link) = PhotoLink::parse(href, source) {
                candidates.push((*col, link));
            }
        }
    }
    for (i, text) in row.cells.iter().enumerate() {
        if !photo_column(i) || text.trim().is_empty() {
            continue;
        }
        if row.links.iter().any(|(col, _)| *col == i) {
            continue;
        }
        for line in text.lines() {
            if let Some(link) = PhotoLink::parse(line, PhotoSource::Text) {
                candidates.push((i, link));
            }
        }
    }
    candidates.sort_by_key(|(i, _)| *i);
    let mut links = Vec::new();
    for (_, link) in candidates {
        if !links.contains(&link) {
            links.push(link);
        }
    }
    links
}

fn amount(text: &str, currency: &str) -> Option<i64> {
    // Fremde Währungen weder umrechnen noch als ausgewählte Währung ausgeben.
    let text = text
        .strip_suffix(currency)
        .or_else(|| text.strip_prefix(currency))
        .or_else(|| {
            if currency == "EUR" {
                text.strip_suffix('€').or_else(|| text.strip_prefix('€'))
            } else {
                None
            }
        })
        .unwrap_or(text);
    // Nur vollständige Tausendergruppen mit eindeutigem Dezimalkomma.
    static GROUPED: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"^[0-9]{1,3}(?:\.[0-9]{3})+,[0-9]{1,2}$").unwrap());
    let text = text.trim();
    let normalized;
    let text = if text.contains('.') && GROUPED.is_match(text) {
        normalized = text.replace('.', "");
        &normalized
    } else {
        text
    };
    cents(text).filter(|n| *n <= 9_007_199_254_740_991)
}

fn acquisition(f: &mut Fields) -> bool {
    let mut valid = true;
    f.kind = match normalized(&f.kind).as_str() {
        "" => "",
        "eigenfund" | "selfcollected" => "Eigenfund",
        "kauf" | "purchase" => "Kauf",
        "tausch" | "trade" => "Tausch",
        _ => {
            valid = false;
            ""
        }
    }
    .into();
    if !f.year.is_empty() && (f.year.len() != 4 || !f.year.bytes().all(|c| c.is_ascii_digit())) {
        f.year.clear();
        valid = false;
    }
    valid
}
