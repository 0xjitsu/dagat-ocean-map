import { dieoff } from "../data.js";
import { createAudio } from "./kit.js";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function linkify(text) {
  return escapeHtml(text).replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

export function mountMystery(root) {
  const cases = dieoff.hypotheses;
  let index = 0;
  let opened = new Set();
  const audio = createAudio();

  root.innerHTML = `
    <div class="game-shell">
      <div class="game-hud">
        <p class="eyebrow">Palaruan · detective table</p>
        <h3>Mystery of the Sibuyan Sea</h3>
        <p class="note">${dieoff.stand}</p>
        <div class="game-actions">
          <button type="button" class="btn btn-ghost" data-mute>Sound on</button>
        </div>
      </div>
      <canvas class="game-canvas short" data-sea aria-hidden="true"></canvas>
      <div class="case-tabs" data-tabs></div>
      <article class="case-file" data-file></article>
      <p class="callout" data-status></p>
    </div>`;

  const canvas = root.querySelector("[data-sea]");
  const tabs = root.querySelector("[data-tabs]");
  const file = root.querySelector("[data-file]");
  const status = root.querySelector("[data-status]");
  const muteBtn = root.querySelector("[data-mute]");
  muteBtn.textContent = audio.muted ? "Sound off" : "Sound on";

  function drawSea() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, "#071428");
    g.addColorStop(1, "#123a5c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "rgba(255,122,61,0.85)";
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.55, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff4dc";
    ctx.font = "14px Outfit, sans-serif";
    ctx.fillText("Sibuyan Sea · cause unconfirmed", 16, 28);
  }

  function render() {
    tabs.innerHTML = cases.map((item, i) =>
      `<button type="button" class="chip ${i === index ? "is-on" : ""}" data-case="${i}">${item.title}</button>`
    ).join("");
    const item = cases[index];
    const seen = opened.has(index);
    file.innerHTML = `
      <h3>${item.title}</h3>
      <p>Weigh the notes. Opening a folder does not close the case.</p>
      <div class="game-actions">
        <button type="button" class="btn btn-coral" data-open>Open the evidence</button>
      </div>
      ${seen ? `
        <p><strong>For.</strong> ${linkify(item.for)}</p>
        <p><strong>Against certainty.</strong> ${linkify(item.against)}</p>
        <p><strong>Still unknown.</strong> ${escapeHtml(item.unknown)}</p>` : "<p class='note'>The folder is closed.</p>"}
    `;
    status.innerHTML = `<strong>Official status.</strong> ${dieoff.stand} Task Force Pawikan urged keeping every hypothesis open.`;
  }

  root.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-case]");
    if (tab) {
      index = Number(tab.dataset.case);
      audio.tap();
      render();
    }
    if (event.target.closest("[data-open]")) {
      opened.add(index);
      audio.good();
      render();
    }
    if (event.target.closest("[data-mute]")) {
      muteBtn.textContent = audio.toggle() ? "Sound off" : "Sound on";
    }
  });

  drawSea();
  render();
  window.addEventListener("resize", drawSea);
  return () => window.removeEventListener("resize", drawSea);
}
