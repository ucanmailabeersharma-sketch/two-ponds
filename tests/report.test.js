import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../model.js';
import { render, pct, compare } from '../report.js';
const results = JSON.parse(readFileSync(new URL('../results/results.json', import.meta.url)));
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const example = Function(`return (${app.match(/EXAMPLE = (\{.*\});/)[1]})`)();
const schedule = M.makeSchedule(example.seed);
const casts = M.playSimulated(example.truth, schedule, M.rng(example.seed));
const clean = (h) => assert.doesNotMatch(h, /NaN|undefined|Infinity|null/);

test('example page is labelled as simulated and shows the true numbers', () => {
  const { html } = render({ casts, schedule, results, truth: example.truth });
  clean(html); assert.match(html, /This is an example, not a person/);
  assert.match(html, /70% after a catch and 25% after a miss/);
  assert.equal((html.match(/<tr><td>/g) || []).length, 100);
});
test('a player who never learns gets no learning rate and no charts of one', () => {
  const same = schedule.map((c) => ({ pond: 0, outcome: c.fish[0] }));
  const { html } = render({ casts: same, schedule, results, truth: null });
  clean(html); assert.match(html, /could not find learning/); assert.doesNotMatch(html, /id="timeline"|After a catch/);
});
test('stopping at 50 casts, and phone size, both work', () => {
  for (const narrow of [false, true]) {
    const { html, hits } = render({ casts: casts.slice(0, 50), schedule, results, truth: null, narrow });
    clean(html); assert.equal(hits.scored, 49); assert.match(html, /your last 49 casts/);
  }
});
test('claims written into the page match the saved results', () => {
  assert.equal(M.ALPHAS.length ** 2 * M.BETAS.length * M.KAPPAS.length, 40960);
  const { html } = render({ casts, schedule, results, truth: null });
  assert.ok(html.includes('40,960') && html.includes(pct(results.habit.withoutHabit.wrongCalls)));
  assert.ok(results.habit.withoutHabit.wrongCalls > 2 * results.habit.withHabit.wrongCalls);
  const best = (k) => results.best.alphas[results.best[k].indexOf(Math.max(...results.best[k]))];
  assert.ok(best('never') < best('game') && best('game') < best('often'));
});
test('the comparison with the simple rules is always true', () => {
  assert.match(compare({ model: 77, repeat: 79, winStay: 83 }), /^Both simple rules/);
  assert.match(compare({ model: 80, repeat: 79, winStay: 83 }), /^One of the/);
  assert.match(compare({ model: 83, repeat: 79, winStay: 83 }), /^It tied/);
  assert.match(compare({ model: 90, repeat: 79, winStay: 83 }), /^It beat both/);
});
