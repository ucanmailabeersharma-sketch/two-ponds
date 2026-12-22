import * as M from './model.js';
import { startScene } from './scene.js';
import { surprise, belief, EXAMPLE } from './story.js';
import { render, dress } from './report.js';

const $ = (id) => document.getElementById(id), body = document.body;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = startScene($('stage'), still);
surprise(still); belief(still);
const EARLY = 50;
let game = null, round = 0;
const results = fetch('results/results.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
results.catch(() => {});
$('track').innerHTML = '<i></i>'.repeat(M.CASTS);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

// Small sounds, made on the spot: a plop, two rising notes for a fish.
let audio = null, loud = true;
function tone(from, to, long, power, after = 0, type = 'sine') {
  if (!loud || !audio) return;
  const t = audio.currentTime + after, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(power, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long + 0.02);
}
$('sound').addEventListener('click', () => { loud = !loud; $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', loud); });

function show(stage) {
  body.dataset.stage = stage;
  $('stage').hidden = stage === 'results'; $('story').hidden = stage !== 'home'; $('game').hidden = stage !== 'game'; $('results').hidden = stage !== 'results';
  scrollTo({ top: 0, behavior: 'instant' });
}
function begin(truth, from) {
  round++; try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
  game = { casts: [], schedule: M.makeSchedule(from), truth, busy: true };
  $('stop').hidden = !truth; $('stop').textContent = truth ? 'Skip to the results' : 'Stop and see results'; $('sound').hidden = !!truth;
  $('status').textContent = truth ? 'Watching a simulated player' : matchMedia('(hover: hover)').matches ? 'Pick a pond. Click it, or press ← or →' : 'Pick a pond and tap it';
  for (const i of [0, 1]) $(`pond-${i}`).setAttribute('aria-disabled', String(!!truth));
  for (const e of $('track').children) e.className = '';
  count(); const was = body.dataset.stage; show('game'); if (was === 'results') scene.play(false); scene.play(true);
  const g = game; return wait(still ? 0 : 1050).then(() => { g.busy = false; });
}
function count() {
  const n = game.casts.length, f = game.casts.reduce((s, c) => s + c.outcome, 0);
  $('count').textContent = Math.min(n + 1, M.CASTS); $('fish').textContent = f;
  if (n) $('track').children[n - 1].className = game.casts[n - 1].outcome ? 'fish' : 'none';
}
const bump = (e) => { if (still) return; e.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28) rotate(-4deg)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' }); };

async function cast(pond, fast) {
  const g = game, mine = round;
  if (g.busy || g.casts.length >= M.CASTS) return;
  g.busy = true;
  const outcome = g.schedule[g.casts.length].fish[pond], [x, y] = scene.aim(pond);
  scene.drop(x, y); if (!fast) tone(420, 170, 0.12, 0.09, 0.17);
  await wait(fast ? 25 : 400); if (mine !== round) return;
  g.casts.push({ pond, outcome }); scene.land(x, y, outcome); count();
  if (outcome) bump($('fish'));
  if (!fast) { $('status').textContent = outcome ? 'A fish!' : 'Nothing this time'; if (outcome) { tone(520, 540, 0.16, 0.08, 0, 'triangle'); tone(780, 800, 0.24, 0.08, 0.09, 'triangle'); } else tone(190, 95, 0.2, 0.06); }
  if (!g.truth && g.casts.length >= EARLY) $('stop').hidden = false;
  await wait(fast ? 45 : 260); if (mine !== round) return;
  g.busy = false;
  if (g.casts.length >= M.CASTS) { g.busy = true; await wait(fast ? 100 : 700); if (mine === round) finish(); }
}

async function finish() {
  round++; const g = game; let data;
  try { data = await results; } catch { $('status').textContent = 'The results could not load. Check your connection and reload.'; return; }
  const out = render({ ...g, results: data, narrow: innerWidth < 760 });
  $('results').innerHTML = out.html; show('results'); dress($('results'), g, out, still);
  $('again').addEventListener('click', () => begin(null, seed())); $('home').addEventListener('click', home);
  $('results').focus({ preventScroll: true });
}
function home() { round++; game = null; show('home'); scene.play(false); }

for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', () => begin(null, seed()));
$('example').addEventListener('click', async () => {
  const ready = begin(EXAMPLE.truth, EXAMPLE.seed), g = game, mine = round, plan = M.playSimulated(EXAMPLE.truth, g.schedule, M.rng(EXAMPLE.seed));
  g.plan = plan; await ready;
  for (const c of plan) { if (mine !== round) return; await cast(c.pond, true); }
});
$('leave').addEventListener('click', home);
$('stop').addEventListener('click', () => { if (game.plan) game.casts = game.plan; finish(); });
for (const i of [0, 1]) $(`pond-${i}`).addEventListener('click', () => { if (!game.truth) cast(i); });
addEventListener('keydown', (e) => {
  if (body.dataset.stage !== 'game' || game.truth || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); cast(0); }
  if (e.key === 'ArrowRight') { e.preventDefault(); cast(1); }
});
