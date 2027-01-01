import {
  WADA_PALETTES,
  COSTA_RICA_MIRROR,
  REAL_DATA_BENCHMARKS,
  CITIZEN_SCIENCE_PLATFORMS,
} from "./regrowth-data.js";
import {
  GRID_COLS,
  GRID_ROWS,
  createInitialState,
  applyMpaTarget,
  toggleTileAction,
  triggerBleachingShock,
  stepYear,
  computeMetrics,
} from "./regrowth-engine.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let themeMode = localStorage.getItem("dagat-regrowth-theme") || "dark";
let state = createInitialState({
  mpaPct: 20,
  levyPct: 2.5,
  stewardshipPct: 60,
  rightZone: true,
  bleaching: "realistic",
  seed: 42,
});

let playing = false;
let timerId = null;
let hoverTile = null;
let animTime = 0;
let soundOn = false;
let audioCtx = null;

function playTone(freq, dur = 0.09, type = "sine", vol = 0.035) {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = vol;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.stop(audioCtx.currentTime + dur);
  } catch {}
}

function lerpHex(hexA, hexB, t) {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * c);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * c);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * c);
  return `rgb(${r},${g},${bl})`;
}

// Ambient fish particles rendered on the underwater canvas
const fishPool = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 0.173) % 1,
  y: 0.36 + ((i * 0.291) % 0.56),
  vx: (i % 2 === 0 ? 1 : -1) * (0.015 + (i % 5) * 0.005),
  size: 2.5 + (i % 3) * 1.1,
  phase: i * 1.3,
}));

function applyTheme(mode) {
  themeMode = mode === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", themeMode);
  localStorage.setItem("dagat-regrowth-theme", themeMode);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = themeMode === "dark" ? "Sunlit light mode" : "Abyssal dark mode";
}

function palette() {
  return WADA_PALETTES[themeMode] || WADA_PALETTES.dark;
}

function renderStaticSections() {
  // Costa Rica Mirror table
  const mirrorBody = document.getElementById("mirror-rows");
  if (mirrorBody) {
    mirrorBody.innerHTML = COSTA_RICA_MIRROR.levers
      .map(
        (l) => `<tr>
          <td>${l.land}</td>
          <td><strong>${l.sea}</strong></td>
          <td>${l.effect}</td>
        </tr>`
      )
      .join("");
  }

  const caveatEl = document.getElementById("cr-caveat");
  if (caveatEl) {
    caveatEl.innerHTML = `<strong>Fact-check on the viral Costa Rica claim ("21% in 1987 → 59% today"):</strong>
      ${COSTA_RICA_MIRROR.claimCheck.detail}
      <div style="margin-top:6px;">
        ${COSTA_RICA_MIRROR.claimCheck.sources
          .map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`)
          .join(" · ")}
      </div>`;
  }

  // Provenance / real data benchmarks
  const benchBody = document.getElementById("benchmark-rows");
  if (benchBody) {
    benchBody.innerHTML = REAL_DATA_BENCHMARKS.map(
      (b) => `<tr>
        <td><strong>${b.metric}</strong></td>
        <td>${b.scope}</td>
        <td><a href="${b.url}" target="_blank" rel="noopener noreferrer">${b.source}</a></td>
      </tr>`
    ).join("");
  }

  // Citizen science modal cards
  const csGrid = document.getElementById("citizen-grid");
  if (csGrid) {
    csGrid.innerHTML = CITIZEN_SCIENCE_PLATFORMS.map(
      (p) => `<div class="citizen-card">
        <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--mpa);margin-bottom:4px;">${p.tag}</div>
        <h3>${p.name}</h3>
        <p style="margin:0;color:var(--text-muted);">${p.what}</p>
        <ol>${p.how.map((step) => `<li>${step}</li>`).join("")}</ol>
        <a class="btn btn-primary" style="display:inline-block;text-decoration:none;" href="${p.url}" target="_blank" rel="noopener noreferrer">Open ${p.name.split(" ")[0]} ↗</a>
      </div>`
    ).join("");
  }
}

function updateHud() {
  const m = computeMetrics(state);
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  const baseCover = state.history[0]?.totalHabitatCoverPct ?? m.totalHabitatCoverPct;
  const delta = m.totalHabitatCoverPct - baseCover;
  const coverEl = document.getElementById("kpi-cover");
  if (coverEl) {
    const sign = delta > 0.05 ? "+" : "";
    const cls = delta >= 0 ? "pos" : "neg";
    coverEl.innerHTML = `${m.totalHabitatCoverPct.toFixed(1)}%${m.year > 0 ? `<span class="kpi-delta ${cls}">${sign}${delta.toFixed(1)}pp</span>` : ""}`;
  }
  set("kpi-cover-sub", `Coral ${m.coralCoverPct}% · Mangrove ${m.mangroveCoverPct}% · Seagrass ${m.seagrassCoverPct}%`);
  set("kpi-year", `Year ${m.year} / 30`);
  set("kpi-dhw", `NOAA DHW ${m.dhw.toFixed(1)} °C-wks · ${m.alertLevel}`);
  set("kpi-biomass", `${m.mpaBiomass.toFixed(0)} / ${m.fishedBiomass.toFixed(0)}`);
  set("kpi-biomass-sub", `t/km² (MPA vs fished) · Spillover +${m.totalSpillover.toFixed(1)}`);
  set("kpi-income", `${m.fisherIncomeIndex.toFixed(0)}`);
  set("kpi-income-sub", `Levy ₱${m.levyRevenueM}M/yr · Compliance ${m.compliancePct}%`);

  // Sync slider labels
  set("val-mpa", `${state.policy.mpaPct}%`);
  set("val-levy", `${state.policy.levyPct.toFixed(1)}%`);
  set("val-steward", `${state.policy.stewardshipPct}% to stewards`);
  set("val-survival", state.policy.rightZone ? "76% survival (Right species & zone)" : "15% survival (Wrong-zone monoculture)");

  const mpaSlider = document.getElementById("slider-mpa");
  if (mpaSlider) mpaSlider.value = String(state.policy.mpaPct);
  const levySlider = document.getElementById("slider-levy");
  if (levySlider) levySlider.value = String(state.policy.levyPct);
  const stewardSlider = document.getElementById("slider-steward");
  if (stewardSlider) stewardSlider.value = String(state.policy.stewardshipPct);
  const rzCheck = document.getElementById("toggle-right-zone");
  if (rzCheck) rzCheck.checked = state.policy.rightZone;

  document.querySelectorAll("[data-bleaching]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-bleaching") === state.policy.bleaching);
  });

  // Live verdict
  const vBox = document.getElementById("verdict-box");
  if (vBox) {
    let note = "Adjust protection, damage levy, and stewardship pay, or click tiles directly to draw your Apo-style sanctuary.";
    if (m.year >= 5 && m.totalSpillover > 2) {
      note = `Spillover active (+${m.totalSpillover.toFixed(1)} t/km²/yr exporting to fished reefs). Healthy herbivores help coral rebound after NOAA heatwaves.`;
    } else if (m.year > 0 && state.policy.mpaPct > 0 && m.totalSpillover === 0) {
      note = `Inside the 5-year Apo Island spillover lag (Year ${m.year}). Stewardship pay (${m.compliancePct}% compliance) keeps fishers whole until biomass spills over.`;
    }
    if (m.dhw >= 8) {
      note = `NOAA Alert Level 2 heatwave (DHW ${m.dhw} °C-wks)! ${m.bleachedReefPct}% of reef coral is bleaching. Clean mangrove-buffered water and herbivores speed recovery.`;
    } else if (!state.policy.rightZone && m.year >= 3) {
      note = `Wrong-zone Rhizophora monoculture active: only 15% survival and mudflat planting is smothering nearshore seagrass.`;
    }
    vBox.textContent = note;
  }

  renderChart();
}

function renderChart() {
  const svg = document.getElementById("regrowth-chart");
  if (!svg) return;
  const pal = palette();
  const hist = state.history;
  const W = 720;
  const H = 185;
  const padL = 38;
  const padR = 54;
  const padT = 16;
  const padB = 26;
  const cw = W - padL - padR;
  const ch = H - padT - padB;
  const maxYear = Math.max(30, hist[hist.length - 1]?.year || 30);

  const x = (yr) => padL + (yr / maxYear) * cw;
  const y = (pct) => padT + ch - (Math.min(100, Math.max(0, pct)) / 100) * ch;

  const linePath = (key) =>
    hist.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.year).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");

  const shocks = hist
    .filter((d) => d.dhw >= 8)
    .map(
      (d) =>
        `<line x1="${x(d.year).toFixed(1)}" y1="${padT}" x2="${x(d.year).toFixed(1)}" y2="${padT + ch}" stroke="${pal.alert}" stroke-opacity="0.45" stroke-dasharray="3 3" />`
    )
    .join("");

  svg.innerHTML = `
    <line x1="${padL}" y1="${y(59)}" x2="${W - padR}" y2="${y(59)}" stroke="${pal.amber}" stroke-opacity="0.55" stroke-dasharray="5 4" />
    <text x="${W - padR - 4}" y="${y(59) - 5}" text-anchor="end" fill="${pal.amber}" font-size="10.5" font-family="Outfit, sans-serif">Costa Rica 59% benchmark</text>
    ${[0, 25, 50, 75, 100]
      .map(
        (v) => `<line x1="${padL}" y1="${y(v)}" x2="${W - padR}" y2="${y(v)}" stroke="${pal.border}" />
          <text x="${padL - 6}" y="${y(v) + 3}" text-anchor="end" fill="${pal.textMuted}" font-size="10" font-family="Outfit, sans-serif">${v}%</text>`
      )
      .join("")}
    ${shocks}
    <path d="${linePath("mangroveCoverPct")}" fill="none" stroke="${pal.mangrove}" stroke-width="2" opacity="0.9" />
    <path d="${linePath("coralCoverPct")}" fill="none" stroke="${pal.coral}" stroke-width="2.2" />
    <path d="${linePath("totalHabitatCoverPct")}" fill="none" stroke="${pal.mpa}" stroke-width="3" />
    ${hist.length > 0 ? (() => {
      const last = hist[hist.length - 1];
      const lx = x(last.year) + 6;
      return `<text x="${lx}" y="${y(last.totalHabitatCoverPct) + 3}" fill="${pal.mpa}" font-size="10.5" font-weight="600" font-family="Outfit, sans-serif">${last.totalHabitatCoverPct}%</text>
        <text x="${lx}" y="${y(last.coralCoverPct) + 3}" fill="${pal.coral}" font-size="10" font-family="Outfit, sans-serif">${last.coralCoverPct}%</text>
        <text x="${lx}" y="${y(last.mangroveCoverPct) + 3}" fill="${pal.mangrove}" font-size="10" font-family="Outfit, sans-serif">${last.mangroveCoverPct}%</text>`;
    })() : ""}
    ${[0, 5, 10, 15, 20, 25, 30]
      .map(
        (yr) => `<text x="${x(yr)}" y="${H - 6}" text-anchor="middle" fill="${pal.textMuted}" font-size="10" font-family="Outfit, sans-serif">Y${yr}</text>`
      )
      .join("")}
  `;
}

function drawWorld(ts) {
  const canvas = document.getElementById("regrowth-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(360, Math.round(rect.width));
  const h = Math.round((w * GRID_ROWS) / GRID_COLS);

  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!reduceMotion) animTime = ts * 0.001;
  const pal = palette();
  const tw = w / GRID_COLS;
  const th = h / GRID_ROWS;

  // Depth gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, pal.waterShallow);
  grad.addColorStop(0.45, pal.waterMid);
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle animated underwater caustic light shafts
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const rx = ((i * 0.19 + Math.sin(animTime * 0.35 + i) * 0.03) % 1) * w;
    const rg = ctx.createLinearGradient(rx, 0, rx + 50, h * 0.85);
    rg.addColorStop(0, themeMode === "dark" ? "rgba(116,211,198,0.08)" : "rgba(255,255,255,0.28)");
    rg.addColorStop(1, "rgba(116,211,198,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 22, 0);
    ctx.lineTo(rx + 26, 0);
    ctx.lineTo(rx + 85, h * 0.85);
    ctx.lineTo(rx + 18, h * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Draw 96 coastal tiles
  for (const t of state.tiles) {
    const x = t.col * tw;
    const y = t.row * th;

    // Subtle tile floor
    ctx.strokeStyle = themeMode === "dark" ? "rgba(245,236,215,0.06)" : "rgba(18,35,56,0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);

    if (t.zone === "mangrove") {
      // Shoreline sand tint
      ctx.fillStyle = themeMode === "dark" ? "rgba(203,184,147,0.14)" : "rgba(203,184,147,0.34)";
      ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);

      // Mangrove canopy + prop roots proportional to cover
      const clusters = Math.max(1, Math.round(t.cover * 6));
      for (let k = 0; k < clusters; k++) {
        const cx = x + tw * (0.2 + ((k * 0.27 + (t.id % 3) * 0.08) % 0.65));
        const cy = y + th * (0.28 + ((k * 0.31) % 0.48));
        const r = Math.min(tw, th) * (0.11 + t.cover * 0.12);
        // Roots
        ctx.strokeStyle = pal.sand;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy + r * 0.4);
        ctx.lineTo(cx - r * 0.6, cy + r * 1.15);
        ctx.moveTo(cx, cy + r * 0.4);
        ctx.lineTo(cx + r * 0.6, cy + r * 1.15);
        ctx.stroke();
        // Canopy
        ctx.fillStyle = t.planted ? pal.mangroveBright : pal.mangrove;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t.planted) {
        ctx.strokeStyle = pal.mangroveBright;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, tw - 6, th - 6);
      }
    } else if (t.zone === "seagrass") {
      // Visual cue for wrong-zone Rhizophora monoculture stakes smothering seagrass edge
      if (!state.policy.rightZone && t.row === 2 && state.year >= 1) {
        ctx.strokeStyle = pal.sand;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.4;
        for (let s = 0; s < 3; s++) {
          const sx = x + tw * (0.22 + s * 0.26);
          ctx.beginPath();
          ctx.moveTo(sx, y + th * 0.25);
          ctx.lineTo(sx, y + th * 0.7);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const blades = Math.max(2, Math.round(t.cover * 12));
      ctx.strokeStyle = pal.seagrass;
      ctx.lineWidth = 1.8;
      for (let b = 0; b < blades; b++) {
        const bx = x + tw * (0.12 + ((b * 0.19 + t.col * 0.07) % 0.78));
        const by = y + th * 0.86;
        const sway = Math.sin(animTime * 1.8 + t.col + b) * 3.5;
        const bh = th * (0.22 + t.cover * 0.42);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + sway, by - bh * 0.55, bx + sway * 1.4, by - bh);
        ctx.stroke();
      }
    } else if (t.zone === "reef" || t.zone === "slope") {
      // Branching coral mounds that pale toward bone-white during DHW bleaching
      const colonies = Math.max(1, Math.round(t.cover * 7));
      for (let k = 0; k < colonies; k++) {
        const cx = x + tw * (0.18 + ((k * 0.29 + t.row * 0.11) % 0.66));
        const cy = y + th * (0.26 + ((k * 0.37) % 0.52));
        const r = Math.min(tw, th) * (0.1 + t.cover * 0.14);
        const baseCol = k % 2 === 0 ? pal.coral : pal.coralBright;
        ctx.fillStyle = t.bleached > 0.05 ? lerpHex(baseCol, pal.bleached, t.bleached) : baseCol;
        ctx.globalAlpha = 0.78 + t.cover * 0.22;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + r * 0.65, cy - r * 0.35, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // No-Take MPA Sanctuary dashed border + subtle glow
    if (t.mpa) {
      ctx.save();
      ctx.fillStyle = themeMode === "dark" ? "rgba(116,211,198,0.12)" : "rgba(24,114,108,0.12)";
      ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
      ctx.strokeStyle = pal.mpa;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 2, y + 2, tw - 4, th - 4);
      ctx.restore();
    }

    // Spillover glow into fished tiles
    if (!t.mpa && t.spilloverIn > 0.6) {
      ctx.fillStyle = themeMode === "dark" ? "rgba(116,211,198,0.10)" : "rgba(24,114,108,0.10)";
      ctx.fillRect(x + 2, y + 2, tw - 4, th - 4);
    }

    // Hover highlight
    if (hoverTile && hoverTile.id === t.id) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1.5, y + 1.5, tw - 3, th - 3);
    }
  }

  // Thermal stress warm surface tint during NOAA Alert Level 1/2
  if (state.lastDhw >= 4) {
    ctx.fillStyle = state.lastDhw >= 8 ? "rgba(217,78,78,0.14)" : "rgba(230,161,60,0.10)";
    ctx.fillRect(0, 0, w, h);
  }

  // Animated fish schools anchored to high-biomass MPA & spillover tiles
  const metrics = computeMetrics(state);
  const richTiles = state.tiles.filter((t) => (t.zone === "reef" || t.zone === "seagrass") && (t.mpa || t.spilloverIn > 0.5));
  const visibleFish = Math.min(fishPool.length, Math.max(4, Math.round(metrics.meanBiomass * 0.42)));
  ctx.fillStyle = pal.text;
  for (let i = 0; i < visibleFish; i++) {
    const f = fishPool[i];
    if (!reduceMotion) {
      f.x = (f.x + f.vx * 0.016 + 1) % 1;
    }
    let fx = f.x * w;
    let fy = f.y * h + Math.sin(animTime * 2.4 + f.phase) * 2.5;
    if (richTiles.length > 0 && i < visibleFish * 0.65) {
      const anchor = richTiles[i % richTiles.length];
      const ax = (anchor.col + 0.5) * tw;
      const ay = (anchor.row + 0.5) * th;
      fx = ax + Math.cos(animTime * (0.9 + (i % 4) * 0.25) + f.phase) * tw * 0.65;
      fy = ay + Math.sin(animTime * (1.2 + (i % 3) * 0.2) + f.phase) * th * 0.42;
    }
    const dir = f.vx >= 0 ? 1 : -1;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(fx, fy, f.size * 1.4, f.size * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - dir * f.size * 1.3, fy);
    ctx.lineTo(fx - dir * f.size * 2.4, fy - f.size * 0.7);
    ctx.lineTo(fx - dir * f.size * 2.4, fy + f.size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Subtle zone labels along left edge
  ctx.font = "600 10px Outfit, sans-serif";
  ctx.fillStyle = themeMode === "dark" ? "rgba(245,236,215,0.68)" : "rgba(18,35,56,0.72)";
  ctx.fillText("MANGROVE SHORE", 8, 14);
  ctx.fillText("SEAGRASS LAGOON (2–4m)", 8, th * 2 + 14);
  ctx.fillText("FRINGING CORAL REEF", 8, th * 4 + 14);
  ctx.fillText("OUTER SLOPE", 8, th * 7 + 14);

  // Heatwave overlay badge when DHW >= 4
  if (state.lastDhw >= 4) {
    ctx.fillStyle = state.lastDhw >= 8 ? pal.alert : pal.amber;
    ctx.fillRect(w - 196, 10, 186, 24);
    ctx.fillStyle = "#fffaf2";
    ctx.font = "600 11px Outfit, sans-serif";
    ctx.fillText(`NOAA DHW ${state.lastDhw.toFixed(1)} · ${state.lastDhw >= 8 ? "ALERT LVL 2" : "ALERT LVL 1"}`, w - 188, 26);
  }

  requestAnimationFrame(drawWorld);
}

function updateTileBar(tile) {
  const bar = document.getElementById("tile-bar");
  if (!bar) return;
  if (!tile) {
    const m = computeMetrics(state);
    bar.innerHTML = `<span>Click any <strong>reef/seagrass tile</strong> for No-Take MPA, or <strong>shore tile</strong> to plant mangroves.</span><span>Compliance <strong>${m.compliancePct}%</strong> · Spillover <strong>+${m.totalSpillover.toFixed(1)} t/km²</strong></span>`;
    return;
  }
  const zoneNames = {
    mangrove: "Intertidal Mangrove Shore",
    seagrass: "Shallow Seagrass Lagoon (2–4m)",
    reef: "Fringing Coral Reef",
    slope: "Outer Reef Slope",
  };
  const status =
    tile.zone === "mangrove"
      ? tile.planted
        ? "Planted"
        : "Unplanted"
      : tile.mpa
      ? `No-Take Sanctuary (Age ${Math.floor(tile.mpaAge)} yrs)`
      : "Open Fished Water";
  bar.innerHTML = `<span><strong>${zoneNames[tile.zone]}</strong> (R${tile.row + 1}, C${tile.col + 1}) · ${status}</span>
    <span>Cover <strong>${(tile.cover * 100).toFixed(1)}%</strong> · Fish <strong>${tile.biomass.toFixed(1)} t/km²</strong>${
      tile.spilloverIn > 0 ? ` · Spillover <strong>+${tile.spilloverIn.toFixed(1)}</strong>` : ""
    }</span>`;
}

function togglePlay() {
  playing = !playing;
  const btn = document.getElementById("btn-play");
  if (btn) btn.textContent = playing ? "Pause" : "Play";
  if (playing) {
    if (state.year >= 30) {
      state = createInitialState({ ...state.policy, seed: state.seed });
      updateHud();
    }
    timerId = window.setInterval(() => {
      if (state.year >= 30) {
        togglePlay();
        return;
      }
      stepYear(state);
      updateHud();
    }, 520);
  } else if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function bindEvents() {
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    applyTheme(themeMode === "dark" ? "light" : "dark");
    renderChart();
  });

  document.getElementById("btn-play")?.addEventListener("click", togglePlay);
  document.getElementById("btn-step")?.addEventListener("click", () => {
    if (state.year < 60) {
      stepYear(state);
      updateHud();
    }
  });
  document.getElementById("btn-run30")?.addEventListener("click", () => {
    if (playing) togglePlay();
    state = createInitialState({ ...state.policy, seed: state.seed });
    for (let i = 0; i < 30; i++) stepYear(state);
    updateHud();
  });
  document.getElementById("btn-shock")?.addEventListener("click", () => {
    playTone(190, 0.18, "sawtooth", 0.03);
    triggerBleachingShock(state, 9.6);
    stepYear(state);
    updateHud();
  });
  document.getElementById("btn-reset")?.addEventListener("click", () => {
    if (playing) togglePlay();
    state = createInitialState({ ...state.policy, seed: state.seed });
    updateHud();
  });

  // Sliders
  document.getElementById("slider-mpa")?.addEventListener("input", (e) => {
    applyMpaTarget(state, Number(e.target.value));
    updateHud();
  });
  document.getElementById("slider-levy")?.addEventListener("input", (e) => {
    state.policy.levyPct = Number(e.target.value);
    updateHud();
  });
  document.getElementById("slider-steward")?.addEventListener("input", (e) => {
    state.policy.stewardshipPct = Number(e.target.value);
    updateHud();
  });
  document.getElementById("toggle-right-zone")?.addEventListener("change", (e) => {
    state.policy.rightZone = Boolean(e.target.checked);
    updateHud();
  });

  document.querySelectorAll("[data-bleaching]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.policy.bleaching = btn.getAttribute("data-bleaching");
      updateHud();
    });
  });

  // Presets
  const presets = {
    bau: { mpaPct: 5, levyPct: 0.5, stewardshipPct: 20, rightZone: false, bleaching: "realistic" },
    wrongzone: { mpaPct: 10, levyPct: 2.0, stewardshipPct: 20, rightZone: false, bleaching: "realistic" },
    turnaround: { mpaPct: 40, levyPct: 3.5, stewardshipPct: 65, rightZone: true, bleaching: "realistic" },
  };
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (playing) togglePlay();
      const key = btn.getAttribute("data-preset");
      state = createInitialState({ ...presets[key], seed: 42 });
      for (let i = 0; i < 30; i++) stepYear(state);
      updateHud();
    });
  });

  // Canvas pointer interaction
  const canvas = document.getElementById("regrowth-canvas");
  if (canvas) {
    const locate = (ev) => {
      const rect = canvas.getBoundingClientRect();
      const col = Math.floor(((ev.clientX - rect.left) / rect.width) * GRID_COLS);
      const row = Math.floor(((ev.clientY - rect.top) / rect.height) * GRID_ROWS);
      if (row >= 0 && row < GRID_ROWS && col >= 0 && col < GRID_COLS) {
        return state.tiles[row * GRID_COLS + col];
      }
      return null;
    };
    canvas.addEventListener("pointermove", (ev) => {
      hoverTile = locate(ev);
      updateTileBar(hoverTile);
    });
    canvas.addEventListener("pointerleave", () => {
      hoverTile = null;
      updateTileBar(null);
    });
    canvas.addEventListener("click", (ev) => {
      const t = locate(ev);
      if (t) {
        const res = toggleTileAction(state, t.row, t.col);
        playTone(res?.action?.includes("protect") || res?.action?.includes("plant") ? 620 : 340, 0.09, "triangle", 0.03);
        updateTileBar(t);
        updateHud();
      }
    });
  }

  // Citizen science modal
  const modal = document.getElementById("citizen-modal");
  document.getElementById("btn-citizen")?.addEventListener("click", () => {
    if (modal) modal.hidden = false;
  });
  document.getElementById("btn-citizen-close")?.addEventListener("click", () => {
    if (modal) modal.hidden = true;
  });
  modal?.addEventListener("click", (ev) => {
    if (ev.target === modal) modal.hidden = true;
  });
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && modal && !modal.hidden) modal.hidden = true;
  });
  document.getElementById("btn-sound")?.addEventListener("click", (ev) => {
    soundOn = !soundOn;
    ev.currentTarget.textContent = soundOn ? "Sound on" : "Sound off";
    if (soundOn) playTone(520, 0.08, "sine", 0.03);
  });
}

applyTheme(themeMode);
renderStaticSections();
bindEvents();
updateTileBar(null);
updateHud();
requestAnimationFrame(drawWorld);
