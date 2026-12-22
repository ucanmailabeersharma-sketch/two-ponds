// Turns a finished game into the results page.
import * as M from './model.js';
import { Koi } from './koi.js';
import { drawPads } from './story.js';

export const pct = (x) => `${Math.round(x * 100)}%`;
const side = (p) => (p === M.LEFT ? 'left' : 'right');
const W = 1000;

export function sentence(read, v, who) {
  const you = who === 'you';
  if (v.lean === 'catches') return you ? 'You learn more from a catch than from a miss' : 'This player learns more from a catch than from a miss';
  if (v.lean === 'misses') return you ? 'You learn more from a miss than from a catch' : 'This player learns more from a miss than from a catch';
  return you ? 'It can’t tell whether catches or misses teach you more' : 'It can’t tell whether catches or misses teach this player more';
}

export function compare({ model, repeat, winStay }) {
  const better = [repeat, winStay].filter((x) => x > model).length;
  if (better === 2) return 'Both simple rules below did better this time.';
  if (better === 1) return 'One of the simple rules below did better this time.';
  return Math.max(repeat, winStay) === model ? 'It tied with the better of the two simple rules below.' : 'It beat both simple rules below.';
}

function timeline(casts, schedule, t, narrow) {
  const w = narrow ? 420 : W, L = 44, R = w - 6, n = casts.length, x = (i) => L + ((i + 0.5) * (R - L)) / n, cw = (R - L) / n;
  const H = 130, gap = 56; let s = '';
  for (const pond of [0, 1]) {
    const top = 26 + pond * (H + gap), y = (v) => top + H - v * H;
    s += `<text class="name" x="${L}" y="${top - 10}">${pond ? 'Right' : 'Left'} pond</text>`;
    let i = 0;
    while (i < n) {
      let j = i; while (j < n && schedule[j].better === schedule[i].better) j++;
      if (schedule[i].better === pond) s += `<rect x="${L + i * cw}" y="${top}" width="${(j - i) * cw}" height="${H}" fill="#ffe1e8" rx="6"/>`;
      i = j;
    }
    const pts = casts.map((_, k) => `${x(k).toFixed(1)},${y(t[k].before[pond]).toFixed(1)}`);
    s += `<path d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)}Z" fill="#1f4fd8" opacity=".14"/><polyline points="${pts.join(' ')}" fill="none" stroke="#1f4fd8" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<line class="axis" x1="${L}" x2="${R}" y1="${y(0)}" y2="${y(0)}"/><text x="${L - 8}" y="${y(1) + 10}" text-anchor="end">100%</text><text x="${L - 8}" y="${y(0)}" text-anchor="end">0%</text>`;
    const r = narrow ? 2.1 : 3.8;
    casts.forEach((c, k) => { if (c.pond === pond) s += `<circle cx="${x(k).toFixed(1)}" cy="${y(0) + 11}" r="${r}" ${c.outcome ? 'fill="#e0440e"' : 'fill="none" stroke="#0e3b2e" stroke-width="1.2"'}/>`; });
  }
  const top = 26 + 2 * (H + gap), mid = top + 62, k = 58;
  s += `<text class="name" x="${L}" y="${top - 10}">Surprise</text><text x="${L - 8}" y="${top + 12}" text-anchor="end">+1</text><text x="${L - 8}" y="${mid + 5}" text-anchor="end">0</text><text x="${L - 8}" y="${mid + k}" text-anchor="end">−1</text>`;
  casts.forEach((c, i) => { const h = Math.abs(t[i].surprise) * k; s += `<rect x="${(x(i) - cw * 0.36).toFixed(1)}" y="${(c.outcome ? mid - h : mid).toFixed(1)}" width="${(cw * 0.72).toFixed(1)}" height="${h.toFixed(1)}" fill="${c.outcome ? '#e0440e' : '#0e3b2e'}"/>`; });
  s += `<line class="axis" x1="${L}" x2="${R}" y1="${mid}" y2="${mid}"/>`;
  const h = mid + k + 26;
  s += `<text x="${L}" y="${h - 4}">Cast 1</text><text x="${R}" y="${h - 4}" text-anchor="end">Cast ${n}</text><line id="cross" y1="26" y2="${mid + k}" stroke="#0e3b2e" stroke-width="1" visibility="hidden"/>`;
  return `<svg class="chart" id="timeline" viewBox="0 0 ${w} ${h}" data-l="${L}" data-r="${R}" data-w="${w}" role="img" aria-label="Expected chance of a fish in each pond, and the surprise, over ${n} casts. The table below has every value.">${s}</svg>`;
}

function rates(read, narrow) {
  const w = narrow ? 420 : W, L = narrow ? 6 : 170, R = w - 14, x = (v) => L + v * (R - L), step = narrow ? 84 : 58, off = narrow ? 34 : 24; let s = '';
  const bottom = off + step + 22;
  for (const v of [0, 0.25, 0.5, 0.75, 1]) s += `<line class="axis" x1="${x(v)}" x2="${x(v)}" y1="0" y2="${bottom}"/><text x="${x(v)}" y="${bottom + 18}" text-anchor="${v === 1 ? 'end' : v === 0 && narrow ? 'start' : 'middle'}">${pct(v)}</text>`;
  [['After a catch', read.aCatch, '#e0440e'], ['After a miss', read.aMiss, '#0e3b2e']].forEach(([name, a, c], i) => {
    const y = off + i * step;
    s += narrow ? `<text class="name" x="${L}" y="${y - 16}">${name}</text>` : `<text class="name" x="0" y="${y + 5}">${name}</text>`;
    s += `<rect x="${x(a.low)}" y="${y - 6}" width="${x(a.high) - x(a.low)}" height="12" rx="6" fill="${c}" opacity=".35"/><circle cx="${x(a.mean)}" cy="${y}" r="8" fill="${c}" stroke="#fff" stroke-width="2"/>`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${bottom + 24}" role="img" aria-label="Learning rate after a catch: ${pct(read.aCatch.mean)}, range ${pct(read.aCatch.low)} to ${pct(read.aCatch.high)}. After a miss: ${pct(read.aMiss.mean)}, range ${pct(read.aMiss.low)} to ${pct(read.aMiss.high)}.">${s}</svg>`;
}

// One game as a wheel: a spoke for each cast, clockwise from the top.
const HUB = 190, REACH = 84;
export function spokes(casts, t, learning, guesses) {
  return casts.map((c, i) => {
    const a = ((i + 0.5) / casts.length) * Math.PI * 2 - Math.PI / 2, long = 10 + (learning ? Math.abs(t[i].surprise) : 0.5) * REACH, from = c.outcome ? HUB + 9 : HUB - 9, to = c.outcome ? from + long : from - long;
    return { x1: Math.cos(a) * from, y1: Math.sin(a) * from, x2: Math.cos(a) * to, y2: Math.sin(a) * to, dot: [Math.cos(a) * HUB, Math.sin(a) * HUB], fish: !!c.outcome, right: i > 0 && (guesses[i] >= 0.5 ? M.LEFT : M.RIGHT) === c.pond };
  });
}
function wheel(list, hits) {
  const f = (v) => v.toFixed(1);
  return `<svg class="wheel" viewBox="-300 -300 600 600" role="img" aria-label="Your whole game as a wheel with one spoke for each cast. The AI guessed ${hits.model} of ${hits.scored}.">${list.map((s, i) => `<line style="--i:${i}" x1="${f(s.x1)}" y1="${f(s.y1)}" x2="${f(s.x2)}" y2="${f(s.y2)}" stroke="${s.fish ? '#e0440e' : '#0e3b2e'}"/>${s.right ? `<circle cx="${f(s.dot[0])}" cy="${f(s.dot[1])}" r="3.4" fill="#1f4fd8"/>` : ''}`).join('')}<text class="huge" y="26">${hits.model}</text><text class="of" y="54">of ${hits.scored} guessed</text></svg>`;
}

export const peak = (alphas, fish) => alphas[fish.indexOf(Math.max(...fish))];
function curve(name, alphas, fish) {
  const x = (a) => 34 + a * 250, y = (f) => 150 - ((f - 45) / 30) * 130, a = peak(alphas, fish), f = Math.max(...fish);
  const pts = alphas.map((v, i) => `${x(v).toFixed(1)},${y(fish[i]).toFixed(1)}`).join(' ');
  return `<figure><svg class="chart" viewBox="0 0 300 180" role="img" aria-label="${name}: most fish at a learning rate of ${pct(a)}, about ${Math.round(f)} per 100 casts.">
  ${[50, 60, 70].map((v) => `<line class="axis" x1="34" x2="284" y1="${y(v)}" y2="${y(v)}"/><text x="26" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join('')}
  <polyline points="${pts}" fill="none" stroke="#1f4fd8" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x(a)}" cy="${y(f)}" r="6" fill="#1f4fd8" stroke="#fff" stroke-width="2"/>
  <text class="name" x="${Math.min(x(a), 246)}" y="${y(f) - 14}" text-anchor="middle">Best: ${pct(a)}</text>
  <text x="34" y="172">0%</text><text x="284" y="172" text-anchor="end">100%</text></svg><figcaption>${name}</figcaption></figure>`;
}

export function render({ casts, schedule, results, truth, narrow }) {
  const { read, hits, guesses, learner } = M.replay(casts), v = M.verdict(read), you = !truth, who = you ? 'you' : 'player';
  const t = M.trace(casts, read.aCatch.mean, read.aMiss.mean), n = hits.scored, fish = casts.reduce((s, c) => s + c.outcome, 0);
  const your = you ? 'your' : 'this player’s';
  const beat = compare(hits);
  const bar = (name, k, own) => `<dt${own ? ' class="own"' : ''}>${name}</dt><dd${own ? ' class="own"' : ''}><i style="width:${(hits[k] / n) * 82}%"></i>${hits[k]}</dd>`;
  const V = results.r100, short = results.r50;
  const list = spokes(casts, t, v.learning, guesses);
  let h = `<header class="intro"><div>
  <h2>The AI guessed ${hits.model} of ${your} last ${n} casts</h2>
  ${truth ? '<p>This is an example, not a person. It is a simulated player, picked because its game shows every part of this page.</p>' : ''}
  <p>${you ? 'You' : 'The player'} caught ${fish} fish in ${casts.length} casts. The AI made each guess using only the casts before it. ${beat}</p>
  <dl class="bars">${bar('The AI', 'model', true)}${bar('“Same pond again”', 'repeat')}${bar('“Stay after a fish, switch after a miss”', 'winStay')}</dl>
  <div class="actions"><button class="btn clear" id="save">Save the picture</button></div></div>
  <figure>${wheel(list, hits)}<figcaption>Each spoke is a cast, clockwise from the top. Orange points out for a fish, green points in for nothing. ${v.learning ? 'Longer means more surprising. ' : ''}A blue dot means the AI guessed it. The first cast isn’t guessed.</figcaption></figure></header>`;
  if (!v.learning) {
    h += `<section class="split"><h2>It could not find learning in these casts</h2><div><p>To report a learning rate, the AI needs learning to explain ${your} casts at least ${M.ODDS_NEEDED} times better than a simple habit does. Here it was ${read.learningOdds < 0.1 ? 'less than 0.1' : read.learningOdds.toFixed(1)} times. Picking at random, favoring one pond or ${casts.length < 100 ? 'stopping early' : 'following your own pattern'} can all cause this. It says nothing bad about ${you ? 'you' : 'the player'}, and the AI leaves the rest blank instead of guessing.</p></div></section>`;
  } else {
    h += `<section class="wide"><h2>What it thinks ${you ? 'you' : 'the player'} expected</h2>
    <p>The water level is the chance of a fish that the AI believes ${you ? 'you' : 'the player'} expected before each cast. The shaded stretches show when that pond really was the better one.</p>
    <figure id="timefig">${timeline(casts, schedule, t, narrow)}<figcaption class="note">Dots under each pond are casts there: orange for a fish, hollow for nothing.</figcaption><div class="tip" hidden></div></figure></section>
    <section class="split blue"><h2>Why surprise matters</h2><div>
    <p>Surprise is what happened minus what was expected. The AI learns only from that number. Dopamine neurons in the midbrain appear to signal something very similar: they fire more when a reward is better than predicted and less when it is worse (<a href="https://doi.org/10.1126/science.275.5306.1593">Schultz, Dayan and Montague, 1997</a>). In rats, switching those neurons on at the moment of a reward was enough to cause learning (<a href="https://doi.org/10.1038/nn.3413">Steinberg and others, 2013</a>).</p>
    <p class="note">The chart is worked out from choices. Nothing here measures dopamine or brain activity.</p>
    <details><summary>See every cast as a table</summary><div class="scroll"><table><thead><tr><th>Cast</th><th>Pond</th><th>Result</th><th>AI’s guess</th><th>Expected</th><th>Surprise</th></tr></thead><tbody>${casts.map((c, i) => `<tr><td>${i + 1}</td><td>${side(c.pond)}</td><td>${c.outcome ? 'fish' : 'nothing'}</td><td>${i ? `${side(guesses[i] >= 0.5 ? 0 : 1)}, ${pct(Math.max(guesses[i], 1 - guesses[i]))}` : 'none'}</td><td>${pct(t[i].before[c.pond])}</td><td>${t[i].surprise.toFixed(2).replace('-', '−')}</td></tr>`).join('')}</tbody></table></div></details></div></section>
    <section class="wide"><h2>${sentence(read, v, who)}</h2>
    <p>A learning rate is how far one surprise moves an expectation. At 0% nothing changes. At 100% only the last result counts. The dot is the AI’s best estimate, and the bar is the range it is 80% sure of.</p>
    <div class="field"><figure><canvas id="mine" role="img" aria-label="The 256 lily pads after this game. Bigger pads explain the casts better."></canvas><figcaption>Each pad is a pair of learning rates: catches left to right, misses bottom to top. Bigger pads explain ${your} casts better.${truth ? ' The flower is the true answer.' : ''}</figcaption></figure><div>${rates(read, true)}</div></div>
    <p>${read.k.low > 0 ? `It also found a habit: ${you ? 'you tend' : 'the player tends'} to stay at the same pond, whatever ${you ? 'you' : 'they'} just caught.` : read.k.high < 0 ? `It also found a habit: ${you ? 'you tend' : 'the player tends'} to switch ponds, whatever ${you ? 'you' : 'they'} just caught.` : 'It found no clear habit of staying or switching apart from learning.'}</p>
    ${truth ? `<p>Because this player is simulated, the true numbers are known: ${pct(truth.aCatch)} after a catch and ${pct(truth.aMiss)} after a miss.</p>` : ''}</section>
    `;
  }
  const B = results.best;
  h += `<section class="wide blue"><h2>There is no best learning rate, only one that fits the pond</h2>
  <p>Simulated players fished ${B.games.toLocaleString('en-US')} games at each learning rate. When the ponds never swap, patient learners catch the most, because a single miss is usually bad luck. When they swap often, fast learners win. People’s learning also follows how changeable the world is (<a href="https://doi.org/10.1038/nn1954">Behrens and others, 2007</a>).</p>
  <div class="trio">${curve('Ponds never swap', B.alphas, B.never)}${curve('Swap every 20 to 30 casts, like this game', B.alphas, B.game)}${curve('Swap every 6 to 10 casts', B.alphas, B.often)}</div>
  <p class="note">Fish per 100 casts, by learning rate.</p></section>
  <section class="split"><h2>How far to trust it</h2><div>
  <p>Nobody knows a person’s true learning rate, so the AI was tested on simulated players whose true numbers are known. It has not been tested on a group of real people.</p>
  <div class="scroll"><table><thead><tr><th>Check</th><th>100 casts</th><th>50 casts</th></tr></thead><tbody>
  <tr><th>True catch rate falls inside the 80% range</th><td>${pct(V.aCatch.covered)}</td><td>${pct(short.aCatch.covered)}</td></tr>
  <tr><th>True miss rate falls inside the 80% range</th><td>${pct(V.aMiss.covered)}</td><td>${pct(short.aMiss.covered)}</td></tr>
  <tr><th>Estimate against truth, catch rate (1 is perfect)</th><td>${V.aCatch.r.toFixed(2)}</td><td>${short.aCatch.r.toFixed(2)}</td></tr>
  <tr><th>Estimate against truth, miss rate (1 is perfect)</th><td>${V.aMiss.r.toFixed(2)}</td><td>${short.aMiss.r.toFixed(2)}</td></tr>
  <tr><th>Right when it says catches or misses teach more</th><td>${V.leanRight} of ${V.leanCalls}</td><td>${short.leanRight} of ${short.leanCalls}</td></tr>
  <tr><th>Next cast guessed correctly by the AI</th><td>${pct(V.guess.model)}</td><td>${pct(short.guess.model)}</td></tr>
  <tr><th>Next cast guessed correctly by “same pond again”</th><td>${pct(V.guess.repeat)}</td><td>${pct(short.guess.repeat)}</td></tr>
  </tbody></table></div>
  <p class="note" style="margin-top:.8rem">${V.players} simulated players in each column.</p>
  <h3>What goes wrong when habit is left out</h3>
  <p>Some people stay put just because they were already there. A model that ignores this mistakes the habit for learning. For ${results.habit.players} simulated players who learned equally from catches and misses, it wrongly said “more from catches” for ${pct(results.habit.withoutHabit.wrongCalls)} of them. With habit included, that fell to ${pct(results.habit.withHabit.wrongCalls)}.</p>
  <h3>What it can’t do</h3>
  <ul><li>One game gives a rough reading. Play again and the numbers will move.</li><li>It assumes a fixed learning rate. A real person’s may change during the game.</li><li>It can’t diagnose anything, and a high or low number is not good or bad.</li></ul></div></section>
  <section class="split last"><h2>How it was made</h2><div>
  <p>The AI here is a small reinforcement learning model, not a chatbot. It weighs 40,960 combinations of learning rates, decisiveness and habit after every cast, all on your device. The method follows advice from <a href="https://doi.org/10.7554/eLife.49547">Wilson and Collins (2019)</a>, such as testing a model on simulated players first. The papers were found through PubMed.</p>
  <p>Claude, an AI tool made by Anthropic, wrote the code, the drawings and the words on this page.</p>
  <div class="actions"><button class="btn" id="again">${you ? 'Fish again' : 'Fish it yourself'}</button><button class="text" id="home">Back to the start</button></div></div></section>`;
  return { html: h, read, verdict: v, hits, t, guesses, list, learner };
}


// Everything that needs the page to exist: the lily pads, the chart's tooltip and the picture.
export function dress(page, game, out) {
  const $ = (id) => page.querySelector(`#${id}`), mine = $('mine');
  if (mine) { const paint = () => mine.isConnected && drawPads(mine, out.learner.pairs(), { flower: game.truth && [game.truth.aCatch, game.truth.aMiss] }); paint(); new ResizeObserver(paint).observe(mine); }
  $('save').addEventListener('click', async () => {
    const c = document.createElement('canvas'); await picture(c, game, out);
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'two-ponds.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  });
  const svg = $('timeline'); if (!svg) return;
  const tip = page.querySelector('.tip'), cross = $('cross'), { l, r, w } = svg.dataset, n = game.casts.length;
  const leave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  const move = (e) => {
    const b = svg.getBoundingClientRect(), k = b.width / w, i = Math.floor(((e.clientX - b.left) / k - l) / ((r - l) / n));
    if (i < 0 || i >= n) return leave();
    const c = game.casts[i], t = out.t[i], x = +l + ((i + 0.5) * (r - l)) / n, p = out.guesses[i];
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>Cast ${i + 1}</b><br>${c.pond ? 'Right' : 'Left'} pond, ${c.outcome ? 'a fish' : 'nothing'}<br>Expected ${pct(t.before[c.pond])}, surprise ${t.surprise.toFixed(2).replace('-', '−')}${i ? `<br>AI’s guess: ${side(p >= 0.5 ? 0 : 1)}, ${pct(Math.max(p, 1 - p))} sure` : ''}`;
    tip.hidden = false; const tw = tip.offsetWidth, px = x * k; tip.style.left = `${px + 14 + tw > b.width ? Math.max(0, px - tw - 14) : px + 14}px`;
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
}

// A 1080 by 1350 picture of the game, made on the device.
export async function picture(canvas, game, out) {
  await document.fonts?.load('800 100px Figtree').catch(() => {});
  canvas.width = 1080; canvas.height = 1350; const c = canvas.getContext('2d'), font = (w, s) => { c.font = `${w} ${s}px Figtree, "Avenir Next", system-ui, sans-serif`; };
  c.fillStyle = '#ffc4d3'; c.fillRect(0, 0, 1080, 1350); c.fillStyle = '#0e3b2e'; c.textAlign = 'left'; c.letterSpacing = '-5px'; font(800, 108); c.fillText('Two Ponds', 70, 150);
  c.save(); c.translate(540, 660); c.scale(1.5, 1.5); c.lineCap = 'round'; c.lineWidth = 7;
  for (const s of out.list) { c.strokeStyle = s.fish ? '#e0440e' : '#0e3b2e'; c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke(); if (s.right) { c.fillStyle = '#1f4fd8'; c.beginPath(); c.arc(...s.dot, 3.4, 0, 7); c.fill(); } }
  c.fillStyle = '#0e3b2e'; c.textAlign = 'center'; font(800, 118); c.fillText(out.hits.model, -3, 26); c.letterSpacing = '0px'; font(700, 21); c.fillText(`of ${out.hits.scored} guessed`, 0, 58); c.restore();
  for (const [x, y, a, k] of [[905, 1010, -2.2, 0], [170, 980, -0.9, 2]]) { const f = new Koi(x, y, a, 190, k); for (let i = 0; i < 46; i++) f.swim(0.03, Math.cos(a + i * 0.02), Math.sin(a + i * 0.02)); f.shadow(c, 10, 18, 'rgb(14 59 46 / .15)'); f.draw(c); }
  c.fillStyle = '#0e3b2e'; c.textAlign = 'left'; font(700, 44); c.letterSpacing = '-1px'; c.fillText(game.truth ? 'A small AI guessed where a simulated' : 'A small AI guessed where I would fish', 70, 1205); c.fillText(game.truth ? 'player would fish next.' : 'next, from how I learn.', 70, 1258); font(500, 28); c.letterSpacing = '0px'; c.fillText('ucanmailabeersharma-sketch.github.io/two-ponds', 70, 1308);
}
