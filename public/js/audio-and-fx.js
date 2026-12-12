// --- Web Audio Engine ---
let AC = null;
function ac() {
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  }
  if (AC && AC.state === "suspended") AC.resume();
  return AC;
}
document.addEventListener("pointerdown", () => ac(), { once: true });

function tone(f, d, type = "sine", v = 0.2, t0 = 0, f2 = null) {
  const c = ac();
  if (!c || !settings.soundOn) return;
  const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}

function noise(d, v = 0.3, freq = 1500, t0 = 0) {
  const c = ac();
  if (!c || !settings.soundOn) return;
  const n = (c.sampleRate * d) | 0, b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b;
  f.type = "bandpass";
  f.frequency.value = freq;
  g.gain.value = v;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + t0);
}

function knock(base = 520, vol = 1, t0 = 0, dec = 0.1) {
  const c = ac();
  if (!c || !settings.soundOn) return;
  const t = c.currentTime + t0, n = (c.sampleRate * 0.004) | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource();
  s.buffer = b;
  const out = c.createGain();
  out.gain.setValueAtTime(vol, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + dec);
  out.connect(c.destination);
  [[1, 1], [1.78, 0.7], [2.9, 0.45], [0.5, 0.8]].forEach(([m, g]) => {
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = base * m;
    f.Q.value = 9;
    const gg = c.createGain();
    gg.gain.value = g * 6;
    s.connect(f);
    f.connect(gg).connect(out);
  });
  s.start(t);
}

const SFX0 = {
  move() { noise(0.05, 0.5, 900); tone(180, 0.09, "sine", 0.25, 0, 90); },
  capture() { noise(0.12, 0.8, 700); tone(140, 0.18, "triangle", 0.4, 0, 50); noise(0.05, 0.5, 3000, 0.02); },
  castle() { SFX.move(); setTimeout(SFX.move, 110); },
  promote() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.2, i * 0.07)); },
  check() { tone(880, 0.12, "square", 0.12); tone(660, 0.2, "square", 0.12, 0.12); },
  queen() { noise(0.5, 0.9, 300); tone(90, 0.7, "sawtooth", 0.35, 0, 30); tone(1200, 0.5, "sine", 0.15, 0.02, 200); noise(0.2, 0.6, 4000, 0.05); },
  mate() { tone(55, 1.6, "sawtooth", 0.45, 0, 30); noise(0.8, 0.9, 200); [261, 311, 392, 523].forEach((f, i) => tone(f, 1.2, "triangle", 0.16, 0.5 + i * 0.12)); tone(1046, 1.4, "sine", 0.14, 1.1); [392, 523, 659].forEach((f) => tone(f, 1.6, "sawtooth", 0.08, 1.3)); },
  end() { [392, 330, 262].forEach((f, i) => tone(f, 0.4, "triangle", 0.18, i * 0.2)); }
};
const SFX1 = {
  move() { tone(440, 0.05, "square", 0.1); tone(660, 0.05, "square", 0.1, 0.05); },
  capture() { tone(220, 0.08, "square", 0.16, 0, 110); tone(110, 0.12, "square", 0.16, 0.08, 55); noise(0.08, 0.4, 2500); },
  castle() { SFX1.move(); setTimeout(SFX1.move, 120); },
  promote() { [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, 0.06, "square", 0.12, i * 0.05)); },
  check() { [988, 740, 988, 740].forEach((f, i) => tone(f, 0.07, "square", 0.1, i * 0.08)); },
  queen() { tone(880, 0.6, "square", 0.2, 0, 55); noise(0.4, 0.7, 1500); [523, 392, 262].forEach((f, i) => tone(f, 0.1, "square", 0.14, 0.1 + i * 0.1)); },
  mate() { tone(110, 1, "square", 0.25, 0, 40); noise(0.5, 0.7, 800); [523, 523, 523, 415, 466, 523, 466, 523].forEach((f, i) => tone(f, 0.14, "square", 0.14, 0.6 + i * 0.15)); },
  end() { [330, 294, 262].forEach((f, i) => tone(f, 0.15, "square", 0.12, i * 0.15)); }
};
const SFX2 = {
  move() { tone(520, 0.14, "sine", 0.12, 0, 420); },
  capture() { tone(300, 0.22, "sine", 0.18, 0, 200); noise(0.06, 0.2, 1200); },
  castle() { SFX2.move(); setTimeout(SFX2.move, 130); },
  promote() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "sine", 0.12, i * 0.09)); },
  check() { tone(700, 0.3, "sine", 0.1); tone(900, 0.3, "sine", 0.08, 0.12); },
  queen() { tone(200, 0.7, "sine", 0.25, 0, 80); [392, 523, 659].forEach((f) => tone(f, 0.8, "sine", 0.08, 0.1)); },
  mate() { [[262, 330, 392], [330, 392, 523]].forEach((ch, j) => ch.forEach((f) => tone(f, 1.2, "sine", 0.1, j * 0.9))); },
  end() { [392, 330, 262].forEach((f, i) => tone(f, 0.5, "sine", 0.12, i * 0.25)); }
};
const SFX3 = {
  move() { knock(560, 0.9); tone(120, 0.05, "sine", 0.16, 0, 70); },
  capture() { knock(470, 1.2); knock(720, 0.8, 0.05); tone(105, 0.09, "sine", 0.3, 0, 60); },
  castle() { SFX3.move(); setTimeout(SFX3.move, 170); },
  promote() { SFX3.move(); [784, 1047, 1319].forEach((f, i) => tone(f, 0.25, "triangle", 0.08, 0.1 + i * 0.07)); },
  check() { knock(900, 0.7, 0.05); tone(740, 0.18, "triangle", 0.07, 0.08); },
  queen() { SFX3.capture(); tone(70, 0.6, "sine", 0.35, 0.05, 32); },
  mate() { SFX3.capture(); tone(55, 1.2, "sine", 0.4, 0.1, 30); [262, 330, 392, 523].forEach((f, i) => tone(f, 1, "triangle", 0.1, 0.5 + i * 0.12)); },
  end() { SFX3.move(); [392, 330, 262].forEach((f, i) => tone(f, 0.4, "triangle", 0.12, 0.2 + i * 0.2)); }
};
const PKS = [SFX0, SFX1, SFX2, SFX3];
const SFX = new Proxy({}, { get: (_, k) => PKS[settings.soundPack][k] });

function playMoveSound(m) {
  if (!game) return;
  if (game.in_checkmate()) return SFX.mate();
  if (m.captured) {
    if (m.captured === "q" && settings.dramaticFx) SFX.queen();
    else SFX.capture();
  } else if (/[kq]/.test(m.flags)) {
    SFX.castle();
  } else if (m.promotion) {
    SFX.promote();
  } else {
    SFX.move();
  }
  if (game.in_check()) setTimeout(SFX.check, m.captured ? 180 : 90);
  else if (game.in_draw()) setTimeout(SFX.end, 300);
}

// --- Dramatic Visual Effects ---
const C0 = "translate(-50%,-50%) ";
const rnd = (a, b) => a + Math.random() * (b - a);
const FXV = () => [
  { sh: 1, n: 1, cf: 90, gold: ["#fbbf24", "#f97316", "#fff7ae", "#fff"] },
  { sh: 1.3, n: 1.3, cf: 130, gold: ["#00ff9c", "#ff2bd6", "#22d3ee", "#fff"] },
  { sh: 0.25, n: 0.4, cf: 25, gold: ["#cbd5e1", "#e2e8f0", "#f8fafc", "#fff"] },
  { sh: 1, n: 1, cf: 90, gold: ["#fbbf24", "#f97316", "#fff7ae", "#fff"] }
][settings.soundPack];

function fxAdd(x, y, css, kf, opt) {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "fixed", left: x + "px", top: y + "px", pointerEvents: "none", zIndex: 1200, opacity: 0 }, css);
  document.body.append(d);
  d.animate(kf, opt).onfinish = () => d.remove();
  return d;
}
function flash(color, op, ms) {
  fxAdd(0, 0, { width: "100vw", height: "100vh", background: color, zIndex: 1198 }, [{ opacity: op * FXV().sh }, { opacity: 0 }], { duration: ms, easing: "ease-out" });
}
function shake(el, px, ms) {
  if (!el) return;
  const k = [];
  for (let i = 0; i < 8; i++) {
    const f = 1 - i / 8;
    k.push({ transform: `translate(${rnd(-px, px) * f}px,${rnd(-px, px) * f}px) rotate(${rnd(-px, px) * f * 0.12}deg)` });
  }
  k.push({ transform: "none" });
  el.animate(k, { duration: ms });
}
function rays(cx, cy, u, n, color, len, ms) {
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n + rnd(-6, 6);
    fxAdd(cx, cy, { width: u * len + "px", height: "3px", background: `linear-gradient(90deg,${color},transparent)`, transformOrigin: "0 50%", borderRadius: "3px" }, [
      { transform: `rotate(${a}deg) scaleX(0)`, opacity: 1 },
      { transform: `rotate(${a}deg) scaleX(1)`, opacity: 0.9, offset: 0.4 },
      { transform: `rotate(${a}deg) scaleX(1.2)`, opacity: 0 }
    ], { duration: ms, easing: "ease-out" });
  }
}
function ring(cx, cy, u, color, sc, ms, delay = 0) {
  fxAdd(cx, cy, { width: u * 0.8 + "px", height: u * 0.8 + "px", border: "4px solid " + color, borderRadius: "50%", boxShadow: "0 0 18px " + color }, [
    { transform: C0 + "scale(.3)", opacity: 1 },
    { transform: C0 + "scale(" + sc + ")", opacity: 0 }
  ], { duration: ms, delay, easing: "ease-out" });
}
function burst(cx, cy, u, n, cols, spread, ms) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), d = u * rnd(0.7, spread), z = u * rnd(0.06, 0.16), sp = i % 3 === 0, c = cols[i % cols.length];
    fxAdd(cx, cy, { width: (sp ? z * 2.4 : z) + "px", height: (sp ? 2 : z) + "px", background: c, borderRadius: settings.soundPack === 1 ? "0" : "3px", boxShadow: sp ? "0 0 6px " + c : "none" }, [
      { transform: `${C0}rotate(${a}rad) translate(0,0)`, opacity: 1 },
      { transform: `${C0}rotate(${a}rad) translate(${d}px,${rnd(-8, 8)}px)`, opacity: 0 }
    ], { duration: rnd(0.6, 1) * ms, easing: "cubic-bezier(.1,.7,.3,1)" });
  }
}
function launchPiece(col, type, cx, cy, u, dx, dy, fs, big, op, delay) {
  const k = [], N = 10, side = dx >= 0 ? 1 : -1, V = u * (big ? 4.2 : 3.2), H = u * (big ? 2.2 : 1.2), R = side * (big ? 1080 : 260);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    k.push({
      transform: `${C0}translate(${dx * V * t}px,${dy * V * t - 4 * H * t * (1 - t) + u * 1.8 * t * t}px) rotate(${R * t}deg) scale(${big ? 1 + 1.4 * Math.sin(t * 3.14) - 0.8 * t : 1.1 - 0.4 * t})`,
      opacity: t < 0.7 ? op : op * (1 - (t - 0.7) / 0.3)
    });
  }
  const g = fxAdd(cx, cy, { width: fs + "px", height: fs + "px" }, k, { duration: big ? 1400 : 850, delay, easing: "linear" });
  g.className = "piece-svg " + (col === "w" ? "white-piece" : "black-piece");
  g.innerHTML = pieceSVG(type);
}

function queenCutscene(col, cx, cy, u, fs) {
  const cut = -24, cls = "piece-svg " + (col === "w" ? "white-piece" : "black-piece");
  const R = (a) => `${C0}rotate(${cut}deg) scaleX(${a})`;
  const name = col === "w" ? "WHITE" : "BLACK", other = col === "w" ? "Black" : "White";
  const half = (clip, mx, my, rot) => {
    const g = fxAdd(cx, cy, { width: fs + "px", height: fs + "px", clipPath: clip, zIndex: 1201 }, [
      { transform: C0, opacity: 1 },
      { transform: C0, opacity: 1, offset: 0.3 },
      { transform: `${C0}translate(${mx * u * 0.5}px,${my * u * 0.6}px) rotate(${rot}deg)`, opacity: 1, offset: 0.65 },
      { transform: `${C0}translate(${mx * u * 0.9}px,${my * u * 1.6}px) rotate(${rot * 1.6}deg)`, opacity: 0 }
    ], { duration: 700, easing: "cubic-bezier(.3,.1,.5,1)" });
    g.className = cls;
    g.innerHTML = pieceSVG("q");
  };
  half("polygon(0 0,100% 0,100% 28%,0 72%)", -0.7, -0.5, -14);
  half("polygon(0 72%,100% 28%,100% 100%,0 100%)", 0.7, 0.35, 12);
  fxAdd(cx, cy, { width: u * 3.4 + "px", height: "5px", background: "linear-gradient(90deg,transparent,#fff 20%,#7dd3fc 50%,#fff 80%,transparent)", borderRadius: "5px", boxShadow: "0 0 18px #7dd3fc,0 0 40px #38bdf8", zIndex: 1202 }, [
    { transform: R(0), opacity: 1 },
    { transform: R(1), opacity: 1, offset: 0.2 },
    { transform: R(1.1), opacity: 0 }
  ], { duration: 380, delay: 100, easing: "ease-out" });
  setTimeout(() => { noise(0.18, 0.9, 6000); tone(1800, 0.22, "sawtooth", 0.1, 0, 300); }, 160);
  setTimeout(() => {
    const ov = document.createElement("div");
    ov.style.cssText = 'position:fixed;inset:0;z-index:2500;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;pointer-events:none;background:radial-gradient(ellipse at center,#7f1d1dd9 0,#3b0d12f2 45%,#05070d 100%);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:Outfit,system-ui,sans-serif';
    ov.innerHTML = `<div id="qcr" style="transform:rotate(-14deg);filter:drop-shadow(0 8px 14px #000a)"><div class="piece-svg ${col === "w" ? "white-piece" : "black-piece"}" style="width:92px;height:92px">${pieceSVG("q")}</div></div><div style="margin-top:14px;font:800 13px Outfit,system-ui,sans-serif;letter-spacing:.38em;color:#fda4af">${name} ROYALTY FALLS</div><div id="qti" style="margin-top:10px;font:900 clamp(32px,7vw,66px)/1.05 Outfit,system-ui,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#fff2a8,#f59e0b);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 18px #f59e0b88)">${name} QUEEN CAPTURED!</div><div style="margin-top:12px;font:600 14px Outfit,system-ui,sans-serif;color:#e5e7eb">${other} eliminates the most powerful piece on the board.</div>`;
    document.body.append(ov);
    ov.animate([{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: 1500, easing: "ease-out" }).onfinish = () => ov.remove();
    ov.querySelector("#qcr").animate([{ transform: "translateY(-40px) rotate(-30deg) scale(.5)", opacity: 0 }, { transform: "rotate(-14deg) scale(1.08)", opacity: 1, offset: 0.3 }, { transform: "rotate(-14deg) scale(1)", opacity: 1 }], { duration: 700, easing: "cubic-bezier(.2,1.3,.4,1)" });
    ov.querySelector("#qti").animate([{ transform: "scale(1.7)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 450, easing: "cubic-bezier(.2,1,.3,1)" });
    tone(60, 0.4, "sine", 0.35, 0, 35);
  }, 650);
}

function captureFx(m, mover) {
  if (!settings.dramaticFx) return;
  const boardEl = document.getElementById("board");
  const sq = (q) => boardEl.querySelector('[data-square="' + q + '"]');
  const capSq = m.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
  const el = sq(capSq), A = sq(m.from), B = sq(m.to);
  if (!el || !A || !B) return;
  const r = el.getBoundingClientRect(), u = r.width, cx = r.left + u / 2, cy = r.top + u / 2;
  const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
  const wrap = document.getElementById("board-wrap");
  let dx = rb.left - ra.left, dy = rb.top - ra.top;
  const l = Math.hypot(dx, dy) || 1;
  dx /= l; dy /= l;
  const col = mover === "w" ? "b" : "w", t = m.captured, big = t === "q";
  const val = { p: 1, n: 3, b: 3, r: 5, q: 9 }[t] || 1;
  const fs = Math.round(u * 0.82);
  const pc = col === "w" ? ["#f4f4f2", "#d4d4d6"] : ["#454c68", "#1f2433"];

  const att = B.querySelector(".piece-wrap");
  if (att) att.animate([{ transform: `scale(1.38) rotate(${-dx * 14}deg)` }, { transform: "scale(.9)", offset: 0.45 }, { transform: "none" }], { duration: 380, easing: "ease-out" });
  if (!big) flash("#fff", 0.14, 150);
  if (big) {
    queenCutscene(col, cx, cy, u, fs);
  } else {
    launchPiece(col, t, cx, cy, u, dx, dy, fs, false, 1, 0);
    if (t === "r") for (let i = 1; i <= 3; i++) launchPiece(col, t, cx, cy, u, dx, dy, fs, false, 0.28 / i, i * 45);
    ring(cx, cy, u, "#ffffffcc", 2, 420);
    burst(cx, cy, u, Math.round((6 + val * 2) * FXV().n) + 1, pc, 1.4, 650);
    shake(wrap, (1.5 + val) * FXV().sh, 240);
    fxAdd(cx, cy, { color: "#fde68a", font: "800 " + (14 + val) + "px Outfit,system-ui", textShadow: "0 2px 6px #000" }, [
      { transform: C0, opacity: 0 },
      { transform: C0 + `translateY(-${u * 0.5}px)`, opacity: 1, offset: 0.2 },
      { transform: C0 + `translateY(-${u * 1.2}px)`, opacity: 0 }
    ], { duration: 950 }).textContent = "+" + val;
  }
}

function checkFx() {
  if (!settings.dramaticFx || !game) return;
  const boardEl = document.getElementById("board");
  const q = findKing(game.turn()), el = q && boardEl.querySelector('[data-square="' + q + '"]');
  if (!el) return;
  const r = el.getBoundingClientRect(), u = r.width;
  fxAdd(r.left + u / 2, r.top + u / 2, { width: u + "px", height: u + "px", background: "radial-gradient(circle,#ef4444cc,transparent 70%)", borderRadius: "50%" }, [
    { transform: C0 + "scale(.5)", opacity: 1 },
    { transform: C0 + "scale(1.8)", opacity: 0 }
  ], { duration: 650, iterations: 2 });
}

function checkmateFx() {
  if (!settings.dramaticFx || !game) return;
  const boardEl = document.getElementById("board");
  const loser = game.turn(), winner = loser === "w" ? "b" : "w";
  const ks = findKing(loser), kel = boardEl.querySelector('[data-square="' + ks + '"]');
  if (!kel) return;
  const r = kel.getBoundingClientRect(), u = r.width, cx = r.left + u / 2, cy = r.top + u / 2;
  const br = boardEl.getBoundingClientRect(), wrap = document.getElementById("board-wrap");
  const kp = kel.querySelector(".piece-wrap"), gold = FXV().gold;

  flash("#fff", 0.75, 450);
  fxAdd(0, 0, { width: "100vw", height: "100vh", background: `radial-gradient(circle at ${cx}px ${cy}px,transparent 0,#000b 75%)`, zIndex: 1190 }, [
    { opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }
  ], { duration: 3600 });

  if (kp) kp.animate([
    { transform: "none" }, { transform: "translate(-4px,0) rotate(-6deg)" }, { transform: "translate(4px,0) rotate(6deg)" },
    { transform: "translate(-3px,0) rotate(-4deg)" }, { transform: "translate(3px,0) rotate(4deg)" }, { transform: "none" }
  ], { duration: 500, iterations: 2 });

  setTimeout(() => {
    fallenKingSq = ks;
    const k = boardEl.querySelector('[data-square="' + ks + '"] .piece-wrap');
    if (k) k.classList.add("fallen");
    ring(cx, cy, u, "#ef4444", 5, 900);
    ring(cx, cy, u, "#fbbf24", 8, 1300, 200);
    ring(cx, cy, u, "#fff", 11, 1700, 400);
    rays(cx, cy, u, 18, "#fbbf24", 4.5, 1500);
    burst(cx, cy, u, Math.round(50 * FXV().n), gold, 3.6, 1400);
    shake(wrap, 14 * FXV().sh, 750);
  }, 900);

  const cc = winner === "w" ? ["#f4f4f2", "#fbbf24", "#60a5fa", "#34d399"] : ["#9ca3af", "#fbbf24", "#f472b6", "#a78bfa"];
  for (let i = 0; i < FXV().cf; i++) {
    const w = rnd(6, 11);
    fxAdd(rnd(br.left - 20, br.right + 20), br.top - 30, { width: w + "px", height: w * 1.6 + "px", background: cc[i % cc.length], borderRadius: "2px" }, [
      { transform: "none", opacity: 1 },
      { transform: `translate(${rnd(-80, 80)}px,${innerHeight * 0.9}px) rotate(${rnd(360, 1080)}deg)`, opacity: 1, offset: 0.85 },
      { transform: `translate(${rnd(-80, 80)}px,${innerHeight}px) rotate(900deg)`, opacity: 0 }
    ], { duration: rnd(2000, 3600), delay: rnd(250, 1300), easing: "cubic-bezier(.3,.2,.6,1)" });
  }

  const ban = fxAdd(br.left + br.width / 2, br.top + br.height / 2, { width: br.width + "px", textAlign: "center", padding: "16px 0", background: "linear-gradient(90deg,transparent,#000d 15%,#000d 85%,transparent)", zIndex: 1201 }, [
    { transform: C0 + "scaleY(0)", opacity: 0 },
    { transform: C0 + "scaleY(1)", opacity: 1, offset: 0.08 },
    { transform: C0 + "scaleY(1)", opacity: 1, offset: 0.88 },
    { transform: C0 + "scaleY(.2)", opacity: 0 }
  ], { duration: 3400, delay: 400, easing: "ease-out" });
  const t = document.createElement("div");
  t.style.cssText = "font:900 clamp(26px,6.5vw,52px) Outfit,system-ui;letter-spacing:.12em;color:#fde68a;text-shadow:0 0 24px #f59e0b,0 4px 0 #92400e";
  [..."CHECKMATE"].forEach((ch, i) => {
    const sp = document.createElement("span");
    sp.textContent = ch;
    sp.style.display = "inline-block";
    sp.animate([{ transform: "translateY(-50px) scale(2.6) rotate(-20deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 450, delay: 550 + i * 60, fill: "backwards", easing: "cubic-bezier(.2,1.4,.4,1)" });
    t.append(sp);
  });
  const sub = document.createElement("div");
  sub.style.cssText = "font:700 clamp(13px,2.8vw,20px) Outfit,system-ui;color:#fff;margin-top:6px;letter-spacing:.2em";
  sub.textContent = (winner === "w" ? "WHITE" : "BLACK") + " WINS  ♛";
  sub.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 1200, fill: "backwards" });
  ban.append(t, sub);
}

function findKing(c) {
  if (!game) return null;
  let q = null;
  game.board().forEach((row, r) =>
    row.forEach((p, f) => {
      if (p && p.type === "k" && p.color === c) q = "abcdefgh"[f] + (8 - r);
    })
  );
  return q;
}

// --- Mid-Game Pop-Up Images (Manual Setup: avatar/brilliant.jpg, avatar/blunder.jpg, avatar/checkmate.png) ---
let movePopupTimer = null;

function dismissMovePopup() {
  if (movePopupTimer) {
    clearTimeout(movePopupTimer);
    movePopupTimer = null;
  }
  const ov = document.getElementById("move-popup-overlay");
  if (ov) ov.classList.remove("active");
}

function triggerMovePopup(kind) {
  const configs = {
    brilliant: {
      src: "avatars/brilliant.jpg",
      title: "BRILLIANT MOVE!!",
      sub: "Extraordinary tactical vision!",
      fallback: "!!",
      cls: "brilliant"
    },
    blunder: {
      src: "avatars/blunder.jpg",
      title: "BLUNDER??",
      sub: "That gave away a major advantage!",
      fallback: "??",
      cls: "blunder"
    },
    checkmate: {
      src: "avatars/checkmate.png",
      title: "CHECKMATE!",
      sub: "Decisive victory on the board!",
      fallback: "♛",
      cls: "checkmate"
    }
  };
  const cfg = configs[kind];
  if (!cfg) return;

  dismissMovePopup();
  const ov = document.getElementById("move-popup-overlay");
  const card = document.getElementById("move-popup-card");
  const imgWrap = document.getElementById("move-popup-img-wrap");
  const titleEl = document.getElementById("move-popup-title");
  const subEl = document.getElementById("move-popup-sub");

  card.className = `move-popup-card ${cfg.cls}`;
  titleEl.textContent = cfg.title;
  subEl.textContent = cfg.sub;
  imgWrap.innerHTML = "";

  const img = document.createElement("img");
  img.src = cfg.src;
  img.alt = cfg.title;
  img.onerror = () => {
    imgWrap.innerHTML = `<div class="move-popup-fallback">${cfg.fallback}</div>`;
  };
  imgWrap.appendChild(img);

  // Restart animation cleanly
  card.style.animation = "none";
  void card.offsetWidth;
  card.style.animation = "";

  ov.classList.add("active");
  movePopupTimer = setTimeout(() => {
    dismissMovePopup();
  }, 2550);
}
