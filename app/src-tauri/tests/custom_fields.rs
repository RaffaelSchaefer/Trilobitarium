use anyhow::Result;
use calamine::{open_workbook, Data, Reader, Xlsx};
use rusqlite::Connection;
use serde_json::{json, Value};
use tempfile::tempdir;
use trilobitarium::{catalog, files, trash, Language, Request, Store};

// Durch dieselbe Schnittstelle wie der Editor, immer in einer eigenen Sammlung.
fn run(store: &mut Store, request: Value) -> Result<Value> {
    store.execute(serde_json::from_value(request)?)
}

fn field(id: Option<i64>, name: &str, kind: &str, unit: &str) -> Value {
    json!({"action":"saveCustomField", "id":id, "name":name, "kind":kind, "unit":unit})
}

fn specimen(code: &str) -> catalog::Fields {
    catalog::Fields {
        code: code.into(),
        species: "Phacops rana".into(),
        order: "Phacopida".into(),
        family: "Phacopidae".into(),
        epoch: "Devon".into(),
        age: "Givetium".into(),
        provenance: "Sammlung A".into(),
        matrix_size: "55 × 42 mm".into(),
        fossil_length: "22 mm".into(),
        notes: "Eingerollt".into(),
        kind: "Kauf".into(),
        source: "Börse München".into(),
        currency: "EUR".into(),
        ..Default::default()
    }
}

fn save(id: Option<i64>, code: &str, values: Value) -> Value {
    json!({"action":"save","id":id,"fields":specimen(code),"customValues":values,"confirmed":false,"paths":[]})
}

fn examples(store: &mut Store) -> Result<()> {
    for (name, kind, unit) in [
        ("Länge", "number", "mm"),
        ("Fach", "text", ""),
        ("Beschreibung", "multiline", ""),
        ("Erwerbsdatum", "date", ""),
    ] {
        run(store, field(None, name, kind, unit))?;
    }
    Ok(())
}

fn open_v7(path: &std::path::Path) -> Result<Connection> {
    let db = Connection::open(path)?;
    for sql in [
        include_str!("../src/schema.sql"),
        include_str!("../src/trash.sql"),
        include_str!("../src/photo_settings.sql"),
        include_str!("../src/atlas.sql"),
        include_str!("../src/locations.sql"),
        include_str!("../src/label_data.sql"),
    ] {
        db.execute_batch(sql)?;
    }
    Ok(db)
}

#[test]
fn failed_upgrade_from_v7_rolls_back_both_steps_and_can_be_retried() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    let mut db = open_v7(&path)?;
    let tx = db.transaction()?;
    catalog::write(&tx, None, &specimen("F-1"), false, None)?;
    tx.commit()?;
    // Der verwaiste Fotoverweis löst erst nach dem Tabellenumbau einen Fehler aus.
    db.execute_batch(
        "PRAGMA foreign_keys=OFF;
         INSERT INTO photo(specimen_id,path) VALUES(1,'phacops.jpg'),(99,'missing.jpg');
         INSERT INTO specimen_label(specimen_id,width,height) VALUES(1,40,30);",
    )?;
    drop(db);

    let err = catalog::open(&path).unwrap_err();
    assert!(err.to_string().contains("ungültige Verweise"));
    let db = Connection::open(&path)?;
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        7
    );
    assert!(!db.prepare(
        "SELECT 1 FROM sqlite_schema WHERE name IN ('custom_field','custom_value','custom_search','next_specimen')",
    )?.exists([])?);
    assert_eq!(
        db.query_row("SELECT code FROM active_specimen", [], |r| r
            .get::<_, String>(0))?,
        "F-1"
    );
    assert_eq!(db.execute("DELETE FROM photo WHERE specimen_id=99", [])?, 1);
    drop(db);

    let db = catalog::open(&path)?;
    assert!(!db.prepare("PRAGMA foreign_key_check")?.exists([])?);
    let first = catalog::detail(&db, 1)?;
    assert_eq!(first["fields"]["provenance"], "Sammlung A");
    assert_eq!(first["label"]["size"], json!({"width":40.0,"height":30.0}));
    assert_eq!(first["photos"].as_array().unwrap().len(), 1);
    Ok(())
}

#[test]
fn v7_imported_specimens_and_old_and_new_backups_keep_their_ids_and_data() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    let old = dir.path().join("v7.sqlite");
    let backup = dir.path().join("v9.sqlite");
    let mut db = open_v7(&path)?;
    let tx = db.transaction()?;
    let original = json!({"Nummer":"F-3", "Besonderheiten":"Eingerollt"});
    let first = catalog::write(
        &tx,
        None,
        &specimen("F-3"),
        true,
        Some(original.to_string()),
    )?;
    let other = catalog::write(&tx, None, &specimen("F-3"), false, None)?;
    tx.execute(
        "UPDATE specimen SET photo_targets=? WHERE id=?",
        rusqlite::params![json!(["F-3a.jpg", "F-3b.jpg"]).to_string(), first],
    )?;
    tx.commit()?;
    files::backup(&db, &old)?;
    drop(db);

    let mut store = Store::new(dir.path().into())?;
    assert_eq!(store.execute(Request::Meta)?["customFields"], json!([]));
    examples(&mut store)?;
    let input = json!({"1":"12,50","2":"A-003","3":"Klar\nmit Zonen","4":"2024-02-29"});
    let values = json!({"1":"12.5","2":"A-003","3":"Klar\nmit Zonen","4":"2024-02-29"});
    run(&mut store, save(Some(first), "F-3", input))?;
    run(&mut store, json!({"action":"setCustomColumns","ids":[1,4]}))?;
    assert!(run(&mut store, json!({"action":"setCustomColumns","ids":[77]})).is_err());
    assert_eq!(run(&mut store, field(Some(1), "Größe", "number", "mm"))?, 1);
    let meta = store.execute(Request::Meta)?["customFields"].clone();
    assert_eq!(
        meta[0],
        json!({"id":1,"name":"Größe","kind":"number","unit":"mm","count":1,"visible":true})
    );
    assert_eq!(meta[1]["visible"], false);
    assert_eq!(meta[3]["visible"], true);
    // Die Nummer ist nicht eindeutig und kann sich ändern.
    run(&mut store, save(Some(first), "F-3a", json!({})))?;
    let rows = store.execute(Request::Rows {
        ids: vec![other, first],
    })?;
    assert_eq!(rows[0]["customValues"], json!({}));
    assert_eq!(rows[1]["customValues"], values);
    let before = store.execute(Request::Detail { id: first })?;
    assert_eq!(before["customValues"], values);
    assert_eq!(before["fields"], json!(specimen("F-3a")));
    assert_eq!(before["original"], original);
    assert_eq!(before["reference"], true);
    assert_eq!(before["photoTargets"], json!(["F-3a.jpg", "F-3b.jpg"]));
    let labels = store.execute(Request::LabelRows { ids: vec![first] })?;
    assert!(labels[0].get("customValues").is_none());
    let library = json!({"version":1,"favorite":"saved:Maße","templates":[{
        "name":"Maße","design":{"items":[{"field":"text","text":"",
            "custom":{"ids":[1],"separator":" × ","showName":true,"showUnit":true}}]}
    }]});
    store.execute(Request::StoreLabelLibrary {
        document: library.clone(),
        migrate: false,
    })?;
    drop(store);

    let mut db = catalog::open(&path)?;
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        9
    );
    files::backup(&db, &backup)?;
    files::restore(&mut db, &old, dir.path())?;
    assert!(trilobitarium::label_data::library(&db)?.is_null());
    assert_eq!(catalog::meta(&db)?["customFields"], json!([]));
    assert_eq!(catalog::detail(&db, first)?["original"], original);
    assert_eq!(catalog::detail(&db, first)?["customValues"], json!({}));
    files::restore(&mut db, &backup, dir.path())?;
    assert_eq!(trilobitarium::label_data::library(&db)?, library);
    assert_eq!(catalog::meta(&db)?["customFields"], meta);
    assert_eq!(catalog::detail(&db, first)?, before);
    assert_eq!(
        catalog::find(
            &db,
            catalog::Filter {
                q: "Zonen".into(),
                ..Default::default()
            }
        )?,
        [first]
    );

    // Auch ein fast passendes Schema mit gleichnamigem, abweichendem Index bleibt ungültig.
    Connection::open(&backup)?.execute_batch(
        "DROP INDEX custom_value_by_field; CREATE INDEX custom_value_by_field ON custom_value(value);"
    )?;
    assert!(files::restore(&mut db, &backup, dir.path()).is_err());
    assert_eq!(catalog::detail(&db, first)?, before);
    Ok(())
}

#[test]
fn local_labels_only_receive_requested_values_for_active_specimens() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    examples(&mut store)?;
    run(
        &mut store,
        save(None, "A", json!({"1":"0","2":"Privat","4":"2024-02-29"})),
    )?;
    run(&mut store, save(None, "B", json!({"1":"12,5","3":"Notiz"})))?;
    run(&mut store, save(None, "C", json!({"1":"88"})))?;
    store.execute(Request::MoveToTrash { id: 3 })?;
    let ids = json!([2, 3, 99, 1, 2]);
    let local = |fields: Value| json!({"action":"labelRowsWithFields","ids":ids,"fieldIds":fields});
    let standard = run(
        &mut store,
        json!({"action":"labelRows","ids":ids,"fieldIds":[2]}),
    )?;
    assert_eq!(standard, run(&mut store, local(json!([])))?);
    assert!(!standard.to_string().contains("customValues"));
    let mut rows = run(&mut store, local(json!([4, 1, 1, 99])))?;
    assert_eq!(rows.as_array().unwrap().len(), 3);
    assert_eq!(rows[0]["species"], "Phacops rana");
    assert_eq!(rows[0]["fossilLength"], "22 mm");
    assert_eq!(rows[0]["matrixSize"], "55 × 42 mm");
    assert_eq!(rows[0]["customValues"], json!({"1":"12.5"}));
    assert_eq!(rows[1]["customValues"], json!({"1":"0","4":"2024-02-29"}));
    assert_eq!(rows[2], rows[0]);
    for row in rows.as_array_mut().unwrap() {
        row.as_object_mut().unwrap().remove("customValues");
    }
    assert_eq!(rows, standard);
    assert!(!rows.to_string().contains("Börse München"));
    run(&mut store, field(Some(1), "Länge außen", "number", "mm"))?;
    assert_eq!(
        run(&mut store, local(json!([1])))?[1]["customValues"],
        json!({"1":"0"})
    );
    run(
        &mut store,
        json!({"action":"deleteCustomField","id":1,"count":3}),
    )?;
    assert_eq!(run(&mut store, field(None, "Länge", "number", "mm"))?, 5);
    run(&mut store, save(Some(1), "A", json!({"5":"25"})))?;
    assert_eq!(
        run(&mut store, local(json!([1])))?[1]["customValues"],
        json!({})
    );
    Ok(())
}

#[test]
fn invalid_values_roll_back_the_whole_specimen_while_zero_and_partial_edits_survive() -> Result<()>
{
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    examples(&mut store)?;
    for invalid in [
        field(None, " ", "text", ""),
        field(None, " LÄNGE ", "date", ""),
        field(None, "Lager", "text", "g"),
        field(None, "Datum", "date", "mm"),
        field(None, "X", "unknown", ""),
        field(Some(99), "Y", "text", ""),
    ] {
        assert!(run(&mut store, invalid).is_err());
    }
    run(
        &mut store,
        save(None, "A", json!({"1":" -0,00 ","2":"007","4":"2000-02-29"})),
    )?;
    let initial = store.execute(Request::Detail { id: 1 })?;
    assert_eq!(
        initial["customValues"],
        json!({"1":"0","2":"007","4":"2000-02-29"})
    );
    for bad in [
        "12,5 mm",
        "1.200,50",
        "1e2",
        "NaN",
        "1,",
        ".",
        "1234567890123456",
        "0.0000000000000001",
    ] {
        assert!(
            run(&mut store, save(None, "B", json!({"1":bad}))).is_err(),
            "{bad}"
        );
    }
    for bad in [
        "1900-02-29",
        "2024-04-31",
        "2024-00-15",
        "0000-01-01",
        "2024-1-2",
        "05.04.2024",
    ] {
        let mut edit = save(Some(1), "A2", json!({"1":"1","4":bad}));
        edit["label"] = json!({"size":{"width":40,"height":30},"enqueue":true});
        assert!(run(&mut store, edit).is_err(), "{bad}");
    }
    for bad in [
        json!({"2":"A\nB"}),
        json!({"2":"A\u{1d}B"}),
        json!({"3":"A\u{1e}B"}),
        json!({"3":"X".repeat(32_768)}),
        json!({"88":"unbekannt"}),
    ] {
        assert!(run(&mut store, save(Some(1), "A2", bad)).is_err());
    }
    assert_eq!(store.execute(Request::LabelQueue)?, json!([]));
    assert_eq!(store.execute(Request::Meta)?["count"], 1);
    assert_eq!(store.execute(Request::Detail { id: 1 })?, initial);
    run(
        &mut store,
        save(Some(1), "A", json!({"1":"-,500", "4":"  "})),
    )?;
    assert_eq!(
        store.execute(Request::Detail { id: 1 })?["customValues"],
        json!({"1":"-0.5","2":"007"})
    );
    run(&mut store, save(Some(1), "A", json!({"1":""})))?;
    assert_eq!(store.execute(Request::Meta)?["customFields"][0]["count"], 0);
    run(&mut store, field(Some(1), "Maße", "text", ""))?;
    Ok(())
}

#[test]
fn custom_search_respects_provenance_and_photo_link_boundaries() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    examples(&mut store)?;
    let mut request = save(None, "TR-1", json!({"2":"Schublade Z9"}));
    request["fields"]["photoLink"] = json!("Privatfoto.jpg");
    request["fields"]["provenance"] = json!("Nachlass Grün");
    run(&mut store, request)?;
    let db = catalog::open_read_only(&dir.path().join("Trilobitarium.sqlite"))?;
    for acquisition in [false, true] {
        for custom in [false, true] {
            let matches = |q: &str| {
                catalog::find(
                    &db,
                    catalog::Filter {
                        q: q.into(),
                        sort: "rank".into(),
                        hide_acquisition: !acquisition,
                        hide_photo_links: true,
                        hide_custom: !custom,
                        ..Default::default()
                    },
                )
                .map(|ids| ids == [1])
            };
            assert!(matches("Phacops")?);
            assert_eq!(matches("Phacops Schublade")?, custom);
            assert_eq!(matches("Phacops Nachlass")?, acquisition);
            assert_eq!(matches("Nachlass Z9")?, custom && acquisition);
            assert!(!matches("Privatfoto")?);
            assert!(!matches("Privatfoto Schublade")?);
        }
    }
    Ok(())
}

#[test]
fn populated_fields_require_confirmation_even_for_trashed_specimens() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    examples(&mut store)?;
    run(&mut store, save(None, "A", json!({"1":"31,2","2":"Depot"})))?;
    store.execute(Request::MoveToTrash { id: 1 })?;
    assert_eq!(store.execute(Request::Meta)?["customFields"][0]["count"], 1);
    assert!(run(&mut store, field(Some(1), "Maße", "text", "")).is_err());
    let mut unit = field(Some(1), "Länge", "number", "cm");
    assert!(run(&mut store, unit.clone()).is_err());
    unit["confirmUnit"] = json!(true);
    run(&mut store, unit)?;
    let delete = |count| json!({"action":"deleteCustomField","id":1,"count":count});
    assert!(run(&mut store, delete(0)).is_err());
    store.execute(Request::Recover { id: 1 })?;
    assert_eq!(
        store.execute(Request::Detail { id: 1 })?["customValues"]["1"],
        "31.2"
    );
    store.execute(Request::MoveToTrash { id: 1 })?;
    run(&mut store, delete(1))?;
    store.execute(Request::Recover { id: 1 })?;
    assert_eq!(
        store.execute(Request::Detail { id: 1 })?["customValues"],
        json!({"2":"Depot"})
    );
    run(
        &mut store,
        json!({"action":"deleteCustomField","id":4,"count":0}),
    )?;
    assert_eq!(run(&mut store, field(None, "Länge", "number", "mm"))?, 5);
    store.execute(Request::MoveToTrash { id: 1 })?;
    drop(store);

    let db = catalog::open(&dir.path().join("Trilobitarium.sqlite"))?;
    db.execute("UPDATE trash SET expires_at=unixepoch()", [])?;
    assert_eq!(trash::purge_expired(&db)?, 1);
    assert!(!db.prepare("SELECT 1 FROM custom_value")?.exists([])?);
    assert!(!db.prepare("SELECT 1 FROM custom_search")?.exists([])?);
    Ok(())
}

#[test]
fn xlsx_includes_even_hidden_fields_with_typed_values_literal_text_and_unique_headings(
) -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    examples(&mut store)?;
    run(&mut store, field(None, "Formation", "text", ""))?;
    run(&mut store, field(None, "Länge (mm)", "text", ""))?;
    run(
        &mut store,
        save(
            None,
            "A",
            json!({"1":"12,5","2":"0007","3":"=1+2\nKlar","4":"2024-02-29","5":"Zweitname"}),
        ),
    )?;
    run(
        &mut store,
        save(None, "B", json!({"1":"0","4":"1860-01-01"})),
    )?;
    drop(store);
    let db = catalog::open(&dir.path().join("Trilobitarium.sqlite"))?;
    for (name, lang, prefix) in [
        ("Fossilien", Language::De, "Eigenes Feld"),
        ("Fossils", Language::En, "Custom field"),
    ] {
        let path = dir.path().join(format!("{name}.xlsx"));
        files::export_in(&db, &path, &[2, 1], lang)?;
        let mut book: Xlsx<_> = open_workbook(path)?;
        let rows = book.worksheet_range(name)?;
        assert_eq!(rows.get_size(), (3, 30));
        assert_eq!(rows[(0, 24)], "Länge (mm)");
        assert_eq!(rows[(0, 28)], format!("{prefix} – Formation").as_str());
        assert_eq!(rows[(0, 29)], format!("{prefix} – Länge (mm)").as_str());
        assert_eq!(rows[(1, 24)], 0.0);
        assert_eq!(rows[(1, 25)], Data::Empty);
        assert_eq!(rows[(1, 27)], "1860-01-01");
        assert_eq!(rows[(2, 24)], 12.5);
        assert_eq!(rows[(2, 25)], "0007");
        assert_eq!(rows[(2, 26)], "=1+2\nKlar");
        assert!(
            matches!(rows[(2, 27)],Data::DateTime(d) if d.to_ymd_hms_milli()==(2024,2,29,0,0,0,0))
        );
        assert_eq!(rows[(2, 28)], "Zweitname");
        assert!(book.worksheet_formula(name)?.is_empty());
    }
    Ok(())
}

#[test]
fn migrating_v8_preserves_related_data_and_reserves_expiring_ids() -> Result<()> {
    let dir = tempdir()?;
    let old = dir.path().join("v8.sqlite");
    let mut db = open_v7(&old)?;
    db.execute_batch(include_str!("../src/custom_fields.sql"))?;
    let tx = db.transaction()?;
    for code in ["F-1", "F-2", "F-3"] {
        catalog::write(&tx, None, &specimen(code), false, None)?;
    }
    tx.execute_batch(
        "INSERT INTO photo(specimen_id,path) VALUES(1,'phacops.jpg');
         INSERT INTO specimen_label(specimen_id,width,height) VALUES(1,40,30);
         INSERT INTO label_queue VALUES(1,1);
         INSERT INTO custom_field(name,kind) VALUES('Fach','text');
         INSERT INTO custom_value VALUES(1,1,'A5'),(2,1,'B5'),(3,1,'C5');
         INSERT INTO trash VALUES(2,unixepoch(),unixepoch()+3600),(3,1,2);",
    )?;
    tx.commit()?;
    drop(db);

    let mut db = catalog::open(&dir.path().join("Trilobitarium.sqlite"))?;
    files::restore(&mut db, &old, dir.path())?;
    assert_eq!(
        db.query_row("PRAGMA foreign_keys", [], |r| r.get::<_, i64>(0))?,
        1
    );
    assert!(!db.prepare("PRAGMA foreign_key_check")?.exists([])?);
    let first = catalog::detail(&db, 1)?;
    assert_eq!(first["customValues"], json!({"1":"A5"}));
    assert_eq!(first["fields"]["provenance"], "Sammlung A");
    assert_eq!(first["label"]["size"], json!({"width":40.0,"height":30.0}));
    assert_eq!(first["photos"].as_array().unwrap().len(), 1);
    assert_eq!(trilobitarium::label_data::queue(&db)?[0]["id"], 1);
    assert_eq!(trash::list(&db)?.len(), 1);
    trash::recover(&db, 2)?;
    assert_eq!(catalog::detail(&db, 2)?["customValues"], json!({"1":"B5"}));
    let next = catalog::save(&mut db, None, specimen("F-4"), false, &[])?;
    assert_eq!(next, 4);
    assert_eq!(catalog::detail(&db, next)?["customValues"], json!({}));
    Ok(())
}
