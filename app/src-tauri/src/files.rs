use crate::{custom_fields, index, mcp, proposals, Language};
use anyhow::{anyhow, bail, ensure, Context, Result};
use rusqlite::{Connection, OpenFlags};
use rust_xlsxwriter::{
    ExcelDateTime, Format, FormatAlign, IgnoreError, Workbook, Worksheet, XlsxError,
};
use std::collections::HashSet;
use std::io::{Cursor, Write};
use std::path::{Path, PathBuf};
use tempfile::NamedTempFile;

pub(crate) fn new_file(path: &Path) -> Result<NamedTempFile> {
    ensure!(
        !path.exists(),
        "Der Dateiname ist schon vergeben. Bitte einen neuen Namen wählen."
    );
    Ok(NamedTempFile::new_in(
        path.parent().context("Kein Zielordner")?,
    )?)
}

fn save_bytes(mut path: PathBuf, extension: &str, bytes: &[u8]) -> Result<PathBuf> {
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case(extension))
    {
        path.add_extension(extension);
    }
    let mut file = new_file(&path)?;
    file.write_all(bytes)?;
    file.persist_noclobber(&path)?;
    Ok(path)
}

pub fn save_pdf(path: PathBuf, bytes: &[u8]) -> Result<()> {
    save_bytes(path, "pdf", bytes).map(|_| ())
}

pub fn save_design(path: PathBuf, document: &serde_json::Value) -> Result<PathBuf> {
    save_bytes(path, "json", &serde_json::to_vec_pretty(document)?)
}

pub fn backup(db: &Connection, path: &Path) -> Result<()> {
    let file = new_file(path)?;
    db.backup("main", file.path(), None)?;
    file.persist_noclobber(path)?;
    Ok(())
}

fn prepare_restore(path: &Path, staging: &Path) -> Result<Connection> {
    let source = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    source.execute_batch("PRAGMA trusted_schema=OFF;BEGIN")?;
    crate::catalog::check_identity(&source)?;
    let version: i64 = source.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    ensure!(
        (1..=crate::catalog::SCHEMA_VERSION).contains(&version)
            && source.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))? == "ok",
        "Keine gültige Sicherung für Trilobitarium."
    );
    ensure!(
        crate::catalog::schema_matches(&source, version)?,
        "Die Tabellen der Sicherung passen nicht zu Trilobitarium."
    );
    ensure!(
        !source.prepare("PRAGMA foreign_key_check")?.exists([])?,
        "Die Sicherung enthält ungültige Verweise."
    );
    // Erst an der Kopie alle Schritte bis zum Laden der Sammlung ausprobieren.
    // So fallen z. B. unlesbare Suchtexte vor dem Ersetzen der laufenden Datei auf.
    let mut prepared = Connection::open(staging)?;
    copy_database(&source, &mut prepared)?;
    crate::catalog::initialize(&prepared, None)?;
    crate::catalog::meta(&prepared)?;
    crate::label_data::library(&prepared)?;
    Ok(prepared)
}

pub fn restore(db: &mut Connection, path: &Path, folder: &Path) -> Result<PathBuf> {
    // Die Quelldatei vor dem Schreiben schließen, auch bei Auswahl der laufenden Datei.
    let staging = NamedTempFile::new_in(folder)?.into_temp_path();
    let prepared = prepare_restore(path, &staging)?;
    let safety = folder.join(format!("Vor-Wiederherstellung-{}.sqlite", stamp()));
    backup(db, &safety)?;

    // Erst nach Prüfung und Sicherheitskopie, aber vor dem ersten neuen Datensatz.
    // Bei einem Fehler darf die neue Sammlung niemals mit alten Freigaben starten.
    let _grant = mcp::lock_grant(folder)?;
    for flag in [
        mcp::ENABLED,
        mcp::SUGGEST,
        mcp::ACQUISITION,
        mcp::CUSTOM_FIELDS,
        mcp::HTML_FOLDER,
    ] {
        crate::mark(&folder.join(flag), false)?;
    }
    let inbox = folder.join(proposals::INBOX);
    if inbox.try_exists()? {
        std::fs::rename(inbox, safety.with_extension(proposals::INBOX))?;
    }

    // Bei einem Schreibfehler bleiben die Freigaben vorsichtshalber aus.
    // Die Vorschläge liegen dann neben der Sicherheitskopie.
    copy_database(&prepared, db).with_context(|| {
        format!(
            "Wiederherstellung fehlgeschlagen. KI-Freigaben sind deaktiviert und vorhandene Vorschläge archiviert. Sicherheitskopie: {}",
            safety.display()
        )
    })?;
    Ok(safety)
}

fn copy_database(source: &Connection, destination: &mut Connection) -> Result<()> {
    // Je eine Seite des Kopiervorgangs ist eine private Arbeitskopie. Bei einer
    // Sperre abbrechen, statt die Oberfläche mit unbegrenzten Versuchen zu blockieren.
    let copy = rusqlite::backup::Backup::new(source, destination)?;
    ensure!(
        matches!(copy.step(-1)?, rusqlite::backup::StepResult::Done),
        "Datenbank nicht verfügbar."
    );
    Ok(())
}

pub fn stamp() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

/// Schreibt die Arbeitsmappe zeilenweise. Auch bei einer ganzen Sammlung
/// bleibt der Speicherbedarf gering und erst die fertige Datei wird sichtbar.
fn workbook(
    path: &Path,
    name: &str,
    columns: &[(&str, u16)],
    write_rows: impl FnOnce(&mut Worksheet, &[Format; 2]) -> Result<u32>,
) -> Result<()> {
    let mut file = new_file(path)?;
    let mut book = Workbook::new();
    let sheet = book.add_worksheet_with_constant_memory()?;
    sheet
        .set_name(name)?
        .set_tab_color(0xCF570B)
        .set_row_height(0, 25)?
        .set_landscape()
        .set_print_fit_to_pages(1, 0)
        .set_repeat_rows(0, 0)?;
    let header = Format::new()
        .set_bold()
        .set_font_color(0xFFFFFF)
        .set_background_color(0x9E3D00)
        .set_align(FormatAlign::VerticalCenter);
    for (col, &(label, width)) in columns.iter().enumerate() {
        sheet
            .set_column_width(col as u16, width)?
            .write_string_with_format(0, col as u16, label, &header)?;
    }
    let body = Format::new().set_align(FormatAlign::Top).set_text_wrap();
    let formats = [body.clone().set_background_color(0xFFF3E8), body];
    let last = write_rows(sheet, &formats).map_err(|error| match error.downcast_ref() {
        Some(XlsxError::MaxStringLengthExceeded) => {
            anyhow!("Ein Feld ist zu lang für Excel. Eine Zelle darf höchstens 32.767 Zeichen enthalten.")
        }
        Some(XlsxError::RowColumnLimitError) => {
            anyhow!("Zu viele Zeilen für Excel. Bitte höchstens 1.048.575 Einträge auswählen.")
        }
        _ => error,
    })?;
    sheet.autofilter(0, 0, last, columns.len() as u16 - 1)?;
    book.save_to_writer(&mut file)?;
    file.persist_noclobber(path)?;
    Ok(())
}

/// Liste der Fotos, die der Fotoindex keinem Fossil zuordnen konnte.
pub fn unassigned(path: &Path, rows: &[index::Unassigned]) -> Result<()> {
    unassigned_in(path, rows, Language::default())
}

pub fn unassigned_in(path: &Path, rows: &[index::Unassigned], lang: Language) -> Result<()> {
    let columns = [
        (lang.t("Datei", "File"), 65),
        (lang.t("Grund", "Reason"), 30),
        (lang.t("Mögliche Fossilien", "Possible specimens"), 60),
    ];
    let name = lang.unassigned_photos();
    workbook(path, name, &columns, |sheet, formats| {
        sheet.set_freeze_panes(1, 0)?;
        for (i, [file, reason, candidates]) in rows.iter().enumerate() {
            let n = i as u32 + 1;
            // Die Sprache kann sich seit dem Indexlauf geändert haben.
            let reason = match (lang, reason.as_str()) {
                (Language::En, index::UNKNOWN_NUMBER) => "No specimen with this number",
                (Language::En, index::DUPLICATE_NUMBER) => "Duplicate specimen number",
                (_, original) => original,
            };
            let fields = [file.as_str(), reason, candidates.as_str()];
            sheet.write_row_with_format(n, 0, fields, &formats[n as usize % 2])?;
        }
        Ok(rows.len() as u32)
    })
}

pub fn export(db: &Connection, path: &Path, ids: &[i64]) -> Result<()> {
    export_in(db, path, ids, Language::default())
}

pub(crate) fn export_columns(lang: Language) -> Vec<(&'static str, u16)> {
    vec![
        (lang.t("Nummer", "Number"), 28),
        (lang.t("Fotolink", "Photo link"), 45),
        (lang.t("Ordnung", "Order"), 20),
        (
            lang.t("Unterordnung/Superfamilie", "Suborder/Superfamily"),
            31,
        ),
        (lang.t("Familie", "Family"), 23),
        (lang.t("Art", "Species"), 36),
        (lang.t("Epoche", "Epoch"), 24),
        (lang.t("Alter", "Age"), 22),
        (lang.t("Gruppe", "Group"), 22),
        ("Formation", 28),
        (lang.t("Schicht", "Bed"), 24),
        (lang.t("Fundort", "Locality"), 48),
        (lang.t("Größe Matrix", "Matrix size"), 22),
        (lang.t("Länge Fossil", "Fossil length"), 22),
        (lang.t("Besonderheiten", "Notes"), 42),
        (lang.t("Provenienz", "Provenance"), 30),
        (lang.t("Land", "Country"), 20),
        (lang.t("Erwerb", "Acquisition"), 15),
        (lang.t("Quelle", "Source"), 30),
        (lang.t("Jahr", "Year"), 10),
        (lang.t("Kauf-/Tauschpreis", "Purchase or trade price"), 24),
        (lang.t("Wert", "Value"), 21),
        (lang.t("Währung", "Currency"), 13),
        (lang.t("Fotopfade", "Photo paths"), 65),
    ]
}

pub fn export_in(db: &Connection, path: &Path, ids: &[i64], lang: Language) -> Result<()> {
    let mut columns = export_columns(lang);
    let standard = columns.len();
    let fields = custom_fields::fields(db)?;
    ensure!(
        standard + fields.len() <= 16_384,
        lang.t(
            "Excel unterstützt höchstens 16.384 Spalten.",
            "Excel supports up to 16,384 columns."
        )
    );
    // Ein eigener Feldname kann z. B. auch „Quelle“ lauten. Überschriften
    // müssen selbst nach dem Anfügen der Einheit voneinander unterscheidbar sein.
    let mut names: HashSet<_> = columns
        .iter()
        .map(|(name, _)| name.to_lowercase())
        .collect();
    let mut headers = Vec::new();
    for field in &fields {
        let mut header = field.name.clone();
        if !field.unit.is_empty() {
            header.push_str(&format!(" ({})", field.unit));
        }
        if !names.insert(header.to_lowercase()) {
            let prefix = lang.t("Eigenes Feld", "Custom field");
            let base = format!("{prefix} – {header}");
            header = base.clone();
            let mut n = 2;
            while !names.insert(header.to_lowercase()) {
                header = format!("{base} ({n})");
                n += 1;
            }
        }
        let width = match field.kind.as_str() {
            "multiline" => 55,
            "text" => 30,
            _ => 18,
        };
        headers.push((header, width));
    }
    columns.extend(headers.iter().map(|(header, width)| {
        (
            header.as_str(),
            (header.chars().count() as u16 + 4).clamp(*width, 65),
        )
    }));
    const YEAR: usize = 19;
    const VALUE: usize = 21;
    workbook(path, lang.collection(), &columns, |sheet, formats| {
        // Die Nummer bleibt auch rechts bei den Werten und Fotopfaden sichtbar.
        sheet.set_freeze_panes(1, 1)?;
        let years = formats.clone().map(|f| f.set_align(FormatAlign::Center));
        let dates = formats
            .clone()
            .map(|f| f.set_num_format(lang.t("dd.mm.yyyy", "yyyy-mm-dd")));
        let amounts = formats.clone().map(|f| {
            f.set_num_format("#,##0.00")
                .set_align(FormatAlign::Right)
                .set_indent(1)
        });
        let mut stmt = db.prepare(
            "SELECT code,photo_link,taxon_order,suborder,family,species,epoch,age,strat_group,
                    formation,bed,coalesce(name,''),matrix_size,fossil_length,notes,provenance,coalesce(country,''),
                    kind,source,year,price,cents,currency,
                    coalesce((SELECT group_concat(path,char(10) ORDER BY favorite DESC,id)
                              FROM visible_photo WHERE specimen_id=s.id),''), s.id
             FROM json_each(?) j JOIN active_specimen s ON j.value=s.id
             LEFT JOIN resolved_place p ON s.place_id=p.id ORDER BY j.key",
        )?;
        let mut rows = stmt.query([serde_json::to_string(ids)?])?;
        let mut n = 0;
        while let Some(row) = rows.next()? {
            n += 1;
            let stripe = n as usize % 2;
            let format = &formats[stripe];
            let text = |col| row.get::<_, String>(col);
            // Alle Freitexte, auch Nummern mit führenden Nullen und Eingaben
            // wie „=1+2“, bleiben unverändert als Text in der Arbeitsmappe.
            for col in (0..standard).filter(|&i| i != YEAR && i != VALUE) {
                sheet.write_string_with_format(n, col as u16, text(col)?, format)?;
            }
            let year = text(YEAR)?;
            if let Ok(year @ 1000..=9999) = year.parse::<u16>() {
                sheet.write_number_with_format(n, YEAR as u16, year, &years[stripe])?;
            } else {
                sheet.write_string_with_format(n, YEAR as u16, year, format)?;
            }
            match row.get::<_, Option<i64>>(VALUE)? {
                None => sheet.write_blank(n, VALUE as u16, format)?,
                // Excel speichert höchstens 15 signifikante Stellen als Zahl.
                Some(cents) if cents >= 1_000_000_000_000_000 => sheet.write_string_with_format(
                    n,
                    VALUE as u16,
                    format!("{},{:02}", cents / 100, cents % 100),
                    format,
                )?,
                Some(cents) => sheet.write_number_with_format(
                    n,
                    VALUE as u16,
                    cents as f64 / 100.0,
                    &amounts[stripe],
                )?,
            };
            if fields.is_empty() {
                continue;
            }
            let values = custom_fields::values(db, row.get(standard)?)?;
            for (index, field) in fields.iter().enumerate() {
                let col = (standard + index) as u16;
                let Some(value) = values.get(&field.id) else {
                    sheet.write_blank(n, col, format)?;
                    continue;
                };
                match field.kind.as_str() {
                    "number" => {
                        sheet.write_number_with_format(n, col, value.parse::<f64>()?, format)?
                    }
                    // Excel kann ältere Daten nur als Text verlustfrei darstellen.
                    "date" if value.as_str() >= "1900-01-01" => sheet.write_datetime_with_format(
                        n,
                        col,
                        &ExcelDateTime::parse_from_str(value)?,
                        &dates[stripe],
                    )?,
                    _ => sheet.write_string_with_format(n, col, value, format)?,
                };
            }
        }
        if n > 0 {
            sheet.ignore_error_range(1, 0, n, 0, IgnoreError::NumberStoredAsText)?;
        }
        Ok(n)
    })
}

fn decode_photo(path: &Path, for_export: bool) -> Result<image::DynamicImage> {
    use image::{ImageDecoder, ImageFormat, ImageReader};
    let mut reader = ImageReader::open(path)
        .context("Fotodatei nicht gefunden oder nicht lesbar")?
        .with_guessed_format()?;
    if !matches!(
        reader.format(),
        Some(ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::WebP)
    ) {
        bail!("Dieses Fotoformat wird nicht unterstützt.")
    }
    let mut limits = image::Limits::default();
    if for_export {
        let metadata = path.metadata()?;
        ensure!(metadata.is_file() && metadata.len() <= 128 * 1024 * 1024);
        limits.max_image_width = Some(16384);
        limits.max_image_height = Some(16384);
        limits.max_alloc = Some(256 * 1024 * 1024);
        reader.limits(limits.clone());
    }
    let mut decoder = reader.into_decoder()?;
    if for_export {
        limits.reserve(decoder.total_bytes())?;
    }
    let orientation = decoder.orientation()?;
    let mut img = image::DynamicImage::from_decoder(decoder)?;
    img.apply_orientation(orientation);
    Ok(img)
}

pub fn image(path: &Path, thumb: bool) -> Result<Vec<u8>> {
    let img = decode_photo(path, false)?;
    let max = if thumb { 480 } else { 2200 };
    let mut out = Cursor::new(Vec::new());
    img.thumbnail(max, max)
        .to_rgb8()
        .write_to(&mut out, image::ImageFormat::Jpeg)?;
    Ok(out.into_inner())
}

/// Dieselbe JPEG-Kopie für Vorschau und Druck, ohne Metadaten des Originals.
pub fn label_image(path: &Path) -> Result<Vec<u8>> {
    export_image(path, 1200, 90)
}

/// Für Etiketten und HTML immer neu kodieren. Keine Vorschauen, EXIF- oder GPS-Daten übernehmen.
pub(crate) fn export_image(path: &Path, resolution: u32, quality: u8) -> Result<Vec<u8>> {
    ensure!((320..=3840).contains(&resolution) && (40..=100).contains(&quality));
    use image::{codecs::jpeg::JpegEncoder, Pixel, Rgba};
    let mut img = decode_photo(path, true)?;
    if img.color().has_alpha() {
        // Vor dem Verkleinern auf Weiß setzen, damit unsichtbare Farbwerte
        // transparenter Pixel nicht in die sichtbaren Ränder einfließen.
        let mut pixels = img.into_rgba8();
        for pixel in pixels.pixels_mut() {
            let mut white = Rgba([255; 4]);
            white.blend(pixel);
            *pixel = white;
        }
        img = pixels.into();
    }
    if img.width().max(img.height()) > resolution {
        img = img.thumbnail(resolution, resolution);
    }
    let mut jpeg = Vec::new();
    JpegEncoder::new_with_quality(&mut jpeg, quality).encode_image(&img.into_rgb8())?;
    Ok(jpeg)
}
