//! Lokaler MCP-Server. Ein KI-Assistent startet die App mit `--mcp` und fragt die Sammlung über
//! stdin und stdout ab, auch neben dem geöffneten Fenster. Die Datenbank liest er nur, Änderungen
//! schlägt er vor, siehe `proposals`.
//! Texte für den Assistenten sind englisch, er antwortet in der Sprache des Gesprächs.
use crate::{
    catalog, files, label_data,
    mcp_labels::{Prepare, Print, Show},
    proposals::{self, Proposal},
    DATABASE,
};
use anyhow::{anyhow, ensure, Context};
use base64::{prelude::BASE64_STANDARD, Engine};
use rmcp::{
    handler::server::wrapper::Parameters,
    model::{ContentBlock, IntoContents},
    schemars, tool, tool_handler, tool_router, ServerHandler, ServiceExt,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};

/// Freigaben aus den Einstellungen, als Dateien neben der Datenbank. Dieser Prozess kann die
/// Einstellungen der Oberfläche nicht lesen.
pub(crate) const ENABLED: &str = "KI-Zugriff.erlaubt";
pub(crate) const SUGGEST: &str = "KI-Vorschlag.erlaubt";
pub(crate) const ACQUISITION: &str = "KI-Erwerb.erlaubt";

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Access {
    Off,
    Read,
    Suggest,
}

impl Access {
    pub(crate) fn of(folder: &Path) -> Self {
        if !folder.join(ENABLED).is_file() {
            Self::Off
        } else if folder.join(SUGGEST).is_file() {
            Self::Suggest
        } else {
            Self::Read
        }
    }
}

const ACQUISITION_HIDDEN: &str =
    "The user does not share acquisition and value. Only the user can \
    change this in Trilobitarium, in the settings for AI assistants.";

/// Programmpfad für die Einrichtung im Assistenten. Ein AppImage hängt das Programm nur
/// vorübergehend ein, dort zählt der Pfad des Pakets.
pub(crate) fn command() -> String {
    std::env::var_os("APPIMAGE")
        .map(PathBuf::from)
        .or_else(|| std::env::current_exe().ok())
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned()
}

/// Läuft, bis der Assistent stdin schließt.
pub fn serve(folder: PathBuf) -> anyhow::Result<()> {
    // Ein Thread genügt und dekodiert nie zwei große Fotos zugleich.
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?
        .block_on(async {
            let service = Server { folder }.serve(rmcp::transport::stdio()).await?;
            service.waiting().await?;
            Ok(())
        })
}

struct Server {
    folder: PathBuf,
}

/// Fehler gehen als Text an den Assistenten, damit er sie erklären kann.
struct Failure(anyhow::Error);

impl<E: Into<anyhow::Error>> From<E> for Failure {
    fn from(error: E) -> Self {
        Self(error.into())
    }
}

impl IntoContents for Failure {
    fn into_contents(self) -> Vec<ContentBlock> {
        vec![ContentBlock::text(format!("{:#}", self.0))]
    }
}

/// Treffer oder Namen pro Aufruf, wenn der Assistent nichts angibt.
fn page() -> usize {
    25
}

// Auswahllisten stehen direkt im Feld, nicht jedes Programm löst `$ref` auf.
#[derive(Deserialize, Default, Clone, Copy, PartialEq, schemars::JsonSchema)]
#[serde(rename_all = "snake_case")]
#[schemars(inline)]
enum Sort {
    #[default]
    Relevance,
    Code,
    Species,
    Locality,
    Country,
    Value,
}

#[derive(Deserialize, Default, schemars::JsonSchema)]
#[serde(default, deny_unknown_fields)]
struct Search {
    /// Words to find across the number, taxonomy, stratigraphy, locality, measurements and notes. All words must match.
    query: String,
    /// Exact species name as entered in the collection, for example "Elrathia kingii".
    species: String,
    /// Exact German country name, for example "Deutschland".
    country: String,
    /// Part of the locality name.
    locality: String,
    /// Part of the family name.
    family: String,
    /// Part of the notes, for example "Erhaltung".
    notes: String,
    order: String,
    suborder: String,
    epoch: String,
    age: String,
    group: String,
    formation: String,
    bed: String,
    matrix_size: String,
    fossil_length: String,
    /// Only specimens with a photo.
    with_photo: bool,
    /// `relevance` (default) puts the best match for `query` first, `code` is the natural order of specimen numbers. `value` compares in euros and needs access to acquisition and value.
    sort: Sort,
    descending: bool,
    /// Specimens per call, 100 at most.
    #[serde(default = "page")]
    limit: usize,
    /// Specimens to skip, for the next page.
    offset: usize,
}

#[derive(Deserialize, Clone, Copy, schemars::JsonSchema)]
#[serde(rename_all = "snake_case")]
#[schemars(inline)]
enum Field {
    Species,
    Order,
    Suborder,
    Epoch,
    Age,
    Group,
    Formation,
    Bed,
    Family,
    Country,
    Locality,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct Values {
    field: Field,
    /// Only names that contain this text, ignoring case.
    #[serde(default)]
    contains: String,
    /// Names per call, 200 at most.
    #[serde(default = "page")]
    limit: usize,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct Page {
    /// Specimens per call, 100 at most.
    #[serde(default = "page")]
    limit: usize,
    /// Specimens to skip, for the next page.
    #[serde(default)]
    offset: usize,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct SpecimenId {
    /// `id` from search_specimens, not the specimen number.
    id: i64,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct PhotoId {
    /// `photo_id` from search_specimens or get_specimen.
    photo_id: i64,
}

// Fehlende Angaben sind ohnehin erlaubt, und nicht jedes Programm versteht Typlisten mit „null“.
pub(crate) fn without_null(schema: &mut schemars::Schema) {
    let properties = schema.get_mut("properties").and_then(Value::as_object_mut);
    for property in properties.into_iter().flat_map(Map::values_mut) {
        if let Some(name) = property["type"][0].as_str().map(str::to_owned) {
            property["type"] = name.into();
        }
    }
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
#[schemars(inline, transform = without_null)]
struct Change {
    /// `id` from search_specimens to change that specimen. Leave it out for a new specimen.
    id: Option<i64>,
    /// Specimen number.
    code: Option<String>,
    /// Scientific name. Supply a species or number for a new specimen.
    species: Option<String>,
    /// From the place to the country, separated by commas, for example "Wheeler Shale, Utah, USA".
    locality: Option<String>,
    /// Taxonomic family.
    family: Option<String>,
    /// Preservation and other observations.
    notes: Option<String>,
    /// Taxonomic order (Ordnung).
    order: Option<String>,
    /// Suborder or superfamily (Unterordnung/Superfamilie).
    suborder: Option<String>,
    epoch: Option<String>,
    age: Option<String>,
    /// Stratigraphic group (Gruppe).
    group: Option<String>,
    formation: Option<String>,
    bed: Option<String>,
    matrix_size: Option<String>,
    fossil_length: Option<String>,
    /// Former collections or ownership, private like acquisition details.
    provenance: Option<String>,
    /// "Eigenfund" (self-collected), "Kauf" (purchase) or "Tausch" (trade).
    acquisition: Option<String>,
    /// Where or from whom the specimen was acquired.
    source: Option<String>,
    /// Year of acquisition, four digits.
    year: Option<String>,
    /// Price paid or traded for, as text with its currency, for example "20 €".
    price: Option<String>,
    /// Value in euros. For an existing specimen in its own currency, which can be DM.
    value: Option<f64>,
}

impl Change {
    fn proposal(self, db: &Connection, acquisition: bool) -> anyhow::Result<Proposal> {
        let before =
            proposals::current(db, self.id).context("There is no specimen with this id")?;
        let mut after = before.clone();
        let hidden = self.provenance.is_some()
            || self.acquisition.is_some()
            || self.source.is_some()
            || self.year.is_some()
            || self.price.is_some()
            || self.value.is_some();
        ensure!(
            acquisition || self.id.is_none() || !hidden,
            ACQUISITION_HIDDEN
        );
        for (field, text) in [
            (&mut after.code, self.code),
            (&mut after.species, self.species),
            (&mut after.place, self.locality),
            (&mut after.family, self.family),
            (&mut after.notes, self.notes),
            (&mut after.order, self.order),
            (&mut after.suborder, self.suborder),
            (&mut after.epoch, self.epoch),
            (&mut after.age, self.age),
            (&mut after.group, self.group),
            (&mut after.formation, self.formation),
            (&mut after.bed, self.bed),
            (&mut after.matrix_size, self.matrix_size),
            (&mut after.fossil_length, self.fossil_length),
            (&mut after.provenance, self.provenance),
            (&mut after.kind, self.acquisition),
            (&mut after.source, self.source),
            (&mut after.year, self.year),
            (&mut after.price, self.price),
        ] {
            if let Some(text) = text {
                *field = text.trim().into();
            }
        }
        if let Some(value) = self.value {
            after.cents = Some((value * 100.0).round() as i64);
        }
        let proposal = Proposal {
            id: self.id,
            before,
            after,
        };
        proposal.check()?;
        Ok(proposal)
    }
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct Changes {
    /// One entry per specimen, 50 at most. For an existing specimen name only what should change, an empty text clears a field.
    changes: Vec<Change>,
}

/// Namen mit der Zahl ihrer Fossilien, die häufigsten zuerst.
fn tally(db: &Connection, field: Field, contains: &str) -> rusqlite::Result<Vec<Value>> {
    let column = match field {
        Field::Species => "s.species",
        Field::Order => "s.taxon_order",
        Field::Suborder => "s.suborder",
        Field::Epoch => "s.epoch",
        Field::Age => "s.age",
        Field::Group => "s.strat_group",
        Field::Formation => "s.formation",
        Field::Bed => "s.bed",
        Field::Family => "s.family",
        Field::Country => "p.country",
        Field::Locality => "p.name",
    };
    db.prepare(&format!(
        "SELECT {column},count(*) n FROM active_specimen s
         LEFT JOIN resolved_place p ON p.id=s.place_id
         WHERE {column}<>'' AND instr(lower_unicode({column}),?)>0
         GROUP BY {column} ORDER BY n DESC,{column}"
    ))?
    .query_map([contains.trim().to_lowercase()], |r| {
        Ok(json!({"name": r.get::<_, String>(0)?, "specimens": r.get::<_, i64>(1)?}))
    })?
    .collect()
}

/// Angaben eines Fossils. Leere Felder entfallen, Erwerb und Wert gibt es nur mit Freigabe.
fn specimen(row: &Value, acquisition: bool) -> Map<String, Value> {
    let mut names = vec![
        ("id", "id"),
        ("code", "code"),
        ("species", "species"),
        ("family", "family"),
        ("place", "locality"),
        ("country", "country"),
        ("notes", "notes"),
        ("order", "order"),
        ("suborder", "suborder"),
        ("epoch", "epoch"),
        ("age", "age"),
        ("group", "group"),
        ("formation", "formation"),
        ("bed", "bed"),
        ("matrixSize", "matrix_size"),
        ("fossilLength", "fossil_length"),
        ("photo", "photo_id"),
    ];
    if acquisition {
        names.extend([
            ("provenance", "provenance"),
            ("kind", "acquisition"),
            ("source", "source"),
            ("year", "year"),
            ("price", "price"),
        ]);
    }
    let mut out: Map<_, _> = names
        .into_iter()
        .filter(|(key, _)| !row[key].is_null() && row[key] != "")
        .map(|(key, name)| (name.to_owned(), row[key].clone()))
        .collect();
    if let Some(cents) = row["cents"].as_i64().filter(|_| acquisition) {
        out.insert("value".into(), json!(cents as f64 / 100.0));
        out.insert("currency".into(), row["currency"].clone());
    }
    out
}

impl Server {
    /// Prüft die Freigaben bei jedem Aufruf, damit das Ausschalten sofort gilt. Die Verbindung
    /// lebt nur für diesen Aufruf und hält weder Sperren noch die Datei fest.
    fn open(&self) -> anyhow::Result<(Connection, bool)> {
        ensure!(
            Access::of(&self.folder) != Access::Off,
            "Access is turned off. Only the user can turn it on in the Trilobitarium app: \
             Einstellungen > Experimente > KI-Assistenten (in English: Settings > Experiments > \
             AI assistants)."
        );
        let db = catalog::open_read_only(&self.folder.join(DATABASE)).map_err(|error| {
            // SQLite nennt den vollen Pfad. Er gehört ins Protokoll des Programms, nicht zum Anbieter.
            eprintln!("{error:#}");
            anyhow!(
                "The collection could not be read. Ask the user to start Trilobitarium once \
                 and then to restart this AI assistant."
            )
        })?;
        Ok((db, self.folder.join(ACQUISITION).is_file()))
    }

    fn for_suggestions(&self) -> anyhow::Result<(Connection, bool)> {
        let access = self.open()?;
        ensure!(
            Access::of(&self.folder) == Access::Suggest,
            "The user allows reading only. Only the user can allow suggestions in Trilobitarium, \
             in the settings for AI assistants."
        );
        Ok(access)
    }

    fn suggest(&self, changes: Vec<Change>) -> anyhow::Result<String> {
        let (db, acquisition) = self.for_suggestions()?;
        let total = changes.len();
        ensure!(
            (1..=50).contains(&total),
            "Suggest 1 to 50 changes at once."
        );
        let mut proposals = vec![];
        for (n, change) in (1..).zip(changes) {
            let proposal = change
                .proposal(&db, acquisition)
                .with_context(|| format!("Nothing was suggested because of change {n}"))?;
            if !proposal.changes().is_empty() {
                proposals.push(proposal);
            }
        }
        let (waiting, _) = self.submit(&proposals)?;
        Ok(json!({
            "suggested": proposals.len(),
            "unchanged": total - proposals.len(),
            "waiting": waiting,
            "next_step": "Nothing is saved yet. The user accepts or discards the suggestions in \
                Trilobitarium under \"KI-Vorschläge\" (in English: \"AI suggestions\").",
        })
        .to_string())
    }

    fn submit(&self, proposals: &[impl Serialize]) -> anyhow::Result<(usize, Vec<String>)> {
        let waiting = proposals::waiting(&self.folder)?.len() + proposals.len();
        ensure!(
            waiting <= proposals::MOST,
            "Nothing was suggested because too many suggestions are still waiting. Ask the user to \
             review them in Trilobitarium first."
        );
        let names = proposals::submit(&self.folder, proposals).map_err(|error| {
            // Auch hier stünde der volle Pfad in der Meldung.
            eprintln!("{error:#}");
            anyhow!("The suggestions could not be stored on this computer.")
        })?;
        Ok((waiting, names))
    }
}

#[tool_router]
impl Server {
    /// Size of the collection and its most common species and countries.
    #[tool(annotations(
        title = "Collection overview",
        read_only_hint = true,
        open_world_hint = false
    ))]
    fn collection_overview(&self) -> Result<String, Failure> {
        let (db, _) = self.open()?;
        let (specimens, photos): (i64, i64) = db.query_row(
            "SELECT count(*),(SELECT count(DISTINCT specimen_id) FROM visible_photo)
             FROM active_specimen",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        let species = tally(&db, Field::Species, "")?;
        let countries = tally(&db, Field::Country, "")?;
        Ok(json!({
            "specimens": specimens,
            "specimens_with_photos": photos,
            "species": species.len(),
            "countries": countries.len(),
            "localities": tally(&db, Field::Locality, "")?.len(),
            "most_common_species": species.iter().take(20).collect::<Vec<_>>(),
            "most_common_countries": countries.iter().take(20).collect::<Vec<_>>(),
        })
        .to_string())
    }

    /// Find specimens. All filters apply together. `total` counts every match, so it also answers "how many" questions.
    #[tool(annotations(
        title = "Search specimens",
        read_only_hint = true,
        open_world_hint = false
    ))]
    fn search_specimens(&self, Parameters(search): Parameters<Search>) -> Result<String, Failure> {
        let (db, acquisition) = self.open()?;
        if search.sort == Sort::Value && !acquisition {
            return Err(anyhow!(ACQUISITION_HIDDEN).into());
        }
        let contains = |field, value: &str| {
            (!value.trim().is_empty()).then(|| catalog::Rule {
                field,
                value: value.into(),
                exclude: false,
            })
        };
        let ids = catalog::find(
            &db,
            catalog::Filter {
                q: search.query,
                species: search.species.trim().into(),
                country: search.country.trim().into(),
                place_name: search.locality.trim().into(),
                rules: [
                    contains(catalog::FilterField::Family, &search.family),
                    contains(catalog::FilterField::Order, &search.order),
                    contains(catalog::FilterField::Suborder, &search.suborder),
                    contains(catalog::FilterField::Epoch, &search.epoch),
                    contains(catalog::FilterField::Age, &search.age),
                    contains(catalog::FilterField::Group, &search.group),
                    contains(catalog::FilterField::Formation, &search.formation),
                    contains(catalog::FilterField::Bed, &search.bed),
                    contains(catalog::FilterField::MatrixSize, &search.matrix_size),
                    contains(catalog::FilterField::FossilLength, &search.fossil_length),
                    contains(catalog::FilterField::Notes, &search.notes),
                ]
                .into_iter()
                .flatten()
                .collect(),
                photos: search.with_photo,
                sort: match search.sort {
                    Sort::Relevance => "rank",
                    Sort::Code => "code",
                    Sort::Species => "species",
                    Sort::Locality => "place",
                    Sort::Country => "country",
                    Sort::Value => "value",
                }
                .into(),
                desc: search.descending,
                hide_acquisition: !acquisition,
                hide_photo_links: true,
                ..Default::default()
            },
        )?;
        let total = ids.len();
        let page = ids
            .into_iter()
            .skip(search.offset)
            .take(search.limit.clamp(1, 100))
            .collect();
        let specimens: Vec<_> = catalog::rows(&db, page)?
            .iter()
            .map(|row| specimen(row, acquisition))
            .collect();
        Ok(json!({"total": total, "offset": search.offset, "specimens": specimens}).to_string())
    }

    /// List taxonomic names, stratigraphic units, countries or localities of the collection with their number of specimens, most common first. Use it to find the exact spelling for search_specimens.
    #[tool(annotations(title = "List names", read_only_hint = true, open_world_hint = false))]
    fn list_values(&self, Parameters(values): Parameters<Values>) -> Result<String, Failure> {
        let (db, _) = self.open()?;
        let mut names = tally(&db, values.field, &values.contains)?;
        let total = names.len();
        names.truncate(values.limit.clamp(1, 200));
        Ok(json!({"total": total, "values": names}).to_string())
    }

    /// Everything the user shares about one specimen, including saved coordinates, photos and the box size in millimetres that its label is printed for.
    #[tool(annotations(title = "Get specimen", read_only_hint = true, open_world_hint = false))]
    fn get_specimen(
        &self,
        Parameters(SpecimenId { id }): Parameters<SpecimenId>,
    ) -> Result<String, Failure> {
        let (db, acquisition) = self.open()?;
        let detail = catalog::detail(&db, id)
            .with_context(|| format!("There is no specimen with id {id}"))?;
        // `original` bleibt weg: Die Importzeile enthält Preise und absolute Fotopfade.
        let mut row = detail["fields"].clone();
        row["id"] = json!(id);
        row["country"] = detail["country"].clone();
        let mut out = specimen(&row, acquisition);
        if let Some(place) = detail["placeId"].as_i64() {
            let (lat, lon, atlas): (Option<f64>, Option<f64>, Option<String>) = db.query_row(
                "SELECT lat,lon,atlas_url FROM place WHERE id=?",
                [place],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )?;
            if let (Some(lat), Some(lon)) = (lat, lon) {
                out.insert("coordinates".into(), json!({"lat": lat, "lon": lon}));
            }
            if let Some(url) = atlas {
                out.insert("mineralienatlas_url".into(), json!(url));
            }
        }
        let label = &detail["label"];
        if !label["size"].is_null() {
            out.insert("box_size_mm".into(), label["size"].clone());
        }
        let photos: Vec<_> = detail["photos"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|photo| {
                // Nur der Dateiname. Der Pfad verriete Benutzer- und Ordnernamen.
                let name = photo["path"]
                    .as_str()
                    .and_then(|p| p.rsplit(['/', '\\']).next());
                json!({"photo_id": photo["id"], "file_name": name, "favorite": photo["favorite"]})
            })
            .collect();
        if !photos.is_empty() {
            out.insert("photos".into(), json!(photos));
        }
        Ok(Value::from(out).to_string())
    }

    /// The user's label list: specimens waiting to be printed as labels, in the order they were added. `box_size_mm` is the box the label has to fit, without it the default of the print job applies. The list and the box sizes can only be changed by the user in Trilobitarium.
    #[tool(annotations(title = "Label list", read_only_hint = true, open_world_hint = false))]
    fn label_list(
        &self,
        Parameters(Page { limit, offset }): Parameters<Page>,
    ) -> Result<String, Failure> {
        let (db, _) = self.open()?;
        let queue = label_data::queue(&db)?;
        let queue = queue.as_array().map(Vec::as_slice).unwrap_or_default();
        let specimens: Vec<_> = queue
            .iter()
            .skip(offset)
            .take(limit.clamp(1, 100))
            .map(|row| {
                let mut out =
                    json!({"id": row["id"], "code": row["code"], "species": row["species"]});
                if !row["size"].is_null() {
                    out["box_size_mm"] = row["size"].clone();
                }
                out
            })
            .collect();
        Ok(json!({"total": queue.len(), "offset": offset, "specimens": specimens}).to_string())
    }

    /// Create an editable label design for review in AI suggestions. Returns a design_id for show_design and layout_print while pending. No existing design is changed.
    #[tool(annotations(
        title = "Prepare label design",
        read_only_hint = false,
        destructive_hint = false,
        open_world_hint = false
    ))]
    fn prepare_design(&self, Parameters(input): Parameters<Prepare>) -> Result<String, Failure> {
        let (db, _) = self.for_suggestions()?;
        let layout = input.layout(&db)?;
        let (_, names) = self.submit(&[json!({"design": layout})])?;
        Ok(json!({
            "design_id": names[0],
            "next_step": "Preview with show_design or use layout_print before accepting or discarding \
                this draft. Accept it in AI suggestions to save a new design."
        })
        .to_string())
    }

    /// Show a PNG preview of one label. Uses a sample if no preview specimen was selected. Acquisition year and provenance require separate permission.
    #[tool(annotations(
        title = "Show label design",
        read_only_hint = true,
        open_world_hint = false
    ))]
    fn show_design(&self, Parameters(input): Parameters<Show>) -> Result<ContentBlock, Failure> {
        let (db, acquisition) = self.open()?;
        let png = input.png(&db, &self.folder, acquisition)?;
        Ok(ContentBlock::image(
            BASE64_STANDARD.encode(png),
            "image/png",
        ))
    }

    /// Lay out a separate print job in AI suggestions, respecting individual box sizes. Returns page count and up to 100 positions in mm on the first sheet. Only the user can print or save a PDF in the app. Leaves the label list untouched.
    #[tool(annotations(
        title = "Lay out print job",
        read_only_hint = false,
        destructive_hint = false,
        open_world_hint = false
    ))]
    fn layout_print(&self, Parameters(input): Parameters<Print>) -> Result<String, Failure> {
        let (db, _) = self.for_suggestions()?;
        let (job, mut result) = input.plan(&db, &self.folder)?;
        let (_, names) = self.submit(&[json!({"print":job})])?;
        result["job_id"] = json!(names[0]);
        result["next_step"] = json!(
            "Review this job in Trilobitarium under AI suggestions (KI-Vorschläge). \
             Nothing has been printed."
        );
        Ok(result.to_string())
    }

    /// Show a photo of a specimen as a small preview, 480 pixels at most.
    #[tool(annotations(title = "Get photo", read_only_hint = true, open_world_hint = false))]
    fn get_photo(
        &self,
        Parameters(PhotoId { photo_id }): Parameters<PhotoId>,
    ) -> Result<ContentBlock, Failure> {
        let (db, _) = self.open()?;
        let path = catalog::photo_path(&db, photo_id)
            .with_context(|| format!("There is no photo with id {photo_id}"))?;
        let jpeg = files::image(&path, true)?;
        Ok(ContentBlock::image(
            BASE64_STANDARD.encode(jpeg),
            "image/jpeg",
        ))
    }

    /// Suggest new specimens or changes to existing ones. Nothing is saved until the user accepts the suggestions in Trilobitarium. If one change is invalid, none is suggested.
    #[tool(annotations(
        title = "Suggest changes",
        read_only_hint = false,
        destructive_hint = false,
        open_world_hint = false
    ))]
    fn suggest_changes(
        &self,
        Parameters(Changes { changes }): Parameters<Changes>,
    ) -> Result<String, Failure> {
        Ok(self.suggest(changes)?)
    }
}

#[tool_handler(
    name = "trilobitarium",
    instructions = "Access to the user's fossil collection in Trilobitarium. A specimen (Fossil) has \
a number (code), order, suborder or superfamily, family, species, epoch, age, group, formation, bed, \
locality, matrix size, fossil length and notes. Names are stored as entered. Use list_values to \
check spelling. Localities are free text, so search for their most distinctive part. \
Use prepare_design for a new label design, show_design for its preview and layout_print for a separate print job. \
The user reviews every suggestion in the app. Only suggest changes the user asked for."
)]
impl ServerHandler for Server {}
