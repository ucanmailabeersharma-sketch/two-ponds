// Checks the model on simulated players whose true numbers are known.
// node validate.mjs all   (about a minute; parts run side by side)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as M from './model.js';
const N = 400;
const corr = (x, y) => {
  const m = (v) => v.reduce((a, b) => a + b, 0) / v.length, mx = m(x), my = m(y);
  let a = 0, b = 0, c = 0; x.forEach((v, i) => { a += (v - mx) * (y[i] - my); b += (v - mx) ** 2; c += (y[i] - my) ** 2; });
  return a / Math.sqrt(b * c);
};
const KEYS = ['aCatch', 'aMiss', 'b', 'k'];
function players(casts, seed0) {
  const rows = [];
  for (let i = 0; i < N; i++) {
    const r = M.rng(seed0 + i), truth = M.drawPlayer(r);
    const res = M.replay(M.playSimulated(truth, M.makeSchedule(seed0 + 50000 + i, { casts }), r));
    rows.push({ truth, read: res.read, hits: res.hits, v: M.verdict(res.read) });
  }
  return rows;
}
function recovery(casts) {
  const rows = players(casts, casts * 1000);
  const out = { casts, players: N };
  for (const k of KEYS) {
    out[k] = {
      r: corr(rows.map((x) => x.truth[k]), rows.map((x) => x.read[k].mean)),
      covered: rows.filter((x) => x.truth[k] >= x.read[k].low && x.truth[k] <= x.read[k].high).length / N,
    };
  }
  const shown = rows.filter((x) => x.v.learning);
  out.shown = shown.length / N;
  out.rShown = Object.fromEntries(KEYS.map((k) => [k, corr(shown.map((x) => x.truth[k]), shown.map((x) => x.read[k].mean))]));
  const lean = shown.filter((x) => x.v.lean !== 'same');
  out.leanCalls = lean.length;
  out.leanRight = lean.filter((x) => (x.v.lean === 'catches') === (x.truth.aCatch > x.truth.aMiss)).length;
  const sum = (k, s) => s.reduce((a, x) => a + x.hits[k], 0) / s.reduce((a, x) => a + x.hits.scored, 0);
  out.guess = Object.fromEntries(['model', 'repeat', 'winStay'].map((k) => [k, sum(k, rows)]));
  if (casts === 100) out.points = rows.slice(0, 200).map((x) => [x.truth.aCatch, x.read.aCatch.mean, x.truth.aMiss, x.read.aMiss.mean, x.v.learning ? 1 : 0].map((v) => +v.toFixed(3)));
  return out;
}
// Players who break the model's assumptions.
function outsiders() {
  const kinds = {
    oneSide: (r) => () => (r() < 0.95 ? 0 : 1),
    coin: (r) => () => (r() < 0.5 ? 0 : 1),
    sticky: (r) => (p) => (!p.length ? 0 : r() < 0.8 ? p.at(-1).pond : 1 - p.at(-1).pond),
    winStay: (r) => (p) => { const g = M.guessWinStay(p); return g === null || r() < 0.1 ? (r() < 0.5 ? 0 : 1) : g; },
  };
  const out = {};
  for (const [name, make] of Object.entries(kinds)) {
    let learning = 0; const hits = { model: 0, repeat: 0, winStay: 0, scored: 0 };
    for (let i = 0; i < 200; i++) {
      const f = make(M.rng(900 + i)), casts = [];
      for (const c of M.makeSchedule(7000 + i)) { const pond = f(casts); casts.push({ pond, outcome: c.fish[pond] }); }
      const x = M.replay(casts); if (M.verdict(x.read).learning) learning++;
      for (const k in hits) hits[k] += x.hits[k];
    }
    out[name] = { players: 200, learning: learning / 200, model: hits.model / hits.scored, repeat: hits.repeat / hits.scored, winStay: hits.winStay / hits.scored };
  }
  return out;
}
// Players who learn equally from both but like to stay put. Leaving the habit
// term out of the model should invent a catch/miss difference.
function habit() {
  const run = (options) => {
    let gap = 0, called = 0;
    for (let i = 0; i < 200; i++) {
      const r = M.rng(300 + i), casts = M.playSimulated({ aCatch: 0.4, aMiss: 0.4, b: 4, k: 1 }, M.makeSchedule(4000 + i), r);
      const read = M.replay(casts, options).read; gap += read.aCatch.mean - read.aMiss.mean;
      if (M.verdict(read).lean === 'catches') called++;
    }
    return { gap: gap / 200, wrongCalls: called / 200 };
  };
  return { players: 200, truth: { aCatch: 0.4, aMiss: 0.4, b: 4, k: 1 }, withHabit: run(), withoutHabit: run({ kappas: [0] }) };
}
// Which learning rate catches the most fish, when ponds swap rarely or often?
function best() {
  const alphas = Array.from({ length: 20 }, (_, i) => (i + 1) / 20), out = { games: 3000, b: 6, alphas };
  for (const [name, minRun, maxRun] of [['never', 999, 999], ['game', 20, 30], ['often', 6, 10]]) {
    out[name] = alphas.map((a) => {
      let fish = 0;
      for (let i = 0; i < 3000; i++) fish += M.playSimulated({ aCatch: a, aMiss: a, b: 6, k: 0 }, M.makeSchedule(i, { minRun, maxRun }), M.rng(i + 1e6)).reduce((s, c) => s + c.outcome, 0);
      return +(fish / 3000).toFixed(2);
    });
  }
  return out;
}
const parts = { r50: () => recovery(50), r100: () => recovery(100), r200: () => recovery(200), outsiders, habit, best };
const part = process.argv[2];
if (part !== 'all') process.stdout.write(JSON.stringify(parts[part]()));
else {
  const me = fileURLToPath(import.meta.url), out = {};
  await Promise.all(Object.keys(parts).map((p) => new Promise((ok, no) => {
    const c = spawn(process.execPath, [me, p]); let s = '';
    c.stdout.on('data', (d) => (s += d)); c.stderr.pipe(process.stderr);
    c.on('close', (code) => { if (code) no(new Error(p)); else { out[p] = JSON.parse(s); ok(); } });
  })));
  const sorted = Object.fromEntries(Object.keys(parts).map((p) => [p, out[p]]));
  writeFileSync(new URL('./results/results.json', import.meta.url), JSON.stringify(sorted));
  const { points, ...r100 } = sorted.r100; console.log(JSON.stringify({ ...sorted, r100 }, null, 1));
}
