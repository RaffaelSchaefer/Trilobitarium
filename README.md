<img alt="Orangefarbener Trilobit ohne Hintergrund" src="app/public/trilobitarium.svg" width="92">

# Trilobitarium

Mit Trilobitarium verwaltest du eine Fossiliensammlung auf deinem Computer. Du kannst Tabellen einlesen, Fotos zuordnen, Fundorte auf der Karte ansehen, Etiketten drucken und eine Auswahl als Webgalerie weitergeben. Die Oberfläche gibt es auf Deutsch und Englisch.

[**Projektseite und App-Tour**](https://raffaelschaefer.github.io/Trilobitarium/) · [English website](https://raffaelschaefer.github.io/Trilobitarium/en/) · [Aktuelle Version herunterladen](https://raffaelschaefer.github.io/Trilobitarium/#download) · [Windows-Kurzanleitung](app/Start-Windows.txt) · [Änderungen](CHANGELOG.md)

![Sammlung mit frei wählbaren Spalten und fiktiven Beispieldaten](docs/sammlung.png)

## Installation

**Neu in 1.4.0** – [Tabellen aus Excel, ODS und CSV übernehmen](#erste-schritte), jedes Etikett mit dem passenden Fossilfoto drucken und eine Auswahl als [Offline-Galerie](https://raffaelschaefer.github.io/Trilobitarium/gallery.html) weitergeben. Das [bisherige ODS-Format](#ods-format) wird weiterhin erkannt.

**Update auf 1.4.0** – Sammlungen aus 1.2.0 und 1.3.0 verwenden bereits das aktuelle Datenbankformat. Bei älteren Sammlungen legt die App vor der Umstellung automatisch eine [Sicherung im bisherigen Format](#daten-und-sicherungen) an. Version 1.1.0 kann die aktualisierte Datenbank nicht mehr öffnen.

Alle Pakete findest du auch direkt im [aktuellen GitHub-Release](https://github.com/RaffaelSchaefer/Trilobitarium/releases/latest). Das Windows-Komplettpaket (ZIP) enthält den Installer, die Kurzanleitung, das Logo und die Vorlage „Kabinett · Bernstein“ mit Druckmuster. Entpacke die ZIP-Datei vor der Installation.

| System | Datei im Downloadbereich |
| --- | --- |
| Windows, 64 Bit (x64) | `…_x64-setup.exe` |
| macOS, Apple Silicon | `…_aarch64.dmg` |
| Linux, 64 Bit (x86-64) | `…_amd64.AppImage`, nach dem Download ausführbar machen |

Windows und macOS können beim ersten Öffnen auf einen unbekannten Herausgeber hinweisen. Der Windows-Installer hat kein Code-Signing-Zertifikat. Die macOS-App ist lokal signiert und nicht von Apple notarisiert. Trilobitarium prüft die Signatur seiner Updates mit einem eigenen Schlüssel.

Trilobitarium basiert auf [Crystal Journey](https://github.com/RaffaelSchaefer/mineralDB). Beide Programme lassen sich nebeneinander installieren. Jedes hat seine eigene Datenbank, eigene Einstellungen und eigene Updates.

**Updates ab 1.3.0.** Bei einer neuen Version erscheint ein orangefarbener Hinweis. Über **Update** in der Seitenleiste kannst du den Hinweis wieder einblenden. Per Maus oder Tabulatortaste siehst du dort bis zu drei Neuerungen und die Anzahl behobener Fehler, sofern die Version diese Informationen mitliefert. Erst **Jetzt aktualisieren** startet die Installation.

## Erste Schritte

1. Wähle **Tabelle importieren** oder **Erstes Fossil anlegen**. Beim Anlegen genügt die Nummer oder die Art. Ein Rundgang zeigt die wichtigsten Funktionen.
2. Öffne eine Excel-Datei (.xlsx), eine OpenDocument-Tabelle (.ods) oder eine CSV-Datei. Wähle Tabellenblatt und Kopfzeile. Bei CSV kannst du die erkannte Zeichenkodierung und das Trennzeichen korrigieren.
3. Prüfe die vorgeschlagenen Felder. Du kannst beispielsweise Ort und Land in dieser Reihenfolge zum Fundort verbinden. Für neue Tabellen benötigt jedes Fossil eine Art oder Nummer. Die Währung gehört zum Feld **Wert**. Der **Kauf-/Tauschpreis** bleibt Freitext.
4. Prüfe die Zeilen, insbesondere doppelte Nummern, fehlende Angaben und ungültige Beträge. Wähle, wie die App mit Fotoverweisen umgehen soll. Erst mit deiner Bestätigung werden die geprüften Zeilen gemeinsam eingelesen. Die Datei bleibt unverändert.
5. Erstelle unter **Einstellungen → Daten & Sicherung** mit **Jetzt sichern** eine Sicherung und bewahre die Fotos separat auf. Hier findest du auch den Import, solange die Sammlung leer ist.

Die [Beispieltabelle](docs/assets/Trilobiten.csv) enthält die vier Fossilien der [Beispielgalerie](docs/gallery.html) ohne Bilddateien. In der [Spaltenzuordnung](docs/screenshots/de/import-mapping.webp) kannst du vor dem Speichern zwischen den einzelnen Fossilien wechseln. Weitere Spalten bleiben als lokale Originaldaten erhalten. Prüfe die Vorschläge auch bei einem erneuten Import eines Excel-Exports. Die vollständige Sammlung mit eigenen Felddefinitionen, Fotopfaden und Designs stellst du über eine SQLite-Sicherung wieder her.

## ODS-Format

Das bisherige Format wird weiterhin erkannt. Die erste ausgefüllte Zeile des ersten befüllten Tabellenblatts enthält die deutschen Überschriften in dieser Reihenfolge. Spalte P ist optional. Ist P vorhanden, darf ihre Überschrift leer bleiben. Die Werte darunter werden als **Provenienz** eingelesen.

| Spalten | Überschriften von links nach rechts |
| --- | --- |
| A–B | Nummer · Fotolink |
| C–F | Ordnung · Unterordnung/Superfamilie · Familie · Art |
| G–K | Epoche · Alter · Gruppe · Formation · Schicht |
| L–N | Fundort · Größe Matrix · Länge Fossil |
| O–P | Besonderheiten · Provenienz |

Eine Zeile entspricht einem Fossil. Nummern, Maße, Altersangaben und Provenienz sind Textfelder. So lassen sich etwa `TR-0042a`, `22 × 35 mm` und `Sammlung A, 1994` erfassen. Der Import entfernt äußere Leerzeichen in den bearbeitbaren Feldern. Die ursprünglichen Zelltexte bleiben gespeichert. Die Spalte **Fotolink** dient der Fotozuordnung und erscheint weder in der Liste noch in der Detailansicht.

## Fotos zuordnen

- Ordne nur die Spalten mit lokalen Bildpfaden oder Fotolinks als Fotos zu. Links in Notizen oder in der Provenienz verknüpfen keine Bilder. Mehrere Fotos pro Fossil und ein gemeinsames Foto für mehrere Fossilien sind möglich.
- Wähle **Pfade aus der Tabelle verwenden**, **Verschobenen Fotoordner verwenden** oder **Fotoverweise überspringen**. Die zusätzliche Suche über Dateinamen aktivierst du bei Bedarf separat.
- Bei verschobenen Verzeichnissen kannst du den neuen Ordner `Fotodatenbank` oder den gleichnamigen Unterordner deiner Sammlung wählen.
- Bei geänderter Ordnerstruktur wähle unter **Einstellungen → Fotos** den neuen Fotoordner. Die automatische Zuordnung durchsucht auch Unterordner nach JPG, PNG und WebP. Sie prüft zuerst die hinterlegten Dateinamen und den Fotolink, dann die Nummer am Dateianfang. So passt `TR-42 Elrathia.jpg` zur Nummer `TR-42`.
- Bei mehrfach vergebenen Nummern helfen weitere Angaben wie Art, Familie und Fundort. Offene Zuordnungen kannst du als Excel-Liste speichern. Einzelfotos lassen sich direkt am Fossil auswählen.

Die App speichert Verknüpfungen zu deinen Dateien. Bei einem neuen Suchlauf kann sie Verknüpfungen zu inzwischen fehlenden Dateien entfernen. Schließe externe Fotolaufwerke daher vor dem Suchlauf an.

## Sammlung als HTML-Galerie weitergeben

Markiere einzelne Fossilien und wähle **Auswahl als HTML**. Ohne Markierung exportiert **Treffer als HTML** die aktuelle Trefferliste in ihrer Reihenfolge. Das HTML-Modul lässt sich unabhängig von Excel und Etiketten ein- und ausschalten.

1. Wähle Titel, Beschreibung und [sichtbare Felder](docs/screenshots/de/export-fields.webp). Die Bestimmung aus deiner Sammlung bleibt auch bei Fragezeichen, `cf.` und `aff.` erhalten. Prüfe Fundorte, Freitexte und Bildinhalte vor der Weitergabe. Besonderheiten, Provenienz, Erwerb, Werte, Koordinaten und eigene Felder sind zunächst abgewählt.
2. Wähle das erste Foto, Favoriten, alle sichtbaren Bilder oder keine Fotos. Stelle Größe und Qualität ein. Die App verwendet Bildkopien ohne EXIF-Daten. Ausgeblendete Fotos, lokale Fotopfade und die Originalzeilen der Tabelle bleiben ausgeschlossen.
3. Wähle das Standarddesign, eigenes CSS oder eine einfache HTML-Tabelle. Prüfe in der [Vorschau](docs/screenshots/de/export-review.webp) die Dateigrößen, fehlende Bilder und bewusst ausgewählte private Angaben.
4. Speichere eine einzelne HTML-Datei mit Fotos oder eine HTML-Datei mit separatem Bildordner. Verschiebe beim zweiten Format beides zusammen. Bestehende Dateien bleiben erhalten. Die Galerie funktioniert offline im Browser. Die App lädt nichts hoch.

## Mit der Sammlung arbeiten

**Liste und Suche.** Unter **Spalten** wählst du die sichtbaren Felder und bestätigst mit **Übernehmen**. Nummer und Art bleiben auch beim seitlichen Scrollen sichtbar. Die Auswahl der Standardspalten wird auf dem Gerät gespeichert, die der eigenen Felder in der Sammlung. Klicke auf einen Spaltentitel zum Sortieren oder kombiniere die Suche mit Filtern, etwa für Epoche und Fundort.

**Excel-Export.** Mit **Treffer als Excel** exportierst du die Suchergebnisse, mit **Auswahl als Excel** die markierten Fossilien. Unter **Einstellungen → Daten & Sicherung → Als Excel exportieren** erhältst du die gesamte aktive Sammlung. Alle drei Wege enthalten auch ausgeblendete Felder. Prüfe vor dem Weitergeben insbesondere eigene Felder, Provenienz, Erwerbsdaten, Werte und Fotopfade.

### Eigene Felder

1. Öffne **Einstellungen → Eigene Felder**. Wähle eine oder mehrere Vorlagen für Länge, Breite, Höhe, Gewicht, Beschreibung, Aufbewahrungsort oder Erwerbsdatum. Mit **Feld anlegen** kannst du auch selbst einen Namen vergeben, etwa „Präparation“. Zur Auswahl stehen Text, mehrzeiliger Text, Zahl und Datum. Nur bei Zahlen kannst du eine Einheit ergänzen.
2. Öffne ein vorhandenes Fossil und wähle **Bearbeiten** oder lege ein neues Fossil an. Trage unter **Eigene Felder** zum Beispiel `12,5` für das Gewicht in Gramm ein. Auch `12.5` und `0` sind gültig. Leeren entfernt den Wert. Die Übersicht zeigt nur ausgefüllte Felder. Ein erneuter ODS-Import ist überflüssig. Die ursprünglichen Textangaben wie **Länge Fossil** und **Größe Matrix** bleiben erhalten.
3. Blende das Gewicht über **Sammlung → Spalten** ein. Die Liste sortiert Zahlen nach Größe und Daten chronologisch. Die Volltextsuche findet auch eigene Werte. Über **Filter hinzufügen** kannst du Textteile, genaue Zahlen und Daten oder **Ohne Angabe** auswählen. So findest du etwa alle Fossilien, die du noch wiegen möchtest.

Beim Umbenennen bleiben alle Werte erhalten. Der Typ lässt sich nur bei leeren Feldern wechseln. Bestätigst du eine neue Einheit, bleiben die Zahlen unverändert. **Beim Löschen eines Feldes gehen auch seine Werte im Papierkorb verloren.** Die App zeigt vorher die Anzahl der betroffenen Fossilien und fragt nach.

Excel führt die Einheit im Spaltentitel und speichert Zahlen und Datumsangaben als solche. Daten vor 1900 bleiben als Text erhalten.

![Vorlagen und eigene Felder der Beispielsammlung](docs/screenshots/de/custom-fields.webp)

### Übersicht und Paläobiologie

**Fossil ansehen.** In der **Übersicht** findest du die Angaben zum Exemplar und zum Fundort. Über **Felder** kannst du auswählen, welche Angaben zu Systematik, Stratigraphie und Maßen erscheinen. Über **Weitere Aktionen** (•••) erreichst du die Etikettenliste, Erwerb und Wert sowie das Löschen. Bei importierten Stücken öffnet **Weitere Aktionen → Importdaten** die ursprünglichen Zelltexte in einem Dialog.

**Paläobiologie.** Wähle im Stammbaum beispielsweise die Familie, um ihren Fundzeitraum und die überlieferten Merkmale zu sehen. Orange markiert den aktuellen Eintrag. **Alle Ränge** zeigt auch Zwischenstufen ohne eigene Funddaten. Beim Blättern zum nächsten Fossil bleibt der Reiter geöffnet. Der Schalter **Fossildaten anzeigen** in den Einstellungen steuert auch diesen Bereich.

![Interaktive Systematik, geologische Zeitskala und Lebensweise am Beispiel von Phacops rana](docs/palaeobiologie.png)

Die App vergleicht die Namen lokal mit einem [freien Auszug der Paleobiology Database](https://paleobiodb.org/data1.2/taxa/list_doc.html) für Trilobita und Agnostida. Sie erkennt auch frühere Namen. So bleibt *Phacops rana* in der Sammlung erhalten und erscheint in der Systematik unter *Eldredgeops rana*. Wenn nur eine übergeordnete Gruppe zugeordnet werden kann, gelten die Angaben für diese Gruppe. Die Zuordnung ist ein Nachschlagehinweis und ändert deine Bestimmung nicht.

**Mehrdeutige Namen.** Bei *Ptychagnostus acidusus* passen drei Einträge. Zunächst siehst du die gemeinsame Familie Ptychagnostidae. Unter **Mögliche Zuordnungen** kannst du die Einträge einzeln ansehen. **Vorschau schließen** bringt dich zur gemeinsamen Gruppe zurück. Bei gleichnamigen Taxa helfen der Rang, die übergeordnete Gruppe und die PBDB-Nummer.

**Unsichere Bestimmungen.** Bei *Phacops rana?*, *Phacops cf. rana* und *Phacops aff. rana* zeigt die App nur Angaben zur Gattung *Phacops*. Steht das Fragezeichen vor oder direkt hinter der Gattung, zieht sie stattdessen die separat erfasste Familie, Unterordnung, Überfamilie oder Ordnung heran.

Die [Zeitskala](https://paleobiodb.org/data1.2/intervals/list.json?scale=1&vocab=pbdb&datainfo) zeigt die äußeren Altersgrenzen der dokumentierten Funde in Millionen Jahren vor heute (Ma). Im Farbbalken verläuft die Zeit von links nach rechts. Breitere Abschnitte stehen für längere Zeiträume. Unter **Zeitskala im Detail** stehen die jüngsten Stufen oben. In dieser Tabelle sagt die Zeilenhöhe nichts über die Dauer aus. Das Alter deines einzelnen Fossils steht weiterhin bei den Sammlungsdaten. Der Abgleich funktioniert offline. Erst beim Öffnen der Quelle im Browser wird die öffentliche PBDB-Nummer des ausgewählten Taxons übermittelt.

**Fundstellen.** Du kannst Fundorte auf der Karte setzen, lokale Ortsvorschläge prüfen und passende Verweise auf den Mineralienatlas hinterlegen.

Bei aktivierter Fundstellenkarte zeigt die Übersicht dezente Höhenlinien aus dem [globalen Höhenmodell ETOPO 2022 von NOAA](https://doi.org/10.25921/fd45-gt74). Sie geben das heutige Gelände im Umkreis von etwa 100 km wieder. Die App berechnet die Linien offline um die gespeicherten Koordinaten. Sind keine eingetragen, kann die lokale Fundorterkennung einen Ort in der Umgebung verwenden. Wenn du die Maus über das Feld hältst, siehst du, welcher Ort als Ausgangspunkt dient. Deine Sammlung bleibt dabei unverändert. Bei einem unklaren Treffer oder sehr flachem Gelände entfallen die Linien.

### Etiketten gestalten und drucken

Wähle Fossilien aus, passe das Dosenformat an und ordne die gewünschten Felder an. Der Designer kann unter anderem Epoche, Formation und Provenienz aus der Sammlung übernehmen. Für helle Etiketten gibt es den [orangefarbenen Trilobiten mit transparentem Hintergrund](docs/Trilobit.png). Prüfe vor dem Druck die Vorschau und drucke die PDF in Originalgröße.

Blende im [Designer](docs/screenshots/de/label-photo.webp) **Fossilfoto** ein und richte den Rahmen aus. **Einpassen** zeigt das ganze Foto, **Ausfüllen** beschneidet es auf die Rahmenform. Auf jedem Etikett erscheint der erste sichtbare Favorit, sonst das erste sichtbare Foto. Fehlt ein Foto, bleibt der Platz leer. Die Druckprüfung meldet unlesbare Dateien. Die JSON-Vorlage speichert die Einstellungen des Feldes ohne Fossilfotos und Fotopfade.

Unter Windows läuft der Druck in einem eigenen Prozess. Sollte er unerwartet enden, prüfe zuerst die Druckwarteschlange, um doppelte Ausdrucke zu vermeiden. Über **PDF speichern** kannst du den Bogen auch bei 100 % Druckgröße aus einem PDF-Programm drucken.

Unter **Feld hinzufügen → Eigene Felder** stehen alle eigenen Felder der Sammlung, auch ausgeblendete Spalten. Wähle etwa **Gewicht** und lege in den Eigenschaften fest, ob Feldname und Einheit mitgedruckt werden. Bei fehlendem Gewicht bleibt die Zeile leer. Ein eingetragener Wert von `0 g` bleibt sichtbar.

Für drei Maße in einer Zeile wählst du **Länge** und ergänzt über **Mit Feld kombinieren** zuerst **Breite**, dann **Höhe**. Mit dem Trennzeichen **×** und ausgeschalteten Feldnamen erscheint die gemeinsame Einheit einmal am Ende, etwa `18 × 14 × 10 mm`. Fehlt die Breite, ergibt sich `18 × 10 mm`. Schalte die Feldnamen ein, wenn erkennbar sein soll, welche Maße vorliegen.

![Etiketteneditor mit Gewicht und kombinierten Maßen eines Beispielfossils](docs/etiketten.png)

Das Design speichert Verweise auf die eigenen Felder. Die Werte kommen für jedes Etikett aus dem jeweiligen Fossil. Beim Umbenennen und in einer vollständigen Sammlungssicherung bleiben die Zuordnungen erhalten. Nach einem **JSON-Import** oder wenn ein Feld gelöscht wurde, öffne das Design über **Bearbeiten → Feld zuordnen** und wähle das passende Feld der Sammlung. Bis dahin bleibt diese Angabe leer.

### Vorlage „Maße und Gewicht“

Lade die Vorlage auf [Deutsch](docs/assets/labels/de/measurements.json) oder [Englisch](docs/assets/labels/en/measurements.json) herunter und öffne sie unter **Etiketten → Designs → Importieren**. Ordne im Editor Gewicht und Erwerbsdatum zu. Verknüpfe für die Maßzeile nacheinander Länge, Breite und Höhe. Auf dem [A4-Musterbogen](docs/assets/labels/de/samples.pdf) kannst du fünf Vorlagen in je drei Größen vergleichen.

### Vorlage „Kabinett · Bernstein“

Das [Druckmuster auf A4](docs/Kabinett-Bernstein.pdf) zeigt ein Etikett für eine 40 × 30 mm große Dose. Die Angaben zum Fossil stammen beim Drucken aus deiner Sammlung.

1. Öffne [Kabinett-Bernstein.json](docs/Kabinett-Bernstein.json) und lade über das Downloadsymbol die Originaldatei herunter.
2. Wähle **Etiketten → Designs → Importieren** und öffne die JSON-Datei.
3. Wähle im Druckauftrag **Kabinett · Bernstein**. Die Vorlage druckt die Provenienz mit. Wenn du das Etikett weitergibst, kannst du dieses Feld im Designer ausblenden.

## Daten und Sicherungen

Die SQLite-Sicherung enthält Fossilien, eigene Felder samt Werten und Spaltenauswahl, Papierkorb, Fundorte, Fotopfade, Etikettenliste und Designs. **Sichere die Bilddateien separat.** Eine Excel-Datei dient dem Austausch und enthält nur die exportierten Tabellenwerte.

**Automatische Sicherung ab 1.3.0.** Vor einem Wechsel des Datenbankformats legt die App im Datenordner eine Datei namens `Vor-Migration-v<Version>-<Zeitstempel>.sqlite` im bisherigen Format an. Schlägt die Sicherung oder die Umstellung fehl, bleibt das bisherige Format erhalten. Die Datenbankversion ist wie in Trilobitarium 1.2.0 weiterhin 9. Bei unverändertem Format entsteht keine zusätzliche Kopie. Bewahre regelmäßige eigene Sicherungen separat auf.

Eine Wiederherstellung ersetzt die gesamte Sammlung. Sicherungen vor Datenbankversion 8 enthalten keine eigenen Felder. Die App prüft die gewählte Sicherung und erprobt die Umstellung auf das aktuelle Format an einer temporären Kopie. Erst danach sichert sie die bisherige Sammlung, schaltet alle KI-Freigaben aus und archiviert offene Vorschläge neben der Sicherheitskopie in einem Ordner mit der Endung `.KI-Eingang`. Bei Bedarf gibst du die wiederhergestellte Sammlung erneut frei.

| System | Standardpfad der Datenbank |
| --- | --- |
| Windows | `%LOCALAPPDATA%\de.trilobitarium.sammlung\Trilobitarium.sqlite` |
| macOS | `~/Library/Application Support/de.trilobitarium.sammlung/Trilobitarium.sqlite` |
| Linux | `~/.local/share/de.trilobitarium.sammlung/Trilobitarium.sqlite` oder entsprechend unter `$XDG_DATA_HOME` |

Die Sammlung liegt lokal. Für den Kartenhintergrund bezieht die App Kartenkacheln von OpenFreeMap. Die Updatesuche nutzt GitHub. Informationen zu den verwendeten Karten-, Orts-, Fossil- und Schriftdaten stehen in den [Dritthinweisen](app/THIRD-PARTY-NOTICES.txt).

### Optionaler KI-Zugriff

Unter **Einstellungen → Experimente** kannst du einen externen Assistenten über MCP verbinden. **Nur lesen** erlaubt Abfragen. Mit **Lesen und vorschlagen** kann der Assistent zusätzlich Vorschläge im lokalen KI-Eingang ablegen. Er öffnet die Datenbank ausschließlich lesend. Erst deine Bestätigung in **KI-Vorschläge** ändert die Sammlung. Nach einem Update starte den Assistenten neu. Ältere Vorschläge zu bestehenden Fossilien müssen erneut erstellt werden, weil erst ab Datenbankversion 9 gelöschte IDs dauerhaft gesperrt bleiben.

Der Anbieter erhält die abgefragten Daten. **Erwerb und Wert einbeziehen** gibt auch die Provenienz frei. **Eigene Felder einbeziehen** ist unabhängig davon und anfangs ausgeschaltet. Diese Freigabe umfasst Namen, Typen, Einheiten und Werte aller eigenen Felder, auch ausgeblendete und später angelegte Felder. Prüfe vorher, ob du beispielsweise Aufbewahrungsorte teilen möchtest. Ohne Freigabe bleiben die eigenen Angaben auch bei Suche und Trefferzahlen privat. Fotolinks, lokale Pfade, Importzeilen und Papierkorb bleiben gesperrt.

#### Galerien über MCP

Mit **Nur lesen** kann ein Assistent über `preview_html_export` eine Galerie für 1 bis 100 verschiedene Fossilien prüfen. Diese Vorschau schreibt keine Dateien. Für `export_html` brauchst du **Lesen und vorschlagen** und zusätzlich unter **Ordner für HTML-Exporte** eine Freigabe. Bis zum Widerruf kann der Assistent dort ohne erneute Rückfrage Galerien mit sichtbaren Fotos anlegen. Jeder Export erhält einen neuen Unterordner. Der Assistent erhält nur relative Pfade.

Für die Galerie über MCP sind ausschließlich öffentliche Felder zugelassen. Zusätzliche Leserechte für Erwerb, Wert oder eigene Felder ändern daran nichts. Prüfe insbesondere Fundortangaben und sichtbare Fotos. Wähle **Freigabe aufheben**, um weitere Exporte zu verhindern. Die Freigabe erlischt auch beim Wechsel zu **Nur lesen**, beim Abschalten des Zugriffs und bei einer Wiederherstellung. Bereits gespeicherte Dateien bleiben erhalten.

#### Fundorte mit dem Assistenten ergänzen

1. „Zeig mir alle Fundorte ohne GPS-Koordinaten.“ Der Assistent nutzt `search_localities({"coordinates":"missing"})`. Mit `"present"` findet er gespeicherte Positionen. Mit `query` sucht er im Namen, mit `limit` und `offset` blättert er durch die Treffer. Gebietsmarkierungen auf der Karte gelten nicht als gespeicherte Position.
2. „Welche Fossilien gehören zu Fundort 17?“ In einer Beispielsammlung liefern `get_locality({"id":17})` die Angaben zum Ort und `search_specimens({"locality_id":17})` die aktiven Fossilien. Auch `get_specimen` nennt die Fundort-ID.
3. „Übernimm für den Testfundort die Position aus meinem Feldbuch.“ Für den fiktiven Ort wäre der Vorschlag etwa `suggest_locality_change({"id":17,"expected_name":"Testfundort","coordinates":{"lat":46.36,"lon":8.19}})`. Verwende nur geprüfte Angaben für genau diese Fundstelle. Eine ungefähre Lage eignet sich nicht als exakte GPS-Angabe.
4. Vergleiche unter **KI-Vorschläge → Fundorte** die bisherigen und die neuen Angaben. Über die Anzahl öffnest du die betroffenen Fossilien. **Für Fundort übernehmen** gilt für alle gemeinsam. **Verwerfen** lässt die Sammlung unverändert. Die Sammelaktion zum Übernehmen überspringt Fundorte.

Für eine Korrektur oder Entfernung muss das bisherige Koordinatenpaar als `previous_coordinates` mitgegeben werden. Zum Entfernen dient `clear_coordinates`. Ein neuer Standort ersetzt die automatische Zuordnung und lässt sich danach nicht über deren **Rückgängig** zurücksetzen. Eine reine Änderung des Mineralienatlas-Links über `mineralienatlas_url` oder `clear_mineralienatlas_url` erhält die Ortsquelle. Bei Konflikten mit zwischenzeitlichen Korrekturen oder geänderten Zuordnungen brauchst du einen neuen Vorschlag. Soll nur ein Fossil den Fundort wechseln, verwendet der Assistent `suggest_changes` mit `locality`.

#### Eigene Werte über MCP

Mit `list_custom_fields({})` erfährt der Assistent die Feld-IDs und Einheiten. Hat „Gewicht“ die Feld-ID 3, findet er mit `search_specimens({"species":"Phacops rana","custom_filters":[{"field_id":3,"value":""}]})` alle Exemplare von *Phacops rana*, bei denen das Gewicht fehlt. Die ausgefüllten Werte stehen in `custom_values`.

Für ein gemessenes Gewicht von 12,5 g beim Fossil mit der internen ID 42 kann er `suggest_changes({"changes":[{"id":42,"custom_values":[{"field_id":3,"value":"12.5"}]}]})` vorschlagen. Zahlen stehen ohne Einheit, Daten im Format `JJJJ-MM-TT`. Eine leere Zeichenfolge löscht den Wert. Nicht genannte Felder bleiben erhalten. Bei zwischenzeitlichen Änderungen an Feld oder Wert ist eine neue Abfrage nötig. Felddefinitionen verwaltest nur du in der App.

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

Der [GitHub-Workflow](.github/workflows/app.yml) prüft Änderungen und baut bei einem zur App-Version passenden Tag wie `v1.4.0` die drei Plattformpakete und das Windows-Komplettpaket. Für signierte Updates benötigt er `TAURI_SIGNING_PRIVATE_KEY` und `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` als Repository-Secrets. Private Schlüssel, Sammlungen und persönliche Fotos gehören nicht ins Repository.

Für die Update-Vorschau liest der Workflow den Abschnitt der jeweiligen Version im [Changelog](CHANGELOG.md). Verwende pro Funktion eine Überschrift wie `### Fossilnamen vergleichen <!-- en: Compare fossil names -->`. Unter `### Fehlerbehebungen` zählt jeder mit `- ` beginnende, nicht eingerückte Eintrag als ein behobener Fehler. Die Vorschau wird direkt in `latest.json` mitgeliefert.

Die [Dokumentation der Webseite](docs/README.md) enthält die Bildnachweise für die mit Genehmigung verwendeten Fotos von Klaus Schäfer sowie Hinweise zur App-Tour und zum Aktualisieren der Downloads.
