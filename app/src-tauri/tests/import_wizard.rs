use anyhow::Result;
use rust_xlsxwriter::Workbook;
use serde_json::{json, Value};
use std::{fs, io::Write, path::Path};
use tempfile::tempdir;
use trilobitarium::{catalog, files, Language, Request, Store};

fn request(store: &mut Store, payload: Value) -> Result<Value> {
    store.execute(serde_json::from_value(payload)?)
}

fn check(store: &mut Store, columns: Vec<Value>, currency: &str, separator: &str) -> Result<Value> {
    request(
        store,
        json!({
            "action": "checkTable",
            "mapping": {
                "columns": columns, "currency": currency, "separators": {"place": separator}
            }
        }),
    )
}

fn suggestions(table: &Value) -> Vec<Value> {
    table["columns"]
        .as_array()
        .unwrap()
        .iter()
        .enumerate()
        .map(|(index, column)| json!({"index":index, "target":column["target"]}))
        .collect()
}

fn import(store: &mut Store, link_photos: bool) -> Result<Value> {
    store.execute(Request::Import {
        folder: None,
        link_photos,
        relocate: false,
        index_photos: false,
    })
}

// Wie in LibreOffice kann ein Foto hinter einer beliebigen Beschriftung liegen.
fn ods(path: &Path, rows: &[&str], link: Option<(&str, &str)>) -> Result<()> {
    let mut zip = zip::ZipWriter::new(fs::File::create(path)?);
    zip.start_file("content.xml", zip::write::SimpleFileOptions::default())?;
    write!(
        zip,
        r#"<office:document-content><office:body><office:spreadsheet>
        <table:table table:name="Fossilien">"#
    )?;
    for row in rows {
        write!(zip, "<table:table-row>")?;
        for cell in row.split(';') {
            write!(zip, "<table:table-cell><text:p>")?;
            if let Some((_, href)) = link.filter(|(label, _)| *label == cell) {
                write!(zip, r#"<text:a xlink:href="{href}">{cell}</text:a>"#)?;
            } else {
                write!(zip, "{cell}")?;
            }
            write!(zip, "</text:p></table:table-cell>")?;
        }
        write!(zip, "</table:table-row>")?;
    }
    write!(
        zip,
        "</table:table></office:spreadsheet></office:body></office:document-content>"
    )?;
    zip.finish()?;
    Ok(())
}

#[test]
fn xlsx_ods_and_csv_produce_the_same_specimens() -> Result<()> {
    let dir = tempdir()?;
    let rows = [
        "Ort;Nummer;Land;Art;Steinbruch;Wert;Notiz;Notiz;",
        "Moosfeld;001;Österreich;Käfer;Steinbruch Rot;12,30;rot;alt;Lose",
        "Birkenau;002;Deutschland;Asaphus;;2,05;;klar;",
    ];
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    for (i, row) in rows.iter().enumerate() {
        sheet.write_row(i as u32, 0, row.split(';'))?;
    }
    workbook.save(dir.path().join("Liste.xlsx"))?;
    ods(&dir.path().join("Liste.ods"), &rows, None)?;
    fs::write(dir.path().join("Liste.csv"), rows.join("\n"))?;

    let mut results = Vec::new();
    for ext in ["xlsx", "ods", "csv"] {
        let mut store = Store::new(dir.path().join(ext))?;
        let table = store.select_table(&dir.path().join(format!("Liste.{ext}")))?;
        assert_eq!(table["columns"][3]["target"], "species");
        let columns = [
            (4, "place"),
            (0, "place"),
            (2, "place"),
            (1, "code"),
            (3, "species"),
            (5, "value"),
            (6, "skip"),
            (7, "skip"),
            (8, "skip"),
        ]
        .map(|(index, target)| json!({"index":index,"target":target}))
        .to_vec();
        let review = check(&mut store, columns.clone(), "DM", " / ")?;
        assert_eq!(
            review["rows"][0]["fields"]["place"],
            "Steinbruch Rot / Moosfeld / Österreich"
        );
        assert_eq!(review["rows"][0]["fields"]["currency"], "DM");
        let review = check(&mut store, columns, "EUR", ", ")?;
        assert_eq!(store.execute(Request::Meta)?["count"], 0);
        assert_eq!(import(&mut store, false)?["specimens"], 2);
        let first = store.execute(Request::Detail { id: 1 })?;
        let second = store.execute(Request::Detail { id: 2 })?;
        assert_eq!(first["fields"], review["rows"][0]["fields"]);
        assert_eq!(first["fields"]["code"], "001");
        assert_eq!(first["fields"]["currency"], "EUR");
        assert_eq!(first["fields"]["cents"], 1230);
        assert_eq!(
            first["fields"]["place"],
            "Steinbruch Rot, Moosfeld, Österreich"
        );
        assert_eq!(first["country"], "Österreich");
        assert_eq!(second["fields"]["place"], "Birkenau, Deutschland");
        // Doppelte und leere Spaltennamen dürfen keine Originalwerte verdrängen.
        let original = first["original"].as_object().unwrap();
        for value in ["rot", "alt", "Lose"] {
            assert!(original.values().any(|v| v == value));
        }
        results.push([first, second]);
    }
    assert_eq!(results[0], results[1]);
    assert_eq!(results[1], results[2]);
    Ok(())
}

#[test]
fn csv_encoding_delimiter_row_numbers_and_frozen_review() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.csv");
    fs::write(
        &path,
        b"Nummer;Art;Wert;Text\r\n\
        Q1;K\xe4fer;1,20;\"wei\xdf; 5 \x80\"\r\n\
        ;;8,15;offen\r\n\
        q1;Paradoxides;unklar;rot\r\n",
    )?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    assert_eq!(
        table["csv"],
        json!({"delimiter":";","encoding":"windows-1252"})
    );
    let configure = |csv: &Value| json!({"action":"configureTable","sheet":0,"header":1,"csv":csv});
    let wrong = request(
        &mut store,
        configure(&json!({"delimiter":"\t","encoding":"windows-1252"})),
    )?;
    assert_eq!(wrong["columns"].as_array().unwrap().len(), 1);
    let corrected = request(&mut store, configure(&table["csv"]))?;
    assert_eq!(corrected["columns"][1]["sample"], "Käfer");
    let review = check(&mut store, suggestions(&corrected), "DM", ", ")?;
    assert_eq!(review["specimens"], 2);
    assert_eq!(review["duplicates"], json!([2, 4]));
    assert_eq!(review["missing"], json!([3]));
    assert_eq!(review["invalid"], json!([4]));
    fs::write(&path, "Art\nSao")?;
    assert_eq!(import(&mut store, false)?["specimens"], 2);
    let first = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(first["fields"]["species"], "Käfer");
    assert_eq!(first["fields"]["cents"], 120);
    assert_eq!(first["fields"]["currency"], "DM");
    assert_eq!(first["original"]["Text"], "weiß; 5 €");
    let last = store.execute(Request::Detail { id: 2 })?;
    assert_eq!(last["fields"]["cents"], Value::Null);
    assert_eq!(last["original"]["Wert"], "unklar");
    Ok(())
}

#[test]
fn xlsx_selects_worksheet_header_and_photo_target() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.xlsx");
    let photo = dir.path().join("Q 1.jpg");
    fs::write(&photo, b"")?;
    // rust_xlsxwriter würde „file:///“ bei Unix-Pfaden als relativen Link speichern.
    let target = tauri::Url::from_file_path(&photo)
        .unwrap()
        .as_str()
        .replacen("file:", "FILE:", 1);
    let mut workbook = Workbook::new();
    workbook
        .add_worksheet()
        .set_name("Info")?
        .write(0, 0, "Einleitung")?;
    let sheet = workbook.add_worksheet().set_name("Fossilien")?;
    sheet
        .write(0, 0, "Liste")?
        .write_row(1, 0, ["Art", "Foto", "Wert"])?;
    sheet
        .write(2, 0, "Asaphus")?
        .write_url_with_text(2, 1, target.as_str(), "Bild")?
        .write(2, 2, 4.75)?;
    workbook.save(&path)?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    assert_eq!(table["sheets"], json!(["Info", "Fossilien"]));
    let selected = request(
        &mut store,
        json!({"action":"configureTable","sheet":1,"header":2,"csv":null}),
    )?;
    assert_eq!(selected["columns"][0]["hasLinks"], false);
    assert_eq!(selected["columns"][1]["hasLinks"], true);
    let review = check(&mut store, suggestions(&selected), "EUR", ", ")?;
    assert_eq!(review["rows"][0]["number"], 3);
    assert_eq!(review["rows"][0]["fields"]["cents"], 475);
    assert_eq!(review["links"], 1);
    assert_eq!(import(&mut store, true)?["photos"], 1);
    let specimen = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(specimen["photos"][0]["path"], json!(photo));
    Ok(())
}

#[test]
fn cancel_and_write_error_leave_no_specimens_or_places() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.csv");
    fs::write(&path, "Art;Fundort\nAsaphus;Tal\nSao;Berg")?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    assert!(check(
        &mut store,
        vec![
            json!({"index":0,"target":"skip"}),
            json!({"index":1,"target":"place"})
        ],
        "EUR",
        ", "
    )
    .is_err());
    check(&mut store, suggestions(&table), "EUR", ", ")?;
    request(&mut store, json!({"action":"cancelImport"}))?;
    assert!(import(&mut store, false).is_err());
    assert_eq!(store.execute(Request::Meta)?["count"], 0);
    drop(store);
    let mut store = Store::new(dir.path().into())?;
    assert_eq!(store.execute(Request::Meta)?["onboarding"], true);

    let table = store.select_table(&path)?;
    let db = rusqlite::Connection::open(dir.path().join("Trilobitarium.sqlite"))?;
    db.execute_batch(
        "CREATE TRIGGER fail_second BEFORE INSERT ON specimen
        WHEN NEW.species='Sao' BEGIN SELECT RAISE(ABORT, 'Fehler'); END;",
    )?;
    check(&mut store, suggestions(&table), "EUR", ", ")?;
    assert!(import(&mut store, false).is_err());
    assert_eq!(store.execute(Request::Meta)?["onboarding"], true);
    assert_eq!(store.execute(Request::Meta)?["count"], 0);
    assert_eq!(
        db.query_row("SELECT count(*) FROM place", [], |row| row.get::<_, i64>(0))?,
        0
    );
    db.execute_batch("DROP TRIGGER fail_second")?;
    assert_eq!(import(&mut store, false)?["specimens"], 2);
    assert_eq!(store.execute(Request::Meta)?["onboarding"], false);
    Ok(())
}

#[test]
fn changing_encoding_invalidates_review_and_import_rechecks_empty_collection() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.csv");
    fs::write(&path, "Art;Nummer\nKäfer;H1")?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    let configure = |encoding: &str| {
        json!({"action":"configureTable","sheet":0,"header":1,
        "csv":{"delimiter":";","encoding":encoding}})
    };
    let wrong = request(&mut store, configure("windows-1252"))?;
    assert_ne!(wrong["columns"][0]["sample"], "Käfer");
    check(&mut store, suggestions(&wrong), "EUR", ", ")?;
    let corrected = request(&mut store, configure("utf-8"))?;
    assert_eq!(corrected["columns"], table["columns"]);
    assert!(import(&mut store, false).is_err());
    check(&mut store, suggestions(&corrected), "EUR", ", ")?;
    // Nach der Prüfung hat eine zweite Verbindung das erste Fossil gespeichert.
    let mut db = catalog::open(&dir.path().join("Trilobitarium.sqlite"))?;
    let existing = catalog::Fields {
        species: "Isotelus".into(),
        currency: "EUR".into(),
        ..Default::default()
    };
    let id = catalog::save(&mut db, None, existing, false, &[])?;
    assert!(import(&mut store, false).is_err());
    assert_eq!(store.execute(Request::Meta)?["count"], 1);
    assert_eq!(
        store.execute(Request::Detail { id })?["fields"]["species"],
        "Isotelus"
    );
    Ok(())
}

#[test]
fn large_review_checks_the_last_row_but_returns_only_a_sample() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.csv");
    fs::write(
        &path,
        format!("Art;Wert\n{}Asaphus;?\n", "Sao;2,50\n".repeat(54_999)),
    )?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    let review = check(&mut store, suggestions(&table), "EUR", ", ")?;
    assert_eq!(review["specimens"], 55_000);
    assert_eq!(review["invalid"], json!([55_001]));
    assert!((1..=100).contains(&review["rows"].as_array().unwrap().len()));
    assert_eq!(store.execute(Request::Meta)?["count"], 0);
    Ok(())
}

#[test]
fn sample_uses_source_rows_and_never_replaces_the_checked_import() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Liste.csv");
    let note = "ä".repeat(161);
    fs::write(&path, format!(
        "Art;Wert;Jahr;Foto;Notiz\nCalymene;4,75;2024;Bild.jpg;{note}\n\n;1;2019;;fehlt\n\nKäfer;?;unbekannt;;rot"
    ))?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    fs::remove_file(&path)?;
    let sample = |mut selector: Value| {
        selector["action"] = json!("sampleTable");
        selector["mapping"] = json!({
            "columns": suggestions(&table), "currency": "EUR", "separators": {}
        });
        selector
    };
    let first = request(&mut store, sample(json!({"index":0})))?;
    assert_eq!(first["number"], 2);
    assert_eq!(first["cells"], table["preview"][0]["cells"]);
    assert_eq!(first["cells"][4], format!("{}…", "ä".repeat(159)));
    assert_eq!(first["links"], 1);
    assert_eq!(first["invalid"], false);
    assert_eq!(first["acquisition"], false);
    assert!(import(&mut store, false).is_err());

    let review = check(&mut store, suggestions(&table), "EUR", ", ")?;
    assert_eq!(first["fields"], review["rows"][0]["fields"]);
    let skipped = request(&mut store, sample(json!({"row":4})))?;
    assert_eq!(skipped["index"], 1);
    assert_eq!(skipped["cells"][4], "fehlt");
    assert_eq!(skipped["fields"], Value::Null);
    let last = request(&mut store, sample(json!({"row":6})))?;
    assert_eq!(last, request(&mut store, sample(json!({"index":2})))?);
    assert_eq!(last["fields"], review["rows"][1]["fields"]);
    assert_eq!(last["invalid"], true);
    assert_eq!(last["acquisition"], true);
    for selector in [
        json!({}),
        json!({"row":2,"index":0}),
        json!({"index":3}),
        json!({"row":1}),
        json!({"row":3}),
        json!({"row":7}),
    ] {
        assert!(request(&mut store, sample(selector)).is_err());
    }

    let mut other = sample(json!({"index":0}));
    other["mapping"]["currency"] = json!("DM");
    assert_eq!(request(&mut store, other)?["fields"]["currency"], "DM");
    assert_eq!(import(&mut store, false)?["specimens"], 2);
    let saved = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(saved["fields"], first["fields"]);
    assert_eq!(saved["original"]["Notiz"], note);
    Ok(())
}

#[test]
fn currency_suffixes_must_agree_with_the_selected_currency() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Werte.csv");
    fs::write(
        &path,
        "Art;Wert DM\nAsaphus;7,75 DM\nParadoxides;12,50 EUR\nCalymene;€ 3,50",
    )?;
    let mut store = Store::new(dir.path().into())?;
    let info = store.select_table(&path)?;
    assert_eq!(info["currency"], "DM");
    let dm = check(&mut store, suggestions(&info), "DM", ", ")?;
    assert_eq!(dm["invalid"], json!([3, 4]));
    assert_eq!(dm["rows"][0]["fields"]["cents"], 775);
    let eur = check(&mut store, suggestions(&info), "EUR", ", ")?;
    assert_eq!(eur["invalid"], json!([2]));
    assert_eq!(eur["rows"][1]["fields"]["cents"], 1250);
    assert_eq!(eur["rows"][2]["fields"]["cents"], 350);
    Ok(())
}

#[test]
fn column_hints_include_links_beyond_preview_without_exposing_targets() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Links.ods");
    let mut rows = vec!["Art;Notiz;Foto"];
    rows.extend(["Asaphus;hell;Bild.jpg"; 60]);
    rows.push("Paradoxides;Abbildung;");
    ods(&path, &rows, Some(("Abbildung", "../Ziel.jpg")))?;
    let mut store = Store::new(dir.path().into())?;
    let info = store.select_table(&path)?;
    assert_eq!(info["columns"][1]["hasLinks"], true);
    assert_eq!(info["columns"][1]["target"], "notes");
    assert_eq!(info["columns"][2]["hasLinks"], false);
    assert!(!info.to_string().contains("Ziel.jpg"));
    assert_eq!(
        check(&mut store, suggestions(&info), "EUR", ", ")?["links"],
        60
    );
    Ok(())
}

#[test]
fn hyperlinks_and_plain_photo_paths_keep_their_order() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Fotos.ods");
    let first = dir.path().join("eins.jpg");
    fs::write(&first, b"")?;
    fs::write(dir.path().join("zwei.jpg"), b"")?;
    ods(
        &path,
        &["Art;Foto;Fotopfade", "Calymene;Bild;zwei.jpg"],
        Some(("Bild", "../eins.jpg")),
    )?;
    let mut store = Store::new(dir.path().into())?;
    let info = store.select_table(&path)?;
    let mut columns = suggestions(&info);
    columns.reverse();
    check(&mut store, columns, "EUR", ", ")?;
    assert_eq!(import(&mut store, true)?["photos"], 2);
    let d = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(d["photos"][0]["path"], json!(first));
    Ok(())
}

#[test]
fn literal_photo_names_and_grouped_decimal_comma_amounts() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Fossilien.csv");
    let photo = dir.path().join("Fossil #3%20.jpg");
    fs::write(&photo, b"")?;
    fs::write(&path, "Art;Wert;Foto\nCalymene;1.234,50 EUR;Fossil #3%20.jpg\nAsaphus;12.34,50;\nKäfer;1.234;\nPhacops;1.234.567,8;")?;
    let mut store = Store::new(dir.path().into())?;
    let table = store.select_table(&path)?;
    let review = check(&mut store, suggestions(&table), "EUR", ", ")?;
    assert_eq!(review["invalid"], json!([3, 4]));
    assert_eq!(review["rows"][0]["fields"]["cents"], 123450);
    assert_eq!(review["rows"][3]["fields"]["cents"], 123456780);
    assert_eq!(import(&mut store, true)?["photos"], 1);
    let d = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(d["photos"][0]["path"], json!(photo));
    Ok(())
}
#[test]
fn own_xlsx_preserves_both_currencies_taxonomy_and_locality_in_both_languages() -> Result<()> {
    let dir = tempdir()?;
    let mut db = catalog::open(&dir.path().join("export.sqlite"))?;
    let mut ids = Vec::new();
    let mut expected = Vec::new();
    for (code, species, cents, currency) in [
        ("F01", "cf. Sao hirsuta ?", 123450, "DM"),
        ("F02", "", 123, "EUR"),
        ("", "Asaphus aff. expansus", 1200, "DM"),
    ] {
        let fields = catalog::Fields {
            code: code.into(),
            species: species.into(),
            order: "Ptychopariida".into(),
            suborder: "Ptychopariina".into(),
            family: "Solenopleuridae".into(),
            epoch: "Kambrium".into(),
            age: "Miaolingium".into(),
            group: "Gruppe A".into(),
            formation: "Formation B".into(),
            bed: "Schicht C".into(),
            place: "Beispielort, Österreich".into(),
            matrix_size: "4 × 3 cm".into(),
            fossil_length: "1,2 cm".into(),
            notes: "Fragment".into(),
            provenance: "Alte Sammlung".into(),
            kind: "Tausch".into(),
            source: "Börse".into(),
            year: "1998".into(),
            price: "20 DM".into(),
            cents: Some(cents),
            currency: currency.into(),
            ..Default::default()
        };
        expected.push(json!(fields));
        // DM-Werte stammen aus Altsammlungen. Der Editor legt nur Euro an.
        let tx = db.transaction()?;
        ids.push(catalog::write(&tx, None, &fields, false, None)?);
        tx.commit()?;
    }
    for lang in ["de", "en"] {
        let path = dir.path().join(format!("{lang}.xlsx"));
        files::export_in(&db, &path, &ids, Language::from_code(Some(lang)))?;
        let mut store = Store::new(dir.path().join(lang))?;
        let table = store.select_table(&path)?;
        let review = check(&mut store, suggestions(&table), "EUR", ", ")?;
        assert_eq!(review["invalid"], json!([]));
        assert_eq!(review["missing"], json!([]));
        assert_eq!(review["acquisition"], json!([]));
        assert_eq!(import(&mut store, false)?["specimens"], 3);
        for (i, fields) in expected.iter().enumerate() {
            let item = store.execute(Request::Detail { id: i as i64 + 1 })?;
            assert_eq!(item["fields"], *fields);
            assert_eq!(item["country"], "Österreich");
        }
    }
    Ok(())
}

#[test]
fn legacy_blank_provenance_heading_and_extra_columns_keep_only_photo_links() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Alt.ods");
    fs::write(dir.path().join("privat.jpg"), b"")?;
    fs::write(dir.path().join("F1.jpg"), b"")?;
    ods(&path,&[
        "Nummer;Fotolink;Ordnung;Unterordnung/Superfamilie;Familie;Art;Epoche;Alter;Gruppe;Formation;Schicht;Fundort;Größe Matrix;Länge Fossil;Besonderheiten;;Zusatz;",
        ";F1.jpg;Phacopida;;;;;;;;;;;;Beleg;Vorbesitz;A;B",
    ],Some(("Vorbesitz","../privat.jpg")))?;
    let mut store = Store::new(dir.path().into())?;
    let info = store.select_table(&path)?;
    assert_eq!(info["legacy"], true);
    let review = check(&mut store, suggestions(&info), "EUR", ", ")?;
    assert_eq!(review["missing"], json!([2]));
    assert_eq!(review["links"], 1);
    assert_eq!(import(&mut store, true)?["photos"], 1);
    let item = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(item["fields"]["provenance"], "Vorbesitz");
    assert_eq!(item["original"]["Zusatz"], "A");
    assert_eq!(item["original"]["R"], "B");
    assert_eq!(item["photos"][0]["path"], json!(dir.path().join("F1.jpg")));
    Ok(())
}

#[test]
fn no_name_required_for_numbered_fossils_and_unknown_currency_never_relabels_value() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Table.csv");
    fs::write(&path,"Number;Currency;Value;Locality;Country\n023;USD;20;Bonn;Deutschland\n024;DM;5 EUR;Ulm;Deutschland\n025;;3;Graz;Österreich")?;
    let mut store = Store::new(dir.path().into())?;
    let info = store.select_table(&path)?;
    let review = check(&mut store, suggestions(&info), "EUR", ", ")?;
    assert_eq!(review["specimens"], 3);
    assert_eq!(review["invalid"], json!([2, 3]));
    assert_eq!(review["rows"][0]["fields"]["cents"], Value::Null);
    assert_eq!(review["rows"][1]["fields"]["cents"], Value::Null);
    assert_eq!(review["rows"][2]["fields"]["cents"], 300);
    assert_eq!(review["rows"][2]["fields"]["place"], "Graz, Österreich");
    assert_eq!(import(&mut store, false)?["specimens"], 3);
    assert_eq!(
        store.execute(Request::Detail { id: 1 })?["original"]["Currency"],
        "USD"
    );
    Ok(())
}

#[test]
fn separate_country_is_suggested_only_if_it_adds_information() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    let path = dir.path().join("Fundorte.csv");
    for (place, target, expected) in [
        ("Skryje, Tschechien", "skip", "Skryje, Tschechien"),
        ("Skryje", "place", "Skryje, Tschechien"),
        ("", "place", "Tschechien"),
    ] {
        fs::write(
            &path,
            format!("Art;Fundort;Land\nSao hirsuta;{place};Tschechien"),
        )?;
        let info = store.select_table(&path)?;
        assert_eq!(info["columns"][2]["target"], target);
        let review = check(&mut store, suggestions(&info), "EUR", ", ")?;
        assert_eq!(review["rows"][0]["fields"]["place"], expected);
    }
    Ok(())
}

#[test]
fn mixed_localities_append_the_country_only_where_missing() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    let path = dir.path().join("Fundorte.csv");
    fs::write(
        &path,
        "Number;Locality;Country\nT1;Graz, Österreich;österreich\nT2;Jince;Tschechien\nT3;;USA",
    )?;
    let info = store.select_table(&path)?;
    let mut mapping = suggestions(&info);
    let review = check(&mut store, mapping.clone(), "EUR", ", ")?;
    assert_eq!(review["rows"][0]["fields"]["place"], "Graz, Österreich");
    assert_eq!(review["rows"][1]["fields"]["place"], "Jince, Tschechien");
    assert_eq!(review["rows"][2]["fields"]["place"], "USA");
    let mut reversed = mapping.clone();
    reversed.swap(1, 2);
    let reordered = check(&mut store, reversed, "EUR", " · ")?;
    assert_eq!(reordered["rows"][0]["fields"]["place"], "Graz, Österreich");
    assert_eq!(
        reordered["rows"][1]["fields"]["place"],
        "Tschechien · Jince"
    );
    // Bei explizit abgewählter Fundortspalte bleibt das Land eigenständig.
    mapping[1]["target"] = json!("skip");
    let country_only = check(&mut store, mapping, "EUR", ", ")?;
    assert_eq!(country_only["rows"][0]["fields"]["place"], "österreich");
    Ok(())
}
