-- Vorschläge dürfen nach dem Leeren des Papierkorbs nie ein anderes Fossil treffen.
-- AUTOINCREMENT lässt sich nur beim Anlegen der Tabelle setzen.
DROP VIEW active_specimen;
CREATE TABLE next_specimen (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL COLLATE NOCASE,
    sort_key TEXT NOT NULL,
    photo_link TEXT NOT NULL DEFAULT '',
    photo_targets TEXT NOT NULL DEFAULT '[]',
    taxon_order TEXT NOT NULL DEFAULT '',
    suborder TEXT NOT NULL DEFAULT '',
    species TEXT NOT NULL,
    epoch TEXT NOT NULL DEFAULT '',
    age TEXT NOT NULL DEFAULT '',
    strat_group TEXT NOT NULL DEFAULT '',
    formation TEXT NOT NULL DEFAULT '',
    bed TEXT NOT NULL DEFAULT '',
    matrix_size TEXT NOT NULL DEFAULT '',
    fossil_length TEXT NOT NULL DEFAULT '',
    provenance TEXT NOT NULL DEFAULT '',
    place_id INTEGER REFERENCES place(id),
    notes TEXT NOT NULL,
    family TEXT NOT NULL,
    kind TEXT NOT NULL,
    source TEXT NOT NULL,
    year TEXT NOT NULL,
    price TEXT NOT NULL,
    cents INTEGER,
    currency TEXT NOT NULL CHECK(currency IN ('DM', 'EUR')),
    photo_ref INTEGER NOT NULL,
    original TEXT
);
INSERT INTO next_specimen SELECT * FROM specimen;
DROP TABLE specimen;
ALTER TABLE next_specimen RENAME TO specimen;
CREATE INDEX catalog ON specimen(sort_key);
CREATE INDEX by_code ON specimen(code);
CREATE INDEX by_place ON specimen(place_id);
CREATE VIEW active_specimen AS
    SELECT * FROM specimen WHERE id NOT IN (SELECT specimen_id FROM trash);
PRAGMA user_version=9;
