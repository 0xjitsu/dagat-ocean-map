#!/usr/bin/env node
// Agent-playable JSON CLI for Dagat Regrowth (Palaruan)
// Usage:
//   node cli/regrowth-cli.mjs --years 30 --mpa 30 --levy 3.5 --stewardship 70 --right-zone true --bleaching realistic --seed 42
//   node cli/regrowth-cli.mjs --json '{"years":30,"mpaPct":30,"levyPct":3.5,"stewardshipPct":70,"rightZone":true}'
//   node cli/regrowth-cli.mjs --compare   (runs 3 benchmark policies side-by-side)
//   echo '{"cmd":"step","years":5}' | node cli/regrowth-cli.mjs --stdin

import { createInterface } from "node:readline";
import {
  createInitialState,
  applyMpaTarget,
  toggleTileAction,
  triggerBleachingShock,
  stepYear,
  computeMetrics,
  runSimulation,
} from "../src/games/regrowth-engine.js";
import { REAL_DATA_BENCHMARKS, COSTA_RICA_MIRROR } from "../src/games/regrowth-data.js";

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(JSON.stringify({
    name: "dagat-regrowth-cli",
    studio: "Palaruan (Dagat)",
    description: "Agent-playable JSON CLI for the Philippine ocean regrowth model.",
    modes: {
      singleRun: "node cli/regrowth-cli.mjs --years 30 --mpa 30 --levy 3.5 --stewardship 70 --right-zone true --bleaching realistic --seed 42",
      jsonRun: 'node cli/regrowth-cli.mjs --json \'{"years":30,"mpaPct":30,"levyPct":3.5,"stewardshipPct":70,"rightZone":true}\'',
      compare: "node cli/regrowth-cli.mjs --compare",
      interactiveJsonl: "node cli/regrowth-cli.mjs --stdin (commands: state, policy, toggle, shock, step, reset)",
    },
  }, null, 2));
  process.exit(0);
}

if (args.includes("--compare")) {
  const scenarios = {
    business_as_usual: runSimulation({ years: 30, mpaPct: 5, levyPct: 0.5, stewardshipPct: 20, rightZone: false, bleaching: "realistic", seed: 42 }),
    wrong_zone_planting_only: runSimulation({ years: 30, mpaPct: 10, levyPct: 2.0, stewardshipPct: 20, rightZone: false, bleaching: "realistic", seed: 42 }),
    costa_rica_sea_turnaround: runSimulation({ years: 30, mpaPct: 35, levyPct: 3.5, stewardshipPct: 65, rightZone: true, bleaching: "realistic", seed: 42 }),
  };
  const compact = Object.fromEntries(
    Object.entries(scenarios).map(([k, v]) => [k, {
      policy: v.policy,
      startCoverPct: v.initialMetrics.totalHabitatCoverPct,
      endCoverPct: v.finalMetrics.totalHabitatCoverPct,
      coralCoverPct: v.finalMetrics.coralCoverPct,
      mangroveCoverPct: v.finalMetrics.mangroveCoverPct,
      mpaBiomassTkm2: v.finalMetrics.mpaBiomass,
      fishedBiomassTkm2: v.finalMetrics.fishedBiomass,
      fisherIncomeIndex: v.finalMetrics.fisherIncomeIndex,
      verdict: v.verdict,
    }])
  );
  console.log(JSON.stringify({ scenarios: compact, costaRicaNote: COSTA_RICA_MIRROR.claimCheck.verdict }, null, 2));
  process.exit(0);
}

if (args.includes("--stdin")) {
  let state = createInitialState({ seed: 42 });
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      if (msg.cmd === "reset") {
        state = createInitialState(msg.options || {});
      } else if (msg.cmd === "policy") {
        if (msg.mpaPct !== undefined) applyMpaTarget(state, Number(msg.mpaPct));
        if (msg.levyPct !== undefined) state.policy.levyPct = Math.max(0, Math.min(5, Number(msg.levyPct)));
        if (msg.stewardshipPct !== undefined) state.policy.stewardshipPct = Math.max(0, Math.min(100, Number(msg.stewardshipPct)));
        if (msg.rightZone !== undefined) state.policy.rightZone = Boolean(msg.rightZone);
        if (msg.bleaching !== undefined) state.policy.bleaching = String(msg.bleaching);
      } else if (msg.cmd === "toggle") {
        toggleTileAction(state, Number(msg.row), Number(msg.col));
      } else if (msg.cmd === "shock") {
        triggerBleachingShock(state, Number(msg.dhw ?? 9.5));
      } else if (msg.cmd === "step") {
        const n = Math.max(1, Math.min(60, Number(msg.years ?? 1)));
        for (let i = 0; i < n; i++) stepYear(state);
      }
      console.log(JSON.stringify({ ok: true, year: state.year, policy: state.policy, metrics: computeMetrics(state) }));
    } catch (err) {
      console.log(JSON.stringify({ ok: false, error: String(err.message || err) }));
    }
  });
} else {
  const jsonIdx = args.indexOf("--json");
  let opts = {};
  if (jsonIdx !== -1 && args[jsonIdx + 1]) {
    opts = JSON.parse(args[jsonIdx + 1]);
  } else {
    const get = (flag) => {
      const i = args.indexOf(flag);
      return i !== -1 ? args[i + 1] : undefined;
    };
    if (get("--years")) opts.years = Number(get("--years"));
    if (get("--mpa")) opts.mpaPct = Number(get("--mpa"));
    if (get("--levy")) opts.levyPct = Number(get("--levy"));
    if (get("--stewardship")) opts.stewardshipPct = Number(get("--stewardship"));
    if (get("--right-zone")) opts.rightZone = get("--right-zone") !== "false";
    if (get("--bleaching")) opts.bleaching = get("--bleaching");
    if (get("--seed")) opts.seed = Number(get("--seed"));
  }

  const result = runSimulation(opts);
  const full = args.includes("--full");
  console.log(JSON.stringify({
    studio: "Palaruan · Dagat Regrowth",
    ...result,
    yearlySeries: full ? result.yearlySeries : result.yearlySeries.filter((_, i) => i === 0 || i % 5 === 0 || i === result.yearlySeries.length - 1),
    sources: REAL_DATA_BENCHMARKS.map((b) => ({ id: b.id, metric: b.metric, source: b.source, url: b.url })),
  }, null, 2));
}
