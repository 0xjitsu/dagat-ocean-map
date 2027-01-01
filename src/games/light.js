import { burst, createAudio, drawParticles, fitCanvas, loop, pointer, reduceMotion, stepParticles } from "./kit.js";

export function mountLight(root) {
  root.innerHTML = `
    <div class="game-shell">
      <div class="game-hud">
        <p class="eyebrow">Palaruan · biophotonics toy</p>
        <h3>Living Light</h3>
        <p class="note">Coral larvae choose where to settle partly by light colour. In one study, Acropora millepora settled more under blue and green light and less under red. Corals' glowing pigments may tune light for their symbiotic algae, but their precise role has not been fully worked out.</p>
        <div class="game-actions">
          <button type="button" class="chip is-on" data-light="blue">Blue</button>
          <button type="button" class="chip" data-light="green">Green</button>
          <button type="button" class="chip" data-light="red">Red</button>
          <button type="button" class="btn btn-ghost" data-mute>Sound on</button>
        </div>
      </div>
      <canvas class="game-canvas" aria-label="Living Light reef"></canvas>
      <p class="game-panel" data-readout>Blue light is on. Tap the reef to release practice larvae.</p>
    </div>`;

  const canvas = root.querySelector("canvas");
  const readout = root.querySelector("[data-readout]");
  const audio = createAudio();
  const muteBtn = root.querySelector("[data-mute]");
  muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";
  let light = "blue";
  let larvae = [];
  let settled = 0;
  let particles = [];
  let view = fitCanvas(canvas);

  const colors = { blue: "#4d7cff", green: "#7dffe1", red: "#ff7a3d" };

  function draw(time) {
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#04101f";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = colors[light];
    ctx.globalAlpha = 0.16;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;

    for (let i = 0; i < 7; i += 1) {
      const x = (width / 8) * (i + 1);
      const y = height * 0.72;
      const pulse = reduceMotion ? 0.7 : 0.55 + Math.sin(time * 2 + i) * 0.25;
      ctx.fillStyle = `rgba(125,255,225,${pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const larva of larvae) {
      ctx.fillStyle = larva.settled ? "#fff4dc" : "#d7f6ef";
      ctx.beginPath();
      ctx.arc(larva.x, larva.y, larva.settled ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    drawParticles(ctx, particles);
  }

  const stopLoop = loop((dt, time) => {
    for (const larva of larvae) {
      if (larva.settled) continue;
      larva.y += larva.vy * dt;
      larva.x += Math.sin(time * 3 + larva.y) * 8 * dt;
      if (larva.y > view.height * 0.7) {
        const chance = light === "red" ? 0.28 : 0.78;
        if (Math.random() < chance) {
          larva.settled = true;
          settled += 1;
          burst(particles, larva.x, larva.y, colors[light], 6);
        } else {
          larva.y = view.height * 0.2;
        }
      }
    }
    particles = stepParticles(particles, dt);
    draw(time);
  });

  root.querySelectorAll("[data-light]").forEach((btn) => {
    btn.addEventListener("click", () => {
      light = btn.dataset.light;
      root.querySelectorAll("[data-light]").forEach((el) => el.classList.toggle("is-on", el === btn));
      audio.tap();
      readout.textContent = light === "red"
        ? "Red light: fewer larvae settled in the cited study."
        : `${light[0].toUpperCase()}${light.slice(1)} light: more larvae settled in the cited study.`;
    });
  });
  muteBtn.addEventListener("click", () => {
    muteBtn.textContent = audio.toggle() ? "Sound off" : "Sound on";
  });

  const stopPointer = pointer(canvas, ({ x, y }) => {
    larvae.push({ x, y, vy: 40 + Math.random() * 30, settled: false });
    audio.splash();
    readout.textContent = `${settled} practice larvae settled. This toy follows the light-colour finding; it is not a nursery.`;
  });

  const onResize = () => { view = fitCanvas(canvas); };
  window.addEventListener("resize", onResize);

  return () => {
    stopLoop();
    stopPointer();
    window.removeEventListener("resize", onResize);
  };
}
