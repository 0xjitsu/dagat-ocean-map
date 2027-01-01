// Pure deterministic ocean regrowth simulation engine for Dagat (Palaruan).
// Shared between the browser Canvas game and the agent-playable JSON CLI.
//
// Modelled dynamics grounded in real benchmarks:
// - Starting hard coral cover: ~22.8% (Licuanan et al., 2019)
// - Apo Island no-take reserve lag: 5-9 years before measurable spillover outside (Russ & Alcala, 1996-2004)
// - Mangrove planting survival: ~15% wrong-zone Rhizophora monoculture vs ~76% right-species hydrological (Primavera & Esteban, 2008)
// - NOAA CRW thermal shocks: DHW >= 4 partial bleaching, DHW >= 8 severe bleaching & mortality

import { REALISTIC_DHW_SCHEDULE } from "./regrowth-data.js";

export const GRID_COLS = 12;
export const GRID_ROWS = 8;

// Zone layout from shore (row 0) to outer reef slope (row 7)
export function zoneForRow(row) {
  if (row <= 1) return "mangrove";
  if (row <= 3) return "seagrass";
  if (row <= 6) return "reef";
  return "slope";
}

// Mulberry32 deterministic PRNG so any run is 100% reproducible by seed
export function makeRng(seed = 42) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialState(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : 42;
  const rng = makeRng(seed);

  const policy = {
    mpaPct: clamp(options.mpaPct ?? 15, 0, 75),          // % of reef+seagrass tiles designated no-take
    levyPct: clamp(options.levyPct ?? 2.0, 0, 5.0),      // % coastal damage levy (Costa Rica fuel tax is 3.5%)
    stewardshipPct: clamp(options.stewardshipPct ?? 55, 0, 100), // % of levy/effort going to fisher stewardship pay
    rightZone: options.rightZone ?? true,                // true = Avicennia/Sonneratia + hydrology (76% surv), false = monoculture (15%)
    bleaching: options.bleaching ?? "realistic",         // "realistic" | "mild" | "severe" | "none"
  };

  const tiles = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const zone = zoneForRow(r);
      const n = rng();
      let cover = 0;
      let biomass = 0;
      let planted = false;

      if (zone === "mangrove") {
        // Degraded shoreline: ~27% remaining (mirroring 450k -> 120k ha decline)
        cover = 0.14 + n * 0.26;
        biomass = 12 + n * 10;
      } else if (zone === "seagrass") {
        cover = 0.22 + n * 0.22;
        biomass = 16 + n * 12;
      } else if (zone === "reef") {
        // Nationwide Philippine mean hard coral cover ~22.8% (Licuanan et al. 2019)
        cover = 0.15 + n * 0.16;
        biomass = 18 + n * 14; // t/km2 baseline fished reef
      } else {
        // Outer slope
        cover = 0.18 + n * 0.12;
        biomass = 22 + n * 12;
      }

      tiles.push({
        id: r * GRID_COLS + c,
        row: r,
        col: c,
        zone,
        cover: round3(cover),
        biomass: round2(biomass), // tonnes per km2
        mpa: false,
        mpaAge: 0,                // years of continuous protection (drives Apo Island 5-9 yr spillover lag)
        planted,
        bleached: 0,              // 0..1 current bleaching intensity
        spilloverIn: 0,           // biomass received from neighbouring sanctuaries
      });
    }
  }

  const state = {
    seed,
    year: 0,
    policy,
    tiles,
    lastDhw: 0.8,
    bleachingEventCount: 0,
    manualShockDhw: 0,
    history: [],
  };

  applyMpaTarget(state, policy.mpaPct);
  state.history.push(computeMetrics(state));
  return state;
}

export function applyMpaTarget(state, targetPct) {
  state.policy.mpaPct = clamp(targetPct, 0, 75);
  // Eligible sanctuary tiles: reef and seagrass (rows 2..6)
  const eligible = state.tiles.filter((t) => t.zone === "reef" || t.zone === "seagrass");
  const desiredCount = Math.round((state.policy.mpaPct / 100) * eligible.length);
  const currentMpa = eligible.filter((t) => t.mpa);

  if (currentMpa.length < desiredCount) {
    // Expand contiguously from central Apo-style sanctuary core (col 5-6, row 4-5)
    const candidates = eligible
      .filter((t) => !t.mpa)
      .sort((a, b) => {
        const da = Math.hypot(a.col - 5.5, a.row - 4.5);
        const db = Math.hypot(b.col - 5.5, b.row - 4.5);
        return da - db;
      });
    for (let i = 0; i < desiredCount - currentMpa.length && i < candidates.length; i++) {
      candidates[i].mpa = true;
    }
  } else if (currentMpa.length > desiredCount) {
    // Shrink from outer edges first
    const removable = currentMpa.sort((a, b) => {
      const da = Math.hypot(a.col - 5.5, a.row - 4.5);
      const db = Math.hypot(b.col - 5.5, b.row - 4.5);
      return db - da;
    });
    for (let i = 0; i < currentMpa.length - desiredCount && i < removable.length; i++) {
      removable[i].mpa = false;
      removable[i].mpaAge = 0;
    }
  }
  return state;
}

export function toggleTileAction(state, row, col) {
  const tile = state.tiles[row * GRID_COLS + col];
  if (!tile) return null;

  if (tile.zone === "mangrove") {
    tile.planted = !tile.planted;
    return { action: tile.planted ? "plant_mangrove" : "unplant_mangrove", tile };
  }
  if (tile.zone === "reef" || tile.zone === "seagrass") {
    tile.mpa = !tile.mpa;
    if (!tile.mpa) tile.mpaAge = 0;
    // Sync mpaPct readout to actual fraction
    const eligible = state.tiles.filter((t) => t.zone === "reef" || t.zone === "seagrass");
    const count = eligible.filter((t) => t.mpa).length;
    state.policy.mpaPct = Math.round((count / eligible.length) * 100);
    return { action: tile.mpa ? "protect_mpa" : "open_fishing", tile };
  }
  return { action: "inspect_slope", tile };
}

export function triggerBleachingShock(state, dhw = 9.5) {
  state.manualShockDhw = Math.max(state.manualShockDhw, dhw);
}

export function stepYear(state) {
  const rng = makeRng(state.seed + (state.year + 1) * 7919);
  state.year += 1;
  const p = state.policy;

  // 1. Determine thermal stress (DHW °C-weeks) for this year
  let dhw = 0.6;
  const idx = (state.year - 1) % REALISTIC_DHW_SCHEDULE.length;
  if (p.bleaching === "realistic") {
    dhw = REALISTIC_DHW_SCHEDULE[idx];
  } else if (p.bleaching === "mild") {
    dhw = REALISTIC_DHW_SCHEDULE[idx] * 0.6;
  } else if (p.bleaching === "severe") {
    dhw = REALISTIC_DHW_SCHEDULE[idx] * 1.25;
  } else {
    dhw = 0.5;
  }
  if (state.manualShockDhw > 0) {
    dhw = Math.max(dhw, state.manualShockDhw);
    state.manualShockDhw = 0;
  }
  state.lastDhw = round2(dhw);
  if (dhw >= 4.0) state.bleachingEventCount += 1;

  // 2. Economic / governance engine (Costa Rica PES reversed into the sea)
  // Coastal damage levy (0..5%) funds stewardship pay + restoration
  const levyRevenueM = p.levyPct * 18.0; // PHP Millions/yr for a municipal bay cluster
  const stewardshipBudgetM = levyRevenueM * (p.stewardshipPct / 100);
  const restorationBudgetM = levyRevenueM * (1 - p.stewardshipPct / 100);

  // Compliance depends on paying fishers/Bantay Dagat fairly (diminishing returns past ~45M PHP)
  const compliance = clamp(0.28 + 0.70 * (1 - Math.exp(-stewardshipBudgetM / 18.0)), 0.28, 0.98);

  // Mangrove sediment-trapping & storm-buffer benefit for nearshore reef & seagrass
  const mangroveTiles = state.tiles.filter((t) => t.zone === "mangrove");
  const meanMangroveCover = avg(mangroveTiles.map((t) => t.cover));
  const waterQualityBoost = 0.75 + 0.55 * meanMangroveCover; // 0.75..1.30

  // 3. First pass: compute Apo Island spillover from mature no-take tiles (age >= 5 yrs)
  const spilloverMap = new Float64Array(state.tiles.length);
  for (const t of state.tiles) {
    if (t.mpa && t.mpaAge >= 5 && t.biomass > 45) {
      // Spillover ramps from year 5 to year 10 (Russ & Alcala 2003, 2004)
      const maturity = clamp((t.mpaAge - 4) / 6, 0, 1);
      const exportAmount = (t.biomass - 35) * 0.16 * maturity * compliance;
      const neighbors = getNeighbors(state.tiles, t.row, t.col);
      if (neighbors.length > 0) {
        const share = exportAmount / neighbors.length;
        for (const nb of neighbors) {
          spilloverMap[nb.id] += share;
        }
      }
    }
  }

  // 4. Second pass: update every tile
  // Primavera & Esteban (2008): 15% survival wrong-zone monoculture vs 76% right-species hydrological
  const mangroveSurvival = p.rightZone ? 0.76 : 0.15;
  const autoRestoreRate = clamp(restorationBudgetM / 65.0, 0, 0.45);

  for (const t of state.tiles) {
    const jitter = (rng() - 0.5) * 0.015;
    t.spilloverIn = round2(spilloverMap[t.id]);

    if (t.zone === "mangrove") {
      // Auto-planting from restoration budget + manual planted tiles
      const activePlanting = t.planted || rng() < autoRestoreRate;
      const plantingGain = activePlanting ? 0.085 * mangroveSurvival : 0;
      const naturalRegen = t.cover > 0.12 ? 0.022 * compliance * (1 - t.cover) : 0.004;
      const pondPressure = (1 - compliance) * 0.032;
      const carryingCap = p.rightZone ? 0.92 : 0.52;
      t.cover = clamp(t.cover + plantingGain * (carryingCap - t.cover) + naturalRegen - pondPressure + jitter, 0.05, carryingCap);
      t.biomass = clamp(t.biomass + (t.cover * 45 - t.biomass) * 0.22, 6, 55);
      t.bleached = 0;
    } else if (t.zone === "seagrass") {
      if (t.mpa) t.mpaAge += compliance > 0.55 ? 1 : 0.35;
      // Wrong-zone mangrove planting on mudflats/seagrass actually smothers seagrass!
      const smotherPenalty = !p.rightZone && autoRestoreRate > 0.08 ? 0.025 : 0;
      const protectionBonus = t.mpa ? 0.045 * compliance : -0.012 * (1 - compliance);
      const seagrassGrowth = (0.028 * waterQualityBoost + protectionBonus - smotherPenalty) * (0.9 - t.cover);
      t.cover = clamp(t.cover + seagrassGrowth + jitter, 0.08, 0.9);
      const targetBio = (t.mpa ? 65 : 28) * (0.5 + 0.7 * t.cover);
      t.biomass = clamp(t.biomass + (targetBio - t.biomass) * 0.2 + t.spilloverIn * 0.4, 8, 95);
      t.bleached = dhw >= 8 ? 0.18 : 0;
    } else if (t.zone === "reef") {
      if (t.mpa) t.mpaAge += compliance > 0.5 ? 1 : 0.3;

      // Fish biomass dynamics (Apo Island: ~20 t/km2 fished -> 100-140 t/km2 inside mature no-take)
      const fishingMortality = t.mpa ? 0.04 * (1 - compliance) : 0.24 - 0.08 * compliance;
      const carryingBio = 148 * (0.38 + 0.62 * t.cover) * waterQualityBoost;
      const intrinsicFishGrowth = 0.28 * t.biomass * (1 - t.biomass / Math.max(25, carryingBio));
      t.biomass = clamp(t.biomass + intrinsicFishGrowth - fishingMortality * t.biomass + t.spilloverIn, 8, 155);

      // Herbivore grazing keeps algae down -> faster coral recruitment & post-bleaching recovery
      const herbivoreHelp = clamp(t.biomass / 48, 0.25, 2.25);

      // NOAA CRW bleaching shock
      let bleachLoss = 0;
      let bleachVisual = 0;
      if (dhw >= 8.0) {
        // Alert Level 2: severe bleaching & mortality, buffered slightly by water quality & herbivores
        bleachVisual = clamp(0.65 + (dhw - 8) * 0.08, 0.65, 0.96);
        bleachLoss = t.cover * clamp(0.26 / (0.55 + 0.45 * waterQualityBoost * (t.mpa ? 1.25 : 0.9)), 0.10, 0.36);
      } else if (dhw >= 4.0) {
        // Alert Level 1: moderate bleaching
        bleachVisual = clamp(0.25 + (dhw - 4) * 0.09, 0.25, 0.62);
        bleachLoss = t.cover * clamp(0.09 / (0.7 + 0.3 * waterQualityBoost), 0.04, 0.14);
      } else {
        bleachVisual = Math.max(0, t.bleached - 0.35);
      }
      t.bleached = round3(bleachVisual);

      // Coral regrowth (slow biological reality: ~2-5% cover/yr under ideal conditions)
      const coralGrowth = (0.095 * herbivoreHelp * waterQualityBoost * t.cover + (t.mpa ? 0.012 * compliance * waterQualityBoost : 0.002)) * (0.84 - t.cover);
      const localStress = (t.mpa ? 0.004 : 0.016) * (1 - compliance);
      t.cover = clamp(t.cover + coralGrowth - bleachLoss - localStress + jitter * 0.6, 0.04, 0.85);
    } else {
      // Outer slope
      const targetBio = 32 + t.spilloverIn * 2.2;
      t.biomass = clamp(t.biomass + (targetBio - t.biomass) * 0.25 + t.spilloverIn, 12, 110);
      const bleachLoss = dhw >= 8.0 ? t.cover * 0.12 : 0;
      t.bleached = dhw >= 8.0 ? 0.45 : dhw >= 4.0 ? 0.2 : 0;
      t.cover = clamp(t.cover + 0.025 * (0.65 - t.cover) - bleachLoss + jitter * 0.4, 0.06, 0.7);
    }

    t.cover = round3(t.cover);
    t.biomass = round2(t.biomass);
  }

  const metrics = computeMetrics(state);
  state.history.push(metrics);
  return metrics;
}

export function computeMetrics(state) {
  const p = state.policy;
  const mangroves = state.tiles.filter((t) => t.zone === "mangrove");
  const seagrass = state.tiles.filter((t) => t.zone === "seagrass");
  const reefs = state.tiles.filter((t) => t.zone === "reef");
  const mpaReefs = reefs.filter((t) => t.mpa);
  const fishedReefs = reefs.filter((t) => !t.mpa);

  const mangroveCoverPct = round1(avg(mangroves.map((t) => t.cover)) * 100);
  const seagrassCoverPct = round1(avg(seagrass.map((t) => t.cover)) * 100);
  const coralCoverPct = round1(avg(reefs.map((t) => t.cover)) * 100);
  const totalHabitatCoverPct = round1((mangroveCoverPct * 0.25 + seagrassCoverPct * 0.25 + coralCoverPct * 0.5));

  const mpaBiomass = mpaReefs.length ? round1(avg(mpaReefs.map((t) => t.biomass))) : 0;
  const fishedBiomass = fishedReefs.length ? round1(avg(fishedReefs.map((t) => t.biomass))) : 0;
  const meanBiomass = round1(avg(reefs.map((t) => t.biomass)));
  const totalSpillover = round1(sum(fishedReefs.map((t) => t.spilloverIn)));

  const levyRevenueM = round1(p.levyPct * 18.0);
  const stewardshipBudgetM = round1(levyRevenueM * (p.stewardshipPct / 100));
  const compliancePct = round1(clamp(0.28 + 0.70 * (1 - Math.exp(-stewardshipBudgetM / 18.0)), 0.28, 0.98) * 100);

  // Fisher household income index (100 = Year 0 baseline): catch from fished reefs + stewardship pay
  const catchComponent = fishedReefs.length > 0 ? (fishedBiomass / 25.0) * (1 - (p.mpaPct / 100) * 0.55) * 82 : 20;
  const stewardComponent = stewardshipBudgetM * 1.65;
  const fisherIncomeIndex = round1(clamp(catchComponent + stewardComponent, 35, 220));

  const bleachedReefPct = round1(avg(reefs.map((t) => t.bleached)) * 100);
  const alertLevel = state.lastDhw >= 8 ? "Alert Level 2" : state.lastDhw >= 4 ? "Alert Level 1" : state.lastDhw >= 1 ? "Watch" : "No Stress";

  return {
    year: state.year,
    totalHabitatCoverPct,
    coralCoverPct,
    mangroveCoverPct,
    seagrassCoverPct,
    meanBiomass,
    mpaBiomass,
    fishedBiomass,
    totalSpillover,
    levyRevenueM,
    stewardshipBudgetM,
    compliancePct,
    fisherIncomeIndex,
    dhw: state.lastDhw,
    alertLevel,
    bleachedReefPct,
  };
}

export function runSimulation(options = {}) {
  const years = clamp(Math.round(options.years ?? 30), 1, 60);
  const state = createInitialState(options);
  for (let i = 0; i < years; i++) {
    stepYear(state);
  }
  const initial = state.history[0];
  const final = state.history[state.history.length - 1];
  const deltaCover = round1(final.totalHabitatCoverPct - initial.totalHabitatCoverPct);

  let verdict = "Stalled — coastal stressors outpace recovery.";
  if (final.totalHabitatCoverPct >= 58 && final.fisherIncomeIndex >= 110) {
    verdict = "Regrown — Costa Rica-style marine turnaround achieved with rising fisher income.";
  } else if (final.totalHabitatCoverPct >= 42) {
    verdict = "Recovering — spillover and mangroves are building resilience, though heatwaves still bite.";
  } else if (final.totalHabitatCoverPct < initial.totalHabitatCoverPct) {
    verdict = "Degrading — weak enforcement, low levy, or wrong-zone planting let bleaching and overfishing win.";
  }

  return {
    policy: state.policy,
    seed: state.seed,
    years,
    initialMetrics: initial,
    finalMetrics: final,
    deltaHabitatCoverPct: deltaCover,
    bleachingEventCount: state.bleachingEventCount,
    verdict,
    yearlySeries: state.history,
  };
}

function getNeighbors(tiles, row, col) {
  const out = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
      out.push(tiles[nr * GRID_COLS + nc]);
    }
  }
  return out;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function sum(arr) { return arr.reduce((a, b) => a + b, 0); }
function round1(v) { return Math.round(v * 10) / 10; }
function round2(v) { return Math.round(v * 100) / 100; }
function round3(v) { return Math.round(v * 1000) / 1000; }
