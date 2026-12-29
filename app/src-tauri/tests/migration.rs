use anyhow::Result;
use rusqlite::Connection;
use serde_json::json;
use std::{
    fs,
    path::{Path, PathBuf},
};
use tempfile::tempdir;
use trilobitarium::{catalog, files};

fn check(db: &Connection, expected: i64) -> Result<()> {
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        expected
    );
    assert_eq!(
        db.query_row("PRAGMA application_id", [], |r| r.get::<_, i64>(0))?,
        0x5452494c
    );
    assert_eq!(
        db.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))?,
        "ok"
    );
    assert!(!db.prepare("PRAGMA foreign_key_check")?.exists([])?);
    Ok(())
}

fn copies(folder: &Path, prefix: &str) -> Result<Vec<PathBuf>> {
    let mut paths = vec![];
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        if entry.file_name().to_string_lossy().starts_with(prefix)
            && entry.path().extension().is_some_and(|ext| ext == "sqlite")
        {
            paths.push(entry.path());
        }
    }
    Ok(paths)
}

// Einzelne Schemastände mit Fossil und verknüpften Daten, ohne Öffnen durch die App.
fn collection(path: &Path, version: i64) -> Result<Connection> {
    let mut db = Connection::open(path)?;
    db.execute_batch(include_str!("../src/schema.sql"))?;
    for sql in [
        include_str!("../src/trash.sql"),
        include_str!("../src/photo_settings.sql"),
        include_str!("../src/atlas.sql"),
        include_str!("../src/locations.sql"),
        include_str!("../src/label_data.sql"),
        include_str!("../src/custom_fields.sql"),
        include_str!("../src/specimen_ids.sql"),
    ]
    .into_iter()
    .take((version - 2).max(0) as usize)
    {
        db.execute_batch(sql)?;
    }
    let tx = db.transaction()?;
    catalog::write(
        &tx,
        None,
        &catalog::Fields {
            code: "F-1".into(),
            species: "Phacops rana".into(),
            provenance: "Sammlung A".into(),
            family: "Phacopidae".into(),
            currency: "EUR".into(),
            ..Default::default()
        },
        false,
        None,
    )?;
    tx.commit()?;
    if version == 1 {
        db.execute_batch("UPDATE search SET terms='f-1 phacops rana'; PRAGMA user_version=1")?;
    }
    db.execute(
        "INSERT INTO photo(specimen_id,path) VALUES(1,'bild.jpg')",
        [],
    )?;
    if version >= 7 {
        db.execute("INSERT INTO specimen_label VALUES(1,40,30)", [])?;
    }
    if version >= 8 {
        db.execute_batch(
            "INSERT INTO custom_field(name,kind) VALUES('Fach','text');
             INSERT INTO custom_value VALUES(1,1,'B-42');
             INSERT INTO custom_search(rowid,terms) VALUES(1,'b-42');",
        )?;
    }
    check(&db, version)?;
    Ok(db)
}

#[test]
fn old_collections_get_one_original_backup_and_restore_without_touching_the_source() -> Result<()> {
    for version in 1..=8 {
        let dir = tempdir()?;
        let path = dir.path().join("Trilobitarium.sqlite");
        drop(collection(&path, version)?);
        assert!(catalog::open_read_only(&path).is_err());
        assert!(copies(dir.path(), "Vor-Migration-")?.is_empty());
        let mut db = catalog::open(&path)?;
        check(&db, 9)?;
        let before = catalog::detail(&db, 1)?;
        assert_eq!(before["fields"]["species"], "Phacops rana");
        assert_eq!(before["fields"]["provenance"], "Sammlung A");
        assert_eq!(before["photos"][0]["path"], "bild.jpg");
        if version >= 7 {
            assert_eq!(before["label"]["size"], json!({"width":40.0,"height":30.0}));
        }
        if version >= 8 {
            assert_eq!(before["customValues"]["1"], "B-42");
        }
        let backups = copies(dir.path(), &format!("Vor-Migration-v{version}-"))?;
        assert_eq!(backups.len(), 1);
        let original = fs::read(&backups[0])?;
        db.execute("UPDATE specimen SET species='Anders'", [])?;
        let safety = files::restore(&mut db, &backups[0], dir.path())?;
        check(&db, 9)?;
        assert_eq!(catalog::detail(&db, 1)?, before);
        assert_eq!(
            catalog::detail(&catalog::open_read_only(&safety)?, 1)?["fields"]["species"],
            "Anders"
        );
        assert_eq!(fs::read(&backups[0])?, original);
        check(&Connection::open(&backups[0])?, version)?;
        drop(db);
        check(&catalog::open(&path)?, 9)?;
        assert_eq!(copies(dir.path(), "Vor-Migration-")?, backups);
    }
    Ok(())
}

#[test]
fn migration_and_backup_include_changes_committed_only_to_the_wal() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    let writer = collection(&path, 8)?;
    writer.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA wal_autocheckpoint=0;
         INSERT INTO place(id,name,country,lat,lon) VALUES(3,'Eifel','DE',50.3,7.2);
         UPDATE specimen SET place_id=3 WHERE id=1;
         UPDATE photo SET favorite=1;
         INSERT INTO label_queue VALUES(1,1);",
    )?;
    let db = catalog::open(&path)?;
    let backups = copies(dir.path(), "Vor-Migration-")?;
    let backup = Connection::open(&backups[0])?;
    check(&backup, 8)?;
    check(&db, 9)?;
    for item in [&db, &backup] {
        assert!(item
            .prepare(
                "SELECT 1 FROM specimen s JOIN place p ON s.place_id=p.id
                 JOIN photo f ON f.specimen_id=s.id JOIN label_queue l ON l.specimen_id=s.id
                 JOIN custom_value v ON v.specimen_id=s.id
                 WHERE s.id=1 AND p.name='Eifel' AND p.lat=50.3 AND f.favorite=1 AND v.value='B-42'",
            )?
            .exists([])?);
    }
    Ok(())
}

#[test]
fn foreign_newer_and_incomplete_databases_are_not_promoted() -> Result<()> {
    let dir = tempdir()?;
    for (name, change) in [
        ("foreign", "PRAGMA application_id=42"),
        ("unversioned", "PRAGMA user_version=0"),
        ("newer", "PRAGMA user_version=10"),
        ("incomplete", "DROP INDEX custom_value_by_field"),
        (
            "swapped",
            "ALTER TABLE specimen RENAME COLUMN age TO temp_age;
                     ALTER TABLE specimen RENAME COLUMN epoch TO age;
                     ALTER TABLE specimen RENAME COLUMN temp_age TO epoch",
        ),
    ] {
        let path = dir.path().join(name);
        collection(&path, 8)?.execute_batch(change)?;
        let original = fs::read(&path)?;
        assert!(catalog::open(&path).is_err());
        assert_eq!(fs::read(&path)?, original);
    }
    Ok(())
}

#[test]
fn failure_in_the_last_step_also_rolls_back_the_search_rebuild() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    collection(&path, 1)?.execute_batch(
        "PRAGMA foreign_keys=OFF;
         INSERT INTO photo(specimen_id,path) VALUES(99,'missing.jpg')",
    )?;
    let error = catalog::open(&path).unwrap_err();
    assert!(error.to_string().contains("ungültige Verweise"));
    let db = Connection::open(&path)?;
    assert_eq!(db.execute("DELETE FROM photo WHERE specimen_id=99", [])?, 1);
    check(&db, 1)?;
    assert!(!db.table_exists(None, "trash")?);
    assert!(db
        .prepare("SELECT 1 FROM search WHERE terms='f-1 phacops rana'")?
        .exists([])?);
    assert!(db
        .prepare("SELECT 1 FROM photo WHERE specimen_id=1")?
        .exists([])?);
    drop(db);
    check(&catalog::open(&path)?, 9)?;
    Ok(())
}

#[test]
fn failed_trial_restore_leaves_the_collection_and_grants_untouched() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    let mut db = catalog::open(&path)?;
    let grant = dir.path().join("KI-Zugriff.erlaubt");
    fs::write(&grant, [])?;
    for version in [1, 9] {
        let bad = dir.path().join(format!("v{version}.sqlite"));
        let source = collection(&bad, version)?;
        // SQLite akzeptiert den Text, beim Neuaufbau des Suchindex bzw. Laden
        // der Sammlungsübersicht ist der Artname aber kein gültiges UTF-8.
        source.execute("UPDATE specimen SET species=CAST(x'ff' AS TEXT)", [])?;
        check(&source, version)?;
        assert!(files::restore(&mut db, &bad, dir.path()).is_err());
        check(&source, version)?;
        check(&db, 9)?;
        assert_eq!(catalog::meta(&db)?["count"], 0);
        assert!(grant.is_file());
        assert!(copies(dir.path(), "Vor-")?.is_empty());
    }
    Ok(())
}

#[test]
fn failed_final_restore_keeps_both_copies_and_revokes_grants() -> Result<()> {
    let dir = tempdir()?;
    let path = dir.path().join("Trilobitarium.sqlite");
    drop(collection(&path, 9)?);
    let source = dir.path().join("source.sqlite");
    drop(catalog::open(&source)?);
    let grant = dir.path().join("KI-Zugriff.erlaubt");
    fs::write(&grant, [])?;
    let inbox = dir.path().join("KI-Eingang");
    fs::create_dir(&inbox)?;
    fs::write(inbox.join("test.json"), "{}")?;
    let mut read_only = catalog::open_read_only(&path)?;
    let before = catalog::detail(&read_only, 1)?;
    let error = files::restore(&mut read_only, &source, dir.path()).unwrap_err();
    let safety = copies(dir.path(), "Vor-Wiederherstellung-")?;
    assert_eq!(safety.len(), 1);
    assert!(error.to_string().contains(&*safety[0].to_string_lossy()));
    assert_eq!(catalog::detail(&read_only, 1)?, before);
    assert_eq!(
        catalog::detail(&catalog::open_read_only(&safety[0])?, 1)?,
        before
    );
    assert!(!grant.exists());
    assert!(!inbox.exists());
    assert!(safety[0]
        .with_extension("KI-Eingang")
        .join("test.json")
        .is_file());
    Ok(())
}
