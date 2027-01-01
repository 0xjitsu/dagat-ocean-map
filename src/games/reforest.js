import { regenItems } from "../data.js";
import { burst, createAudio, drawParticles, fitCanvas, loop, pointer, reduceMotion, stepParticles } from "./kit.js";

const methods = regenItems.filter((item) =>
  ["seagrass", "mangroves", "larvae", "gardening", "seaweed", "clams", "mpa", "biorock", "plasma-reef", "quantum-bio"].includes(item.id)
);

export function mountReforest(root) {
  root.innerHTML = `
    <div class="game-shell">
      <div class="game-hud">
        <p class="eyebrow">Palaruan · regeneration sandbox</p>
        <h3>Reforest the Sea</h3>
        <p class="note">Tap a method, then tap the water. Proven methods can take hold. Promising methods stay mixed. Speculative methods do not restore habitat. Community care stays part of the method. Kelp is not native here, so seaweed is the local plant.</p>
        <div class="game-actions" data-tools></div>
        <button type="button" class="btn btn-ghost" data-mute>Sound on</button>
      </div>
      <canvas class="game-canvas" aria-label="Reforest the Sea sandbox"></canvas>
      <p class="game-panel" data-readout>Choose a method.</p>
    </div>`;

  const canvas = root.querySelector("canvas");
  const tools = root.querySelector("[data-tools]");
  const readout = root.querySelector("[data-readout]");
  const audio = createAudio();
  const muteBtn = root.querySelector("[data-mute]");
  muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";
  let selected = methods[0];
  let plants = [];
  let particles = [];
  let view = fitCanvas(canvas);

  tools.innerHTML = methods.map((item) =>
    `<button type="button" class="chip ${item.id === selected.id ? "is-on" : ""}" data-method="${item.id}">${item.title}</button>`
  ).join("");

  function gradeNote(item) {
    if (item.gradeKey === "proven") return `${item.grade}. ${item.body}`;
    if (item.gradeKey === "promising") return `${item.grade}. Real results, but lab-scale, early or contested. ${item.body}`;
    return `${item.grade}. No restoration evidence yet. ${item.body}`;
  }

  function draw(time) {
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);
    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, "#0d3b66");
    water.addColorStop(1, "#062033");
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#c2a36b";
    ctx.fillRect(0, height * 0.82, width, height * 0.18);

    for (const plant of plants) {
      const sway = reduceMotion ? 0 : Math.sin(time * 2 + plant.x) * 3;
      if (plant.gradeKey === "proven") {
        ctx.strokeStyle = plant.id === "seagrass" || plant.id === "seaweed" ? "#7dffe1" : "#3dcc8a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(plant.x, plant.y);
        ctx.quadraticCurveTo(plant.x + sway, plant.y - 28, plant.x + sway * 0.4, plant.y - 46 * plant.grow);
        ctx.stroke();
      } else if (plant.gradeKey === "promising") {
        ctx.strokeStyle = "rgba(255,244,220,0.7)";
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(plant.x - 12, plant.y - 24, 24, 24);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "rgba(255,122,61,0.7)";
        ctx.fillRect(plant.x - 4, plant.y - 4, 8, 8);
      }
    }
    drawParticles(ctx, particles);
  }

  const stopLoop = loop((dt, time) => {
    for (const plant of plants) {
      if (plant.gradeKey === "proven") plant.grow = Math.min(1, plant.grow + dt * 0.6);
    }
    particles = stepParticles(particles, dt);
    draw(time);
  });

  tools.addEventListener("click", (event) => {
    const id = event.target.closest("[data-method]")?.dataset.method;
    if (!id) return;
    selected = methods.find((item) => item.id === id);
    [...tools.children].forEach((btn) => btn.classList.toggle("is-on", btn.dataset.method === id));
    readout.textContent = gradeNote(selected);
    audio.tap();
  });
  muteBtn.addEventListener("click", () => {
    muteBtn.textContent = audio.toggle() ? "Sound off" : "Sound on";
  });

  const stopPointer = pointer(canvas, ({ x, y }) => {
    if (y > view.height * 0.84) return;
    const plant = { x, y, id: selected.id, gradeKey: selected.gradeKey, grow: 0.2 };
    plants.push(plant);
    if (selected.gradeKey === "proven") {
      burst(particles, x, y, "#7dffe1", 12);
      audio.good();
      readout.textContent = `${selected.title} planted. ${gradeNote(selected)}`;
    } else if (selected.gradeKey === "promising") {
      burst(particles, x, y, "#fff4dc", 8);
      audio.splash();
      readout.textContent = `${selected.title} marked as an experiment. ${gradeNote(selected)}`;
    } else {
      audio.bad();
      readout.textContent = `${selected.title} does not restore the plot. ${gradeNote(selected)}`;
    }
  });

  const onResize = () => { view = fitCanvas(canvas); };
  window.addEventListener("resize", onResize);
  readout.textContent = gradeNote(selected);

  return () => {
    stopLoop();
    stopPointer();
    window.removeEventListener("resize", onResize);
  };
}
