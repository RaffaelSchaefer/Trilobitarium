const menu = document.querySelector(".menu");
const header = menu.closest("header");
menu.hidden = false;
function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.querySelector("path").setAttribute("d", open ? "M5 5l14 14M5 19 19 5" : "M3 8h18M3 16h18");
}

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("click", (event) => {
  if (menu.getAttribute("aria-expanded") === "true" && !menu.contains(event.target)) setMenu(false);
});
header.addEventListener("focusout", (event) => {
  // Bei einem Klick ohne Fokusziel entscheidet erst der click-Handler.
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
// WebKit fokussiert den Menüknopf bei einem Mausklick nicht automatisch.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

const language = document.documentElement.lang;
const t = (de, en) => language === "en" ? en : de;

// Bei einem Sprachwechsel bleiben Abschnitt und ausgewählte App-Ansicht erhalten.
const screens = [...document.querySelectorAll(".screen")];
const switchLanguage = document.querySelector(".languages a:not([aria-current])");
function updateLanguageLink(group) {
  const target = new URL(switchLanguage.href);
  target.hash = location.hash;
  const section = document.getElementById(location.hash.slice(1));
  const selected = group || section?.closest(".tour, .steps") || (section?.matches(".walkthrough") && section.querySelector(".steps"));
  if (selected) {
    target.hash = selected.querySelector("input:checked").id;
  } else if (!location.hash || location.hash === "#start") {
    const view = document.querySelector(".view input:checked");
    if (!view.defaultChecked) target.hash = view.id;
  }
  switchLanguage.href = target;
}
function selectView() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".view input, .step input")) target.checked = true;
  const answer = target?.closest("details");
  if (answer) answer.open = true;
  updateLanguageLink();
}
selectView();
addEventListener("hashchange", selectView);
for (const group of document.querySelectorAll(".tour, .steps")) {
  group.addEventListener("change", () => updateLanguageLink(group));
}
// Auch eine direkt aufgeklappte Frage in der anderen Sprache wieder öffnen.
for (const answer of document.querySelectorAll(".faq details[id]")) {
  answer.addEventListener("toggle", () => {
    if (answer.open) switchLanguage.hash = answer.id;
    else if (switchLanguage.hash === "#" + answer.id) switchLanguage.hash = "fragen";
  });
}

// Bildnummern verlinken die Originaleinträge im Mineralienatlas.
const fossils = [
  ["1586100477", "Eldredgeops rana", "Penn Dixie Fossil Park, Hamburg, New York, USA · 18 mm",
    t("Eingerollter Trilobit mit deutlich sichtbaren Augenlinsen", "Enrolled trilobite with individual eye lenses visible")],
  ["1586510252", "Asaphus (Neoasaphus) kowalewskii",
    t("Steinbruch Lomokha, Russland · ca. 90 mm", "Lomokha quarry, Russia · approx. 90 mm"),
    t("Trilobit mit langen Augenstielen", "Trilobite with long eyestalks")],
  ["1762274303", "Sao hirsuta", t("Plazy, Skryje, Tschechien · ca. 15 × 7 mm", "Plazy, Skryje, Czechia · approx. 15 × 7 mm"),
    t("Goldgelber Trilobit im dunklen Gestein", "Golden yellow trilobite on dark rock")],
  ["1586511286", "Conocoryphe sulzeri", t("Jince, Tschechien · ca. 38 mm", "Jince, Czechia · approx. 38 mm"),
    t("Vollständiger Panzer in graublauem Gestein", "Complete exoskeleton in blue-grey rock")],
  ["1586362864", "Geesops schlotheimi", t("Gees, Gerolstein, Deutschland · Bildhöhe ca. 8 mm", "Gees, Gerolstein, Germany · frame height approx. 8 mm"),
    t("Nahaufnahme der einzelnen Linsen des Auges", "Close-up of the individual lenses of the eye")],
  ["1586443382", "Morocops torkozensis", t("Tadachat, Assa, Marokko · Ø ca. 31 mm", "Tadachat, Assa, Morocco · approx. 31 mm across"),
    t("Eingerollter Trilobit mit deutlich erkennbaren Segmenten", "Enrolled trilobite with clearly defined segments")],
];
const viewer = document.querySelector("dialog");
const enlarged = viewer.querySelector("img");
const frame = viewer.querySelector(".photo-frame");
const zoom = viewer.querySelector("[aria-pressed]");
const title = viewer.querySelector(".viewer-actions span");
const copy = viewer.querySelector(".viewer-copy");
const gallery = document.querySelector(".gallery");
const tourLink = document.querySelector(".actions .secondary");
let active;
let photoIndex = 0;
let trigger;
function setZoom(original) {
  zoom.setAttribute("aria-pressed", String(original));
  enlarged.classList.toggle("original", original);
  if (original) {
    frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
    frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
  }
}

function setTitle(name, position, total) {
  const counter = document.createElement("small");
  counter.textContent = position + " / " + total;
  title.replaceChildren(counter, "  " + name);
}
function displayScreen(link) {
  active = link;
  setZoom(false);
  const group = screenGroup(link);
  const item = link.closest(".view, .step, figure");
  const name = link.dataset.title || item.querySelector(".step strong, .view > label").textContent;
  setTitle(name, group.indexOf(link) + 1, group.length);
  copy.textContent = item.querySelector(".tour-copy").textContent;
  enlarged.alt = link.querySelector("img").alt;
  enlarged.src = link.href;
}
function screenGroup(link) {
  return [...link.closest(".tour, .steps, .guide-views").querySelectorAll(".screen")];
}
function displayPhoto() {
  active = gallery;
  setZoom(false);
  const [id, name, caption, alt] = fossils[photoIndex];
  setTitle(name, photoIndex + 1, fossils.length);
  const source = document.createElement("a");
  source.href = "https://www.mineralienatlas.de/lexikon/index.php/Bildanzeige?pict=" + id;
  source.textContent = "© Klaus Schäfer · Mineralienatlas";
  copy.replaceChildren(caption + " · ", source);
  enlarged.src = new URL("fossils/" + id + ".webp", document.querySelector(".brand img").src);
  enlarged.alt = name + " – " + alt;
}
function stepImage(delta) {
  if (active === gallery) {
    photoIndex = (photoIndex + delta + fossils.length) % fossils.length;
    displayPhoto();
    return;
  }
  const group = screenGroup(active);
  const index = (group.indexOf(active) + delta + group.length) % group.length;
  displayScreen(group[index]);
}
zoom.addEventListener("click", () => setZoom(!enlarged.classList.contains("original")));
viewer.querySelector(".prev").addEventListener("click", () => stepImage(-1));
viewer.querySelector(".next").addEventListener("click", () => stepImage(1));
viewer.addEventListener("keydown", (event) => {
  if (enlarged.classList.contains("original")) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    stepImage(event.key === "ArrowLeft" ? -1 : 1);
  }
});
viewer.addEventListener("close", () => {
  setZoom(false);
  if (active !== gallery && !trigger.matches("[data-screen]")) {
    const group = active.closest(".tour, .steps");
    if (group) {
      active.closest(".view, .step").querySelector("input").checked = true;
      updateLanguageLink(group);
    }
    if (trigger !== tourLink) active.focus({ preventScroll: true });
  }
});
viewer.querySelector(".close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});
for (const link of [...screens, ...document.querySelectorAll("[data-screen]"), tourLink, gallery, document.querySelector(".credits")]) {
  link.addEventListener("click", (event) => {
    if (!viewer.showModal || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    trigger = link;
    if (link === gallery || link.matches(".credits")) {
      photoIndex = 0;
      displayPhoto();
    } else {
      let screen = link;
      if (link === tourLink) screen = document.querySelector(".view input:checked ~ .window .screen");
      if (link.dataset.screen) screen = document.getElementById(link.dataset.screen).closest(".view").querySelector(".screen");
      displayScreen(screen);
    }
    viewer.showModal();
  });
}
new ResizeObserver(() => {
  if (!enlarged.classList.contains("original")) {
    zoom.hidden = enlarged.clientWidth >= enlarged.naturalWidth;
  }
}).observe(enlarged);

// Die statischen Links bleiben bei API-Limits und unvollständigen Releases erhalten.
async function updateDownloads() {
  const repository = "RaffaelSchaefer/Trilobitarium";
  const response = await fetch("https://api.github.com/repos/" + repository + "/releases/latest");
  if (!response.ok) return;
  const { tag_name: tag, assets } = await response.json();
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) return;
  const version = tag.slice(1);
  // Ein zwischengespeichertes älteres Release darf die statischen Links nicht zurücksetzen.
  const shipped = document.getElementById("release").textContent.split(" ").at(-1);
  if (version.localeCompare(shipped, "en", { numeric: true }) < 0) return;
  const files = [
    ["windows", "Trilobitarium_" + version + "_x64-setup.exe"],
    ["mac", "Trilobitarium_" + version + "_aarch64.dmg"],
    ["linux", "Trilobitarium_" + version + "_amd64.AppImage"],
  ];
  const releases = files.map(([platform, file]) => {
    const asset = assets.find((item) => item.name === file);
    if (!asset?.size) return null;
    return { platform, file, size: asset.size };
  });
  if (releases.includes(null)) return;
  const sizeFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  for (const { platform, file, size } of releases) {
    document.getElementById(platform + "-link").href =
      "https://github.com/" + repository + "/releases/download/" + tag + "/" + file;
    document.getElementById(platform + "-size").textContent = sizeFormat.format(size / 1e6) + " MB";
    if (platform === "linux") {
      const [allow, run] = document.querySelectorAll("#linux-commands code");
      allow.textContent = "chmod +x " + file;
      run.textContent = "./" + file;
    }
  }
  const zip = "Trilobitarium-" + version + "-Windows-x64.zip";
  const zipLink = document.getElementById("zip-link");
  zipLink.hidden = !assets.some(asset => asset.name === zip && asset.size);
  zipLink.href = "https://github.com/" + repository + "/releases/download/" + tag + "/" + zip;
  document.getElementById("release").textContent = "Version " + version;
}
updateDownloads().catch(() => {});

// Die Beispiele stammen aus der Druckausgabe der App.
const controls = document.querySelector(".controls");
const template = document.getElementById("template");
const proof = document.querySelector(".proof figure");
const labelImage = proof.querySelector("img");
function showLabel() {
  const size = controls.querySelector(":checked[type=radio]").value;
  const [width, height] = size.split("x").map(Number);
  const preset = template.selectedOptions[0];
  const caption = "Phacops rana, TR-0042, " + preset.textContent + ", " + width + " × " + height + " mm";
  const description = [caption, preset.dataset.description].filter(Boolean).join(". ");
  labelImage.src = new URL(template.value + "-" + size + ".webp", labelImage.src);
  labelImage.alt = description;
  labelImage.width = width * 20;
  labelImage.height = height * 20;
  proof.style.setProperty("--s", width / 55);
  proof.style.setProperty("--ratio", height / width * 100 + "%");
  proof.dataset.x = width + " mm";
  proof.dataset.y = height + " mm";
  document.querySelector(".label-demo [role=status]").textContent = description;
}
controls.addEventListener("change", showLabel);
controls.hidden = false;
showLabel();

// Der kleine Katalog wird erst geladen, wenn die Suche in die Nähe des Bildschirms kommt.
const lookup = document.querySelector(".lookup");
const query = document.getElementById("query");
const facts = lookup.querySelector(".facts");
const missing = lookup.querySelector(".missing");
const alternatives = lookup.querySelector(".alternatives");
const choices = alternatives.querySelector("[role=group]");
const noMatch = missing.textContent;
// Die Breiten und Namen folgen der Zeitskala der App (Paläozoikum, Ma).
const ages = document.querySelector(".ages");
const periods = [...ages.children];
const boundaries = [538.8, 486.85, 443.1, 419.62, 358.86, 298.9, 251.902];
const oldest = boundaries[0];
const youngest = boundaries.at(-1);
const span = oldest - youngest;
function displayTaxon(entry, message = noMatch) {
  facts.hidden = !entry;
  missing.hidden = !!entry;
  if (!entry) {
    missing.textContent = message;
    return;
  }
  const { id, name, older, younger, count } = entry;
  facts.querySelector("h3").textContent = name;
  facts.querySelector("a").href = "https://paleobiodb.org/data1.2/taxa/single.json?id=" + id + "&show=app&vocab=pbdb";
  const format = value => value.toLocaleString(language);
  document.getElementById("range").textContent = format(older) + "–" + format(younger);
  document.getElementById("records").textContent = format(count);
  const names = periods.filter((period, i) => older > boundaries[i + 1] && younger < boundaries[i])
    .map(period => period.title);
  document.getElementById("period").textContent = names.length > 1 ? names[0] + "–" + names.at(-1) : names[0];
  ages.style.setProperty("--start", (oldest - older) / span * 100 + "%");
  ages.style.setProperty("--end", (younger - youngest) / span * 100 + "%");
}

function compareTaxa(entries) {
  facts.hidden = missing.hidden = true;
  for (const entry of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    const number = document.createElement("span");
    number.textContent = "PBDB " + entry.id;
    button.append(entry.name, number);
    button.addEventListener("click", () => {
      for (const option of choices.children) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      displayTaxon(entry);
    });
    choices.append(button);
  }
  alternatives.hidden = false;
}

async function loadCatalogue() {
  const response = await fetch(lookup.dataset.catalogue);
  if (!response.ok) return;
  const rows = await response.json();
  const normalise = text => text.trim().toLowerCase().replace(/\s+/g, " ");
  const directory = rows.map(([id, name, older, younger, count, ...aliases]) => ({
    id, name, older, younger, count, labels: [name, ...aliases], terms: [name, ...aliases].map(normalise),
  }));
  // Auch ohne Untergattung kann derselbe Name zu mehreren PBDB-Einträgen führen.
  const byName = new Map();
  for (const entry of directory) {
    for (const term of entry.terms) {
      for (const key of [term, term.replace(/ \([a-z-]+\) /, " ")]) {
        if (!byName.has(key)) byName.set(key, []);
        const entries = byName.get(key);
        if (!entries.includes(entry)) entries.push(entry);
      }
    }
  }
  const qualifier = /[?？/]|\b(?:cf|aff|sp|spp|indet|nr)\b/;
  const examples = lookup.querySelector(".examples");
  const suggestions = document.createElement("datalist");
  suggestions.id = "matches";
  lookup.append(suggestions);
  query.setAttribute("list", suggestions.id);

  function search() {
    const value = normalise(query.value) || "phacops rana";
    suggestions.replaceChildren();
    alternatives.hidden = true;
    choices.replaceChildren();
    const firstWord = value.split(" ")[0];
    const uncertain = qualifier.test(value);
    if (uncertain && (qualifier.test(firstWord) || /^[a-z-]+ \(?[?？]+\)?$/.test(value))) {
      return displayTaxon(null, t(
        "Die Gattung ist unsicher. Suche nach einer bekannten Familie oder Ordnung.",
        "The genus is uncertain. Try a known family or order."
      ));
    }
    const exact = byName.get(uncertain ? firstWord : value) ?? [];
    if (exact.length > 1) return compareTaxa(exact);
    if (exact.length === 1) return displayTaxon(exact[0]);
    if (uncertain) return displayTaxon(null);
    const matches = directory.filter(entry => entry.terms.some(term => term.startsWith(value))).slice(0, 8);
    if (!matches.length && value.includes(" ") && byName.has(firstWord)) {
      displayTaxon(null, t("Kein Eintrag für diese Art. ", "No record for this species. "));
      const button = document.createElement("button");
      const genus = firstWord[0].toUpperCase() + firstWord.slice(1);
      button.textContent = t("Gattung anzeigen", "Show genus") + " (" + genus + ")";
      button.addEventListener("click", () => {
        query.value = genus;
        query.focus();
        search();
      });
      missing.append(button);
      return;
    }
    suggestions.replaceChildren(...matches.map(entry => {
      const index = entry.terms.findIndex(term => term.startsWith(value));
      return new Option(entry.name, entry.labels[index]);
    }));
    displayTaxon(matches[0]);
  }
  query.addEventListener("input", search);
  for (const button of examples.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      query.value = button.textContent;
      search();
    });
  }
  search();
  query.parentElement.hidden = false;
  examples.hidden = false;
}
const nearSearch = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  nearSearch.disconnect();
  loadCatalogue().catch(() => {}); // Bei fehlender Verbindung bleibt die statische Fundzeit erhalten.
}, { rootMargin: "600px" });
nearSearch.observe(lookup);
