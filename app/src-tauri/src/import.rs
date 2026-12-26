use crate::catalog::{write, Fields};
use anyhow::{ensure, Context, Result};
use percent_encoding::percent_decode_str;
use quick_xml::escape::resolve_xml_entity;
use quick_xml::events::{BytesStart, Event};
use quick_xml::XmlVersion;
use rusqlite::{params, Connection};
use serde::Serialize;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};

// Spalte P hat in älteren Vorlagen keine Überschrift, enthält aber Provenienzen.
const HEADER: [&str; 16] = [
    "Nummer",
    "Fotolink",
    "Ordnung",
    "Unterordnung/Superfamilie",
    "Familie",
    "Art",
    "Epoche",
    "Alter",
    "Gruppe",
    "Formation",
    "Schicht",
    "Fundort",
    "Größe Matrix",
    "Länge Fossil",
    "Besonderheiten",
    "Provenienz",
];
type Row = [String; HEADER.len()];

fn matches_header(row: &Row) -> bool {
    row.iter().zip(HEADER).all(|(value, expected)| {
        let value = value.trim();
        value.to_lowercase() == expected.to_lowercase()
            || (expected == "Provenienz" && value.is_empty())
    })
}

// Laufwerksbuchstaben auch auf macOS erkennen. So kann beim Umzug der alte
// Fotoordner ersetzt werden, ohne einen fremden Pfad auf dem Gerät zu öffnen.
#[derive(Clone, PartialEq)]
enum PhotoRoot {
    Relative(usize),
    Absolute(PathBuf),
}

#[derive(Clone, PartialEq)]
struct PhotoLink {
    root: PhotoRoot,
    path: PathBuf,
    supported: bool,
}

impl PhotoLink {
    fn parse(href: &str) -> Option<Self> {
        let normalized = href.trim().replace('\\', "/");
        let mut href = normalized.as_str();
        let uri = href
            .get(..5)
            .is_some_and(|p| p.eq_ignore_ascii_case("file:"));
        if uri {
            href = &href[5..];
            if let Some(location) = href.strip_prefix("//") {
                let (host, _) = location.split_once('/')?;
                if !host.is_empty() && !host.eq_ignore_ascii_case("localhost") {
                    return None;
                }
                href = &location[host.len()..];
            }
        }
        // Keine Netzfreigaben, Gerätepfade oder anderen URL-Schemata.
        if href.starts_with("//") {
            return None;
        }
        let drive = href.strip_prefix('/').unwrap_or(href);
        let mut root = if matches!(
            drive.as_bytes(),
            [b'a'..=b'z' | b'A'..=b'Z', b':', b'/', ..]
        ) {
            href = &drive[3..];
            PhotoRoot::Absolute(format!("{}:\\", &drive[..1]).into())
        } else if let Some(rest) = href.strip_prefix('/') {
            href = rest;
            PhotoRoot::Absolute("/".into())
        } else if uri {
            return None;
        } else {
            PhotoRoot::Relative(0)
        };
        // Ein # in einem gewöhnlichen absoluten Dateipfad ist Teil des Namens.
        let encoded = uri || matches!(root, PhotoRoot::Relative(_));
        if encoded {
            href = href.split('#').next()?;
        }
        let mut path = PathBuf::new();
        for part in href.split('/') {
            match part {
                "" | "." => continue,
                ".." if path.as_os_str().is_empty() => {
                    let PhotoRoot::Relative(up) = &mut root else {
                        return None;
                    };
                    *up += 1;
                }
                _ => {
                    let name = if encoded {
                        percent_decode_str(part).decode_utf8().ok()?
                    } else {
                        part.into()
                    };
                    if name == ".." || name.contains(['/', '\\', ':', '\0']) {
                        return None;
                    }
                    path.push(&*name);
                }
            }
        }
        // Verweise auf Dokumente lösen keine Fotofrage aus.
        let supported = match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
            "jpg" | "jpeg" | "png" | "webp" => true,
            "tif" | "tiff" | "cpt" | "bmp" | "gif" | "heic" | "heif" | "avif" | "dng" | "raw"
            | "cr2" | "cr3" | "nef" | "arw" | "psd" | "svg" | "jxl" => false,
            _ => return None,
        };
        Some(Self {
            root,
            path,
            supported,
        })
    }

    fn find(&self, ods: &Path, folder: Option<&PhotoFolder>) -> Option<PathBuf> {
        let file = if let Some(folder) = folder {
            let mut parts = self.path.components();
            let relative =
                if parts.any(|part| part.as_os_str().eq_ignore_ascii_case("Fotodatenbank")) {
                    parts.as_path()
                } else {
                    &self.path
                };
            // Neben der gesamten Fotodatenbank darf auch der darin enthaltene
            // Sammlungsordner gewählt werden. Kein Raten bei fremden Ordnernamen.
            let relative = match (folder.path.file_name(), relative.parent()) {
                (Some(name), Some(parent))
                    if parent.components().count() == 1
                        && parent.as_os_str().eq_ignore_ascii_case(name) =>
                {
                    Path::new(relative.file_name()?)
                }
                _ => relative,
            };
            let file = folder.path.join(relative);
            // Auch Verknüpfungen in Unterordnern dürfen nicht aus dem gewählten
            // Ordner führen. Gespeichert wird der Pfad wie im Fotoindex.
            if !file.canonicalize().ok()?.starts_with(&folder.canonical) {
                return None;
            }
            file
        } else {
            let base = match &self.root {
                // Das erste „../“ führt aus dem ODS-Paket in dessen Ordner.
                PhotoRoot::Relative(up) => ods.ancestors().nth((*up).max(1))?,
                PhotoRoot::Absolute(root) if root.is_absolute() => root.as_path(),
                PhotoRoot::Absolute(_) => return None,
            };
            base.join(&self.path)
        };
        file.is_file().then_some(file)
    }
}

struct PhotoFolder {
    path: PathBuf,
    canonical: PathBuf,
}

impl PhotoFolder {
    fn new(path: &Path) -> Result<Self> {
        let message =
            "Der Fotoordner ist nicht erreichbar. Verbinde das Laufwerk oder ändere die Auswahl.";
        let path = std::path::absolute(path).context(message)?;
        ensure!(path.is_dir(), message);
        let canonical = path.canonicalize().context(message)?;
        Ok(Self { path, canonical })
    }
}

#[derive(Clone)]
struct Record {
    original: Row,
    links: Vec<PhotoLink>,
}

impl Record {
    fn fields(&self) -> Fields {
        let [code, photo_link, order, suborder, family, species, epoch, age, group, formation, bed, place, matrix_size, fossil_length, notes, provenance] =
            self.original
                .each_ref()
                .map(|value| value.trim().to_owned());
        Fields {
            code,
            photo_link,
            order,
            suborder,
            family,
            species,
            epoch,
            age,
            group,
            formation,
            bed,
            place,
            matrix_size,
            fossil_length,
            notes,
            provenance,
            currency: "EUR".into(),
            ..Default::default()
        }
    }

    fn original_json(&self) -> Result<String> {
        let values = HEADER
            .into_iter()
            .zip(&self.original)
            .collect::<std::collections::BTreeMap<_, _>>();
        Ok(serde_json::to_string(&values)?)
    }
}

fn repeated(element: &BytesStart, attribute: &str) -> Result<usize> {
    Ok(match element.try_get_attribute(attribute)? {
        Some(a) => a.value.parse()?,
        None => 1,
    })
}

/// Liest aus dem `content.xml` einer ODS-Datei die gefüllten Zeilen der ersten Tabelle mit
/// Inhalt, jeweils mit den Zielen ihrer Verweise. Jede Zelle enthält den angezeigten Text,
/// Absätze sind durch Zeilenumbrüche getrennt.
// ponytail: erkennt Elemente an den üblichen Präfixen (table:, text:, office:), die LibreOffice,
// Excel und Google schreiben. Bei frei gewählten Präfixen auf quick_xml::NsReader umstellen.
fn rows(xml: impl BufRead) -> Result<Vec<Record>> {
    let mut reader = quick_xml::Reader::from_reader(xml);
    reader.config_mut().expand_empty_elements = true;
    let mut bytes = 0usize;
    let (mut buf, mut skipped, mut rows) = (Vec::new(), Vec::new(), Vec::new());
    let (mut row, mut column, mut cell) = (Row::default(), 0usize, String::new());
    let mut links = Vec::new();
    let mut has_href = false;
    let (mut row_count, mut cell_count, mut paragraphs, mut in_paragraph) = (1, 1, 0, false);
    loop {
        match reader.read_event_into(&mut buf)? {
            Event::Start(e) => match e.name().0 {
                "table:table-row" => {
                    (row, column) = (Row::default(), 0);
                    links.clear();
                    row_count = repeated(&e, "table:number-rows-repeated")?;
                }
                "table:table-cell" | "table:covered-table-cell" => {
                    cell.clear();
                    has_href = false;
                    paragraphs = 0;
                    cell_count = repeated(&e, "table:number-columns-repeated")?;
                }
                // Ein Kommentar an der Zelle gehört nicht zu ihrem Inhalt.
                "office:annotation" => {
                    reader.read_to_end_into(e.name(), &mut skipped)?;
                }
                "text:p" => {
                    if paragraphs > 0 {
                        cell.push('\n');
                    }
                    paragraphs += 1;
                    in_paragraph = true;
                }
                "text:a" if column == 1 => {
                    if let Some(href) = e.try_get_attribute("xlink:href")? {
                        has_href = true;
                        let href = href.normalized_value(XmlVersion::Implicit1_0)?;
                        if let Some(link) = PhotoLink::parse(&href) {
                            if !links.contains(&link) {
                                links.push(link);
                            }
                        }
                    }
                }
                "text:s" => {
                    let count = repeated(&e, "text:c")?;
                    ensure!(
                        cell.len().saturating_add(count) <= 1_048_576,
                        "Ein Tabellenfeld ist zu lang."
                    );
                    cell.push_str(&" ".repeat(count));
                }
                "text:tab" => cell.push('\t'),
                "text:line-break" => cell.push('\n'),
                _ => {}
            },
            Event::Text(text) if in_paragraph => cell.push_str(&text),
            Event::GeneralRef(entity) if in_paragraph => match entity.resolve_char_ref()? {
                Some(c) => cell.push(c),
                None => cell.push_str(
                    resolve_xml_entity(&entity)
                        .with_context(|| format!("Unbekanntes Zeichen &{};", &*entity))?,
                ),
            },
            Event::End(e) => match e.name().0 {
                "text:p" => in_paragraph = false,
                // Leere Wiederholungen am rechten Blattrand benötigen keinen Speicher.
                "table:table-cell" | "table:covered-table-cell" => {
                    // Vollständige Pfade kommen auch als Text ohne Hyperlink vor.
                    // Bei einem Hyperlink zählt nur das Ziel, nicht seine Beschriftung.
                    if !has_href && column == 1 {
                        for line in cell.lines() {
                            if let Some(link) = PhotoLink::parse(line) {
                                if !links.contains(&link) {
                                    links.push(link);
                                }
                            }
                        }
                    }
                    ensure!(
                        cell.trim().is_empty() || column.saturating_add(cell_count) <= HEADER.len(),
                        "Die Tabelle enthält weitere Daten hinter der Spalte Provenienz."
                    );
                    for slot in row.iter_mut().skip(column).take(cell_count) {
                        slot.clone_from(&cell);
                    }
                    column = column.saturating_add(cell_count);
                }
                "table:table-row"
                    if !links.is_empty() || row.iter().any(|c| !c.trim().is_empty()) =>
                {
                    let size = row.iter().map(String::len).sum::<usize>()
                        + links
                            .iter()
                            .map(|l| l.path.as_os_str().len() + std::mem::size_of::<PhotoLink>())
                            .sum::<usize>()
                        + std::mem::size_of::<Record>();
                    bytes = bytes.saturating_add(size.saturating_mul(row_count));
                    ensure!(bytes <= 256 * 1024 * 1024, "Die Tabelle ist zu groß.");
                    let filled = Record {
                        original: std::mem::take(&mut row),
                        links: std::mem::take(&mut links),
                    };
                    rows.resize(rows.len() + row_count, filled);
                }
                "table:table" if !rows.is_empty() => break,
                _ => {}
            },
            Event::Eof => break,
            _ => {}
        }
        buf.clear();
    }
    Ok(rows)
}

/// Die geprüften Daten bleiben bis zum Import im Speicher. Eine spätere Änderung
/// der ODS-Datei kann den bestätigten Umfang nicht mehr verändern.
pub struct Table {
    path: PathBuf,
    records: Vec<Record>,
}

#[derive(Serialize, Debug, Default, PartialEq)]
pub struct PhotoStats {
    pub photos: usize,
    pub missing: usize,
    pub unsupported: usize,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Imported {
    pub specimens: usize,
    pub links: usize,
    pub photos: usize,
    pub missing: usize,
    pub unsupported: usize,
}

pub fn read(path: &Path) -> Result<Table> {
    let path = std::path::absolute(path)?;
    let expected = "Erwartet wird die .ods Tabelle der Sammlung";
    let file = std::fs::File::open(&path).context("Die ODS-Datei konnte nicht geöffnet werden.")?;
    let mut archive = zip::ZipArchive::new(file).context(expected)?;
    let content = archive.by_name("content.xml").context(expected)?;
    ensure!(
        content.size() <= 256 * 1024 * 1024,
        "Die Tabelle ist zu groß."
    );
    let content = BufReader::new(content);
    let mut table = rows(content).context(expected)?.into_iter();
    ensure!(
        table
            .next()
            .is_some_and(|header| matches_header(&header.original)),
        "Die Spalten passen nicht zu Trilobitarium. Erwartet werden Nummer, Fotolink, Ordnung, Unterordnung/Superfamilie, Familie, Art, Epoche, Alter, Gruppe, Formation, Schicht, Fundort, Größe Matrix, Länge Fossil, Besonderheiten und optional Provenienz."
    );
    let records: Vec<Record> = table.collect();
    ensure!(!records.is_empty(), "Die Datei enthält keine Fossilien.");
    Ok(Table { path, records })
}

impl Table {
    pub fn specimens(&self) -> usize {
        self.records.len()
    }

    pub fn links(&self) -> usize {
        self.records.iter().map(|r| r.links.len()).sum()
    }

    fn scan(
        &self,
        folder: Option<&Path>,
        mut found: impl FnMut(usize, PathBuf),
    ) -> Result<PhotoStats> {
        let folder = folder.map(PhotoFolder::new).transpose()?;
        let mut stats = PhotoStats::default();
        for (row, record) in self.records.iter().enumerate() {
            for link in &record.links {
                if !link.supported {
                    stats.unsupported += 1;
                } else if let Some(path) = link.find(&self.path, folder.as_ref()) {
                    stats.photos += 1;
                    found(row, path);
                } else {
                    stats.missing += 1;
                }
            }
        }
        Ok(stats)
    }

    pub fn preview(&self, folder: Option<&Path>) -> Result<PhotoStats> {
        self.scan(folder, |_, _| {})
    }

    pub fn import(
        &self,
        db: &mut Connection,
        link_photos: bool,
        folder: Option<&Path>,
    ) -> Result<Imported> {
        self.import_for_setup(db, link_photos, folder, false)
    }

    pub(crate) fn import_for_setup(
        &self,
        db: &mut Connection,
        link_photos: bool,
        folder: Option<&Path>,
        index_selected: bool,
    ) -> Result<Imported> {
        let links = self.links();
        let mut files = Vec::new();
        // Laufwerke und Bilder können seit der Vorschau verschwunden sein.
        let stats = if link_photos && links > 0 {
            let stats = self.scan(folder, |row, path| files.push((row, path)))?;
            ensure!(
                stats.photos > 0 || index_selected,
                "Keine Fotos gefunden. Überspringe die Fotopfade oder wähle einen Ordner für den Index."
            );
            stats
        } else {
            PhotoStats::default()
        };

        let tx = db.transaction()?;
        ensure!(
            !tx.prepare("SELECT 1 FROM active_specimen")?.exists([])?,
            "Ein Erstimport ist nur in eine leere Sammlung möglich."
        );
        let mut ids = Vec::with_capacity(self.specimens());
        for r in &self.records {
            let id = write(
                &tx,
                None,
                &r.fields(),
                !r.links.is_empty(),
                Some(r.original_json()?),
            )?;
            // Die Beschriftung kann fehlen oder aus mehreren zusammengelaufenen
            // Dateinamen bestehen. Für einen späteren Index reichen die Zielnamen.
            let targets: Vec<_> = r
                .links
                .iter()
                .filter(|link| link.supported)
                .filter_map(|link| link.path.file_name()?.to_str())
                .collect();
            if !targets.is_empty() {
                tx.prepare_cached("UPDATE specimen SET photo_targets=? WHERE id=?")?
                    .execute(params![serde_json::to_string(&targets)?, id])?;
            }
            ids.push(id);
        }
        let mut photos = 0;
        {
            let mut insert =
                tx.prepare("INSERT OR IGNORE INTO photo(specimen_id,path) VALUES(?,?)")?;
            for (row, file) in files {
                photos += insert.execute(params![ids[row], file.to_string_lossy()])?;
            }
        }
        tx.commit()?;
        Ok(Imported {
            specimens: self.specimens(),
            links,
            photos,
            missing: stats.missing,
            unsupported: stats.unsupported,
        })
    }
}
