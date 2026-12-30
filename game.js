/* Orbit Frontier — a Space-Frontier-style rocket staging game
 * Pure HTML5 canvas, no build step, no assets to download. */
(() => {
'use strict';

// ============================================================ setup
const $ = s => document.querySelector(s);
const cvs = $('#game');
const mainCtx = cvs.getContext('2d');
let ctx = mainCtx;
const wrap = $('#wrap');
const VW = 420;            // logical width; height follows the screen
let VH = 760, SC = 1, DPR = 1;
function resize() {
  const r = wrap.getBoundingClientRect();
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cvs.width = Math.max(1, Math.round(r.width * DPR));
  cvs.height = Math.max(1, Math.round(r.height * DPR));
  SC = r.width / VW;
  VH = r.height / SC;
}
window.addEventListener('resize', resize);
resize();

// ============================================================ utils
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(a, b) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
const rgbCache = {};
function hexToRgb(h) { return rgbCache[h] || (rgbCache[h] = (n => [n >> 16 & 255, n >> 8 & 255, n & 255])(parseInt(h.slice(1), 16))); }
function mixRgb(a, b, t) { const x = hexToRgb(a), y = hexToRgb(b); return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
const rgbStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function ramp(stops, y) {
  if (y <= stops[0][0]) return hexToRgb(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    if (y <= stops[i][0]) { const t = (y - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]); return mixRgb(stops[i - 1][1], stops[i][1], t); }
  }
  return hexToRgb(stops[stops.length - 1][1]);
}
function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
const FONT = "'Russo One', Vazirmatn, system-ui, sans-serif";
function txt(s, x, y, size, color, align = 'center', shadow = true) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillText(s, x, y + size * 0.08 + 1); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function fmtNum(n) { return N(Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, LANG() === 'fa' ? '٬' : ',')); }
function fmtAlt(m) { return m < 1000 ? `${N(Math.floor(m))} ${T('m')}` : `${N((m / 1000).toFixed(m < 100000 ? 1 : 0))} ${T('km')}`; }

// ============================================================ constants
const M_PER_U = 10;          // displayed metres per world unit
const G0 = 72;               // gravity at ground (units/s²)
const BURN = 3.0;            // seconds per full stage
const STAGE_H = 50, CAP_H = 58, RW = 24;
const PERFECT = 0.2, GOOD = 0.4;   // fuel-left thresholds for stage release
const CAM_START = -0.2;            // ground occupies bottom 20% at start (fraction of VH)

const ROCKETS = [
  { id: 'pioneer', name: 'PIONEER', price: 0,    stages: 3, thrust: 155, cap: 0,   body: '#eeeeee', shade: '#bdbdc4', band: '#2f3540', nose: '#2f3540', tip: '#ff9d2e', flame: '#ffae3b', desc: 'The classic 3-stage launcher' },
  { id: 'falcon',  name: 'FALCON',  price: 250,  stages: 4, thrust: 155, cap: 0,   body: '#f6f6f6', shade: '#c9ccd2', band: '#15181d', nose: '#15181d', tip: '#59c3ff', flame: '#ffb347', desc: '4 stages, reusable look' },
  { id: 'comet',   name: 'COMET',   price: 700,  stages: 4, thrust: 160, cap: 0.6, body: '#ffd45c', shade: '#e0a93a', band: '#c0392b', nose: '#c0392b', tip: '#fff3b0', flame: '#ff7b3b', desc: 'Hotter engines + boost' },
  { id: 'titan',   name: 'TITAN',   price: 1500, stages: 5, thrust: 160, cap: 0.6, body: '#e8ecef', shade: '#b4bec7', band: '#2a6f97', nose: '#2a6f97', tip: '#ffd166', flame: '#ffb84d', desc: 'Heavy 5-stage lifter' },
  { id: 'nova',    name: 'NOVA',    price: 3000, stages: 5, thrust: 165, cap: 1.0, body: '#2b2d42', shade: '#1b1c2b', band: '#ef476f', nose: '#ef476f', tip: '#7df9ff', flame: '#6ff3ff', desc: 'Plasma drive, big boost' },
  { id: 'aurum',   name: 'AURUM',   price: 6000, stages: 6, thrust: 162, cap: 1.2, body: '#f7cf55', shade: '#c79a22', band: '#7a4b00', nose: '#fff1b8', tip: '#ff5ecb', flame: '#ff6fd8', desc: '6 golden stages' }
];
const rocketDef = id => ROCKETS.find(r => r.id === id) || ROCKETS[0];

const MILESTONES = [
  [10000, 'CRUISING ALTITUDE', 0], [50000, 'STRATOSPHERE', 10], [100000, 'WELCOME TO SPACE!', 30],
  [200000, 'LOW ORBIT', 40], [400000, 'ISS ORBIT', 60], [1000000, '1,000 KM!', 100], [2000000, 'DEEP SPACE', 150], [5000000, 'LEGEND', 300]
];
function zoneName(m) {
  if (m < 12000) return T('TROPOSPHERE');
  if (m < 50000) return T('STRATOSPHERE');
  if (m < 80000) return T('MESOSPHERE');
  if (m < 100000) return T('THERMOSPHERE');
  if (m < 400000) return T('LOW EARTH ORBIT');
  if (m < 2000000) return T('HIGH ORBIT');
  return T('DEEP SPACE');
}

// ============================================================ save
const SAVE_KEY = 'orbitfrontier_save_v1';
let save = { coins: 0, best: 0, owned: ['pioneer'], sel: 'pioneer', name: '', sound: true, plays: 0, tutorial: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* ignore */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

// ============================================================ audio (synthesised, no files)
const Snd = (() => {
  let ac = null, rg = null, src = null;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
  }
  function tone(f, d = 0.12, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!ac || !save.sound) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.03);
  }
  function startRumble() {
    if (!ac || src) return;
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    src = ac.createBufferSource(); src.buffer = b; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    rg = ac.createGain(); rg.gain.value = 0;
    src.connect(f).connect(rg).connect(ac.destination); src.start();
  }
  function rumble(v) { if (rg) rg.gain.setTargetAtTime(save.sound ? v : 0, ac.currentTime, 0.08); }
  return {
    init, startRumble, rumble,
    perfect(c) { const b = 660 * Math.pow(1.06, Math.min(c, 8)); tone(b, .09, 'square', .07); tone(b * 1.5, .16, 'square', .07, 0, .07); },
    good() { tone(520, .12, 'square', .06); },
    bad() { tone(200, .25, 'sawtooth', .07, -90); },
    coin() { tone(1250, .07, 'triangle', .09, 500); },
    hit() { tone(130, .35, 'sawtooth', .14, -70); },
    pick() { tone(420, .22, 'sine', .14, 600); },
    click() { tone(780, .05, 'square', .04); },
    milestone() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'triangle', .09, 0, i * .09)); },
    count(go) { tone(go ? 880 : 440, go ? .4 : .15, 'square', .07); }
  };
})();

// ============================================================ game state
let state = 'menu';       // menu | ready | countdown | play | end
let R = null;             // player rocket
let world = { seed: 1, gen: new Set(), objs: [] };
let particles = [], debris = [], texts = [], trail = [];
let camY = 0, shake = 0, flash = 0, time = 0;
let startY = 0, maxY = 0, runCoins = 0, combo = 0, maxCombo = 0, perfects = 0;
let milestonesHit = new Set(), endT = 0, overShown = false, cdT = 0, lastCd = 0;
let mp = false, netT = 0, smokeT = 0, trailT = 0, endReason = '';
const others = new Map();   // multiplayer ghosts
const keys = { left: false, right: false };

function newRocket(def) {
  return {
    def, x: VW / 2, y: 0, vx: 0, vy: 0, tilt: 0, prevX: VW / 2,
    stages: Array.from({ length: def.stages }, () => ({ fuel: 1 })), si: 0, cap: def.cap || 0,
    launched: false, dead: false, shield: false, magnet: 0, inv: 0, burning: false, chute: 0
  };
}
const rocketHeight = r => (r.def.stages - r.si) * STAGE_H + CAP_H;
const score = () => Math.max(0, (maxY - startY) * M_PER_U);
const sy = y => VH - (y - camY);                       // world -> screen y
const camStart = () => CAM_START * VH;
const psy = (y, par) => VH - (y - camStart() - (camY - camStart()) * par);   // parallax layers

// ============================================================ world generation (deterministic per seed => same course for every racer)
const CH = 500;
function resetWorld(seed) { world = { seed: seed >>> 0, gen: new Set(), objs: [] }; }
function genChunk(ci) {
  if (ci < 1) return;
  const rng = mulberry32(hash2(world.seed, ci + 7919));
  const y0 = ci * CH;
  const diff = Math.min(1, y0 / 25000);
  const n = (rng() < 0.55 ? 1 : 2) + (rng() < diff ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const pool = [];
    if (y0 >= 400 && y0 < 1800) pool.push('bird', 'bird');
    if (y0 >= 900 && y0 < 3600) pool.push('plane');
    if (y0 >= 2600 && y0 < 5600) pool.push('balloon', 'balloon');
    if (y0 >= 5000 && y0 < 9600) pool.push('meteor', 'meteor');
    if (y0 >= 8600) pool.push('satellite');
    if (y0 >= 11000) pool.push('asteroid', 'asteroid');
    if (y0 >= 25000) pool.push('ufo');
    if (!pool.length) break;
    spawnObs(pool[Math.floor(rng() * pool.length)], 30 + rng() * (VW - 60), y0 + rng() * CH, rng);
  }
  if (rng() < 0.8) {
    const cx = 50 + rng() * (VW - 100), cy = y0 + rng() * (CH - 180), k = 3 + Math.floor(rng() * 4), wave = rng() < 0.5;
    for (let j = 0; j < k; j++) world.objs.push({ type: 'coin', x: cx + (wave ? Math.sin(j * 0.9) * 34 : 0), y: cy + j * 36, r: 10, vx: 0, vy: 0, ph: j });
  }
  const pf = y0 < 3000 ? 0.08 : y0 < 8000 ? 0.28 : 0.5;
  if (rng() < pf) world.objs.push({ type: 'fuel', x: 50 + rng() * (VW - 100), y: y0 + rng() * CH, r: 14, vx: 0, vy: 0, ph: rng() * TAU });
  if (y0 >= 1500 && rng() < 0.07) world.objs.push({ type: 'shield', x: 50 + rng() * (VW - 100), y: y0 + rng() * CH, r: 14, vx: 0, vy: 0, ph: 0 });
  if (y0 >= 1500 && rng() < 0.06) world.objs.push({ type: 'magnet', x: 50 + rng() * (VW - 100), y: y0 + rng() * CH, r: 14, vx: 0, vy: 0, ph: 0 });
}
function spawnObs(type, x, y, rng) {
  const o = { type, x, y, vx: 0, vy: 0, r: 16, rot: rng() * TAU, vr: 0, ph: rng() * TAU, obs: true };
  const dir = rng() < 0.5 ? -1 : 1;
  switch (type) {
    case 'bird': o.r = 11; o.vx = dir * (35 + rng() * 40); break;
    case 'plane': o.r = 20; o.vx = dir * (80 + rng() * 60); break;
    case 'balloon': o.r = 16; o.vx = dir * (6 + rng() * 14); break;
    case 'meteor': o.r = 11 + rng() * 6; o.vx = dir * (30 + rng() * 60); o.vy = -(60 + rng() * 80); break;
    case 'satellite': o.r = 20; o.vx = dir * (20 + rng() * 40); o.vr = dir * (0.3 + rng() * 0.6); break;
    case 'asteroid': o.r = 14 + rng() * 16; o.vx = dir * (10 + rng() * 35); o.vr = (rng() - 0.5) * 2; o.pts = Array.from({ length: 9 }, () => 0.75 + rng() * 0.35); break;
    case 'ufo': o.r = 20; o.vx = dir * (60 + rng() * 60); break;
  }
  world.objs.push(o);
}

// ============================================================ particles & texts
function puff(x, y, vx, vy, life, size, color, grow = 0, kind = 0) {
  if (particles.length > 520) particles.shift();
  particles.push({ x, y, vx, vy, life, max: life, size, color, grow, kind });
}
function popText(s, color = '#fff', size = 30, dy = 0) {
  texts.push({ s, color, size, x: VW / 2, y: VH * 0.3 + dy, life: 1.2, max: 1.2 });
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

// ============================================================ run flow
function startRun(seed, isMp) {
  mp = !!isMp;
  resetWorld(seed);
  R = newRocket(rocketDef(save.sel));
  R.y = rocketHeight(R);
  startY = maxY = R.y;
  particles = []; debris = []; texts = []; trail = [];
  runCoins = 0; combo = 0; maxCombo = 0; perfects = 0;
  milestonesHit = new Set(); overShown = false; endT = 0; endReason = '';
  camY = camStart();
  showScreen(null);
  $('#bQuit').classList.remove('hidden'); $('#bLang').classList.add('hidden');
  setSteerVisible(true);
  if (mp) { state = 'countdown'; cdT = 3.5; lastCd = 4; }
  else state = 'ready';
  Snd.init(); Snd.startRumble();
  save.plays++; persist();
}
function launch() {
  if (!R || R.launched) return;
  R.launched = true; R.vy = 20; state = 'play';
  for (let i = 0; i < 46; i++) {
    const d = Math.random() < 0.5 ? -1 : 1;
    puff(R.x + d * rand(0, 30), rand(0, 20), d * rand(40, 190), rand(-5, 35), rand(2.2, 4.5), rand(14, 30), 0, rand(8, 18), 1);
  }
  shake = 6;
}
function action() {
  Snd.init();
  if (state === 'ready') { launch(); return; }
  if (state === 'play') separate();
}
function separate() {
  const r = R;
  if (!r || !r.launched || r.dead) return;
  const st = r.stages[r.si];
  if (!st) return;
  const f = st.fuel;
  let label, color, bonus = 0;
  if (f <= 0) { label = T('LATE'); color = '#ff7b6b'; combo = 0; Snd.bad(); }
  else if (f <= PERFECT) {
    combo++; perfects++; maxCombo = Math.max(maxCombo, combo);
    bonus = 52 * (1 + Math.min(combo - 1, 6) * 0.12) + f * 60;  // unburnt fuel is converted into kick
    label = combo > 1 ? `${T('PERFECT')} x${N(combo)}` : T('PERFECT!'); color = '#6dff94';
    runCoins += combo; Snd.perfect(combo); flash = 0.35; shake = 5;
  } else if (f <= GOOD) { combo = 0; bonus = 22; label = T('GOOD'); color = '#ffe066'; Snd.good(); }
  else { combo = 0; label = T('TOO EARLY'); color = '#ffa94d'; Snd.bad(); }
  r.vy += bonus;
  const h = rocketHeight(r);
  const bottomY = r.y - h;
  debris.push({ x: r.x, y: bottomY + STAGE_H / 2, vx: rand(-50, 50) + r.vx * 0.5, vy: r.vy * 0.55 - 40, rot: r.tilt, vr: rand(-2.5, 2.5), idx: r.si, def: r.def, life: 5 });
  for (let i = 0; i < 14; i++) puff(r.x + rand(-12, 12), bottomY + STAGE_H, rand(-120, 120), r.vy * 0.5 + rand(-60, 60), rand(.3, .7), rand(3, 7), 2, -4, 0);
  r.si++;
  popText(label, color, label.length > 9 ? 28 : 34);
  if (r.si >= r.def.stages) popText(r.cap > 0 ? T('CAPSULE · BOOST!') : T('CAPSULE'), '#cfe8ff', 18, 38);
  if (save.tutorial && r.si >= 2) { save.tutorial = false; persist(); }
}
function endRun(reason) {
  if (!R || R.dead) return;
  R.dead = true; R.burning = false; endReason = reason;
  endT = reason === 'crash' ? 1.0 : 1.8;
  if (reason === 'coast') R.chute = 0.001;
  if (reason === 'crash') { shake = 14; for (let i = 0; i < 40; i++) puff(R.x, R.y - rocketHeight(R) / 2, rand(-200, 200), rand(-50, 250), rand(.5, 1.2), rand(5, 12), 2, 6, 0); }
  Snd.rumble(0);
  sendNet(true);
}
function finishRun() {
  overShown = true;
  const m = score();
  const altBonus = Math.floor(m / 4000);
  const earned = runCoins + altBonus;
  save.coins += earned;
  const isBest = m > save.best;
  if (isBest) save.best = m;
  persist();
  $('#oTitle').textContent = mp ? T('RACE ALTITUDE') : T('ALTITUDE');
  $('#oScore').textContent = fmtAlt(m);
  const ob = $('#oBest'); ob.textContent = isBest ? T('★ NEW BEST ★') : `${T('BEST')} ${fmtAlt(save.best)}`; ob.classList.toggle('new', isBest);
  $('#oZone').textContent = zoneName(m);
  $('#oPerf').textContent = N(perfects);
  $('#oCombo').textContent = 'x' + N(maxCombo);
  $('#oCoins').textContent = '+' + N(earned);
  $('#bRetry').classList.toggle('hidden', mp);
  $('#oRank').classList.toggle('hidden', !mp);
  $('#oMpMsg').classList.toggle('hidden', !mp);
  $('#bOHangar').classList.toggle('hidden', mp);
  $('#bOMenu').textContent = mp ? T('LEAVE ROOM') : T('MENU');
  renderRank();
  showScreen('over');
  $('#bQuit').classList.add('hidden'); $('#bLang').classList.remove('hidden');
  setSteerVisible(false);
}

// ============================================================ update
function updateRocket(dt) {
  const r = R;
  if (!r.launched) return;
  const st = r.stages[r.si];
  const dens = Math.exp(-r.y / 2600);
  const g = G0 / Math.pow(1 + r.y / 60000, 2);
  let thrust = 0, weight = 1;
  if (!r.dead) {
    if (st) {
      if (st.fuel > 0) {
        thrust = r.def.thrust;
        st.fuel -= dt / BURN;
        if (st.fuel <= 0) { st.fuel = 0; popText(T('EMPTY!'), '#ff7b6b', 26, 40); Snd.bad(); }
      } else weight = 1.7;      // carrying a dead stage
    } else if (r.cap > 0) {
      thrust = r.def.thrust * 0.9; r.cap = Math.max(0, r.cap - dt);
    }
  }
  r.burning = thrust > 0;
  const drag = 0.00042 * r.vy * Math.abs(r.vy) * dens;
  r.vy += (thrust - g * weight - drag) * dt;
  if (r.dead && r.chute > 0) { r.chute = Math.min(1, r.chute + dt * 1.5); if (r.vy < -55) r.vy = lerp(r.vy, -55, 1 - Math.exp(-4 * dt)); }

  // steering
  const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!r.dead) r.vx += ax * 1100 * dt;
  r.vx *= Math.pow(0.03, dt);
  r.x = clamp(r.x + r.vx * dt, 26, VW - 26);
  if (r.x <= 26 || r.x >= VW - 26) r.vx = 0;
  const lean = clamp(r.vx / 650, -0.42, 0.42) + (r.burning ? Math.sin(time * 9) * 0.012 : 0);
  r.tilt = lerp(r.tilt, r.dead && r.chute ? Math.sin(time * 2) * 0.15 : lean, 1 - Math.exp(-10 * dt));
  r.inv = Math.max(0, r.inv - dt);
  r.magnet = Math.max(0, r.magnet - dt);

  r.y += r.vy * dt;
  if (r.y > maxY) maxY = r.y;
  const h = rocketHeight(r);
  if (r.y - h <= 0 && r.vy < 0) {
    r.y = h; r.vy = 0;
    if (!r.dead) endRun('crash');
  }
  if (!r.dead) {
    const hasThrust = (st && st.fuel > 0) || (!st && r.cap > 0);
    if (r.vy < 0 && !hasThrust && !st) endRun('coast');
    else if (r.vy < -260 || (r.vy < 0 && r.y < maxY - 1500)) endRun('fall');
  }

  // milestones
  const m = score();
  for (const [ms, label, bonus] of MILESTONES) {
    if (m >= ms && !milestonesHit.has(ms)) {
      milestonesHit.add(ms);
      if (bonus) runCoins += bonus;
      popText(T(label), '#ffcf5a', 26, -60);
      if (bonus) popText(`+${N(bonus)} 🪙`, '#ffe9a6', 18, -28);
      Snd.milestone();
    }
  }

  // exhaust
  const bottom = r.y - h;
  if (r.burning) {
    const nx = r.x + Math.sin(r.tilt) * h / 2, nyOff = (1 - Math.cos(r.tilt)) * h / 2;
    for (let i = 0; i < 3; i++) puff(nx + rand(-4, 4), bottom + nyOff - 6, rand(-30, 30), r.vy - rand(160, 260), rand(.18, .34), rand(4, 8), 3, -6, 0);
    smokeT -= dt;
    if (dens > 0.06 && smokeT <= 0) {
      smokeT = 0.03;
      puff(nx + rand(-6, 6), bottom - 10, rand(-25, 25), rand(-15, 15), rand(1.4, 2.6) * dens + 0.4, rand(8, 14), 1, rand(10, 18) * dens + 3, 1);
    }
  }
  // glowing trail in thin air (like the original's orange streak)
  trailT -= dt;
  if (r.y > 2500 && trailT <= 0 && !r.dead) { trailT = 0.04; trail.push({ x: r.x, y: bottom, a: 1 }); if (trail.length > 90) trail.shift(); }

  Snd.rumble(r.burning ? 0.22 * (0.4 + dens * 0.6) : 0);
}

function updateWorld(dt) {
  const top = camY + VH * 2.2, bot = camY - 200;
  for (let ci = Math.max(1, Math.floor(bot / CH)); ci <= Math.floor(top / CH); ci++) {
    if (!world.gen.has(ci)) { world.gen.add(ci); genChunk(ci); }
  }
  for (const o of world.objs) {
    o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr ? o.vr * dt : 0;
    if (o.type === 'ufo') o.y += Math.sin(time * 3 + o.ph) * 30 * dt;
    if (o.x < -50) o.x = VW + 50; else if (o.x > VW + 50) o.x = -50;
  }
  if (R && R.launched && !R.dead) collide(dt);
  world.objs = world.objs.filter(o => !o.dead && o.y > camY - 600);
}

function collide(dt) {
  const r = R, h = rocketHeight(r);
  const cy = r.y - h / 2, s = Math.sin(r.tilt), c = Math.cos(r.tilt);
  const pts = [];
  for (let l = -h / 2 + 8; l <= h / 2; l += 16) pts.push([r.x - s * l, cy - c * l]);
  for (const o of world.objs) {
    if (o.dead) continue;
    if (o.type === 'coin' && r.magnet > 0) {
      const dx = r.x - o.x, dy = cy - o.y, d = Math.hypot(dx, dy);
      if (d < 190 && d > 1) { o.x += dx / d * 650 * dt; o.y += dy / d * 650 * dt + r.vy * dt; }
    }
    const rad = o.r + RW * 0.42 + (o.obs ? 0 : 6);
    let hit = false;
    for (const p of pts) { const dx = o.x - p[0], dy = o.y - p[1]; if (dx * dx + dy * dy < rad * rad) { hit = true; break; } }
    if (!hit) continue;
    const scrY = sy(o.y);
    if (o.obs) {
      if (r.inv > 0) continue;
      o.dead = true;
      for (let i = 0; i < 18; i++) puff(o.x, o.y, rand(-160, 160), rand(-160, 160), rand(.4, .9), rand(3, 7), 4, -3, 0);
      if (r.shield) { r.shield = false; r.inv = 0.8; popText(T('SHIELD SAVED YOU'), '#6fe7ff', 22, 40); Snd.pick(); }
      else { r.vy = r.vy > 0 ? r.vy * 0.6 : r.vy - 60; r.inv = 1.1; shake = 11; combo = 0; popText(T('OUCH!'), '#ff7b6b', 30, 40); Snd.hit(); }
    } else {
      o.dead = true;
      if (o.type === 'coin') { runCoins++; Snd.coin(); for (let i = 0; i < 6; i++) puff(o.x, o.y, rand(-80, 80), rand(-80, 80) + r.vy, .4, 3, 5, -2, 0); }
      else if (o.type === 'fuel') {
        const st = r.stages[r.si];
        if (st) st.fuel = Math.min(1, st.fuel + 0.35); else r.cap += 1.3;
        popText(T('+FUEL'), '#ff8a7a', 24, 40); Snd.pick();
      } else if (o.type === 'shield') { r.shield = true; popText(T('SHIELD'), '#6fe7ff', 24, 40); Snd.pick(); }
      else if (o.type === 'magnet') { r.magnet = 8; popText(T('MAGNET'), '#ff8ad8', 24, 40); Snd.pick(); }
    }
    void scrY;
  }
}

function updateFx(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.size = Math.max(0.5, p.size + p.grow * dt); if (p.kind === 1) { p.vx *= Math.pow(0.4, dt); p.vy *= Math.pow(0.4, dt); } }
  particles = particles.filter(p => p.life > 0);
  for (const d of debris) { d.vy -= G0 * 1.1 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; d.life -= dt; }
  debris = debris.filter(d => d.life > 0 && d.y > camY - 300);
  for (const t of texts) { t.life -= dt; t.y -= 22 * dt; }
  texts = texts.filter(t => t.life > 0);
  for (const t of trail) t.a -= dt * 0.45;
  trail = trail.filter(t => t.a > 0);
  shake = Math.max(0, shake - dt * 30);
  flash = Math.max(0, flash - dt * 1.6);
}

function updateCamera() {
  if (!R) { camY = camStart(); return; }
  camY = Math.max(camStart(), R.y - VH * 0.56);
}

function update(dt) {
  time += dt;
  if (state === 'countdown') {
    cdT -= dt;
    const n = Math.ceil(cdT);
    if (n !== lastCd && n >= 0) { lastCd = n; Snd.count(n <= 0); }
    if (cdT <= 0) launch();
  }
  if (R) updateRocket(dt);
  updateWorld(dt);
  updateFx(dt);
  updateCamera();
  if (state === 'menu' || state === 'ready' || state === 'countdown') {
    smokeT -= dt;
    if (smokeT <= 0 && R) { smokeT = 0.18; puff(R.x + rand(-20, 20), 4, rand(-25, 25), rand(5, 18), rand(2, 3.5), rand(8, 14), 0, 6, 1); }
  }
  if (R && R.dead && !overShown && state !== 'menu') { endT -= dt; if (endT <= 0) { state = 'end'; finishRun(); } }
  // multiplayer
  for (const o of others.values()) { if (o.alive && time - o.t < 1.2) o.y += o.vy * dt; }
  if (mp && Net.active) {
    netT -= dt;
    if (netT <= 0 && R && (state === 'play' || state === 'countdown')) { netT = 0.1; sendNet(false); }
    if (state === 'end' || overShown) {
      renderRankThrottled(dt);
      if (Net.isHost && Net.inGame && allFinished()) Net.endGame();
    }
  }
}

// ============================================================ draw: background
const SKY_TOP = [[0, '#b77d9e'], [1200, '#8a5f9c'], [3500, '#4a3276'], [6500, '#211845'], [9500, '#0c0a1c'], [20000, '#06050d']];
const SKY_BOT = [[0, '#f6b98a'], [1200, '#d68fa4'], [3500, '#7c56a0'], [6500, '#3a2a6a'], [9500, '#16122e'], [20000, '#0a0815']];

function drawSky() {
  const top = ramp(SKY_TOP, camY + VH * 0.5), bot = ramp(SKY_BOT, camY);
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, rgbStr(top)); g.addColorStop(1, rgbStr(bot));
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
}
function drawStars() {
  const a = clamp((camY - 3000) / 5000, 0, 1);
  if (a <= 0) return;
  const par = 0.07, cell = 80, base = camY * par;
  const k0 = Math.floor(base / cell) - 1, k1 = Math.floor((base + VH) / cell) + 1;
  ctx.fillStyle = '#fff';
  for (let k = k0; k <= k1; k++) for (let j = 0; j < 5; j++) {
    const h = hash2(k * 7 + j, 99);
    const x = (h % 1000) / 1000 * VW, yy = k * cell + ((h >>> 10) % 1000) / 1000 * cell, s = (h >>> 20) % 3 + 1;
    ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(time * 2 + (h % 100))) * (s === 3 ? 1 : 0.7);
    ctx.fillRect(x, VH - (yy - base), s * 0.9, s * 0.9);
  }
  // speed streaks
  if (R && R.vy > 250 && camY > 6000) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    const L = clamp(R.vy / 25, 6, 40);
    for (let i = 0; i < 10; i++) {
      const h = hash2(i, Math.floor(time * 4));
      const x = (h % 1000) / 1000 * VW, y = ((time * R.vy * 0.6 + (h >>> 10) % 1000) % VH);
      ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + L); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
function drawSun() {
  const y = psy(240, 0.25), x = VW * 0.7;
  if (y > VH + 120 || y < -200) return;
  const a = clamp(1 - (camY - 1500) / 2500, 0, 1);
  if (a <= 0) return;
  ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(x, y, 10, x, y, 170);
  g.addColorStop(0, 'rgba(255,236,190,.85)'); g.addColorStop(0.25, 'rgba(255,200,150,.35)'); g.addColorStop(1, 'rgba(255,180,150,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 170, y - 170, 340, 340);
  ctx.fillStyle = '#fff2cf'; circle(x, y, 30);
  ctx.globalAlpha = 1;
}
function drawMountains() {
  const layers = [
    { par: 0.3, base: 70, amp: 70, col: '#a07a9f', f1: 0.011, f2: 0.031, ph: 1.3 },
    { par: 0.5, base: 40, amp: 55, col: '#7f6185', f1: 0.016, f2: 0.043, ph: 4.1 },
    { par: 0.75, base: 18, amp: 22, col: '#5e4a6b', f1: 0.025, f2: 0.07, ph: 2.2 }
  ];
  for (const L of layers) {
    const by = psy(0, L.par);
    if (by - L.base - L.amp > VH) continue;
    ctx.fillStyle = L.col;
    ctx.beginPath(); ctx.moveTo(0, VH + 10);
    for (let x = 0; x <= VW; x += 8) {
      const hgt = L.base + (Math.sin(x * L.f1 + L.ph) * 0.6 + Math.sin(x * L.f2 + L.ph * 2) * 0.4 + 0.6) * L.amp;
      ctx.lineTo(x, by - hgt);
    }
    ctx.lineTo(VW, VH + 10); ctx.closePath(); ctx.fill();
    // haze
    const hg = ctx.createLinearGradient(0, by - L.base - L.amp, 0, by);
    hg.addColorStop(0, 'rgba(246,185,138,0)'); hg.addColorStop(1, 'rgba(246,185,138,.18)');
    ctx.fillStyle = hg; ctx.fillRect(0, by - L.base - L.amp * 1.6, VW, L.base + L.amp * 1.6);
  }
}
function drawGround() {
  const gy = sy(0);
  if (gy > VH + 40) return;
  // lake band + land
  ctx.fillStyle = '#4b3a5a'; ctx.fillRect(0, gy - 6, VW, 10);
  ctx.fillStyle = '#6d5274'; ctx.fillRect(0, gy - 6, VW, 2);
  ctx.fillStyle = '#3f3049'; ctx.fillRect(0, gy + 4, VW, VH - gy + 40);
  ctx.fillStyle = '#4a3955';
  for (let i = 0; i < 6; i++) ctx.fillRect(0, gy + 18 + i * 22, VW, 6);
  // launch tower (red lattice, like the reference)
  const th = Math.max(230, (R ? R.def.stages * STAGE_H + CAP_H : 210) + 40);
  const tx = VW / 2 - 62, tw = 22;
  ctx.strokeStyle = '#b3362c'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tx, gy); ctx.lineTo(tx, gy - th); ctx.moveTo(tx + tw, gy); ctx.lineTo(tx + tw, gy - th);
  for (let y = 0; y < th; y += 22) { ctx.moveTo(tx, gy - y); ctx.lineTo(tx + tw, gy - y - 22); ctx.moveTo(tx + tw, gy - y); ctx.lineTo(tx, gy - y - 22); ctx.moveTo(tx, gy - y); ctx.lineTo(tx + tw, gy - y); }
  ctx.stroke();
  ctx.fillStyle = '#8f2a22'; ctx.fillRect(tx + tw / 2 - 2, gy - th - 34, 4, 34);
  const blink = (Math.sin(time * 4) > 0);
  ctx.fillStyle = blink ? '#ff3b30' : '#7a1d18'; circle(tx + tw / 2, gy - th - 36, 4);
  if (blink) { ctx.fillStyle = 'rgba(255,60,48,.3)'; circle(tx + tw / 2, gy - th - 36, 11); }
  // service arms (swing away after launch)
  const armA = R && R.launched ? clamp((R.y - startY) / 120, 0, 1) : 0;
  ctx.strokeStyle = '#9a2f27'; ctx.lineWidth = 4;
  for (const ay of [0.35, 0.65]) {
    ctx.beginPath(); ctx.moveTo(tx + tw, gy - th * ay);
    const len = 34 * (1 - armA * 0.75);
    ctx.lineTo(tx + tw + len * Math.cos(armA * 1.2), gy - th * ay - len * Math.sin(armA * 1.2)); ctx.stroke();
  }
  // pad
  ctx.fillStyle = '#2c2233'; ctx.fillRect(VW / 2 - 56, gy - 10, 112, 12);
  ctx.fillStyle = '#ffcf5a'; for (let i = 0; i < 7; i++) ctx.fillRect(VW / 2 - 52 + i * 16, gy - 10, 8, 3);
}
function drawEarthLimb() {
  const a = clamp((camY - 4800) / 2200, 0, 1);
  if (a <= 0) return;
  const top = VH - 120 + Math.max(0, camY - 13000) * 0.015;
  if (top > VH + 60) return;
  const Rr = 1500, cx = VW / 2, cy = top + Rr;
  ctx.globalAlpha = a;
  // atmosphere glow
  const g = ctx.createRadialGradient(cx, cy, Rr - 10, cx, cy, Rr + 120);
  g.addColorStop(0, 'rgba(160,110,230,.75)'); g.addColorStop(0.35, 'rgba(120,80,200,.35)'); g.addColorStop(1, 'rgba(90,60,180,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rr + 120, 0, TAU); ctx.fill();
  const eg = ctx.createLinearGradient(0, top, 0, top + 140);
  eg.addColorStop(0, '#1f3556'); eg.addColorStop(1, '#0c1424');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, TAU); ctx.fill();
  // sunrise glint
  const sg = ctx.createRadialGradient(VW * 0.42, top + 4, 2, VW * 0.42, top + 4, 120);
  sg.addColorStop(0, 'rgba(255,250,230,.95)'); sg.addColorStop(0.2, 'rgba(160,220,255,.45)'); sg.addColorStop(1, 'rgba(120,180,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(VW * 0.42 - 120, top - 120, 240, 240);
  // tiny clouds on the surface
  ctx.fillStyle = 'rgba(200,225,255,.55)';
  for (let i = 0; i < 26; i++) { const h = hash2(i, 5); const x = (h % 1000) / 1000 * VW, dy = 10 + ((h >>> 10) % 60); ctx.fillRect(x, top + dy + Math.pow((x - cx) / Rr, 2) * Rr * 0.5, 6 + (h >>> 20) % 10, 2); }
  ctx.globalAlpha = 1;
}
function drawCelestial() {
  if (camY < 8000) return;
  const a = clamp((camY - 8000) / 3000, 0, 1);
  ctx.globalAlpha = a;
  const my = 90 + (camY - 10000) * 0.01;
  if (my < VH + 60) {
    const x = VW * 0.78;
    const g = ctx.createRadialGradient(x, my, 20, x, my, 80); g.addColorStop(0, 'rgba(255,255,240,.25)'); g.addColorStop(1, 'rgba(255,255,240,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 80, my - 80, 160, 160);
    ctx.fillStyle = '#ece6d6'; circle(x, my, 32);
    ctx.fillStyle = '#d4cbb6'; circle(x - 10, my - 8, 7); circle(x + 9, my + 9, 9); circle(x + 12, my - 12, 4);
  }
  if (camY > 22000) {
    const py = 140 + (camY - 30000) * 0.008, x = VW * 0.22;
    if (py < VH + 80) {
      ctx.globalAlpha = clamp((camY - 22000) / 5000, 0, 1);
      ctx.fillStyle = '#c96a4b'; circle(x, py, 26);
      ctx.fillStyle = '#e08b63'; circle(x - 6, py - 6, 14);
      ctx.strokeStyle = 'rgba(255,220,180,.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, py, 46, 10, -0.35, 0, TAU); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
function drawCloud(x, y, s, a, col) {
  ctx.globalAlpha = a; ctx.fillStyle = col;
  ctx.beginPath();
  const B = [[-34, 4, 16], [-16, -8, 22], [6, -12, 24], [28, -2, 18], [42, 6, 12], [0, 6, 20]];
  for (const b of B) { ctx.moveTo(x + b[0] * s + b[2] * s, y + b[1] * s); ctx.arc(x + b[0] * s, y + b[1] * s, b[2] * s, 0, TAU); }
  ctx.rect(x - 34 * s, y + 4 * s, 76 * s, 12 * s);
  ctx.fill('nonzero');
  ctx.globalAlpha = 1;
}
function drawClouds(front) {
  const fade = clamp(1 - (camY - 3000) / 1800, 0, 1);
  if (fade <= 0) return;
  const par = front ? 1.15 : 0.6, cell = front ? 520 : 260;
  const base = camY * par;
  const tint = ramp([[0, '#ffe2cf'], [1500, '#f1c3d6'], [3500, '#b9a2d8']], camY);
  const col = rgbStr(tint);
  const k0 = Math.floor(base / cell) - 1, k1 = Math.floor((base + VH) / cell) + 1;
  for (let k = k0; k <= k1; k++) {
    if (k * cell / par < 260) continue;
    const h = hash2(k, front ? 31 : 7);
    const r1 = (h & 1023) / 1023, r2 = ((h >>> 10) & 1023) / 1023, r3 = ((h >>> 20) & 1023) / 1023;
    if (r3 < 0.2) continue;
    const x = r1 * (VW + 160) - 80 + Math.sin(time * 0.1 + k) * 14;
    const y = VH - (k * cell + r2 * cell * 0.6 - base);
    drawCloud(x, y, (front ? 1.5 : 0.85) * (0.7 + r3 * 0.6), fade * (front ? 0.55 : 0.9), col);
  }
}
function drawMarkers() {
  const step = 1000;
  const k0 = Math.max(1, Math.ceil((camY - startY) / step)), k1 = Math.floor((camY + VH - startY) / step);
  ctx.setLineDash([5, 9]); ctx.lineWidth = 1.5;
  for (let k = k0; k <= k1; k++) {
    const y = sy(startY + k * step), m = k * step * M_PER_U, sp = m === 100000;
    ctx.strokeStyle = sp ? 'rgba(255,207,90,.75)' : 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke();
    txt(sp ? T('KÁRMÁN LINE · 100 KM') : fmtAlt(m), VW - 10, y - 10, sp ? 12 : 11, sp ? '#ffcf5a' : 'rgba(255,255,255,.5)', 'right', false);
  }
  if (save.best > 0) {
    const y = sy(startY + save.best / M_PER_U);
    if (y > -10 && y < VH + 10) {
      ctx.strokeStyle = 'rgba(109,255,148,.8)'; ctx.setLineDash([10, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke();
      txt(T('BEST'), 10, y - 11, 12, '#6dff94', 'left', false);
    }
  }
  ctx.setLineDash([]);
}

// ============================================================ draw: rocket
function drawFlame(def, y, s) {
  const L = (36 + Math.sin(time * 42) * 6 + Math.random() * 8) * s;
  ctx.fillStyle = def.flame;
  ctx.beginPath(); ctx.moveTo(-9, y); ctx.quadraticCurveTo(-11, y + L * 0.45, 0, y + L); ctx.quadraticCurveTo(11, y + L * 0.45, 9, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff4c2';
  ctx.beginPath(); ctx.moveTo(-5, y); ctx.quadraticCurveTo(-6, y + L * 0.3, 0, y + L * 0.6); ctx.quadraticCurveTo(6, y + L * 0.3, 5, y); ctx.closePath(); ctx.fill();
  const g = ctx.createRadialGradient(0, y + 8, 2, 0, y + 8, 44 * s);
  g.addColorStop(0, 'rgba(255,190,90,.5)'); g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = g; ctx.fillRect(-44 * s, y - 36 * s, 88 * s, 88 * s);
}
function bodyFill(def, x, w) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, def.shade); g.addColorStop(0.28, def.body); g.addColorStop(0.55, def.body); g.addColorStop(1, def.shade);
  return g;
}
// active: 0 none, otherwise fuel ring colour
function drawStage(def, top, bottom, ring) {
  const w = RW, x = -w / 2;
  if (bottom) {
    ctx.fillStyle = def.band;
    ctx.beginPath(); ctx.moveTo(x + 1, top + STAGE_H - 20); ctx.lineTo(x - 9, top + STAGE_H + 4); ctx.lineTo(x + 1, top + STAGE_H); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-x - 1, top + STAGE_H - 20); ctx.lineTo(-x + 9, top + STAGE_H + 4); ctx.lineTo(-x - 1, top + STAGE_H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2a30';
    ctx.beginPath(); ctx.moveTo(-7, top + STAGE_H); ctx.lineTo(7, top + STAGE_H); ctx.lineTo(9, top + STAGE_H + 7); ctx.lineTo(-9, top + STAGE_H + 7); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = bodyFill(def, x, w); ctx.fillRect(x, top, w, STAGE_H);
  ctx.fillStyle = def.band; ctx.fillRect(x, top, w, 4);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + 4, top + 12, 2, STAGE_H - 18);
  if (ring) { ctx.fillStyle = ring; ctx.fillRect(x - 2, top + STAGE_H - 12, w + 4, 7); }
}
function drawCapsule(def) {
  const w = RW, x = -w / 2;
  ctx.fillStyle = bodyFill(def, x, w); ctx.fillRect(x, 24, w, CAP_H - 24);
  ctx.fillStyle = def.nose;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(w * 0.42, 4, w / 2, 14, w / 2, 26); ctx.lineTo(-w / 2, 26); ctx.bezierCurveTo(-w / 2, 14, -w * 0.42, 4, 0, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-w / 2 + 3, 12, 3, 14);
  ctx.fillStyle = def.tip; circle(w / 2 - 3, 22, 2.6);
  ctx.fillStyle = def.band; circle(0, 40, 6.5);
  ctx.fillStyle = '#8fdcff'; circle(0, 40, 4.2);
  ctx.fillStyle = 'rgba(255,255,255,.8)'; circle(-1.5, 38.5, 1.4);
}
function drawRocketAt(def, si, cx, noseSY, tilt, o = {}) {
  const n = def.stages, h = (n - si) * STAGE_H + CAP_H;
  ctx.save();
  ctx.translate(cx, noseSY + h / 2); ctx.rotate(tilt); ctx.translate(0, -h / 2);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.chute) {
    const c = o.chute;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-34 * c, -46 * c); ctx.moveTo(8, 8); ctx.lineTo(34 * c, -46 * c); ctx.moveTo(0, 2); ctx.lineTo(0, -60 * c); ctx.stroke();
    ctx.fillStyle = '#e9e5ef';
    ctx.beginPath(); ctx.ellipse(0, -52 * c, 40 * c, 26 * c, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9c2d6';
    ctx.beginPath(); ctx.ellipse(0, -52 * c, 14 * c, 26 * c, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  }
  if (o.flame) drawFlame(def, h + 6, o.flameScale || 1);
  for (let k = 0; k < n - si; k++) {
    const top = h - (k + 1) * STAGE_H;
    drawStage(def, top, k === 0, k === 0 ? o.ring : null);
  }
  drawCapsule(def);
  if (o.shield) {
    ctx.strokeStyle = 'rgba(111,231,255,.85)'; ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(111,231,255,.12)';
    ctx.beginPath(); ctx.ellipse(0, h / 2, RW + 10, h / 2 + 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function fuelColor(f) { return f <= 0 ? '#ff4d4d' : f <= PERFECT ? '#4cff7a' : f <= GOOD ? '#ffe14d' : '#ffffff'; }

function drawPlayer() {
  const r = R; if (!r) return;
  const h = rocketHeight(r);
  const st = r.stages[r.si];
  let ring = null;
  if (st) ring = st.fuel <= 0 ? (Math.sin(time * 20) > 0 ? '#ff4d4d' : '#7a1d18') : st.fuel <= PERFECT ? '#4cff7a' : (r.launched ? (st.fuel <= GOOD ? '#ffe14d' : '#4cd137') : '#4cd137');
  const blink = r.inv > 0 && Math.floor(time * 18) % 2 === 0;
  drawRocketAt(r.def, r.si, r.x, sy(r.y), r.tilt, { flame: r.burning, ring: r.dead ? null : ring, alpha: blink ? 0.4 : 1, shield: r.shield, chute: r.chute, flameScale: r.si >= r.def.stages ? 0.7 : 1 });
}
function drawDebris() {
  for (const d of debris) {
    ctx.save(); ctx.translate(d.x, sy(d.y)); ctx.rotate(d.rot); ctx.globalAlpha = clamp(d.life / 1.5, 0, 1);
    drawStage(d.def, -STAGE_H / 2, true, null);
    ctx.restore();
  }
}
function drawTrail() {
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const al = Math.min(a.a, b.a);
    ctx.strokeStyle = `rgba(255,140,60,${al * 0.35})`; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(a.x, sy(a.y)); ctx.lineTo(b.x, sy(b.y)); ctx.stroke();
    ctx.strokeStyle = `rgba(255,220,150,${al * 0.9})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, sy(a.y)); ctx.lineTo(b.x, sy(b.y)); ctx.stroke();
  }
}
function drawParticles() {
  const air = R ? Math.exp(-camY / 2600) : 1;
  for (const p of particles) {
    const t = p.life / p.max, y = sy(p.y);
    if (y < -60 || y > VH + 60) continue;
    switch (p.kind ? 1 : (typeof p.color === 'number' ? p.color : 0)) {
      case 1: { // smoke / launch cloud: warm lit billows
        const lit = ramp([[0, '#ffd59a'], [600, '#f3c1c8'], [3000, '#a99ccc']], p.y);
        ctx.fillStyle = rgbStr(lit, Math.min(1, t * 1.4) * 0.85 * Math.max(air, 0.25));
        circle(p.x, y, p.size); break;
      }
      case 2: ctx.fillStyle = `rgba(255,${180 + 60 * t | 0},120,${t})`; circle(p.x, y, p.size * t + 1); break;
      case 3: ctx.fillStyle = t > 0.5 ? `rgba(255,244,190,${t})` : `rgba(255,${120 + 160 * t | 0},50,${t})`; circle(p.x, y, p.size * t + 1); break;
      case 4: ctx.fillStyle = `rgba(200,200,210,${t})`; circle(p.x, y, p.size); break;
      case 5: ctx.fillStyle = `rgba(255,214,80,${t})`; circle(p.x, y, p.size); break;
      default: ctx.fillStyle = `rgba(255,255,255,${t * 0.6})`; circle(p.x, y, p.size);
    }
  }
}

// ============================================================ draw: objects
function drawObj(o) {
  const x = o.x, y = sy(o.y);
  if (y < -60 || y > VH + 60) return;
  const dir = o.vx >= 0 ? 1 : -1;
  ctx.save(); ctx.translate(x, y);
  switch (o.type) {
    case 'bird': {
      const f = Math.sin(time * 14 + o.ph) * 7;
      ctx.strokeStyle = '#2e2440'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, -f); ctx.quadraticCurveTo(-5, -3, 0, 2); ctx.quadraticCurveTo(5, -3, 12, -f); ctx.stroke();
      break;
    }
    case 'plane': {
      ctx.scale(dir, 1);
      ctx.fillStyle = '#f2f0f5';
      rr(-26, -5, 50, 10, 5); ctx.fill();
      ctx.fillStyle = '#d9d4e2'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-14, 16); ctx.lineTo(-6, 16); ctx.lineTo(8, 0); ctx.fill();
      ctx.fillStyle = '#e25b4f'; ctx.beginPath(); ctx.moveTo(-26, -4); ctx.lineTo(-30, -16); ctx.lineTo(-20, -16); ctx.lineTo(-14, -4); ctx.fill();
      ctx.fillStyle = '#5a6f9c'; for (let i = 0; i < 5; i++) ctx.fillRect(-10 + i * 6, -2, 3, 2.5);
      break;
    }
    case 'balloon': {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, 34); ctx.stroke();
      ctx.fillStyle = '#f7f4fa'; circle(0, 0, 16);
      ctx.fillStyle = 'rgba(0,0,0,.08)'; circle(5, 3, 12);
      ctx.fillStyle = '#e8a33b'; ctx.fillRect(-4, 34, 8, 7);
      break;
    }
    case 'meteor': {
      const ang = Math.atan2(-o.vy, o.vx);
      ctx.rotate(Math.PI + ang);
      const g = ctx.createLinearGradient(0, 0, 60, 0);
      g.addColorStop(0, 'rgba(255,160,60,.9)'); g.addColorStop(1, 'rgba(255,100,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -o.r); ctx.lineTo(64, 0); ctx.lineTo(0, o.r); ctx.fill();
      ctx.fillStyle = '#6b4a3a'; circle(0, 0, o.r);
      ctx.fillStyle = '#8a614b'; circle(-3, -3, o.r * 0.55);
      break;
    }
    case 'satellite': {
      ctx.rotate(o.rot);
      ctx.fillStyle = '#3b5ba5'; ctx.fillRect(-36, -7, 22, 14); ctx.fillRect(14, -7, 22, 14);
      ctx.strokeStyle = '#7fa4f0'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.strokeRect(-36 + i * 7.3, -7, 7.3, 14); ctx.strokeRect(14 + i * 7.3, -7, 7.3, 14); }
      ctx.fillStyle = '#9aa0ab'; ctx.fillRect(-14, -1, 28, 2);
      ctx.fillStyle = '#e2c56b'; rr(-10, -10, 20, 20, 3); ctx.fill();
      ctx.fillStyle = '#c4a84f'; ctx.fillRect(2, -10, 8, 20);
      ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(0, -14, 6, Math.PI, 0); ctx.fill();
      break;
    }
    case 'asteroid': {
      ctx.rotate(o.rot);
      ctx.fillStyle = '#7d6e78'; ctx.beginPath();
      o.pts.forEach((k, i) => { const a = i / o.pts.length * TAU; const px = Math.cos(a) * o.r * k, py = Math.sin(a) * o.r * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5f525d'; circle(o.r * 0.25, o.r * 0.1, o.r * 0.22); circle(-o.r * 0.3, -o.r * 0.25, o.r * 0.15);
      break;
    }
    case 'ufo': {
      ctx.fillStyle = 'rgba(150,255,200,.5)'; ctx.beginPath(); ctx.arc(0, -4, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#9aa3b5'; ctx.beginPath(); ctx.ellipse(0, 2, 26, 8, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = (Math.floor(time * 6) + i) % 2 ? '#ffe14d' : '#ff5ecb'; circle(-16 + i * 8, 3, 2); }
      break;
    }
    case 'coin': {
      const sx = Math.abs(Math.cos(time * 3 + o.ph));
      ctx.scale(Math.max(0.15, sx), 1);
      ctx.fillStyle = '#c98d12'; circle(0, 1.5, 10);
      ctx.fillStyle = '#ffd23f'; circle(0, 0, 10);
      ctx.fillStyle = '#ffe98a'; circle(0, 0, 6.5);
      ctx.fillStyle = '#e8ad1c'; ctx.fillRect(-1.5, -4, 3, 8);
      break;
    }
    case 'fuel': {
      const b = Math.sin(time * 4 + o.ph) * 2;
      ctx.translate(0, b);
      ctx.fillStyle = 'rgba(255,110,90,.25)'; circle(0, 0, 20);
      ctx.fillStyle = '#e8453c'; rr(-10, -12, 20, 24, 4); ctx.fill();
      ctx.fillStyle = '#b8322a'; ctx.fillRect(-10, 6, 20, 3);
      ctx.fillStyle = '#333'; ctx.fillRect(2, -16, 6, 5);
      ctx.fillStyle = '#fff'; ctx.font = `12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('F', 0, -1);
      break;
    }
    case 'shield': {
      ctx.fillStyle = 'rgba(111,231,255,.25)'; circle(0, 0, 18 + Math.sin(time * 5) * 2);
      ctx.fillStyle = '#6fe7ff'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(10, -7); ctx.lineTo(8, 6); ctx.lineTo(0, 13); ctx.lineTo(-8, 6); ctx.lineTo(-10, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6fbff'; ctx.fillRect(-1.5, -6, 3, 12);
      break;
    }
    case 'magnet': {
      ctx.fillStyle = 'rgba(255,138,216,.25)'; circle(0, 0, 18 + Math.sin(time * 5) * 2);
      ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-8, 0); ctx.arc(0, 0, 8, Math.PI, 0, true); ctx.lineTo(8, -9); ctx.stroke();
      ctx.fillStyle = '#eee'; ctx.fillRect(-11, -12, 6, 5); ctx.fillRect(5, -12, 6, 5);
      break;
    }
  }
  ctx.restore();
}

// ============================================================ draw: multiplayer ghosts
const GHOST_COLORS = ['#6fe7ff', '#ff8ad8', '#ffe14d', '#6dff94', '#ffa94d', '#b69cff', '#ff7b6b'];
function ghostColor(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return GHOST_COLORS[Math.abs(h) % GHOST_COLORS.length]; }
function drawGhosts() {
  for (const o of others.values()) {
    const def = rocketDef(o.rk);
    const si = clamp(o.si | 0, 0, def.stages);
    const nose = sy(o.y);
    const h = (def.stages - si) * STAGE_H + CAP_H;
    const col = ghostColor(o.id);
    if (nose > -h - 20 && nose < VH + 20) {
      drawRocketAt(def, si, o.x, nose, o.tl || 0, { alpha: 0.5, flame: o.b && o.alive });
      ctx.globalAlpha = 0.9;
      txt(o.name || T('Pilot'), o.x, nose - 14, 12, col);
      ctx.globalAlpha = 1;
    } else {
      const above = nose < 0, ey = above ? 150 : VH - 120, ix = clamp(o.x, 56, VW - 56);
      const diff = Math.abs((o.sc || 0) - score());
      ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ix - 46, ey - 13, 92, 26, 10); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath();
      if (above) { ctx.moveTo(ix, ey - 24); ctx.lineTo(ix - 6, ey - 14); ctx.lineTo(ix + 6, ey - 14); }
      else { ctx.moveTo(ix, ey + 24); ctx.lineTo(ix - 6, ey + 14); ctx.lineTo(ix + 6, ey + 14); }
      ctx.fill();
      txt(`${(o.name || T('Pilot')).slice(0, 7)} ${above ? '+' : '-'}${fmtAlt(diff)}`, ix, ey, 10, col, 'center', false);
    }
  }
}

// ============================================================ draw: HUD
function drawHUD() {
  if (!R) return;
  const playing = state !== 'menu';
  if (!playing) return;
  const m = score();
  // altitude
  txt(m < 1000 ? fmtNum(m) : N((m / 1000).toFixed(m < 100000 ? 1 : 0)), VW / 2, 52, 52, '#fff');
  txt(m < 1000 ? T('METRES') : T('KM'), VW / 2, 86, 13, 'rgba(255,255,255,.85)', 'center', false);
  txt(zoneName(m), VW / 2, 104, 10, 'rgba(255,255,255,.55)', 'center', false);
  // coins
  ctx.fillStyle = '#ffd23f'; circle(VW - 22, 26, 10); ctx.fillStyle = '#ffe98a'; circle(VW - 22, 26, 6);
  txt(String(runCoins), VW - 38, 27, 20, '#ffd23f', 'right');
  // fuel gauge
  const st = R.stages[R.si];
  const gx = 18, gy = 136, gw = 18, gh = 230;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(gx - 4, gy - 4, gw + 8, gh + 8, 10); ctx.fill();
  ctx.fillStyle = 'rgba(76,255,122,.28)'; ctx.fillRect(gx, gy + gh * (1 - PERFECT), gw, gh * PERFECT);
  ctx.fillStyle = 'rgba(255,225,77,.18)'; ctx.fillRect(gx, gy + gh * (1 - GOOD), gw, gh * (GOOD - PERFECT));
  let f = 0, label = '';
  if (st) { f = st.fuel; label = `${R.si + 1}/${R.def.stages}`; }
  else { f = clamp(R.cap / 3, 0, 1); label = T('BOOST'); }
  const fc = st ? fuelColor(f) : '#6fe7ff';
  ctx.fillStyle = fc; ctx.fillRect(gx + 3, gy + gh * (1 - f), gw - 6, gh * f);
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.strokeRect(gx, gy + gh * (1 - PERFECT), gw, 0.01);
  txt(label, gx + gw / 2, gy + gh + 18, 11, '#fff', 'center');
  txt(T('FUEL'), gx + gw / 2, gy - 16, 10, 'rgba(255,255,255,.7)', 'center', false);
  if (st && R.launched && !R.dead && f > 0 && f <= PERFECT) {
    const p = 0.6 + 0.4 * Math.sin(time * 25);
    ctx.globalAlpha = p; txt(T('TAP!'), gx + gw + 12, gy + gh * (1 - f / 2), 16, '#6dff94', 'left'); ctx.globalAlpha = 1;
  }
  // stage pips
  for (let i = 0; i < R.def.stages; i++) {
    ctx.fillStyle = i < R.si ? 'rgba(255,255,255,.2)' : i === R.si ? '#4cff7a' : '#fff';
    circle(gx + gw / 2, gy + gh + 38 + i * 12, 3.5);
  }
  // speed + combo
  if (R.launched) {
    txt(`${fmtNum(Math.abs(R.vy) * M_PER_U * 3.6)} ${T('km/h')}`, 14, VH - 24 - (isTouch ? 90 : 0), 13, 'rgba(255,255,255,.8)', 'left', false);
    if (combo > 1) txt(`${T('COMBO')} x${N(combo)}`, VW / 2, 124, 13, '#6dff94', 'center');
    let px = VW - 24;
    if (R.shield) { ctx.fillStyle = '#6fe7ff'; circle(px, 56, 7); px -= 20; }
    if (R.magnet > 0) { ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, 56, 6, Math.PI, 0, true); ctx.stroke(); }
  }
  // tutorial / prompts
  if (state === 'ready') {
    const a = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.globalAlpha = a; txt(T('TAP TO LAUNCH'), VW / 2, VH * 0.5, 30, '#fff'); ctx.globalAlpha = 1;
    txt(isTouch ? T('Tap = release stage · ◀ ▶ steer') : T('SPACE / CLICK = launch & release stage · ← → steer'), VW / 2, VH * 0.5 + 34, 12, 'rgba(255,255,255,.85)', 'center', false);
    drawBubble(R.x + 44, sy(R.y - rocketHeight(R) + 16), T('TAP TO\nCHANGE'));
  }
  if (save.tutorial && state === 'play' && st && R.si < 2) {
    txt(T('Release in the GREEN zone →'), gx + gw + 14, gy + gh * (1 - PERFECT) - 14, 12, '#6dff94', 'left');
  }
  if (state === 'countdown') {
    const n = Math.ceil(cdT);
    const s = 1 + (cdT % 1) * 0.5;
    txt(n > 0 ? N(n) : T('GO!'), VW / 2, VH * 0.45, 90 * s, n > 0 ? '#fff' : '#6dff94');
    txt(T('RACE STARTS'), VW / 2, VH * 0.45 - 80, 16, 'rgba(255,255,255,.8)');
  }
  // floating texts
  for (const t of texts) {
    const k = t.life / t.max, sc = k > 0.85 ? 1 + (k - 0.85) * 3 : 1;
    ctx.globalAlpha = Math.min(1, k * 2);
    txt(t.s, t.x, t.y, t.size * sc, t.color);
  }
  ctx.globalAlpha = 1;
  if (mp) drawBoard();
}
function drawBubble(x, y, s) {
  const lines = s.split('\n');
  ctx.fillStyle = '#4cd137';
  rr(x, y - 22, 78, 44, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 2, y - 6); ctx.lineTo(x - 10, y); ctx.lineTo(x + 2, y + 6); ctx.fill();
  lines.forEach((l, i) => txt(l, x + 39, y - 8 + i * 16, 13, '#fff', 'center', false));
}
function boardRows() {
  const rows = [{ id: 'me', name: (save.name || 'You'), sc: score(), alive: R && !R.dead, me: true }];
  for (const o of others.values()) rows.push({ id: o.id, name: o.name || T('Pilot'), sc: o.sc || 0, alive: !!o.alive });
  return rows.sort((a, b) => b.sc - a.sc);
}
function drawBoard() {
  const rows = boardRows().slice(0, 8);
  const x = VW - 150, y0 = 72;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x, y0 - 4, 140, rows.length * 18 + 8, 10); ctx.fill();
  rows.forEach((r, i) => {
    const y = y0 + 9 + i * 18;
    const col = r.me ? '#ffcf5a' : ghostColor(r.id);
    txt(`${i + 1}. ${r.name.slice(0, 8)}`, x + 8, y, 11, r.alive ? col : 'rgba(255,255,255,.45)', 'left', false);
    txt(fmtAlt(r.sc), x + 132, y, 11, r.alive ? '#fff' : 'rgba(255,255,255,.45)', 'right', false);
  });
}

// ============================================================ main draw
function draw() {
  ctx.setTransform(DPR * SC, 0, 0, DPR * SC, 0, 0);
  if (shake > 0) ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
  drawSky();
  drawStars();
  drawCelestial();
  drawEarthLimb();
  drawSun();
  drawMountains();
  drawClouds(false);
  drawGround();
  drawMarkers();
  drawTrail();
  for (const o of world.objs) drawObj(o);
  drawDebris();
  drawParticles();
  drawGhosts();
  drawPlayer();
  drawClouds(true);
  if (flash > 0) { ctx.fillStyle = `rgba(200,255,210,${flash * 0.35})`; ctx.fillRect(-20, -20, VW + 40, VH + 40); }
  drawHUD();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  try { update(dt); draw(); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}

// ============================================================ input
const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
window.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') {
    e.preventDefault();
    if (!e.repeat) {
      if (state === 'menu' && e.code === 'Space' && $('#menu').classList.contains('show')) { startRun((Math.random() * 2 ** 32) >>> 0, false); return; }
      if (state === 'end' && !mp && e.code === 'Space') { startRun((Math.random() * 2 ** 32) >>> 0, false); return; }
      action();
    }
  }
  if (e.code === 'Escape' && (state === 'ready' || state === 'play')) quitRun();
});
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});
cvs.addEventListener('pointerdown', e => { e.preventDefault(); action(); });
function bindSteer(el, k) {
  const on = e => { e.preventDefault(); e.stopPropagation(); keys[k] = true; el.classList.add('on'); Snd.init(); };
  const off = e => { e.preventDefault(); keys[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
bindSteer($('#stL'), 'left'); bindSteer($('#stR'), 'right');
function setSteerVisible(v) { const show = v && isTouch; $('#stL').classList.toggle('hidden', !show); $('#stR').classList.toggle('hidden', !show); }
window.addEventListener('blur', () => { keys.left = keys.right = false; });

// ============================================================ screens
const SCREENS = ['menu', 'help', 'hangar', 'multi', 'over'];
function showScreen(id) { SCREENS.forEach(s => $('#' + s).classList.toggle('show', s === id)); }
function goMenu() {
  state = 'menu'; mp = false; others.clear();
  R = newRocket(rocketDef(save.sel)); R.y = rocketHeight(R); startY = maxY = R.y;
  particles = []; debris = []; texts = []; trail = []; resetWorld(1);
  $('#mBest').textContent = fmtAlt(save.best);
  $('#mCoins').textContent = fmtNum(save.coins);
  $('#bSound').textContent = save.sound ? '🔊' : '🔇';
  $('#bQuit').classList.add('hidden'); $('#bLang').classList.remove('hidden'); setSteerVisible(false);
  Snd.rumble(0);
  showScreen('menu');
}
function quitRun() {
  if (mp) { leaveRoom(); return; }
  Snd.rumble(0); goMenu();
}
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { Snd.click(); goMenu(); }));
$('#bPlay').onclick = () => { Snd.init(); Snd.click(); startRun((Math.random() * 2 ** 32) >>> 0, false); };
$('#bHelp').onclick = () => { Snd.click(); showScreen('help'); };
$('#bSound').onclick = () => { Snd.init(); save.sound = !save.sound; persist(); $('#bSound').textContent = save.sound ? '🔊' : '🔇'; Snd.click(); };
$('#bHangar').onclick = () => { Snd.click(); openHangar(); };
$('#bOHangar').onclick = () => { Snd.click(); openHangar(); };
$('#bRetry').onclick = () => { Snd.click(); startRun((Math.random() * 2 ** 32) >>> 0, false); };
$('#bOMenu').onclick = () => { Snd.click(); if (mp) leaveRoom(); else goMenu(); };
$('#bQuit').onclick = e => { e.stopPropagation(); quitRun(); };

// ---------- hangar
function openHangar() {
  $('#hCoins').textContent = fmtNum(save.coins);
  const list = $('#hList'); list.innerHTML = '';
  for (const def of ROCKETS) {
    const owned = save.owned.includes(def.id), sel = save.sel === def.id;
    const card = document.createElement('div'); card.className = 'card' + (sel ? ' sel' : '');
    const c = document.createElement('canvas'); c.width = 144; c.height = 300;
    card.appendChild(c);
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = T(def.name); card.appendChild(nm);
    const sp = document.createElement('div'); sp.className = 'sp'; sp.textContent = `${N(def.stages)} ${T('stages')} · ${T(def.desc)}`; card.appendChild(sp);
    const b = document.createElement('button'); b.className = 'btn ' + (sel ? 'dark' : owned ? 'alt' : 'green');
    b.textContent = sel ? T('SELECTED') : owned ? T('SELECT') : `🪙 ${fmtNum(def.price)}`;
    b.disabled = sel || (!owned && save.coins < def.price);
    b.onclick = () => {
      if (!owned) { if (save.coins < def.price) return; save.coins -= def.price; save.owned.push(def.id); toast(`${T(def.name)} ${T('unlocked!')}`); Snd.milestone(); }
      save.sel = def.id; persist(); Snd.click(); openHangar();
      if (state === 'menu') { R = newRocket(def); R.y = rocketHeight(R); startY = maxY = R.y; }
      if (Net.active) Net.updateMe(save.name || T('Pilot'), save.sel);
    };
    card.appendChild(b);
    list.appendChild(card);
    // preview
    const pc = c.getContext('2d'); ctx = pc;
    const h = def.stages * STAGE_H + CAP_H, s = Math.min(280 / (h + 20), 3);
    pc.setTransform(s, 0, 0, s, 72, (300 - h * s) / 2);
    drawRocketAt(def, 0, 0, 0, 0, {});
    ctx = mainCtx;
  }
  showScreen('hangar');
}

// ---------- multiplayer UI
function mpStatus(s) { $('#mpStatus').textContent = s || ''; }
function myName() { const n = ($('#mpName').value || '').trim().slice(0, 14) || T('Pilot'); save.name = n; persist(); return n; }
function openMulti(prefill) {
  $('#mpName').value = save.name || '';
  if (prefill) $('#mpCode').value = prefill;
  const inRoom = Net.active;
  $('#mpSetup').classList.toggle('hidden', inRoom);
  $('#mpLobby').classList.toggle('hidden', !inRoom);
  if (!Net.available()) mpStatus(T('⚠ Multiplayer library could not load (offline?). Single player still works.'));
  else mpStatus(inRoom ? '' : 'Peer-to-peer: create a room and share the code with friends.');
  showScreen('multi');
}
function setBusy(b) { ['#bQuick', '#bCreate', '#bJoin'].forEach(s => { $(s).disabled = b; }); }
async function doNet(fn, busyMsg) {
  setBusy(true); mpStatus(busyMsg);
  try { await fn(); enterLobby(); }
  catch (e) { mpStatus('⚠ ' + T(e.message || String(e))); Net.leave(); }
  finally { setBusy(false); }
}
function enterLobby() {
  $('#mpSetup').classList.add('hidden'); $('#mpLobby').classList.remove('hidden');
  $('#mpRoomCode').textContent = Net.code;
  mpStatus(Net.isHost ? 'You are the host. Share the code, then start the race.' : 'Connected!');
  renderLobby();
}
function renderLobby() {
  const ul = $('#mpPlayers'); ul.innerHTML = '';
  for (const p of Net.lobby()) {
    const li = document.createElement('li');
    const left = document.createElement('span'); left.textContent = p.name;
    if (p.host) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = T('HOST'); left.appendChild(t); }
    if (p.id === Net.myId) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = T('YOU'); left.appendChild(t); }
    const right = document.createElement('span'); right.textContent = rocketDef(p.rk).name; right.style.opacity = .7;
    li.appendChild(left); li.appendChild(right); ul.appendChild(li);
  }
  $('#bStart').classList.toggle('hidden', !Net.isHost);
  $('#mpWait').classList.toggle('hidden', Net.isHost);
  $('#mpWait').textContent = Net.inGame ? T('A race is in progress. You will join the next one.') : T('Waiting for the host to start…');
  const n = Net.lobby().length;
  $('#bStart').textContent = n > 1 ? `${T('🚀 START RACE')} (${N(n)})` : T('🚀 START (waiting for pilots)');
}
function leaveRoom() { Net.leave(); others.clear(); mp = false; goMenu(); }
$('#bMulti').onclick = () => { Snd.click(); openMulti(); };
$('#bMpBack').onclick = () => { Snd.click(); goMenu(); };
$('#bQuick').onclick = () => { Snd.init(); const n = myName(); doNet(() => Net.quick(n, save.sel), 'Finding the public room…'); };
$('#bCreate').onclick = () => { Snd.init(); const n = myName(); doNet(() => Net.host(n, save.sel), 'Creating room…'); };
$('#bJoin').onclick = () => { Snd.init(); const n = myName(); const c = $('#mpCode').value; doNet(() => Net.join(c, n, save.sel), 'Joining…'); };
$('#mpCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#bJoin').click(); });
$('#bLeaveRoom').onclick = () => { Snd.click(); Net.leave(); others.clear(); openMulti(); };
$('#bStart').onclick = () => { Snd.init(); Net.start((Math.random() * 2 ** 32) >>> 0); };
$('#bRematch').onclick = () => { Snd.init(); Net.start((Math.random() * 2 ** 32) >>> 0); };
$('#bCopy').onclick = async () => {
  const url = location.origin + location.pathname + '?room=' + encodeURIComponent(Net.code || '');
  try { await navigator.clipboard.writeText(url); toast(T('Invite link copied!')); }
  catch (e) { prompt('Copy this link:', url); }
};

Net.on('lobby', () => {
  if ($('#multi').classList.contains('show')) renderLobby();
  if (overShown && mp) renderRank();
});
Net.on('start', m => {
  others.clear();
  for (const p of Net.lobby()) if (p.id !== Net.myId) others.set(p.id, { id: p.id, name: p.name, rk: p.rk, x: VW / 2, y: rocketDef(p.rk).stages * STAGE_H + CAP_H, vy: 0, si: 0, sc: 0, alive: true, t: time });
  startRun(m.seed, true);
});
Net.on('state', m => {
  if (!mp) return;
  const o = others.get(m.id) || { id: m.id };
  Object.assign(o, { name: m.n, rk: m.rk, x: m.x, y: m.y, vy: m.vy, si: m.si, sc: m.sc, alive: m.a, b: m.b, tl: m.tl, t: time });
  others.set(m.id, o);
});
Net.on('leave', m => { others.delete(m.id); });
Net.on('error', e => { toast('⚠ ' + T(e.message || 'Network error')); mpStatus('⚠ ' + T(e.message || 'Network error')); });
Net.on('closed', () => { toast(T('The host left. Room closed.')); others.clear(); mp = false; goMenu(); });

function sendNet(force) {
  if (!mp || !Net.active || !R) return;
  Net.sendState({ n: save.name || T('Pilot'), rk: R.def.id, x: Math.round(R.x), y: Math.round(R.y), vy: Math.round(R.dead ? 0 : R.vy), si: R.si, sc: Math.round(score()), a: !R.dead, b: R.burning, tl: +R.tilt.toFixed(2) });
  void force;
}
function allFinished() {
  if (!R || !R.dead) return false;
  for (const o of others.values()) if (o.alive && time - o.t < 5) return false;
  return true;
}
let rankT = 0;
function renderRankThrottled(dt) { rankT -= dt; if (rankT <= 0) { rankT = 0.5; renderRank(); } }
function renderRank() {
  if (!mp) return;
  const ul = $('#oRank'); ul.innerHTML = '';
  const rows = boardRows();
  rows.forEach((r, i) => {
    const li = document.createElement('li'); if (r.me) li.className = 'me';
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
    const a = document.createElement('span'); a.textContent = `${medal} ${r.name}${r.alive ? ' · ' + T('flying') : ''}`;
    const b = document.createElement('span'); b.textContent = fmtAlt(r.sc);
    li.appendChild(a); li.appendChild(b); ul.appendChild(li);
  });
  const done = allFinished();
  const msg = $('#oMpMsg');
  if (done) msg.textContent = rows[0] && rows[0].me ? T('🏆 You won the race!') : `🏆 ${rows[0] ? rows[0].name : ''} ${T('wins!')}`;
  else msg.textContent = T('Others are still flying…');
  $('#bRematch').classList.toggle('hidden', !(Net.isHost && done));
  if (!Net.isHost && done) msg.textContent += ' ' + T('Waiting for host rematch.');
}

// ============================================================ boot
applyLang();
$('#bLang').addEventListener('click', e => { e.stopPropagation(); setLang(LANG() === 'fa' ? 'en' : 'fa'); if ($('#hangar').classList.contains('show')) openHangar(); else if ($('#menu').classList.contains('show')) goMenu(); });
goMenu();
const params = new URLSearchParams(location.search);
if (params.get('room')) openMulti(params.get('room').toUpperCase());
requestAnimationFrame(frame);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { /* canvas text picks up the font next frame */ });
})();
