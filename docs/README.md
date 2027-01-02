# Trilobitarium auf GitHub Pages

Die Projektseite gibt es auf [Deutsch](https://raffaelschaefer.github.io/Trilobitarium/) und [Englisch](https://raffaelschaefer.github.io/Trilobitarium/en/). GitHub Pages veröffentlicht den Ordner `/docs` von `main` direkt. Beide Seiten nutzen [site.css](site.css) und [site.js](site.js) und folgen dem Aufbau von [Crystal Journey](https://raffaelschaefer.github.io/mineralDB/).

## Bildnachweise

Alle sechs Trilobitenfotos stammen aus der Sammlung von Klaus Schäfer. © Klaus Schäfer. Die Veröffentlichung auf dieser Webseite und in den App-Screenshots erfolgt mit seiner Genehmigung. Über die Bildnummer gelangst du zum Originaleintrag im Mineralienatlas.

All six trilobite photographs are © Klaus Schäfer, collection of Klaus Schäfer. They appear on this website and in the app screenshots with his permission. Each image number links to the original Mineralienatlas entry.

| Foto | Fundort | Maß laut Bildbeschreibung | Bildnummer |
|---|---|---|---|
| [*Eldredgeops rana*](assets/fossils/1586100477.webp) | Penn Dixie Fossil Park, Hamburg, New York, USA | Länge 18 mm | [1586100477](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1586100477) |
| [*Asaphus (Neoasaphus) kowalewskii*](assets/fossils/1586510252.webp) | Steinbruch Lomokha, Region Sankt Petersburg, Russland | ca. 90 mm mit Augenstielen | [1586510252](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1586510252) |
| [*Sao hirsuta*](assets/fossils/1762274303.webp) | Plazy, Skryje, Tschechien | ca. 15 × 7 mm | [1762274303](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1762274303) |
| [*Conocoryphe sulzeri*](assets/fossils/1586511286.webp) | Jince, Tschechien | ca. 38 mm | [1586511286](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1586511286) |
| [*Geesops schlotheimi*](assets/fossils/1586362864.webp) | Gees bei Gerolstein, Deutschland | Detail des Auges, Bildhöhe ca. 8 mm | [1586362864](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1586362864) |
| [*Morocops torkozensis*](assets/fossils/1586443382.webp) | Tadachat bei Assa, Marokko | Durchmesser ca. 31 mm | [1586443382](https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=1586443382) |

Die [deutschen](screenshots/de/) und [englischen](screenshots/en/) Screenshots zeigen Trilobitarium mit Beispieldaten. Die Ansicht für mehrdeutige Namen stammt aus 1.3.0. In der App-Tour stammen Sammlung, Fossilansicht und Etiketteneditor aus 1.2.0, die übrigen Ansichten aus 1.1.0. Die eigenen Felder in den FAQ zeigen ebenfalls 1.2.0. Die Installationspakete enthalten weder die Beispielsammlung noch die Fotos.

TR-0042 zeigt, wie die App den früheren Namen *Phacops rana* dem heutigen Eintrag *Eldredgeops rana* zuordnet. Bei TR-0053 (*Ptychagnostus acidusus*) zeigt die App drei mögliche Zuordnungen und ihre gemeinsame Familie. In der Namenssuche auf der Webseite lassen sich die Fundzeiträume der drei Treffer einzeln aufrufen. Bei *Phacops rana?* zeigt die Suche die Gattung *Phacops*.

## Tabellenimport, Fotoetiketten und Webgalerie in 1.4.0

Die Beispiele [Trilobiten.csv](assets/Trilobiten.csv) und [Trilobites.csv](assets/Trilobites.csv) enthalten dieselben vier Fossilien mit erfundenen Sammlungsnummern TR-0042 bis TR-0045. Die CSV-Dateien verwenden UTF-8 und Semikolon. Die Spalten für Ort und Land werden beim Import zum Fundort verbunden. Die Fotos sind separat zugeordnet, in der Reihenfolge der ersten vier Bildnachweise oben.

Die [deutsche](gallery.html) und die [englische Beispielgalerie](en/gallery.html) enthalten die Fotos und den Bildnachweis jeweils in einer HTML-Datei. Beide lassen sich nach dem Herunterladen offline öffnen. Die Ansichten `welcome`, `import-file`, `import-mapping`, `import-review`, `selection`, `export-fields`, `export-review`, `label-photo` und `label-sheet` zeigen die neuen Funktionen mit diesen Beispielen. Die Aufnahmen stammen aus der App-Oberfläche mit einer isolierten Testsammlung und simulierten Systemdialogen. Das Update-Angebot in `update` ist mit den Versionshinweisen zu 1.4.0 simuliert. Die WebP-Dateien sind 2560 × 1600 Pixel groß.

Die drei Importschritte, die Fotoetiketten und die HTML-Anleitung haben jeweils eine eigene Bildfolge. Nach Änderungen an `site.js` oder `site.css` die Versionsparameter in beiden Sprachfassungen anheben. Beim Sprachwechsel sollen der ausgewählte Importschritt und die geöffnete Anleitung erhalten bleiben.

## Datenquellen

Die [Höhenlinien](assets/penn-dixie.svg) zeigen die Umgebung des Penn Dixie Fossil Park. Der Mittelpunkt der Markierung entspricht den [Koordinaten im Exkursionsführer der New York State Geological Association](https://www.nysga-online.org/wp-content/uploads/2021/09/NYSGA-2021-Guidebook.pdf#page=42). Die [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) stammen aus der [Kachel N42W079](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N42/N42W079.hgt.gz) mit einer Bogensekunde Auflösung, abgerufen am 26.12.2026. Der Ausschnitt wurde geglättet, um 135° gedreht, mit D3 in Ein-Meter-Schritten konturiert, eingefärbt und an das Seitenformat angepasst.

[Terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) — United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.

Die Kartenansicht nutzt [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) und Daten von [© OpenStreetMap-Mitwirkenden](https://www.openstreetmap.org/copyright). Die Schrift [Manrope](assets/manrope-license.txt) steht unter der SIL Open Font License 1.1.

Die [Namenssuche](assets/taxa.json) nutzt 11.544 Einträge mit Fundzeitraum aus dem [Datenstand der App](../app/src/fossils/pbdb.json.gz) vom 26.12.2026. Die Daten stammen aus der [Paleobiology Database](https://paleobiodb.org/data1.2/taxa/list_doc.html) und stehen unter [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Die Zeitgrenzen und Farben entsprechen der [Zeitskala der App](../app/src/fossils/geologicScale.ts). Die Suche läuft im Browser. Erst der Link zur PBDB öffnet den Datensatz anhand seiner öffentlichen Nummer.

## Pflege der Seite

Die sieben App-Ansichten lassen sich unter dem Screenshot und auf dem Desktop auch über die abgebildete Navigation wechseln. Beim Ersetzen der Screenshots die Klickflächen in `.shortcuts` und `.hotspot` prüfen.

Die Etikettenvorschau und die beiden A4-Musterbögen ([Deutsch](assets/labels/de/samples.pdf), [Englisch](assets/labels/en/samples.pdf)) stammen aus der Druckausgabe der App. Sie zeigen fünf Vorlagen in je drei Größen. Drucke bei 100 % und prüfe das Maß an der Kontrolllinie. Die Vorlagen [Maße und Gewicht](assets/labels/de/measurements.json), [Size and weight](assets/labels/en/measurements.json) und [Kabinett · Bernstein](Kabinett-Bernstein.json) lassen sich als JSON importieren. Verknüpfe eigene Felder nach dem Import im Etiketteneditor mit den Feldern deiner Sammlung.

Beim Laden fragt die Seite das neueste stabile GitHub-Release ab. Sobald EXE, DMG und AppImage vorliegen, aktualisiert sie die Links, Größen, Versionsnummer und Linux-Befehle gemeinsam. Der ZIP-Link erscheint bei vorhandenem Komplettpaket. Für den Betrieb ohne JavaScript oder bei einem API-Limit die entsprechenden Angaben in [index.html](index.html) und [en/index.html](en/index.html) bei einem Release mit aktualisieren.

Nach einer Aktualisierung der App-Daten im Projektverzeichnis ausführen und die Zeitskala sowie die Beispiele auf beiden Seiten prüfen.

```sh
node - <<'JS'
const fs = require("node:fs");
const { records } = JSON.parse(require("node:zlib").gunzipSync(fs.readFileSync("app/src/fossils/pbdb.json.gz")));
const rows = records.filter(r => r.range).map(({ id, name, range, aliases = [] }) => [id, name, ...range, ...aliases]);
rows.sort((a, b) => a[1].localeCompare(b[1], "en"));
fs.writeFileSync("docs/assets/taxa.json", JSON.stringify(rows));
console.log(rows.length);
JS
```
