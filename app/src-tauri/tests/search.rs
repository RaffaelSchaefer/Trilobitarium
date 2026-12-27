use anyhow::Result;
use rusqlite::Connection;
use serde_json::json;
use std::path::Path;
use trilobitarium::catalog::*;

fn collection() -> Result<Connection> {
    let mut db = open(Path::new(":memory:"))?;
    let tx = db.transaction()?;
    for (code, species, place, kind, family) in [
        ("A-1", "Quecksilber", "", "", ""),
        ("A-2", "Gold", "Harz", "Kauf", "Quarz"),
        ("A-10", "Silber", "Rhein Main, Hessen", "Tausch", "Gold"),
        ("Hst-Ag-5 -1-1", "Silber", "Harz", "Eigenfund", ""),
        ("K-1", "Kupfer", "Main, Rhein", "Kauf", "Rhein"),
        ("K-2", "", "Zermatt, Schweiz", "", "Test \"OR\""),
    ] {
        write(
            &tx,
            None,
            &Fields {
                code: code.into(),
                species: species.into(),
                place: place.into(),
                kind: kind.into(),
                family: family.into(),
                currency: "EUR".into(),
                ..Default::default()
            },
            false,
            None,
        )?;
    }
    tx.execute_batch(
        "INSERT INTO photo(specimen_id, path) VALUES (2,'a.jpg'), (2,'b.jpg'), (4,'c.jpg')",
    )?;
    tx.commit()?;
    Ok(db)
}

fn search(
    db: &Connection,
    required: &[&str],
    include: &[&str],
    exclude: &[&str],
) -> Result<Vec<i64>> {
    let mut rules = Vec::new();
    for (values, exclude) in [(include, false), (exclude, true)] {
        for value in values {
            rules.push(json!({"field": "text", "value": value, "exclude": exclude}));
        }
    }
    find(
        db,
        serde_json::from_value(json!({
            "required": required, "rules": rules, "photos": false, "sort": "rank", "desc": false
        }))?,
    )
}

#[test]
fn required_words_alternatives_and_exclusions() -> Result<()> {
    let db = collection()?;
    let metals = &["Silber", "Gold"];
    assert_eq!(search(&db, metals, &[], &[])?, [3]);
    // Zwei Treffer im selben Datensatz zählen für die Relevanz, die ID bleibt eindeutig.
    assert_eq!(search(&db, &[], metals, &[])?, [3, 2, 4, 1]);
    assert_eq!(search(&db, &["Harz"], metals, &[])?, [2, 4]);
    assert_eq!(search(&db, &["Harz"], metals, &["Quarz"])?, [4]);
    assert_eq!(search(&db, &[], metals, &["Quarz", "Rhein Main"])?, [4, 1]);
    assert_eq!(search(&db, &[], &[], &["Quarz"])?, [1, 3, 4, 5, 6]);
    assert_eq!(search(&db, &[], &[], &["Rhein Main"])?, [1, 2, 4, 5, 6]);
    assert_eq!(search(&db, &[], &[], &["Rhein", "Main"])?, [1, 2, 4, 6]);
    Ok(())
}

#[test]
fn mixed_trigrams_short_terms_and_literals() -> Result<()> {
    let db = collection()?;
    let mixed = &["Ag", "Gold"];
    assert_eq!(search(&db, &[], mixed, &[])?, [4, 2, 3]);
    assert_eq!(search(&db, &["Harz"], mixed, &["Quarz"])?, [4]);
    assert_eq!(search(&db, &[], &[], mixed)?, [1, 5, 6]);
    assert_eq!(search(&db, &[], &[], &["Ag"])?, [1, 2, 3, 5, 6]);
    assert_eq!(search(&db, &["Hst-Ag-5 -1-1"], &[], &[])?, [4]);
    assert_eq!(search(&db, &[], &["Test \"OR\""], &[])?, [6]);
    assert!(search(&db, &[], &["\" OR Gold OR \""], &[])?.is_empty());
    assert!(search(&db, &["Silber Gold"], &[], &[])?.is_empty());
    assert!(search(&db, &[], &["Silber\u{1f}Gold"], &[]).is_err());
    Ok(())
}

#[test]
fn exact_values_missing_fields_and_place_ids() -> Result<()> {
    let db = collection()?;
    let query = |rules| find(&db, serde_json::from_value(json!({"rules": rules}))?);
    let species = json!({"field":"species", "value":"Silber"});
    let gold = json!({"field":"species", "value":"Gold"});
    let germany = json!({"field":"country", "value":"Deutschland"});
    let no_purchase = json!({"field":"kind", "value":"Kauf", "exclude":true});
    assert_eq!(query(json!([species]))?, [3, 4]);
    assert_eq!(query(json!([species, gold, germany, no_purchase]))?, [3, 4]);
    assert_eq!(
        query(json!([germany, {"field":"country","value":"Schweiz"}]))?,
        [2, 3, 4, 6]
    );
    assert_eq!(
        query(json!([{"field":"country","value":"Deutschland","exclude":true}]))?,
        [1, 5, 6]
    );
    assert_eq!(query(json!([{"field":"country","value":""}]))?, [1, 5]);
    assert_eq!(query(json!([{"field":"species","value":""}]))?, [6]);
    assert_eq!(
        query(json!([{"field":"kind","value":"","exclude":true}]))?,
        [2, 3, 4, 5]
    );
    let place_id = detail(&db, 2)?["placeId"].to_string();
    assert_eq!(query(json!([{"field":"place","value":place_id}]))?, [2, 4]);
    assert_eq!(
        query(json!([{"field":"place","value":place_id,"exclude":true}]))?,
        [1, 3, 5, 6]
    );
    assert_eq!(query(json!([{"field":"place","value":""}]))?, [1]);
    Ok(())
}

#[test]
fn last_sign_wins_and_manual_sort_survives() -> Result<()> {
    let db = collection()?;
    let silver = json!({"field":"text", "value":"Silber"});
    let minus = json!({"field":"text", "value":"SILBER", "exclude":true});
    let run = |filter| find(&db, serde_json::from_value(filter)?);
    assert_eq!(run(json!({"rules":[silver, minus]}))?, [2, 5, 6]);
    assert_eq!(
        run(json!({"rules":[minus, silver, silver], "sort":"rank"}))?,
        [3, 4, 1]
    );
    assert_eq!(
        run(json!({"rules":[silver], "sort":"code", "desc":true}))?,
        [4, 3, 1]
    );
    assert_eq!(run(json!({"rules":[silver], "photos":true}))?, [4]);
    assert_eq!(run(json!({"rules":[minus], "photos":true}))?, [2]);
    Ok(())
}

#[test]
fn photo_sort_keeps_all_results_and_only_the_gallery_filters_by_photo() -> Result<()> {
    let db = collection()?;
    // Ein reiner ODS-Verweis ist kein Foto. Nummer und Einfügereihenfolge
    // weichen absichtlich voneinander ab.
    db.execute("UPDATE specimen SET photo_ref=1 WHERE id=1", [])?;
    db.execute("UPDATE specimen SET code='Z', sort_key='z' WHERE id=2", [])?;
    let run = |filter| find(&db, serde_json::from_value(filter)?);
    assert_eq!(run(json!({"photos": true}))?, [4, 2]);
    assert_eq!(run(json!({}))?, [1, 3, 4, 5, 6, 2]);
    assert_eq!(
        run(json!({"sort": "photo", "desc": true, "required": ["Silber"]}))?,
        [4, 1, 3]
    );
    assert_eq!(
        run(json!({"sort": "photo", "rules": [{"field":"kind","value":"Kauf"}]}))?,
        [5, 2]
    );
    assert_eq!(
        run(json!({"sort": "photo", "desc": true}))?,
        [4, 2, 1, 3, 5, 6]
    );
    assert_eq!(run(json!({"sort": "photo"}))?, [1, 3, 5, 6, 4, 2]);
    Ok(())
}

#[test]
fn fossil_fields_support_scoped_filters_and_full_text() -> Result<()> {
    let mut db = open(Path::new(":memory:"))?;
    let f = Fields {
        code: "TR-10".into(),
        species: "Phacops".into(),
        order: "Phacopida".into(),
        suborder: "Phacopina".into(),
        family: "Phacopidae".into(),
        epoch: "Devon".into(),
        age: "390 Mio.".into(),
        group: "Gruppe A".into(),
        formation: "Eifel-Formation".into(),
        bed: "Lage B".into(),
        place: "Deutschland".into(),
        matrix_size: "40 × 50".into(),
        fossil_length: "27 mm".into(),
        notes: "eingerollt".into(),
        provenance: "Sammlung A".into(),
        photo_link: "Feldbild.jpg".into(),
        currency: "EUR".into(),
        ..Default::default()
    };
    let id = save(&mut db, None, f.clone(), false, &[])?;
    save(
        &mut db,
        None,
        Fields {
            code: "TR-11".into(),
            currency: "EUR".into(),
            ..Default::default()
        },
        false,
        &[],
    )?;
    for (field, value) in json!(f).as_object().unwrap() {
        if value.as_str().unwrap_or("").is_empty() || field == "currency" {
            continue;
        }
        let term = value.as_str().unwrap();
        assert_eq!(search(&db, &[term], &[], &[])?, [id], "{field}");
        if matches!(field.as_str(), "place" | "code") {
            continue;
        }
        let filter = serde_json::from_value(json!({"rules":[{"field":field,"value":term}]}))?;
        assert_eq!(find(&db, filter)?, [id], "{field}");
    }
    Ok(())
}

#[test]
fn description_filters_match_only_their_own_column() -> Result<()> {
    let mut db = open(Path::new(":memory:"))?;
    let tx = db.transaction()?;
    for (code, family, notes) in [
        ("A", "Baryt, Hämatit", "kleine Zwillinge"),
        ("B", "Quarz", "Hämatit 10 %"),
        ("C", "Hämatit", "Würfel"),
        ("D", "", ""),
    ] {
        write(
            &tx,
            None,
            &Fields {
                code: code.into(),
                species: "Hämatit".into(),
                family: family.into(),
                notes: notes.into(),
                currency: "EUR".into(),
                ..Default::default()
            },
            false,
            None,
        )?;
    }
    tx.commit()?;
    let run = |filter| find(&db, serde_json::from_value(filter)?);
    let hematite = json!({"field":"family","value":"HÄMATIT"});
    let quartz = json!({"field":"family","value":"quarz"});
    let twins = json!({"field":"notes","value":"zwilling"});
    let no_twins = json!({"field":"notes","value":"Zwilling","exclude":true});
    let missing = json!({"field":"notes","value":""});
    assert_eq!(run(json!({"rules":[hematite]}))?, [1, 3]);
    assert_eq!(run(json!({"rules":[hematite, quartz]}))?, [1, 2, 3]);
    assert_eq!(run(json!({"rules":[hematite, twins]}))?, [1]);
    assert_eq!(run(json!({"rules":[hematite, no_twins]}))?, [3]);
    assert_eq!(run(json!({"rules":[twins, no_twins]}))?, [2, 3, 4]);
    assert_eq!(run(json!({"rules":[missing, twins]}))?, [1, 4]);
    assert_eq!(
        run(json!({"rules":[{"field":"family","value":"","exclude":true}]}))?,
        [1, 2, 3]
    );
    assert_eq!(
        run(json!({"required":["WÜRFEL"],"rules":[hematite],"sort":"rank"}))?,
        [3]
    );
    assert_eq!(run(json!({"rules":[{"field":"notes","value":"%"}]}))?, [2]);
    assert_eq!(
        filter_values(&db, FilterField::Family, "HÄM")?,
        ["Baryt, Hämatit", "Hämatit"]
    );
    assert_eq!(
        filter_values(&db, FilterField::Notes, "ZWILL")?,
        ["kleine Zwillinge"]
    );
    assert_eq!(run(json!({"sort":"family"}))?, [4, 1, 3, 2]);
    assert_eq!(run(json!({"sort":"notes","desc":true}))?, [3, 1, 2, 4]);
    let row = &rows(&db, vec![1])?[0];
    let detail = detail(&db, 1)?;
    for key in ["notes", "family", "year"] {
        assert_eq!(row[key], detail["fields"][key]);
    }
    Ok(())
}

#[test]
fn country_links_include_regions_aliases_and_exact_locations_but_skip_trash() -> Result<()> {
    let mut db = open(Path::new(":memory:"))?;
    let tx = db.transaction()?;
    for (i, name) in [
        "Denver, Colorado",
        "Phoenix, Arizona, United States",
        "Boise, Idaho",
        "Mexiko",
        "Kanton Uri",
        "Vancouver Island",
        "Moschellandsberg, Rheinland -Pfalz",
        "Kütahya, Turkei",
    ]
    .iter()
    .enumerate()
    {
        write(
            &tx,
            None,
            &Fields {
                code: i.to_string(),
                species: "Quarz".into(),
                place: name.to_string(),
                currency: "EUR".into(),
                ..Default::default()
            },
            false,
            None,
        )?;
    }
    tx.execute("UPDATE place SET lat=43.6,lon=-116.2 WHERE id=3", [])?;
    tx.commit()?;
    let by_country = |country: &str| {
        find(
            &db,
            serde_json::from_value(
                json!({"rules":[{"field":"country","value":country,"exclude":false}]}),
            )?,
        )
    };
    assert_eq!(by_country("USA")?, [1, 2, 3]);
    assert_eq!(by_country("Schweiz")?, [5]);
    assert_eq!(by_country("")?, [6]);
    assert_eq!(by_country("Deutschland")?, [7]);
    assert_eq!(by_country("Türkei")?, [8]);
    assert_eq!(detail(&db, 2)?["country"], "USA");
    assert_eq!(rows(&db, vec![3])?[0]["country"], "USA");
    trilobitarium::trash::move_to_trash(&db, 2)?;
    assert_eq!(by_country("USA")?, [1, 3]);
    let count: u64 = meta(&db)?["places"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|p| p["country"] == "USA")
        .map(|p| p["count"].as_u64().unwrap())
        .sum();
    assert_eq!(count, 2);
    Ok(())
}

#[test]
fn custom_values_match_across_indexes_and_filters_keep_distinct_types() -> Result<()> {
    use trilobitarium::Store;
    let folder = tempfile::tempdir()?;
    let mut store = Store::new(folder.path().into())?;
    for (name, kind, unit) in [
        ("Beschreibung", "multiline", ""),
        ("Gewicht", "number", "g"),
        ("Erwerbsdatum", "date", ""),
        ("Fach", "text", ""),
    ] {
        store.execute(serde_json::from_value(json!({
            "action":"saveCustomField", "name":name, "kind":kind, "unit":unit
        }))?)?;
    }
    for (code, values) in [
        (
            "A",
            json!({"1":"Blau\nÄtzfiguren","2":"12,50","3":"2024-02-29","4":"Q1"}),
        ),
        ("B", json!({"1":"Freigelegtes Pygidium","2":"0","4":"Blau"})),
        ("C", json!({"2":"2","3":"2023-05-01"})),
        ("D", json!({})),
    ] {
        let fields = Fields {
            code: code.into(),
            species: "Phacops".into(),
            currency: "EUR".into(),
            ..Default::default()
        };
        store.execute(serde_json::from_value(json!({
            "action":"save", "fields":fields,"customValues":values, "confirmed":false,"paths":[]
        }))?)?;
    }
    let db = open(&folder.path().join("Trilobitarium.sqlite"))?;
    let run = |filter| find(&db, serde_json::from_value(filter)?);
    let query = |rules| run(json!({"rules":rules}));
    let filter = |id, value: &str| json!({"field":format!("custom:{id}"),"value":value});
    let blue = filter(1, "blau");
    let missing = filter(2, "");
    for phrase in [
        "ÄTZFIGUR",
        "q1",
        "12,5 g",
        "12.5",
        "2024-02-29",
        "29.02.2024",
        "02/29/2024",
    ] {
        assert_eq!(
            search(&db, &["Phacops", phrase], &[], &[])?,
            [1],
            "{phrase}"
        );
    }
    assert_eq!(
        search(&db, &["Phacops"], &["Q1", "Freigelegt"], &["tzf"])?,
        [2]
    );
    assert_eq!(search(&db, &[], &[], &["Q1", "Freigelegt"])?, [3, 4]);
    assert!(search(&db, &["Blau Q1"], &[], &[])?.is_empty());
    assert_eq!(query(json!([blue]))?, [1]);
    assert_eq!(query(json!([blue, filter(1, "PYGIDIUM")]))?, [1, 2]);
    assert_eq!(query(json!([blue, filter(2, "12,50")]))?, [1]);
    assert_eq!(query(json!([filter(2, "2")]))?, [3]);
    assert_eq!(query(json!([filter(2, "0"), missing]))?, [2, 4]);
    assert_eq!(query(json!([filter(3, "2024-02-29")]))?, [1]);
    assert_eq!(
        query(json!([{"field":"custom:2","value":"","exclude":true}]))?,
        [1, 2, 3]
    );
    assert_eq!(
        query(json!([{"field":"custom:4","value":"blau","exclude":true}]))?,
        [1, 3, 4]
    );
    assert_eq!(run(json!({"sort":"custom:2"}))?, [2, 3, 1, 4]);
    assert_eq!(run(json!({"sort":"custom:2","desc":true}))?, [1, 3, 2, 4]);
    assert_eq!(
        run(json!({"required":["Phacops"],"sort":"custom:3"}))?,
        [3, 1, 2, 4]
    );
    assert_eq!(filter_values(&db, FilterField::Custom(2), "12,")?, ["12.5"]);
    assert!(run(json!({"rules":[{"field":"custom:1 OR 1","value":"x"}]})).is_err());

    let update = |id, name, unit| json!({"action":"saveCustomField","name":name,"id":id,"kind":"number","unit":unit,"confirmUnit":true});
    store.execute(serde_json::from_value(update(2, "Masse", "g"))?)?;
    assert_eq!(query(json!([filter(2, "12.5")]))?, [1]);
    store.execute(serde_json::from_value(update(2, "Masse", "mg"))?)?;
    assert!(search(&db, &["12,5 g"], &[], &[])?.is_empty());
    assert_eq!(search(&db, &["12,5 mg"], &[], &[])?, [1]);
    let fields = detail(&db, 1)?["fields"].clone();
    for text in ["Glabellafurchen", ""] {
        store.execute(serde_json::from_value(json!({
            "action":"save","id":1,"fields":fields,"customValues":{"1":text},"confirmed":false,"paths":[]
        }))?)?;
        assert!(search(&db, &["Ätzfiguren"], &[], &[])?.is_empty());
        assert_eq!(
            search(&db, &["Glabellafurchen"], &[], &[])?.is_empty(),
            text.is_empty()
        );
        assert_eq!(
            query(json!([filter(1, "furchen")]))?.is_empty(),
            text.is_empty()
        );
        assert_eq!(
            filter_values(&db, FilterField::Custom(1), "Glabella")?.is_empty(),
            text.is_empty()
        );
    }
    trilobitarium::trash::move_to_trash(&db, 1)?;
    assert!(search(&db, &["Q1"], &[], &[])?.is_empty());
    assert!(filter_values(&db, FilterField::Custom(4), "Q1")?.is_empty());
    trilobitarium::trash::recover(&db, 1)?;
    assert_eq!(search(&db, &["Q1"], &[], &[])?, [1]);
    store.execute(serde_json::from_value(
        json!({"action":"deleteCustomField","id":4,"count":2}),
    )?)?;
    assert!(search(&db, &["Q1"], &[], &[])?.is_empty());
    assert_eq!(search(&db, &["12,5 mg"], &[], &[])?, [1]);
    db.execute("DELETE FROM custom_search", [])?;
    reindex(&db)?;
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        9
    );
    assert_eq!(search(&db, &["Phacops", "12,5 mg"], &[], &[])?, [1]);
    Ok(())
}
