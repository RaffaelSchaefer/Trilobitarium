<img alt="Orangefarbener Trilobit ohne Hintergrund" src="app/public/trilobitarium.svg" width="92">

# Trilobitarium

Mit Trilobitarium verwaltest du eine Fossiliensammlung auf deinem Computer. Du kannst eine vorhandene ODS-Tabelle einlesen, Fotos zuordnen, Fundorte auf der Karte ansehen und Etiketten für deine Sammlungsdosen drucken. Die Oberfläche gibt es auf Deutsch und Englisch.

[**Projektseite und App-Tour**](https://raffaelschaefer.github.io/Trilobitarium/) · [English website](https://raffaelschaefer.github.io/Trilobitarium/en/) · [Aktuelle Version herunterladen](https://raffaelschaefer.github.io/Trilobitarium/#download) · [Windows-Kurzanleitung](app/Start-Windows.txt) · [Änderungen](CHANGELOG.md)

![Sammlung mit frei wählbaren Spalten und fiktiven Beispieldaten](docs/sammlung.png)

## Installation

Alle Pakete findest du auch direkt im [aktuellen GitHub-Release](https://github.com/RaffaelSchaefer/Trilobitarium/releases/latest). Das Windows-Komplettpaket (ZIP) enthält den Installer, die Kurzanleitung, das Logo und die Vorlage „Kabinett · Bernstein“ mit Druckmuster. Entpacke die ZIP-Datei vor der Installation.

| System | Datei im Downloadbereich |
| --- | --- |
| Windows, 64 Bit (x64) | `…_x64-setup.exe` |
| macOS, Apple Silicon | `…_aarch64.dmg` |
| Linux, 64 Bit (x86-64) | `…_amd64.AppImage`, nach dem Download ausführbar machen |

Windows und macOS können beim ersten Öffnen auf einen unbekannten Herausgeber hinweisen. Der Windows-Installer hat kein Code-Signing-Zertifikat. Die macOS-App ist lokal signiert und nicht von Apple notarisiert. Trilobitarium prüft die Signatur seiner Updates mit einem eigenen Schlüssel.

Trilobitarium basiert auf [Crystal Journey](https://github.com/RaffaelSchaefer/mineralDB). Beide Programme lassen sich nebeneinander installieren. Jedes hat seine eigene Datenbank, eigene Einstellungen und eigene Updates.

## Erste Schritte

1. Wähle **ODS-Tabelle importieren** oder **Erstes Fossil anlegen**. Beim Anlegen genügt die Nummer oder die Art. Ein Rundgang zeigt die wichtigsten Funktionen.
2. Prüfe vor dem Import die Anzahl der Fossilien und die gefundenen Fotos. Falls der Fotoordner umgezogen ist, wähle **Verschobenen Fotoordner verwenden**. Du kannst die Bilder auch später zuordnen.
3. Klicke auf **Sammlung importieren**. Die ODS-Datei bleibt unverändert. Später findest du den Import unter **Einstellungen → Daten & Sicherung**, solange die Sammlung leer ist.
4. Erstelle mit **Jetzt sichern** eine Sicherung und bewahre die Fotos separat auf.

## ODS-Format

Die erste ausgefüllte Zeile des ersten befüllten Tabellenblatts enthält die deutschen Überschriften in dieser Reihenfolge. Die Überschrift in P darf leer bleiben. Die Werte darunter werden als **Provenienz** eingelesen.

| Spalten | Überschriften von links nach rechts |
| --- | --- |
| A–B | Nummer · Fotolink |
| C–F | Ordnung · Unterordnung/Superfamilie · Familie · Art |
| G–K | Epoche · Alter · Gruppe · Formation · Schicht |
| L–N | Fundort · Größe Matrix · Länge Fossil |
| O–P | Besonderheiten · Provenienz |

Eine Zeile entspricht einem Fossil. Nummern, Maße, Altersangaben und Provenienz sind Textfelder. So lassen sich etwa `TR-0042a`, `22 × 35 mm` und `Sammlung A, 1994` erfassen. Der Import entfernt äußere Leerzeichen in den bearbeitbaren Feldern. Die ursprünglichen Zelltexte bleiben gespeichert. Die Spalte **Fotolink** dient der Fotozuordnung und erscheint weder in der Liste noch in der Detailansicht.

## Fotos zuordnen

- Der Import liest die lokalen Hyperlinks aus **Fotolink**. Mehrere Bilder pro Fossil und ein gemeinsames Bild für mehrere Fossilien sind möglich.
- Bei verschobenen Verzeichnissen kannst du den neuen Ordner `Fotodatenbank` oder den gleichnamigen Unterordner deiner Sammlung wählen.
- Bei geänderter Ordnerstruktur wähle unter **Einstellungen → Fotos** den neuen Fotoordner. Die automatische Zuordnung durchsucht auch Unterordner nach JPG, PNG und WebP. Sie prüft zuerst die hinterlegten Dateinamen und den Fotolink, dann die Nummer am Dateianfang. So passt `TR-42 Elrathia.jpg` zur Nummer `TR-42`.
- Bei mehrfach vergebenen Nummern helfen weitere Angaben wie Art, Familie und Fundort. Offene Zuordnungen kannst du als Excel-Liste speichern. Einzelfotos lassen sich direkt am Fossil auswählen.

Die App speichert Verknüpfungen zu deinen Dateien. Bei einem neuen Suchlauf kann sie Verknüpfungen zu inzwischen fehlenden Dateien entfernen. Schließe externe Fotolaufwerke daher vor dem Suchlauf an.

## Mit der Sammlung arbeiten

**Liste und Suche.** Unter **Spalten** wählst du die sichtbaren Felder. Nummer und Art bleiben auch beim seitlichen Scrollen sichtbar. Die Auswahl wird auf dem Gerät gespeichert. Klicke auf einen Spaltentitel zum Sortieren oder kombiniere die Suche mit Filtern, etwa für Epoche und Fundort. **Treffer als Excel** exportiert die gefundenen Fossilien mit allen Feldern, auch den ausgeblendeten. Prüfe vor dem Weitergeben insbesondere Provenienz, Erwerbsdaten, Werte und Fotopfade.

**Fossil ansehen.** In der **Übersicht** findest du die Angaben zum Exemplar und zum Fundort. Über **Felder** kannst du auswählen, welche Angaben zu Systematik, Stratigraphie und Maßen erscheinen. Über **Weitere Aktionen** (•••) erreichst du die Etikettenliste, Erwerb und Wert sowie das Löschen. Bei importierten Stücken öffnet **Weitere Aktionen → Importdaten** die ursprünglichen Zelltexte in einem Dialog.

**Paläobiologie.** Wähle im Stammbaum beispielsweise die Familie, um ihren Fundzeitraum und die überlieferten Merkmale zu sehen. Orange markiert den aktuellen Eintrag. **Alle Ränge** zeigt auch Zwischenstufen ohne eigene Funddaten. Beim Blättern zum nächsten Fossil bleibt der Reiter geöffnet. Der Schalter **Fossildaten anzeigen** in den Einstellungen steuert auch diesen Bereich.

![Interaktive Systematik, geologische Zeitskala und Lebensweise am Beispiel von Phacops rana](docs/palaeobiologie.png)

Die App vergleicht die Namen lokal mit einem [freien Auszug der Paleobiology Database](https://paleobiodb.org/data1.2/taxa/list_doc.html) für Trilobita und Agnostida. Sie erkennt auch frühere Namen. So bleibt *Phacops rana* in der Sammlung erhalten und erscheint in der Systematik unter *Eldredgeops rana*. Wenn nur eine übergeordnete Gruppe zugeordnet werden kann, gelten die Angaben für diese Gruppe. Die Zuordnung ist ein Nachschlagehinweis und ändert deine Bestimmung nicht.

Die [Zeitskala](https://paleobiodb.org/data1.2/intervals/list.json?scale=1&vocab=pbdb&datainfo) zeigt die äußeren Altersgrenzen der dokumentierten Funde in Millionen Jahren vor heute (Ma). Im Farbbalken verläuft die Zeit von links nach rechts. Breitere Abschnitte stehen für längere Zeiträume. Unter **Zeitskala im Detail** stehen die jüngsten Stufen oben. In dieser Tabelle sagt die Zeilenhöhe nichts über die Dauer aus. Das Alter deines einzelnen Fossils steht weiterhin bei den Sammlungsdaten. Der Abgleich funktioniert offline. Erst beim Öffnen der Quelle im Browser wird die öffentliche PBDB-Nummer des ausgewählten Taxons übermittelt.

**Fundstellen.** Du kannst Fundorte auf der Karte setzen, lokale Ortsvorschläge prüfen und passende Verweise auf den Mineralienatlas hinterlegen.

Bei aktivierter Fundstellenkarte zeigt die Übersicht dezente Höhenlinien aus dem [globalen Höhenmodell ETOPO 2022 von NOAA](https://doi.org/10.25921/fd45-gt74). Sie geben das heutige Gelände im Umkreis von etwa 100 km wieder. Die App berechnet die Linien offline um die gespeicherten Koordinaten. Sind keine eingetragen, kann die lokale Fundorterkennung einen Ort in der Umgebung verwenden. Wenn du die Maus über das Feld hältst, siehst du, welcher Ort als Ausgangspunkt dient. Deine Sammlung bleibt dabei unverändert. Bei einem unklaren Treffer oder sehr flachem Gelände entfallen die Linien.

**Etiketten.** Wähle Fossilien aus, passe das Dosenformat an und ordne die gewünschten Felder an. Der Designer kann unter anderem Epoche, Formation und Provenienz aus der Sammlung übernehmen. Für helle Etiketten gibt es den [orangefarbenen Trilobiten mit transparentem Hintergrund](docs/Trilobit.png). Prüfe vor dem Druck die Vorschau und drucke die PDF in Originalgröße.

![Etikettendesigner mit einem fiktiven Beispiel und eingeblendeter Provenienz](docs/etiketten.png)

### Vorlage „Kabinett · Bernstein“

Das [Druckmuster auf A4](docs/Kabinett-Bernstein.pdf) zeigt ein Etikett für eine 40 × 30 mm große Dose. Die Angaben zum Fossil stammen beim Drucken aus deiner Sammlung.

1. Öffne [Kabinett-Bernstein.json](docs/Kabinett-Bernstein.json) und lade über das Downloadsymbol die Originaldatei herunter.
2. Wähle **Etiketten → Designs → Importieren** und öffne die JSON-Datei.
3. Wähle im Druckauftrag **Kabinett · Bernstein**. Die Vorlage druckt die Provenienz mit. Wenn du das Etikett weitergibst, kannst du dieses Feld im Designer ausblenden.

## Daten und Sicherungen

Die SQLite-Sicherung enthält Fossilien, Papierkorb, Fundorte, Fotopfade, Etikettenliste und Designs. **Sichere die Bilddateien separat.** Bei der Wiederherstellung legt die App zuerst eine Sicherung des bisherigen Datenbestands an. Eine Excel-Datei dient dem Austausch und enthält nur die exportierten Tabellenwerte.

| System | Standardpfad der Datenbank |
| --- | --- |
| Windows | `%LOCALAPPDATA%\de.trilobitarium.sammlung\Trilobitarium.sqlite` |
| macOS | `~/Library/Application Support/de.trilobitarium.sammlung/Trilobitarium.sqlite` |
| Linux | `~/.local/share/de.trilobitarium.sammlung/Trilobitarium.sqlite` oder entsprechend unter `$XDG_DATA_HOME` |

Die Sammlung liegt lokal. Für den Kartenhintergrund bezieht die App Kartenkacheln von OpenFreeMap. Die Updatesuche nutzt GitHub. Informationen zu den verwendeten Karten-, Orts-, Fossil- und Schriftdaten stehen in den [Dritthinweisen](app/THIRD-PARTY-NOTICES.txt).

### Optionaler KI-Zugriff

Unter **Einstellungen → Experimente** lässt sich ein MCP-Zugang für externe Assistenten aktivieren. Der Anbieter erhält die abgefragten Daten. **Erwerb und Wert einbeziehen** schaltet auch die Provenienz frei. Der Assistent öffnet die Datenbank lesend. Bei freigegebenen Vorschlägen entscheidest du in Trilobitarium, welche Änderungen übernommen werden. Freigaben und offene Vorschläge liegen außerhalb der Sicherung.

## Entwicklung

Benötigt werden Node.js 24, npm, Rust und die [Systempakete für Tauri 2](https://v2.tauri.app/start/prerequisites/). Die Oberfläche nutzt React, TypeScript, Fluent UI, D3.js und MapLibre. Rust verwaltet den SQLite-Bestand, den Import und den Fotoindex.

```sh
cd app
npm ci
npm run check
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
npm test
```

`npm start` startet die Entwicklungs-App. Sie verwendet denselben Datenordner wie die installierte Version. Die automatisierten Tests arbeiten mit getrennten Testdaten. Die gezeigten Bildschirmfotos enthalten erfundene Sammlungseinträge.

Das Höhenmodell liegt in der App als komprimiertes Raster mit drei Bogenminuten Auflösung vor. Für eine Neuerstellung steht in [pack-terrain.py](app/scripts/pack-terrain.py) der Link zum ursprünglichen 60-Bogensekunden-Raster. Im Ordner `app` erzeugt `uv run --with numpy --with rasterio scripts/pack-terrain.py ETOPO_2022_v1_60s_N90W180_surface.tif src/terrain/elevation.bin.gz` die lokale Datei. Zum Bauen und zur Nutzung ist dieser Schritt nicht erforderlich.

Für die Paläobiologie enthält die App einen Datenstand unter CC0. Mit `node scripts/build-pbdb.mjs` im Ordner `app` lässt sich das lokale Namensverzeichnis aus der PBDB neu erzeugen. Prüfe danach die Fundzeitgrenzen gegen die [Zeitskala](app/src/fossils/geologicScale.ts), aktualisiere das Datum in den Dritthinweisen und führe die Tests aus.

Für einen lokalen Build im Verzeichnis `app` je nach Betriebssystem `npm run tauri build -- --bundles nsis`, `npm run tauri build -- --bundles app` oder `npm run tauri build -- --bundles appimage` ausführen. Die Ausgabe liegt in `src-tauri/target/release/bundle/`.

Der [GitHub-Workflow](.github/workflows/app.yml) prüft Änderungen und baut bei einem zur App-Version passenden Tag wie `v1.1.0` die drei Plattformpakete und das Windows-Komplettpaket. Für signierte Updates benötigt er `TAURI_SIGNING_PRIVATE_KEY` und `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` als Repository-Secrets. Private Schlüssel, Sammlungen und persönliche Fotos gehören nicht ins Repository.

Die [Dokumentation der Webseite](docs/README.md) enthält die Bildnachweise für die mit Genehmigung verwendeten Fotos von Klaus Schäfer sowie Hinweise zur App-Tour und zum Aktualisieren der Downloads.
