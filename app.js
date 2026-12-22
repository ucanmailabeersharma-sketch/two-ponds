import * as M from './model.js';
import { startScene, layout } from './scene.js';
import { render, pct } from './report.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = startScene($('scene'), still);
const EARLY = 50;
export const EXAMPLE = { truth: { aCatch: 0.7, aMiss: 0.25, b: 7, k: 0.5 }, seed: 14 };
let game = null, round = 0;
const results = fetch('results/results.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
results.catch(() => {});

// Letters drift away from the pointer like leaves on water.
if (!still && matchMedia('(hover: hover)').matches) {
  const title = $('title');
  title.innerHTML = [...title.textContent].map((c) => `<span aria-hidden="true">${c}</span>`).join('');
  const letters = [...title.children];
  title.addEventListener('pointermove', (e) => letters.forEach((l) => {
    const x = l.offsetLeft + l.offsetWidth / 2 + title.getBoundingClientRect().left - title.offsetLeft, d = x - e.clientX, f = Math.exp(-((d / 170) ** 2));
    l.style.transform = `translate(${Math.sign(d) * f * 12}px, ${-f * 26}px) rotate(${Math.sign(d) * f * 9}deg)`;
  }));
  title.addEventListener('pointerleave', () => letters.forEach((l) => (l.style.transform = '')));
}

function place() {
  const w = innerWidth, h = innerHeight;
  layout(w, h).forEach(([x, y, rx, ry], i) => Object.assign($(`pond-${i}`).style, { left: `${x * h}px`, top: `${(1 - y) * h}px`, width: `${rx * 2 * h}px`, height: `${ry * 2 * h}px` }));
}
addEventListener('resize', place); place();

function show(stage) {
  document.body.dataset.stage = stage;
  for (const s of ['intro', 'game', 'results']) $(s).hidden = s !== stage;
  scrollTo(0, 0);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function begin(truth, seed) {
  round++;
  game = { casts: [], schedule: M.makeSchedule(seed), truth, busy: false };
  $('stop').hidden = !truth; $('stop').textContent = truth ? 'Skip to the results' : 'Stop here and see results';
  $('status').textContent = truth ? 'Watching a simulated player.' : matchMedia('(hover: hover)').matches ? 'Pick a pond. Click it, or press the left or right arrow key.' : 'Pick a pond and tap it.';
  for (const i of [0, 1]) $(`pond-${i}`).setAttribute('aria-disabled', String(!!truth));
  count(); show('game');
}
function count() {
  const n = game.casts.length;
  $('count').textContent = `Cast ${Math.min(n + 1, M.CASTS)} of ${M.CASTS}`;
  $('fish').textContent = `${game.casts.reduce((s, c) => s + c.outcome, 0)} fish`;
  $('fill').style.width = `${(n / M.CASTS) * 100}%`;
}

async function cast(pond, fast) {
  const g = game, mine = round;
  if (g.busy || g.casts.length >= M.CASTS) return;
  g.busy = true;
  const outcome = g.schedule[g.casts.length].fish[pond], box = $(`pond-${pond}`).getBoundingClientRect();
  const x = box.left + box.width * (0.36 + Math.random() * 0.28), y = box.top + box.height * (0.36 + Math.random() * 0.28);
  const bob = $('bobber'), koi = $('koi');
  $('splash').style.transform = `translate(${x}px, ${y}px)`;
  bob.classList.remove('in'); koi.classList.remove('leap'); void koi.getBoundingClientRect(); bob.classList.add('in');
  scene.ring(x, y, 0.55);
  await wait(fast ? 25 : 330);
  if (mine !== round) return;
  if (outcome) { koi.classList.add('leap'); scene.ring(x, y, 1.5); bob.classList.remove('in'); }
  g.casts.push({ pond, outcome });
  if (!fast) $('status').textContent = outcome ? 'A fish!' : 'Nothing this time.';
  count();
  if (!g.truth && g.casts.length >= EARLY) $('stop').hidden = false;
  await wait(fast ? 45 : 300);
  if (mine !== round) return;
  if (!fast && !outcome) bob.classList.remove('in');
  g.busy = false;
  if (g.casts.length >= M.CASTS) finish();
}

async function finish() {
  round++;
  const g = game;
  let data;
  try { data = await results; } catch { $('status').textContent = 'The results page could not load. Check your connection and reload.'; return; }
  const narrow = innerWidth < 700, out = render({ ...g, results: data, narrow });
  $('results').innerHTML = out.html;
  show('results');
  $('again').addEventListener('click', () => begin(null, crypto.getRandomValues(new Uint32Array(1))[0]));
  hover(g, out);
  $('results').focus({ preventScroll: true });
}

function hover(g, out) {
  const svg = $('timeline'); if (!svg) return;
  const tip = svg.parentElement.querySelector('.tip'), cross = $('cross'), { l, r, w } = svg.dataset;
  const move = (e) => {
    const b = svg.getBoundingClientRect(), k = b.width / w, i = Math.floor(((e.clientX - b.left) / k - l) / ((r - l) / g.casts.length));
    if (i < 0 || i >= g.casts.length) return leave();
    const c = g.casts[i], t = out.t[i], x = +l + ((i + 0.5) * (r - l)) / g.casts.length, p = out.guesses[i], name = c.pond ? 'Right' : 'Left';
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>Cast ${i + 1}</b><br>${name} pond, ${c.outcome ? 'a fish' : 'nothing'}<br>Expected ${pct(t.before[c.pond])}, surprise ${t.surprise.toFixed(2).replace('-', '−')}${i ? `<br>AI’s guess: ${p >= 0.5 ? 'left' : 'right'}, ${pct(Math.max(p, 1 - p))} sure` : ''}`;
    tip.hidden = false;
    const tw = tip.offsetWidth, px = x * k; tip.style.left = `${px + 14 + tw > b.width ? Math.max(0, px - tw - 14) : px + 14}px`;
  };
  const leave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
}

$('start').addEventListener('click', () => begin(null, crypto.getRandomValues(new Uint32Array(1))[0]));
$('example').addEventListener('click', async () => {
  begin(EXAMPLE.truth, EXAMPLE.seed);
  const g = game, mine = round, plan = M.playSimulated(EXAMPLE.truth, g.schedule, M.rng(EXAMPLE.seed));
  g.plan = plan;
  for (const c of plan) { if (mine !== round) return; await cast(c.pond, true); }
});
$('stop').addEventListener('click', () => { if (game.plan) game.casts = game.plan; finish(); });
for (const i of [0, 1]) $(`pond-${i}`).addEventListener('click', () => { if (!game.truth) cast(i); });
addEventListener('keydown', (e) => {
  if (document.body.dataset.stage !== 'game' || game.truth || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); cast(0); }
  if (e.key === 'ArrowRight') { e.preventDefault(); cast(1); }
});
addEventListener('scroll', () => scene.sleep(document.body.dataset.stage === 'results' && scrollY > innerHeight * 0.5), { passive: true });
