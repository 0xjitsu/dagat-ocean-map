const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createAudio() {
  let ctx;
  let muted = localStorage.getItem("palaruan-mute") === "1";
  function ensure() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(freq, dur = 0.12, type = "sine", gain = 0.05) {
    if (muted) return;
    const audio = ensure();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.value = gain;
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.stop(audio.currentTime + dur);
  }
  return {
    tap() { tone(520, 0.08, "triangle", 0.04); },
    good() { tone(660, 0.1, "sine", 0.05); setTimeout(() => tone(880, 0.12, "sine", 0.04), 70); },
    bad() { tone(180, 0.16, "sawtooth", 0.03); },
    splash() { tone(240, 0.18, "sine", 0.035); },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem("palaruan-mute", muted ? "1" : "0");
      return muted;
    },
  };
}

export function fitCanvas(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(280, Math.floor(rect.width));
  const height = Math.max(280, Math.floor(rect.height));
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

export function pointer(canvas, handler) {
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    const point = event.touches ? event.touches[0] : event;
    return { x: point.clientX - rect.left, y: point.clientY - rect.top };
  };
  const onDown = (event) => {
    event.preventDefault();
    handler(toLocal(event));
  };
  canvas.addEventListener("pointerdown", onDown);
  return () => canvas.removeEventListener("pointerdown", onDown);
}

export function loop(step) {
  let frame = 0;
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt, now / 1000);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function burst(list, x, y, color, count = 10) {
  if (reduceMotion) return;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count;
    list.push({
      x, y,
      vx: Math.cos(angle) * (30 + Math.random() * 50),
      vy: Math.sin(angle) * (30 + Math.random() * 50),
      life: 0.6,
      color,
    });
  }
}

export function stepParticles(list, dt) {
  for (const p of list) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  return list.filter((p) => p.life > 0);
}

export function drawParticles(ctx, list) {
  for (const p of list) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export { reduceMotion };
