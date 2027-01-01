import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { mountPawikan } from "./games/pawikan.js";
import { mountMystery } from "./games/mystery.js";
import { mountReforest } from "./games/reforest.js";
import { mountLight } from "./games/light.js";
import {
  THEMES,
  partners,
  agencies,
  allCards,
  firstMoves,
  dates,
  dieoff,
  regenFraming,
  regenItems,
  ideas,
  sources,
  playConcepts,
  residencySlot,
  dieoff as dieoffData,
  regenItems as regenData,
} from "./data.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function linkify(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

function themeLabels(themes) {
  return themes.map((t) => THEMES[t] || t);
}

function cardById(id) {
  return allCards.find((c) => c.id === id);
}

function startSky() {
  const canvas = $("#stars");
  const ctx = canvas.getContext("2d");
  const stars = [];
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  function seed() {
    stars.length = 0;
    const count = Math.min(180, Math.floor((canvas.width * canvas.height) / 9000));
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.3 + 0.2,
        a: Math.random(),
        s: Math.random() * 0.015 + 0.003,
      });
    }
  }
  function draw(t = 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      const twinkle = reduceMotion ? star.a : 0.35 + Math.abs(Math.sin(t * star.s + star.a)) * 0.65;
      ctx.fillStyle = `rgba(255, 244, 220, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  }
  resize();
  seed();
  draw();
  window.addEventListener("resize", () => {
    resize();
    seed();
    if (reduceMotion) draw();
  });
}

function renderHero() {
  $("#hero-stats").innerHTML = [
    ["4", "playable games"],
    ["Palaruan", "playground studio"],
    ["38", "partner institutes"],
    ["13", "ocean agencies"],
  ]
    .map(([n, label]) => `<li><strong>${n}</strong><span>${label}</span></li>`)
    .join("");
}

function renderMoves() {
  $("#moves-list").innerHTML = firstMoves
    .map(
      (step, i) =>
        `<li><p class="eyebrow">Move ${i + 1}</p><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.detail)}</p></li>`
    )
    .join("");
}

function renderDates() {
  $("#date-line").innerHTML = dates
    .map(
      (d) =>
        `<li class="${d.tone === "closed" ? "closed" : ""} ${d.tone === "soon" ? "soon-date" : ""}"><time>${escapeHtml(d.date)}</time><h3>${escapeHtml(d.who)}</h3><p>${escapeHtml(d.what)}</p></li>`
    )
    .join("");
}

function renderDieoff() {
  $("#dieoff-stand").innerHTML = `<strong>Where things stand.</strong> ${escapeHtml(dieoff.stand)}`;
  $("#dieoff-timeline").innerHTML = dieoff.incidents
    .map(
      (item) => `<article class="event">
        <time>${escapeHtml(item.date)}</time>
        <strong>${escapeHtml(item.place)}</strong>
        <p>${escapeHtml(item.what)}</p>
        <a href="${item.href}" target="_blank" rel="noopener noreferrer">Source</a>
      </article>`
    )
    .join("");
  $("#dieoff-caveat").innerHTML = linkify(dieoff.caveat);
  $("#officials").innerHTML = dieoff.officials.map((item) => `<li>${linkify(item)}</li>`).join("");
  $("#sea-temp").innerHTML = dieoff.seaTemp.map((item) => `<p class="note">${linkify(item)}</p>`).join("");
  $("#hypo-board").innerHTML = dieoff.hypotheses
    .map(
      (h) => `<article class="hypo">
        <h3>${escapeHtml(h.title)}</h3>
        <p><strong>For.</strong> ${linkify(h.for)}</p>
        <p><strong>Against certainty.</strong> ${linkify(h.against)}</p>
        <p><strong>Still unknown.</strong> ${escapeHtml(h.unknown)}</p>
      </article>`
    )
    .join("");
  $("#help-list").innerHTML = dieoff.help
    .map((step) => `<li><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.detail)}</p></li>`)
    .join("");
}

function renderRegen(filter = "all") {
  $("#regen-framing").textContent = regenFraming;
  const grades = [
    ["all", "All grades"],
    ["proven", "Proven"],
    ["promising", "Promising"],
    ["speculative", "Speculative"],
  ];
  $("#grade-filters").innerHTML = grades
    .map(
      ([key, label]) =>
        `<button type="button" class="chip ${filter === key ? "is-on" : ""}" data-grade="${key}">${label}</button>`
    )
    .join("");
  const shown = regenItems.filter((item) => {
    if (filter === "all") return true;
    if (item.gradeKey === filter) return true;
    return item.extraGrade === filter;
  });
  $("#regen-grid").innerHTML = shown
    .map(
      (item) => `<article class="regen-card">
        <span class="grade grade-${item.gradeKey}">${escapeHtml(item.grade)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.body)}</p>
        ${item.people ? `<p><strong>People.</strong> ${escapeHtml(item.people)}</p>` : ""}
        <p>${item.sources.map((href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">Source</a>`).join(" · ")}</p>
      </article>`
    )
    .join("");
  $("#idea-grid").innerHTML = ideas
    .map((idea, i) => `<article class="idea"><p class="eyebrow">Idea ${i + 1}</p><h3>${escapeHtml(idea.title)}</h3><p>${escapeHtml(idea.detail)}</p></article>`)
    .join("");
}

function renderSources() {
  $("#source-grid").innerHTML = sources
    .map(
      (s) =>
        `<a href="${s.href}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}<span>${escapeHtml(s.href)}</span></a>`
    )
    .join("");
}

const partnerState = { theme: "all", query: "" };

function matchesCard(card) {
  const themeOk = partnerState.theme === "all" || card.themes.includes(partnerState.theme);
  const q = partnerState.query.trim().toLowerCase();
  if (!themeOk) return false;
  if (!q) return true;
  const blob = [card.name, card.status, card.does, card.route, card.open, card.pitch, card.place, card.extra]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return blob.includes(q);
}

function renderPartners() {
  const filters = [["all", "All"], ...Object.entries(THEMES)];
  $("#theme-filters").innerHTML = filters
    .map(([key, label]) => {
      const count = key === "all" ? allCards.length : allCards.filter((c) => c.themes.includes(key)).length;
      return `<button type="button" class="chip ${partnerState.theme === key ? "is-on" : ""}" data-theme="${key}">${label} · ${count}</button>`;
    })
    .join("");

  const max = Math.max(...Object.keys(THEMES).map((key) => allCards.filter((c) => c.themes.includes(key)).length));
  $("#theme-bars").innerHTML = Object.entries(THEMES)
    .map(([key, label]) => {
      const value = allCards.filter((c) => c.themes.includes(key)).length;
      return `<div class="bar"><span>${label}</span><span>${value}</span><i style="width:${(value / max) * 100}%"></i></div>`;
    })
    .join("");

  const shown = allCards.filter(matchesCard);
  $("#result-count").textContent = `${shown.length} card${shown.length === 1 ? "" : "s"} shown. Some partners carry more than one theme.`;
  $("#partner-grid").innerHTML = shown
    .map(
      (card) => `<button type="button" class="partner-card" data-id="${card.id}">
        <div class="tags">${themeLabels(card.themes).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}${card.soon ? '<span class="soon">Soon</span>' : ""}</div>
        <h3>${escapeHtml(card.name)}</h3>
        <p>${escapeHtml(card.status)}</p>
      </button>`
    )
    .join("");
}

function openDrawer(card) {
  if (!card) return;
  const drawer = $("#drawer");
  const backdrop = $("#drawer-backdrop");
  $("#drawer-body").innerHTML = `
    <p class="eyebrow">${themeLabels(card.themes).join(" · ")}</p>
    <h2 id="drawer-title">${escapeHtml(card.name)}</h2>
    <p class="note">${escapeHtml(card.place || "")}</p>
    <dl>
      <div><dt>Status</dt><dd>${escapeHtml(card.status)}</dd></div>
      <div><dt>${card.themes.includes("agency") ? "What it offers" : "What they do"}</dt><dd>${escapeHtml(card.does)}</dd></div>
      ${card.extra ? `<div><dt>More</dt><dd>${escapeHtml(card.extra)}</dd></div>` : ""}
      <div><dt>Contact route</dt><dd>${linkify(card.route)}</dd></div>
      <div><dt>Open calls</dt><dd>${escapeHtml(card.open)}</dd></div>
      <div><dt>Pitch angle</dt><dd>${escapeHtml(card.pitch)}</dd></div>
      ${card.researchPitch && card.researchPitch !== card.pitch ? `<div><dt>Research note from the source map</dt><dd>${escapeHtml(card.researchPitch)}</dd></div>` : ""}
    </dl>
    <p><button type="button" class="btn btn-ghost" data-focus-map="${card.id}">Show on map</button></p>
  `;
  drawer.hidden = false;
  backdrop.hidden = false;
  $("#drawer-close").focus();
}

function closeDrawer() {
  $("#drawer").hidden = true;
  $("#drawer-backdrop").hidden = true;
}

const mapState = {
  view: "ph",
  layers: { dieoff: true, partners: true, agencies: true },
};

let map;

function featureCollection(features) {
  return { type: "FeatureCollection", features };
}

function pointFeature(lng, lat, props) {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lng, lat] },
    properties: props,
  };
}

function partnerFeatures(view) {
  const features = [];
  for (const card of partners) {
    if (view === "world" || card.region === "ph") {
      features.push(
        pointFeature(card.lng, card.lat, { id: card.id, name: card.name, kind: "partner", blurb: card.status })
      );
    }
    if (view === "ph") {
      for (const site of card.phSites || []) {
        features.push(pointFeature(site.lng, site.lat, { id: card.id, name: site.name, kind: "partner", blurb: card.name }));
      }
    } else {
      for (const site of [...(card.phSites || []), ...(card.extraSites || [])]) {
        features.push(pointFeature(site.lng, site.lat, { id: card.id, name: site.name, kind: "partner", blurb: card.name }));
      }
    }
  }
  return features;
}

function agencyFeatures(view) {
  return agencies
    .filter((card) => (view === "ph" ? card.region === "ph" : true))
    .map((card) => pointFeature(card.lng, card.lat, { id: card.id, name: card.name, kind: "agency", blurb: card.status }));
}

function dieoffFeatures() {
  return dieoff.incidents.map((item, i) =>
    pointFeature(item.lng, item.lat, {
      id: `dieoff-${i}`,
      name: item.place,
      kind: "dieoff",
      blurb: `${item.date}. ${item.what}`,
      href: item.href,
    })
  );
}

function setMapData() {
  if (!map || !map.getSource("partners")) return;
  map.getSource("partners").setData(featureCollection(mapState.layers.partners ? partnerFeatures(mapState.view) : []));
  map.getSource("agencies").setData(featureCollection(mapState.layers.agencies ? agencyFeatures(mapState.view) : []));
  map.getSource("dieoff").setData(
    featureCollection(mapState.view === "ph" && mapState.layers.dieoff ? dieoffFeatures() : [])
  );
}

function flyToView() {
  if (!map) return;
  const duration = reduceMotion ? 0 : 900;
  if (mapState.view === "ph") {
    map.fitBounds([[116.2, 4.6], [127.2, 19.8]], { padding: 28, duration, maxZoom: 5.4 });
  } else {
    map.fitBounds([[-160, -42], [155, 66]], { padding: 24, duration, maxZoom: 2.2 });
  }
}

function showMapCard(props) {
  const card = $("#map-card");
  const linked = props.id && !String(props.id).startsWith("dieoff-") ? cardById(props.id) : null;
  card.hidden = false;
  card.innerHTML = `
    <p class="eyebrow">${props.kind === "dieoff" ? "Die-off incident" : props.kind === "agency" ? "Agency" : "Partner site"}</p>
    <h3>${escapeHtml(props.name)}</h3>
    <p>${escapeHtml(props.blurb || "")}</p>
    ${props.href ? `<p><a href="${props.href}" target="_blank" rel="noopener noreferrer">Source</a></p>` : ""}
    ${linked ? `<button type="button" class="btn btn-coral" data-open="${linked.id}">Open details</button>` : ""}
  `;
}

function showMapChoices(items) {
  const card = $("#map-card");
  card.hidden = false;
  card.innerHTML = `
    <p class="eyebrow">Several places here</p>
    <h3>Choose a marker</h3>
    <div class="map-choices">
      ${items.map((item, i) => `<button type="button" class="btn btn-ghost" data-choice="${i}">${escapeHtml(item.name)}</button>`).join("")}
    </div>`;
  card.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => showMapCard(items[Number(btn.dataset.choice)]));
  });
}

function nearbyMarkers(point) {
  const hits = map.queryRenderedFeatures(
    [[point.x - 16, point.y - 16], [point.x + 16, point.y + 16]],
    { layers: ["partners-pt", "agencies-pt", "dieoff-pt"] }
  );
  const seen = new Set();
  const items = [];
  for (const hit of hits) {
    const props = hit.properties;
    const key = `${props.id}|${props.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(props);
  }
  return items;
}

function initMap() {
  map = new maplibregl.Map({
    container: "map-canvas",
    style: "https://tiles.openfreemap.org/styles/dark",
    center: [122.0, 12.4],
    zoom: 5.15,
    attributionControl: true,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

  map.on("load", () => {
    map.addSource("partners", { type: "geojson", data: featureCollection([]) });
    map.addSource("agencies", { type: "geojson", data: featureCollection([]) });
    map.addSource("dieoff", { type: "geojson", data: featureCollection([]) });

    map.addLayer({
      id: "partners-glow",
      type: "circle",
      source: "partners",
      paint: { "circle-radius": 14, "circle-color": "#243CC8", "circle-opacity": 0.28 },
    });
    map.addLayer({
      id: "partners-pt",
      type: "circle",
      source: "partners",
      paint: { "circle-radius": 6, "circle-color": "#7dffe1", "circle-stroke-width": 1.5, "circle-stroke-color": "#fff4dc" },
    });
    map.addLayer({
      id: "agencies-pt",
      type: "circle",
      source: "agencies",
      paint: { "circle-radius": 6, "circle-color": "#243CC8", "circle-stroke-width": 1.5, "circle-stroke-color": "#fff4dc" },
    });
    map.addLayer({
      id: "dieoff-pt",
      type: "circle",
      source: "dieoff",
      paint: { "circle-radius": 8, "circle-color": "#FF7A3D", "circle-stroke-width": 1.5, "circle-stroke-color": "#fff4dc" },
    });

    for (const layer of ["partners-pt", "agencies-pt", "dieoff-pt"]) {
      map.on("mouseenter", layer, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layer, () => {
        map.getCanvas().style.cursor = "";
      });
    }
    map.on("click", (e) => {
      const items = nearbyMarkers(e.point);
      if (items.length === 1) showMapCard(items[0]);
      else if (items.length > 1) showMapChoices(items);
    });
    setMapData();
    flyToView();
  });

  $("#layer-toggles").innerHTML = [
    ["dieoff", "Die-off"],
    ["partners", "Partners"],
    ["agencies", "Agencies"],
  ]
    .map(([key, label]) => `<button type="button" class="layer-btn is-on" data-layer="${key}">${label}</button>`)
    .join("");
  $("#map-legend").textContent =
    "Coral markers: die-off incidents. Seafoam: partner sites. Cobalt: government and intergovernmental agencies. Philippines view shows local sites; world view shows global institutes.";
}

function focusCardOnMap(id) {
  const card = cardById(id);
  if (!card || !map) return;
  closeDrawer();
  const wantWorld = card.region !== "ph";
  if (wantWorld && mapState.view !== "world") {
    mapState.view = "world";
    $$(".seg-btn").forEach((btn) => btn.classList.toggle("is-on", btn.dataset.view === "world"));
    setMapData();
  }
  if (!wantWorld && mapState.view !== "ph") {
    mapState.view = "ph";
    $$(".seg-btn").forEach((btn) => btn.classList.toggle("is-on", btn.dataset.view === "ph"));
    setMapData();
  }
  map.easeTo({ center: [card.lng, card.lat], zoom: wantWorld ? 3.2 : 6.2, duration: reduceMotion ? 0 : 800 });
  showMapCard({ id: card.id, name: card.name, kind: card.themes.includes("agency") ? "agency" : "partner", blurb: card.status });
  $("#map").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
}

function renderResidencies() {
  $("#residency-note").textContent = residencySlot.note;
  $("#residency-top").innerHTML = residencySlot.top
    .map(
      (item, i) => `<article class="idea featured">
        <p class="eyebrow">Top ${i + 1}</p>
        <h3>${escapeHtml(item.who)}</h3>
        <p class="when">${escapeHtml(item.when)}</p>
        <p>${escapeHtml(item.pitch)}</p>
        <p><a href="${item.href}" target="_blank" rel="noopener noreferrer">Open call page</a></p>
      </article>`
    )
    .join("");
  $("#residency-groups").innerHTML = residencySlot.groups
    .map(
      (group) => `<div class="residency-group">
        <h3>${escapeHtml(group.title)}</h3>
        <div class="residency-grid">${group.items
          .map(
            (item) => `<article class="idea">
              <h3>${escapeHtml(item.who)}</h3>
              <p>${escapeHtml(item.detail)}</p>
              <p><a href="${item.href}" target="_blank" rel="noopener noreferrer">Source</a></p>
            </article>`
          )
          .join("")}</div>
      </div>`
    )
    .join("");
  $("#residency-unconfirmed").textContent = residencySlot.unconfirmed;
}

const gameLinks = {
  "strand-reporter": "#pawikan",
  "guess-cause": "#mystery",
  "reef-sandbox": "#reforest-game",
  "living-light": "#living-light",
};

function renderPlay() {
  $("#play-grid").innerHTML = playConcepts
    .filter((item) => gameLinks[item.id])
    .map(
      (item) => `<a class="play-card" href="${gameLinks[item.id]}">
        <p class="eyebrow">${escapeHtml(item.kind)}</p>
        <h3>${escapeHtml(item.title === "Pawikan reporter" ? "Pawikan Watch" : item.title === "Guess the cause" ? "Mystery of the Sibuyan Sea" : item.title === "Reef regeneration sandbox" ? "Reforest the Sea" : item.title)}</h3>
        <p>${escapeHtml(item.blurb)}</p>
        <span class="tag">Play now</span>
      </a>`
    )
    .join("");
}

function openPlay(id) {
  const concept = playConcepts.find((item) => item.id === id);
  const stage = $("#play-stage");
  if (!concept) return;
  stage.hidden = false;
  const sketches = {
    "strand-reporter": strandSketch,
    "guess-cause": guessSketch,
    "reef-sandbox": reefSketch,
    "living-light": lightSketch,
  };
  stage.innerHTML = `
    <p class="eyebrow">${escapeHtml(concept.kind)}</p>
    <h3>${escapeHtml(concept.title)}</h3>
    <p class="note">${escapeHtml(concept.blurb)}</p>
    <p class="note">Drawn from: ${escapeHtml(concept.drawnFrom)}</p>
    ${concept.playable ? sketches[id]() : "<p>This card is a concept for Palaruan. A fuller toy can come later.</p>"}
  `;
  stage.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  bindSketch(id);
}

function strandSketch() {
  return `<form class="sketch" id="strand-form">
    <p>Practice only. Official advice: photograph from a distance, do not handle or eat carcasses, and report to DENR, the local government or the Philippine Coast Guard.</p>
    <label>Place <input name="place" required placeholder="Town or shore" /></label>
    <label>Date <input name="date" type="date" required /></label>
    <label>What did you see? <input name="what" required placeholder="Turtle, dolphin, fish…" /></label>
    <label class="check"><input name="photo" type="checkbox" /> I photographed from a distance</label>
    <label class="check"><input name="touch" type="checkbox" /> I did not handle the animal</label>
    <button class="btn btn-coral" type="submit">Make a practice report</button>
    <p class="sketch-out" id="strand-out" hidden></p>
  </form>`;
}

function guessSketch() {
  return `<div class="sketch" id="guess-game">
    <p>Pick the explanation that feels strongest, then read the board. The winning move is to keep every hypothesis open.</p>
    <div class="filters">${dieoffData.hypotheses
      .map((h, i) => `<button type="button" class="chip" data-guess="${i}">${escapeHtml(h.title)}</button>`)
      .join("")}</div>
    <div id="guess-out" class="sketch-out" hidden></div>
  </div>`;
}

function reefSketch() {
  const proven = regenData.filter((item) => item.gradeKey === "proven");
  return `<div class="sketch" id="reef-game">
    <p>Tap proven methods to plant them on the sandbox reef. Speculative tools stay off the board.</p>
    <div class="filters">${proven
      .map((item) => `<button type="button" class="chip" data-plant="${item.id}">${escapeHtml(item.title)}</button>`)
      .join("")}</div>
    <div class="reef-bed" id="reef-bed" aria-live="polite">Empty sand. Start with what already works.</div>
  </div>`;
}

function lightSketch() {
  return `<div class="sketch" id="light-game">
    <p>Coral larvae choose where to settle partly by light colour. In one study, <em>Acropora millepora</em> settled more under blue and green light and less under red.</p>
    <div class="filters">
      <button type="button" class="chip" data-light="blue">Blue</button>
      <button type="button" class="chip" data-light="green">Green</button>
      <button type="button" class="chip" data-light="red">Red</button>
    </div>
    <div class="light-pool" id="light-pool">Choose a light.</div>
  </div>`;
}

function bindSketch(id) {
  if (id === "strand-reporter") {
    $("#strand-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      const out = $("#strand-out");
      const ready = data.get("photo") && data.get("touch");
      out.hidden = false;
      out.textContent = ready
        ? `Practice report saved on this page only: ${data.get("what")} at ${data.get("place")} on ${data.get("date")}. A real sighting still goes to DENR, the local government or the Philippine Coast Guard.`
        : "The practice card asks for a distant photo and no handling, matching the official advice.";
    });
  }
  if (id === "guess-cause") {
    $$("[data-guess]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const h = dieoffData.hypotheses[Number(btn.dataset.guess)];
        const out = $("#guess-out");
        out.hidden = false;
        out.innerHTML = `<strong>${escapeHtml(h.title)}</strong><p>For: ${escapeHtml(h.for)}</p><p>Against certainty: ${escapeHtml(h.against)}</p><p>Still unknown: ${escapeHtml(h.unknown)}</p><p>The cause remains unconfirmed.</p>`;
      })
    );
  }
  if (id === "reef-sandbox") {
    const planted = new Set();
    $$("[data-plant]").forEach((btn) =>
      btn.addEventListener("click", () => {
        planted.add(btn.dataset.plant);
        btn.classList.add("is-on");
        const names = regenData.filter((item) => planted.has(item.id)).map((item) => item.title);
        $("#reef-bed").textContent = names.length
          ? `Sandbox reef: ${names.join(" · ")}. Community care stays part of the method.`
          : "Empty sand.";
      })
    );
  }
  if (id === "living-light") {
    $$("[data-light]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const color = btn.dataset.light;
        const pool = $("#light-pool");
        pool.dataset.light = color;
        pool.textContent =
          color === "red"
            ? "Red light: fewer larvae settled in the cited study."
            : `${color[0].toUpperCase()}${color.slice(1)} light: more larvae settled in the cited study.`;
      })
    );
  }
}

function bindUi() {
  const nav = $("#nav");
  const toggle = $(".nav-toggle");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    nav.hidden = open;
  });
  $$("#nav a").forEach((a) =>
    a.addEventListener("click", () => {
      if (window.innerWidth < 760) {
        nav.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
      }
    })
  );
  const syncNav = () => {
    if (window.innerWidth >= 760) {
      nav.hidden = false;
      toggle.setAttribute("aria-expanded", "false");
    } else if (toggle.getAttribute("aria-expanded") !== "true") {
      nav.hidden = true;
    }
  };
  syncNav();
  window.addEventListener("resize", syncNav);

  document.addEventListener("click", (e) => {
    const themeBtn = e.target.closest("[data-theme]");
    if (themeBtn) {
      partnerState.theme = themeBtn.dataset.theme;
      renderPartners();
    }
    const gradeBtn = e.target.closest("[data-grade]");
    if (gradeBtn) renderRegen(gradeBtn.dataset.grade);
    const cardBtn = e.target.closest(".partner-card");
    if (cardBtn) openDrawer(cardById(cardBtn.dataset.id));
    const openBtn = e.target.closest("[data-open]");
    if (openBtn) openDrawer(cardById(openBtn.dataset.open));
    const focusBtn = e.target.closest("[data-focus-map]");
    if (focusBtn) focusCardOnMap(focusBtn.dataset.focusMap);
    const viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      mapState.view = viewBtn.dataset.view;
      $$(".seg-btn").forEach((btn) => btn.classList.toggle("is-on", btn === viewBtn));
      setMapData();
      flyToView();
      $("#map-card").hidden = true;
    }
    const layerBtn = e.target.closest("[data-layer]");
    if (layerBtn) {
      const key = layerBtn.dataset.layer;
      mapState.layers[key] = !mapState.layers[key];
      layerBtn.classList.toggle("is-on", mapState.layers[key]);
      setMapData();
    }
  });

  $("#partner-search").addEventListener("input", (e) => {
    partnerState.query = e.target.value;
    renderPartners();
  });
  $("#drawer-close").addEventListener("click", closeDrawer);
  $("#drawer-backdrop").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });
}

startSky();
renderHero();
renderPlay();
mountPawikan($("#pawikan-root"));
mountMystery($("#mystery-root"));
mountReforest($("#reforest-root"));
mountLight($("#light-root"));
renderResidencies();
renderMoves();
renderDates();
renderDieoff();
renderRegen();
renderSources();
renderPartners();
bindUi();
initMap();
