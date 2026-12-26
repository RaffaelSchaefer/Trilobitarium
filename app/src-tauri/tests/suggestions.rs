use anyhow::Result;
use serde_json::{json, Value};
use tempfile::tempdir;
use trilobitarium::{catalog::Fields, Store};

fn add(store: &mut Store, data: Value) -> Result<i64> {
    let mut fields = serde_json::to_value(Fields::default())?;
    fields["currency"] = json!("EUR");
    for (key, value) in data.as_object().unwrap() {
        fields[key] = value.clone();
    }
    let req = serde_json::from_value(json!({
        "action": "save", "fields": fields, "confirmed": false, "paths": []
    }))?;
    Ok(serde_json::from_value(store.execute(req)?)?)
}

fn suggestions(store: &mut Store, field: &str, context: Value, id: Option<i64>) -> Result<Value> {
    let req = serde_json::from_value(json!({
        "action": "suggestions", "field": field, "context": context, "id": id
    }))?;
    let mut rows: Vec<(String, usize, usize)> = serde_json::from_value(store.execute(req)?)?;
    // Die deutsche Sortierung übernimmt die Oberfläche. Hier zählen nur die Bewertungen.
    rows.sort_unstable();
    Ok(serde_json::to_value(rows)?)
}

#[test]
fn no_context_gives_no_frequency_advantage() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    for source in ["Zürich", "Zürich", "Aachen"] {
        add(&mut store, json!({"species": "Quarz", "source": source}))?;
    }
    assert_eq!(
        suggestions(&mut store, "source", json!({}), None)?,
        json!([["Aachen", 0, 0], ["Zürich", 0, 0]])
    );
    Ok(())
}

#[test]
fn only_the_best_matching_specimens_count_for_each_place() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    for (place, year) in [
        ("Clara", "2021"),
        ("Clara", "2021"),
        ("Clara", "2022"),
        ("Lengenbach", "2021"),
        ("Lengenbach", "2024"),
    ] {
        add(
            &mut store,
            json!({"species": "Quarz", "place": place, "year": year}),
        )?;
    }
    assert_eq!(
        suggestions(
            &mut store,
            "place",
            json!({"species": "quarz", "year": "2024"}),
            None
        )?,
        json!([["Clara", 2, 3], ["Lengenbach", 3, 1]])
    );
    Ok(())
}

#[test]
fn code_prefix_matches_only_at_the_start_and_skips_the_edited_specimen() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    let id = add(
        &mut store,
        json!({"species": "Amethyst", "code": "Q-Quarz-1-1-1"}),
    )?;
    add(
        &mut store,
        json!({"species": "Quarz", "code": "Q-Quarz-2-1-2"}),
    )?;
    add(
        &mut store,
        json!({"species": "Achat", "code": "Alt-Q-Quarz-2-1-2"}),
    )?;
    assert_eq!(
        suggestions(
            &mut store,
            "species",
            json!({"codePrefix": "q-quarz-"}),
            Some(id)
        )?,
        json!([["Quarz", 2, 1]])
    );
    Ok(())
}

#[test]
fn family_is_one_value_and_suggestions_use_stratigraphy() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    for (family, formation) in [
        ("Phacopidae, cf.", "Schiefer"),
        ("Phacopidae", "Kalk"),
        ("", "Kalk"),
    ] {
        add(
            &mut store,
            json!({"species":"Phacops", "family":family, "epoch":"Devon", "formation":formation}),
        )?;
    }
    assert_eq!(
        suggestions(
            &mut store,
            "family",
            json!({"species":"Phacops","formation":"Kalk"}),
            None
        )?,
        json!([["Phacopidae", 4, 1], ["Phacopidae, cf.", 2, 1]])
    );
    assert_eq!(
        suggestions(&mut store, "formation", json!({"epoch":"Devon"}), None)?,
        json!([["Kalk", 2, 2], ["Schiefer", 2, 1]])
    );
    Ok(())
}

#[test]
fn missing_place_preserves_matches_in_other_fields() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    add(
        &mut store,
        json!({"species": "Quarz", "source": "Börse", "kind": "Kauf"}),
    )?;
    assert_eq!(
        suggestions(
            &mut store,
            "source",
            json!({"species": "Quarz", "kind": "Kauf", "place": "Clara"}),
            None
        )?,
        json!([["Börse", 3, 1]])
    );
    assert_eq!(
        suggestions(&mut store, "place", json!({}), None)?,
        json!([])
    );
    Ok(())
}

#[test]
fn value_warning_needs_enough_history_and_resists_an_extreme_price() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    for _ in 0..19 {
        add(&mut store, json!({"species":"Fluorit", "cents":4500}))?;
    }
    add(&mut store, json!({"species":"Calcit", "cents":0}))?;
    assert!(store.execute(trilobitarium::Request::Meta)?["valueLimit"].is_null());
    add(&mut store, json!({"species":"Quarz", "cents":2_000_000}))?;
    assert_eq!(
        store.execute(trilobitarium::Request::Meta)?["valueLimit"],
        45_000.0
    );
    Ok(())
}

#[test]
fn duplicate_hint_names_the_other_specimen_only() -> Result<()> {
    let dir = tempdir()?;
    let mut store = Store::new(dir.path().into())?;
    let id = add(&mut store, json!({"code": "Mz-1", "species": "Fluorit"}))?;
    let mut lookup = |exclude| {
        store.execute(trilobitarium::Request::Duplicate {
            code: " mz-1 ".into(),
            id: exclude,
        })
    };
    assert!(lookup(Some(id))?.is_null());
    assert_eq!(lookup(None)?, "Fluorit");
    Ok(())
}
