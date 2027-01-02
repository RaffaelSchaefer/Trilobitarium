import { t } from "./i18n.ts";
import type { Features, Meta } from "./api";

type Step = {
  target: string;
  title: string;
  text: string;
  position?: "right";
};

export function tutorialSteps(
  { count, photos }: Meta,
  prefs: Features,
): Step[] {
  if (!count) {
    // When the collection is empty the result toolbar isn't present yet.
    const first: Step[] = [
      {
        target: "add",
        title: t("Dein erstes Fossil", "Your first specimen"),
        text: t(
          "Gib unter „Neues Fossil“ eine Art wie Elrathia kingii oder eine Sammlungsnummer ein. Alle weiteren Angaben sind freiwillig.",
          "Select “New specimen” and enter a species such as Elrathia kingii or a specimen number. The other fields are optional.",
        ),
      },
    ];
    if (prefs.galleryEnabled)
      first.push({
        target: "Fotos",
        title: t("Fotos direkt hinzufügen", "Attach photos"),
        text: t(
          "Wähle beim Anlegen „Fotos hinzufügen“. Die Dateinamen spielen keine Rolle. Unter „Fotos“ siehst du die Bilder deiner Fossilien zusammen.",
          "Choose “Add photos” when adding a specimen. The files can have any name. The Photos tab brings all your specimen photos together.",
        ),
        position: "right",
      });
    first.push({
      target: "Einstellungen",
      title: t("Deine Sammlung sichern", "Back up your collection"),
      text: t(
        "Unter „Daten & Sicherung“ speicherst du eine Kopie deiner Sammlung. Sie enthält die Pfade zu deinen Bildern. Sichere die Fotodateien zusätzlich.",
        "Save a copy of your collection in Data & backup. It includes the paths to your photos. Back up the photo files separately.",
      ),
      position: "right",
    });
    return first;
  }
  const add = {
    target: "add",
    title: t("Ein Fossil anlegen", "Add a specimen"),
    text: t(
      "Mit „Neues Fossil“ erfasst du einen Fund. Zum Speichern reicht die Art oder die Nummer. Fundort, Formation und Fotos kannst du später ergänzen.",
      "Select “New specimen” to record a find. Enter a species or specimen number to save it. You can add a locality, formation and photos later.",
    ),
  };
  const search = {
    target: "search",
    title: t("Fossilien finden", "Find specimens"),
    text: t(
      "Suche nach Nummer, Art, Formation oder Fundort. Mit „Filter hinzufügen“ grenzt du die Treffer ein. Ein Klick auf eine Zeile öffnet das Fossil.",
      "Search by number, species, formation or locality. Use “Add filter” to narrow the results. Click a row to open the specimen.",
    ),
  };
  const steps: Step[] = [search, add];
  if (prefs.excelEnabled)
    steps.push({
      target: "excel",
      title: t("Liste exportieren", "Export the list"),
      text: t(
        "„Treffer als Excel“ speichert die aktuelle Liste. Markiere einzelne Fossilien über die Kästchen, um mit „Auswahl als Excel“ nur diese zu exportieren.",
        "“Results to Excel” saves the current list. Use the checkboxes to select specimens, then choose “Selection to Excel” to export just those entries.",
      ),
    });
  if (prefs.htmlEnabled)
    steps.push({
      target: "html",
      title: t("Eine Galerie weitergeben", "Share a gallery"),
      text: t(
        "Mit „Treffer als HTML“ speicherst du eine Galerie für den Browser. Markiere einzelne Fossilien für „Auswahl als HTML“. Prüfe Fotos, Fundorte und private Angaben vor der Weitergabe.",
        "Use “Results to HTML” to save an offline gallery. Select individual specimens for “Selection to HTML”. Check photos, localities and personal details before sharing.",
      ),
    });
  if (prefs.labelsEnabled)
    steps.push({
      target: "labels",
      title: t("Fossilien für Etiketten wählen", "Choose specimens for labels"),
      text: t(
        "Markiere Fossilien oder grenze die Treffer ein. „Zur Etikettenliste“ fügt sie in Listenreihenfolge hinzu. Die Liste bleibt auch nach einer neuen Suche und einem Neustart erhalten.",
        "Select specimens or narrow your results. “Add to label list” adds them in order. The list survives new searches and restarts.",
      ),
    });
  if (prefs.galleryEnabled)
    steps.push({
      target: "Fotos",
      title: photos
        ? t("Fotos ansehen", "View photos")
        : t("Fotos hinzufügen", "Add photos"),
      text: photos
        ? t(
            "Unter „Fotos“ siehst du alle Fossilien mit Bildern. Klicke auf ein Foto für die Großansicht oder auf den Namen, um das Fossil zu öffnen.",
            "Photos shows all specimens with images. Click a photo to enlarge it or the name to open the specimen.",
          )
        : t(
            "Öffne ein Fossil und wähle „Foto hinzufügen“. Unter „Fotos“ siehst du dann alle Fossilien mit verknüpften Bildern.",
            "Open a specimen and choose “Add photo”. Photos shows all specimens with linked images.",
          ),
      position: "right",
    });
  if (prefs.mapEnabled)
    steps.push({
      target: "Fundstellenkarte",
      title: t("Fundort markieren", "Mark a locality"),
      text: t(
        "Wähle auf der Fundstellenkarte einen Fundort und klicke auf die passende Stelle. „Position speichern“ übernimmt die Koordinaten für alle Fossilien dieses Fundorts.",
        "Choose a locality on the map and click its position. “Save position” applies the coordinates to all specimens from that locality.",
      ),
      position: "right",
    });
  if (prefs.labelsEnabled)
    steps.push({
      target: "Etiketten",
      title: t("Gestalten und drucken", "Design and print"),
      text: t(
        "Füge Fossilien im Druckauftrag hinzu. Klicke auf die Maße neben einem Fossil, um die Größe zu ändern. Unter „Designs“ passt du Vorlagen an. Prüfe alle Blätter und drucke mit 100 %.",
        "Add specimens to the print job. Click the dimensions next to a specimen to change its label size. Customize templates in Designs. Check all sheets and print at 100% for accurate dimensions.",
      ),
      position: "right",
    });
  steps.push({
    target: "Einstellungen",
    title: t("Deine Sammlung sichern", "Back up your collection"),
    text: t(
      "Die Suche findet Einstellungen in allen Bereichen. Unter „Funktionen“ passt du die Seitenleiste an. „Daten & Sicherung“ sichert auch die Etikettenliste und deine Designs. Sichere die Fotos separat.",
      "Search across all settings. Customize the sidebar in Features. Data & backup also saves the label list and your designs. Back up photo files separately.",
    ),
    position: "right",
  });
  return steps;
}
