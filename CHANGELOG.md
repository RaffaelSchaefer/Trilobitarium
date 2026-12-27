# Änderungen

## 1.2.0 – 27. Dezember 2026

**Vor dem Update** erstelle in der bisherigen Version unter **Einstellungen → Daten & Sicherung → Jetzt sichern** eine Sicherung. Trilobitarium aktualisiert ältere Sammlungen beim Öffnen automatisch. Version 1.1.0 kann die aktualisierte Datenbank nicht mehr öffnen. [Hinweise zu Sicherungen](https://github.com/RaffaelSchaefer/Trilobitarium#daten-und-sicherungen)

### Eigene Felder und Etiketten

- Unter **Einstellungen → Eigene Felder** kannst du zum Beispiel Gewicht, Aufbewahrungsort oder Präparation hinzufügen. Ergänze vorhandene Fossilien über **Bearbeiten**. Auch nach einem ODS-Import bleiben die bisherigen Angaben erhalten.
- Eigene Werte erscheinen in der Übersicht, in frei wählbaren Spalten, in der Suche und in Filtern. Der Excel-Export enthält auch ausgeblendete Felder. Zahlen und Datumsangaben lassen sich in Excel weiterverarbeiten.
- Im Etiketteneditor kannst du unter **Feld hinzufügen → Eigene Felder** einzelne Angaben wie das Gewicht platzieren oder mehrere Maße zu „18 × 14 × 10 mm“ verbinden. Nach einem JSON-Import ordnest du die Felder deiner Sammlung selbst zu.

### Fundorte und KI-Zugriff

- Über MCP kann ein Assistent Fundorte ohne gespeicherte Koordinaten finden. Vorschläge für Koordinaten oder einen Atlas-Link prüfst du unter **KI-Vorschläge → Fundorte** einmal für alle verknüpften Fossilien. Eigene Felder erfordern eine separate Freigabe.
- Gelöschte Fossilien geben ihre interne ID nicht mehr frei. Ältere Änderungsvorschläge zu bestehenden Fossilien musst du erneut anfordern. Bei der Wiederherstellung archiviert die App offene Vorschläge und schaltet alle KI-Freigaben aus.

### Installation

Für Windows x64 gibt es neben der EXE ein [ZIP mit Installer, Anleitung und Etikettenvorlage](https://github.com/RaffaelSchaefer/Trilobitarium/releases/download/v1.2.0/Trilobitarium-1.2.0-Windows-x64.zip). Entpacke es vor dem Start. Für macOS mit Apple Silicon wähle die DMG, für Linux x86-64 das AppImage. [Hinweise zur Installation](https://github.com/RaffaelSchaefer/Trilobitarium#installation)

## 1.1.0

**Neu in Trilobitarium 1.1.0** — Du kannst jetzt direkt am Fossil nachsehen, zu welcher Gruppe es gehört und aus welcher Zeit Funde dieser Gruppe bekannt sind.

- Die neue Detailansicht trennt Übersicht und Paläobiologie. Die Importdaten findest du im Drei-Punkte-Menü. Ohne Foto entfällt die leere Bildfläche.
- Das Fundortfeld zeigt offline berechnete Höhenlinien des heutigen Geländes. Ohne gespeicherte Koordinaten kann die App die Umgebung eines lokal erkannten Orts darstellen.
- Die Detailansicht zeigt die Systematik, den Zeitraum dokumentierter Funde und Angaben zu Lebensweise und Hartteilen. Ein Klick auf eine übergeordnete Gruppe wechselt die Ansicht. Die Daten für Trilobita und Agnostida stehen offline zur Verfügung.
- Fotolinks sind in der Liste, im Formular und in der Detailansicht ausgeblendet. Import, Fotoindex und Excel-Export behalten die Werte.

**Installation** — Für Windows x64 steht neben der EXE auch ein [ZIP mit Installer, Anleitung und Etikettenvorlage](https://github.com/RaffaelSchaefer/Trilobitarium/releases/download/v1.1.0/Trilobitarium-1.1.0-Windows-x64.zip) bereit. Entpacke es vor dem Start. Für macOS mit Apple Silicon wähle die DMG, für Linux x86-64 das AppImage. Windows und macOS können einen unbekannten Herausgeber melden. [Anleitung und Hinweise zur Installation](https://github.com/RaffaelSchaefer/Trilobitarium#installation)

## 1.0.1

Der orangefarbene Trilobit hat jetzt einen transparenten Hintergrund. Das neue Symbol erscheint in der Titelleiste, auf dem Startbildschirm und in den Installationspaketen. Das Update übernimmt die vorhandene Sammlung und alle Einstellungen.

## 1.0.0

Erste eigenständige Version von Trilobitarium für Windows x64, macOS auf Apple Silicon und Linux x86-64.

- Import einer ODS-Sammlung mit 16 Feldern. Die letzte Spalte wird auch ohne Überschrift als Provenienz erkannt.
- Fotozuordnung anhand der Hyperlinks, Dateinamen und Sammlungsnummern. Ein Bild kann mehreren Fossilien zugeordnet werden.
- Frei wählbare Listenspalten, Suche und Filter für die Fossilienfelder sowie Excel-Export.
- Fundstellenkarte, Fotos, Etikettendesigner mit PDF-Druck, Papierkorb und lokale Sicherungen.
- Orangefarbene Oberfläche mit hellem und dunklem Modus, eigener Trilobit für App und Etiketten.
- Optionaler MCP-Zugang mit gesonderter Freigabe für Erwerbsdaten und Provenienz.

**Erster Start** — Für Windows die Datei `…_x64-setup.exe` wählen, für macOS die `.dmg` und für Linux die `.AppImage`. Windows und macOS können einen unbekannten Herausgeber melden. [Anleitung zu Import, Fotos und Sicherungen](https://github.com/RaffaelSchaefer/Trilobitarium#erste-schritte).
