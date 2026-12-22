import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model.js';
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
const L = M.LEFT, R = M.RIGHT;

test('value update, worked by hand', () => {
  const q = [0.5, 0.5];
  near(M.step(q, L, 1, 0.4, 0.2), 0.5); near(q[0], 0.7);
  near(M.step(q, L, 0, 0.4, 0.2), -0.7); near(q[0], 0.56);
  near(q[1], 0.5);
});
test('choice rule: equal ponds and no habit is 50/50; habit pulls to the last pond', () => {
  near(M.chanceLeft([0.5, 0.5], 1, 5, 0), 0.5);
  near(M.chanceLeft([0.5, 0.5], 1, 5, 1), M.sigmoid(1));
  near(M.chanceLeft([0.5, 0.5], -1, 5, 1), 1 - M.sigmoid(1));
  assert.ok(M.chanceLeft([0.9, 0.1], 0, 5, 0) > 0.98);
});
test('schedule: same seed same game, swaps every 20 to 30 casts, about 75% and 25%', () => {
  assert.deepEqual(M.makeSchedule(7), M.makeSchedule(7));
  assert.notDeepEqual(M.makeSchedule(7), M.makeSchedule(8));
  let good = 0, poor = 0, n = 0;
  for (let s = 0; s < 400; s++) {
    const g = M.makeSchedule(s); assert.equal(g.length, 100);
    let run = 1; const runs = [];
    for (let t = 1; t < 100; t++) { if (g[t].better === g[t - 1].better) run++; else { runs.push(run); run = 1; } }
    assert.ok(runs.length >= 3 && runs.every((x) => x >= 20 && x <= 30));
    for (const c of g) { good += c.fish[c.better]; poor += c.fish[1 - c.better]; n++; }
  }
  near(good / n, 0.75, 0.01); near(poor / n, 0.25, 0.01);
});
test('first guess is 50/50 and weights always add to 1', () => {
  const l = new M.Learner(); near(l.predict(), 0.5, 1e-12);
  for (const [p, o] of [[L, 1], [L, 0], [R, 1], [R, 1]]) { l.observe(p, o); near(l.w.reduce((a, b) => a + b, 0), 1, 1e-9); }
});
test('Learner matches a slow, direct calculation of Bayes rule', () => {
  const casts = [[L, 1], [L, 0], [R, 1], [R, 0], [L, 1], [L, 1]].map(([pond, outcome]) => ({ pond, outcome }));
  const l = new M.Learner(); casts.forEach((c) => l.observe(c.pond, c.outcome));
  let top = 0, bottom = 0, prior = 0;
  for (const aC of M.ALPHAS) for (const aM of M.ALPHAS) for (const b of M.BETAS) for (const k of M.KAPPAS) {
    const p0 = b * Math.exp(-b / 2) * Math.exp(-(k * k) / (2 * 0.64));
    const q = [0.5, 0.5]; let like = 1, last = 0;
    for (const { pond, outcome } of casts) {
      const pl = 1 / (1 + Math.exp(-(b * (q[0] - q[1]) + k * last)));
      like *= pond === L ? pl : 1 - pl;
      q[pond] += (outcome ? aC : aM) * (outcome - q[pond]); last = pond === L ? 1 : -1;
    }
    prior += p0; bottom += p0 * like; top += p0 * like * aC;
  }
  near(l.read().aCatch.mean, top / bottom, 1e-9);
  near(l.logEvidence, Math.log(bottom / prior), 1e-9);
});
test('swapping left and right changes nothing but the side', () => {
  const casts = M.playSimulated({ aCatch: 0.6, aMiss: 0.3, b: 5, k: 0.3 }, M.makeSchedule(3), M.rng(4));
  const a = M.replay(casts), b = M.replay(casts.map((c) => ({ pond: 1 - c.pond, outcome: c.outcome })));
  near(a.read.aCatch.mean, b.read.aCatch.mean, 1e-9); near(a.read.k.mean, b.read.k.mean, 1e-9);
  a.guesses.forEach((g, i) => near(g, 1 - b.guesses[i], 1e-9));
});
test('a guess never uses the cast it is guessing, or any later one', () => {
  const casts = M.playSimulated({ aCatch: 0.5, aMiss: 0.5, b: 6, k: 0 }, M.makeSchedule(9), M.rng(9));
  const changed = casts.map((c, i) => (i >= 40 ? { pond: 1 - c.pond, outcome: 1 - c.outcome } : c));
  const a = M.replay(casts).guesses, b = M.replay(changed).guesses;
  for (let i = 0; i <= 40; i++) near(a[i], b[i], 1e-12);
  assert.ok(Math.abs(a[45] - b[45]) > 1e-6);
});
test('range of an even spread is 0.1 to 0.9', () => {
  const s = M.summary(M.ALPHAS, M.ALPHAS.map(() => 1 / 16), 0, 1);
  near(s.low, 0.1); near(s.high, 0.9); near(s.mean, 0.5);
});
test('players who do not learn get no learning rate', () => {
  const g = M.makeSchedule(21);
  const same = g.map((c) => ({ pond: L, outcome: c.fish[L] }));
  const alternate = g.map((c, i) => ({ pond: i % 2, outcome: c.fish[i % 2] }));
  assert.equal(M.verdict(M.replay(same).read).learning, false);
  assert.equal(M.verdict(M.replay(alternate).read).learning, false);
});
test('habit evidence matches adding up the odds one cast at a time', () => {
  const h = new M.Habit(); near(h.logEvidence(), 0);
  h.observe(L); near(h.logEvidence(), Math.log(0.5));
  // L L R: staying gives 1/2 * 1/2 * 1/3, side gives 1/2 * 2/3 * 1/4
  h.observe(L); h.observe(R); near(h.logEvidence(), Math.log((1 / 12 + 1 / 12) / 2));
});
test('trace agrees with step, and surprise stays between -1 and 1', () => {
  const casts = M.playSimulated({ aCatch: 0.7, aMiss: 0.2, b: 4, k: 0 }, M.makeSchedule(5), M.rng(6));
  const t = M.trace(casts, 0.7, 0.2);
  t.forEach((x, i) => {
    assert.ok(Math.abs(x.surprise) <= 1);
    assert.equal(Math.sign(x.surprise), casts[i].outcome ? 1 : -1);
    if (i) assert.deepEqual(x.before, t[i - 1].after);
  });
});
test('rival guesses', () => {
  assert.equal(M.guessRepeat([]), null);
  assert.equal(M.guessRepeat([{ pond: R, outcome: 0 }]), R);
  assert.equal(M.guessWinStay([{ pond: R, outcome: 0 }]), L);
  assert.equal(M.guessWinStay([{ pond: R, outcome: 1 }]), R);
});

test('the lily pad grid adds up to 1 and agrees with the reported learning rates', () => {
  const l = new M.Learner(), casts = M.playSimulated({ aCatch: 0.7, aMiss: 0.25, b: 7, k: 0.5 }, M.makeSchedule(14), M.rng(14));
  for (const c of casts) l.observe(c.pond, c.outcome);
  const p = l.pairs(), read = l.read(), mean = (pick) => p.reduce((s, w, i) => s + w * M.ALPHAS[pick(i)], 0);
  assert.equal(p.length, 256); assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(Math.abs(mean((i) => Math.floor(i / 16)) - read.aCatch.mean) < 1e-9 && Math.abs(mean((i) => i % 16) - read.aMiss.mean) < 1e-9);
});
