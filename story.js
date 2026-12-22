// The two demos below the title. Both run the game's real model.
import * as M from './model.js';
import { Koi, pad, lotus } from './koi.js';
import { water } from './scene.js';
const LONG = 400;
export const EXAMPLE = { truth: { aCatch: 0.7, aMiss: 0.25, b: 7, k: 0.5 }, seed: 14 };
const pct = (x) => `${Math.round(x * 100)}%`, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fit = (c) => { const w = c.clientWidth, h = c.clientHeight, k = Math.min(devicePixelRatio || 1, 2), x = c.getContext('2d'); if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = w * k; c.height = h * k; } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };

// Runs a frame function only while the element is on screen.
function onScreen(node, still, frame) {
  let on = false, last = 0;
  const tick = (ms) => { if (!on || document.hidden) { last = 0; return; } frame(last ? Math.min(0.04, (ms - last) / 1000) : 0.016); last = ms; if (!still) requestAnimationFrame(tick); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(tick); }).observe(node);
  document.addEventListener('visibilitychange', () => { if (on) requestAnimationFrame(tick); }); addEventListener('resize', () => { if (on) requestAnimationFrame(tick); });
  return () => { if (still && on) requestAnimationFrame(tick); };
}

export function firing(surprise) { return surprise > 0.12 ? 'burst' : surprise < -0.12 ? 'pause' : 'steady'; }

export function surprise(still) {
  const $ = (id) => document.getElementById(id), box = $('surprise'), tank = $('tank'), rate = $('rate'), panel = box.querySelector('.panel'), words = box.querySelector('.top');
  let q = M.START_VALUE, level = q, v = 0, t = 0, slosh = 0, touched = false, koi = null, spikes = [], beat = 0, quiet = 0, burst = 0, wait = 0, queued = [];
  const put = (id, s) => { $(id).textContent = s; };
  rate.addEventListener('input', () => { put('s-rate', `${rate.value}%`); rate.style.setProperty('--at', `${(rate.value - 5) / 0.95}%`); touched = true; }); rate.style.setProperty('--at', `${35 / 0.95}%`);
  function cast(outcome) {
    const a = rate.value / 100, was = q, gap = outcome - was; q = was + a * gap;
    put('s-old', pct(was)); put('s-rate', pct(a)); put('s-gap', `${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}`); put('s-new', pct(q));
    const f = firing(gap); if (f === 'burst') { burst = Math.round(3 + gap * 13); wait = 0; quiet = 0; } else if (f === 'pause') { quiet = 0.5 + 1.5 * -gap; burst = 0; }
    put('fire', f === 'burst' ? 'Burst: better than expected.' : f === 'pause' ? 'Pause: worse than expected.' : 'Steady: just as expected.');
    slosh = 1; if (still) { level = q; spikes = f === 'burst' ? [...Array(12)].map((_, i) => 0.5 + i * 0.02) : f === 'pause' ? [0.1, 0.25, 0.8, 0.95] : [0.1, 0.3, 0.5, 0.7, 0.9]; }
    redraw();
  }
  $('hit').addEventListener('click', () => { touched = true; cast(1); }); $('miss').addEventListener('click', () => { touched = true; cast(0); });
  const redraw = onScreen(box, still, (dt) => {
    t += dt; if (!still) { if (!touched && t > 1.1) { touched = true; cast(1); } v += (46 * (q - level) - 7 * v) * dt; level += v * dt; slosh *= Math.exp(-dt * 1.1); }
    const [c, w, h] = fit(tank), narrow = w < 900, foot = narrow ? panel.offsetHeight + 20 : 0, top = narrow ? words.offsetTop + words.offsetHeight + 84 : 0.43 * h, y0 = h - foot, y = y0 - clamp(level, 0.015, 1.03) * (y0 - top);
    const wave = (x, k) => y + Math.sin(x * 0.009 + t * 1.7 + k) * (5 + slosh * 16) + Math.sin(x * 0.021 - t * 2.3 + k * 2) * (2.5 + slosh * 7);
    const body = (k, off, fill) => { c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, wave(x, k) + off); c.lineTo(w, h); c.closePath(); c.fillStyle = fill; c.fill(); };
    body(1.8, -9, '#8fd6ff'); const g = c.createLinearGradient(0, y, 0, h); g.addColorStop(0, '#2b83ee'); g.addColorStop(1, '#0b3fb4'); body(0, 0, g);
    c.strokeStyle = 'rgb(18 56 43 / .3)'; c.lineWidth = 1.5; c.setLineDash([3, 7]); c.beginPath(); c.moveTo(0, top); c.lineTo(w, top); c.stroke(); c.setLineDash([]);
    if (!koi) koi = new Koi(w * 0.3, narrow ? y0 - 40 : h * 0.9, 0, clamp(w * 0.13, 90, 170), 0);
    const low = narrow ? y0 - koi.size * 0.1 : h - koi.size * 0.35, high = Math.min(low - 10, y + koi.size * 0.42), aim = clamp(high + 20 + Math.sin(t * 0.5) * 40, high, low), right = w < 900 ? w * 0.9 : w * 0.5;
    if (!still) koi.swim(dt, (koi.x > right ? -1 : koi.x < w * 0.1 ? 1 : Math.sign(Math.cos(koi.a)) || 1), clamp((aim - koi.y) / 90, -0.7, 0.7), 0.9 + slosh);
    c.save(); body(0, 2, 'transparent'); c.clip(); koi.shadow(c, 14, 26, 'rgb(4 26 92 / .3)'); koi.draw(c);
    for (let i = 0; i < 9; i++) { const u = (t * (0.05 + i * 0.006) + i * 0.137) % 1; c.beginPath(); c.arc(((i * 197) % 100) / 100 * w + Math.sin(t + i) * 10, h - u * (h - y), 2 + (i % 4) * 1.6, 0, 7); c.fillStyle = 'rgb(200 238 255 / .35)'; c.fill(); }
    c.restore();
    $('level').style.transform = `translateY(${y - 12}px) translateY(-100%)`; $('level').firstElementChild.textContent = pct(clamp(level, 0, 1));
    // The neuron: a steady beat, a burst after a good surprise, silence after a bad one.
    const [s, sw, sh] = fit($('spikes'));
    if (!still) {
      spikes = spikes.map((x) => x - dt / 5).filter((x) => x > -0.01); quiet = Math.max(0, quiet - dt); beat -= dt;
      if (burst > 0) { wait -= dt; if (wait <= 0) { spikes.push(1); burst--; wait = 0.035; beat = 0.2; } } else if (!quiet && beat <= 0) { spikes.push(1); beat = 0.19 + Math.random() * 0.12; }
    }
    const mid = sh * 0.72; s.strokeStyle = '#ffc4d3'; s.lineWidth = 2; s.lineJoin = 'round'; s.beginPath(); s.moveTo(0, mid);
    for (const x of [...spikes].sort((a, b) => a - b)) { const u = x * sw; s.lineTo(u - 3, mid); s.lineTo(u, sh * 0.08); s.lineTo(u + 2.5, mid + sh * 0.18); s.lineTo(u + 5, mid); } s.lineTo(sw, mid); s.stroke();
  });
}

// The grid of lily pads. weights holds 16 catch rates by 16 miss rates.
export function drawPads(canvas, weights, { flower, bloom = 1, time = 0 } = {}) {
  const [c, w, h] = fit(canvas), n = M.ALPHAS.length, cell = Math.min(w, h) / n, top = Math.max(...weights);
  for (let i = 0; i < weights.length; i++) {
    const a = Math.floor(i / n), b = i % n, r = cell * 0.52 * Math.sqrt(weights[i] / top), x = (a + 0.5) * cell + Math.sin(time * 0.6 + i) * cell * 0.03, y = h - (b + 0.5) * cell + Math.cos(time * 0.5 + i * 1.7) * cell * 0.03;
    c.fillStyle = 'rgb(4 26 92 / .3)'; c.beginPath(); c.arc(x + cell * 0.06, y + cell * 0.1, r, 0, 7); c.fill();
    pad(c, x, y, r, i * 2.4 + Math.sin(time * 0.3 + i) * 0.1, i % 3 === 0 ? 1 : 0);
  }
  if (flower) lotus(c, flower[0] * w, h - flower[1] * h, cell * 0.85 * bloom, time * 0.1);
}

export function belief(still) {
  const box = document.getElementById('belief'), pads = document.getElementById('pads'), count = document.getElementById('b-count');
  const pool = water(document.getElementById('pool')), none = new Float32Array(32); let steps = null, t = 0, shown = 0, pw = 0, ph = 0;
  // 400 casts take about 0.1 seconds, so they run in short slices and scrolling stays smooth.
  const run = async () => { const l = new M.Learner(), casts = M.playSimulated(EXAMPLE.truth, M.makeSchedule(EXAMPLE.seed, { casts: LONG }), M.rng(EXAMPLE.seed)), all = [l.pairs()]; for (const [i, c] of casts.entries()) { l.observe(c.pond, c.outcome); all.push(l.pairs()); if (i % 16 === 15) await new Promise((r) => setTimeout(r)); } steps = all; };
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); run(); } }, { rootMargin: '100% 0px' }); near.observe(box);
  onScreen(box, false, (dt) => {
    t += still ? 0 : dt; const w = innerWidth, h = innerHeight;
    if (pool?.ok) { if (w !== pw || h !== ph) pool.size(pw = w, ph = h); pool.draw(40 + t * 0.7, [[w / 2, h / 2, Math.hypot(w, h) * 0.62, Math.hypot(w, h) * 0.62], [-9e4, 0, 1, 1]], none, [-999, -999]); }
    if (!steps) return;
    const b = box.getBoundingClientRect(), goal = clamp((-b.top / (b.height - innerHeight) - 0.06) / 0.8, 0, 1) * (steps.length - 1);
    shown = still ? goal : shown + (goal - shown) * Math.min(1, dt * 7);
    const i = Math.min(steps.length - 2, Math.floor(shown)), f = shown - i, now = steps[i].map((v, k) => v + (steps[i + 1][k] - v) * f);
    count.textContent = Math.round(shown); drawPads(pads, now, { flower: [EXAMPLE.truth.aCatch, EXAMPLE.truth.aMiss], time: t });
  });
}
