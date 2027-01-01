import { dieoff } from "../data.js";
import { burst, createAudio, drawParticles, fitCanvas, loop, pointer, reduceMotion, stepParticles } from "./kit.js";

const STORE = "palaruan-pawikan-watch";
const shores = dieoff.incidents.filter((item) => item.kind === "turtle");
const species = ["green", "hawksbill", "olive ridley", "unidentified"];

function loadLog() {
  try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch { return []; }
}
function saveLog(log) {
  localStorage.setItem(STORE, JSON.stringify(log.slice(0, 40)));
}

export function mountPawikan(root) {
  root.innerHTML = `
    <div class="game-shell">
      <div class="game-hud">
        <p class="eyebrow">Palaruan · practice watch</p>
        <h3>Pawikan Watch</h3>
        <p class="note">Spot a practice turtle, photograph from a distance, and log it on this device only. A real sighting still goes to DENR, the local government or the Philippine Coast Guard. Do not handle or eat a carcass.</p>
        <div class="game-actions">
          <button type="button" class="btn btn-ghost" data-mute>Sound on</button>
          <button type="button" class="btn btn-ghost" data-clear>Clear local log</button>
        </div>
      </div>
      <canvas class="game-canvas" aria-label="Pawikan Watch shore"></canvas>
      <div class="game-panel" data-panel></div>
      <ol class="game-log" data-log></ol>
    </div>`;

  const canvas = root.querySelector("canvas");
  const panel = root.querySelector("[data-panel]");
  const logEl = root.querySelector("[data-log]");
  const audio = createAudio();
  const muteBtn = root.querySelector("[data-mute]");
  muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";

  let view = fitCanvas(canvas);
  let turtles = [];
  let particles = [];
  let selected = null;
  let log = loadLog();
  let spawnIn = 0.4;

  function renderLog() {
    logEl.innerHTML = log.length
      ? log.map((item) => `<li><strong>${item.place}</strong> · ${item.species} · ${item.note}</li>`).join("")
      : "<li>No practice logs on this device yet.</li>";
  }

  function showLesson(turtle, ok, text) {
    panel.innerHTML = `<p>${text}</p>
      <p class="note">Source places come from the December 2026 reports. This animal is a practice marker, not a new official count.</p>
      <a href="${turtle.href}" target="_blank" rel="noopener noreferrer">Open the place report</a>`;
    if (ok) audio.good(); else audio.bad();
  }

  function spawn() {
    const shore = shores[Math.floor(Math.random() * shores.length)];
    turtles.push({
      x: 40 + Math.random() * (view.width - 80),
      y: view.height * 0.62 + Math.random() * 40,
      r: 16,
      bob: Math.random() * Math.PI * 2,
      place: shore.place,
      href: shore.href,
      species: species[Math.floor(Math.random() * species.length)],
      found: false,
    });
  }

  function draw(time) {
    const { ctx, width, height } = view;
    const tide = reduceMotion ? 0 : Math.sin(time * 1.4) * 6;
    ctx.clearRect(0, 0, width, height);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#123056");
    sky.addColorStop(0.55, "#0b3a4a");
    sky.addColorStop(1, "#c2a36b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "rgba(125,255,225,0.18)";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.48 + tide);
    for (let x = 0; x <= width; x += 16) ctx.lineTo(x, height * 0.48 + Math.sin(x * 0.04 + time) * 5 + tide);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fill();
    ctx.fillStyle = "#d7b57a";
    ctx.fillRect(0, height * 0.72, width, height * 0.28);

    for (const turtle of turtles) {
      const y = turtle.y + (reduceMotion ? 0 : Math.sin(time * 2 + turtle.bob) * 3);
      ctx.fillStyle = turtle.found ? "#7dffe1" : "#1f6b4a";
      ctx.beginPath();
      ctx.ellipse(turtle.x, y, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0b2545";
      ctx.beginPath();
      ctx.arc(turtle.x + 14, y - 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawParticles(ctx, particles);
  }

  const stopLoop = loop((dt, time) => {
    spawnIn -= dt;
    if (spawnIn <= 0 && turtles.length < 4) {
      spawn();
      spawnIn = 1.6;
    }
    particles = stepParticles(particles, dt);
    draw(time);
  });

  const stopPointer = pointer(canvas, ({ x, y }) => {
    audio.tap();
    const hit = turtles.find((turtle) => Math.hypot(turtle.x - x, turtle.y - y) < 28);
    if (!hit) return;
    hit.found = true;
    selected = hit;
    burst(particles, hit.x, hit.y, "#7dffe1");
    panel.innerHTML = `
      <p><strong>Practice sighting · ${hit.place}</strong></p>
      <p>Species label for this practice marker: ${hit.species}. Romblon's 30 Dec tally was 260 green, 14 hawksbill, 2 olive ridley and 30 unidentified.</p>
      <div class="game-actions">
        <button type="button" class="btn btn-coral" data-act="photo">Photograph from a distance</button>
        <button type="button" class="btn btn-ghost" data-act="touch">Handle the animal</button>
      </div>`;
  });

  panel.addEventListener("click", (event) => {
    const act = event.target.closest("[data-act]")?.dataset.act;
    if (!act || !selected) return;
    if (act === "photo") {
      log.unshift({
        place: selected.place,
        species: selected.species,
        note: "Photographed from a distance. Practice only.",
      });
      saveLog(log);
      renderLog();
      turtles = turtles.filter((turtle) => turtle !== selected);
      showLesson(selected, true, "Logged on this device. Official advice is to photograph from a distance and report the real sighting to DENR, the local government or the Philippine Coast Guard.");
      selected = null;
    } else {
      showLesson(selected, false, "Do not handle or eat a carcass. DENR asked people to report sightings with location, date, time and photos.");
    }
  });

  muteBtn.addEventListener("click", () => {
    muteBtn.textContent = audio.toggle() ? "Sound off" : "Sound on";
  });
  root.querySelector("[data-clear]").addEventListener("click", () => {
    log = [];
    saveLog(log);
    renderLog();
  });

  const onResize = () => { view = fitCanvas(canvas); };
  window.addEventListener("resize", onResize);
  renderLog();
  panel.innerHTML = "<p>Tap a turtle on the sand to start a practice log.</p>";

  return () => {
    stopLoop();
    stopPointer();
    window.removeEventListener("resize", onResize);
  };
}
