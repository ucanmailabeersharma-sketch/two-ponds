// Two Ponds: the learning model. No page code in here, so it can be tested alone.
//
// The player model (Q-learning, a reinforcement learning algorithm):
//   surprise   d = outcome - Q[pond]            outcome is 1 (fish) or 0 (nothing)
//   update     Q[pond] += aCatch * d  after a fish,  aMiss * d  after nothing
//   choice     P(left) = 1 / (1 + exp(-(b * (Q.left - Q.right) + k * last)))
//              last is +1 if the last cast was left, -1 if right, 0 on cast one
//
// The four numbers aCatch, aMiss, b and k are unknown for a real player. Learner
// keeps a weight on every combination in a grid and updates the weights with
// Bayes' rule after each cast, so it always has a best guess and a range.

export const LEFT = 0;
export const RIGHT = 1;
export const CASTS = 100;
export const GOOD = 0.75;
export const POOR = 0.25;
export const START_VALUE = 0.5;
export const MAX_B = 12;
export const MAX_K = 2;
const K_SD = 0.8;
const B_SCALE = 2;

const cells = (n, lo, hi) => Array.from({ length: n }, (_, i) => lo + ((i + 0.5) * (hi - lo)) / n);
export const ALPHAS = cells(16, 0, 1);
export const BETAS = cells(16, 0, MAX_B);
export const KAPPAS = cells(10, -MAX_K, MAX_K);

// Before any casts: learning rates are equally likely anywhere from 0 to 1,
// b follows a gamma curve (shape 2) and k a bell curve around 0.
const bPrior = (b) => b * Math.exp(-b / B_SCALE);
const kPrior = (k) => Math.exp(-(k * k) / (2 * K_SD * K_SD));

export const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Which pond is better on each cast, and what each pond would give. Both ponds'
// outcomes are fixed before the first cast, so nothing reacts to the player.
export function makeSchedule(seed, { casts = CASTS, minRun = 20, maxRun = 30 } = {}) {
  const r = rng(seed);
  let better = r() < 0.5 ? LEFT : RIGHT;
  let left = minRun + Math.floor(r() * (maxRun - minRun + 1));
  const out = [];
  for (let t = 0; t < casts; t++) {
    if (left === 0) {
      better = 1 - better;
      left = minRun + Math.floor(r() * (maxRun - minRun + 1));
    }
    left--;
    out.push({
      better,
      fish: [r() < (better === LEFT ? GOOD : POOR) ? 1 : 0, r() < (better === RIGHT ? GOOD : POOR) ? 1 : 0],
    });
  }
  return out;
}

// One step of the value update. Returns the surprise.
export function step(q, pond, outcome, aCatch, aMiss) {
  const d = outcome - q[pond];
  q[pond] += (outcome ? aCatch : aMiss) * d;
  return d;
}

export function chanceLeft(q, last, b, k) {
  return sigmoid(b * (q[LEFT] - q[RIGHT]) + k * last);
}

// A simulated player with known numbers.
export function playSimulated(params, schedule, random) {
  const q = [START_VALUE, START_VALUE];
  let last = 0;
  return schedule.map(({ fish }) => {
    const pond = random() < chanceLeft(q, last, params.b, params.k) ? LEFT : RIGHT;
    const outcome = fish[pond];
    step(q, pond, outcome, params.aCatch, params.aMiss);
    last = pond === LEFT ? 1 : -1;
    return { pond, outcome };
  });
}

// Draw a player from the same starting beliefs the Learner has.
export function drawPlayer(random) {
  const pick = (hi, lo, f, max) => {
    for (;;) {
      const x = lo + random() * (hi - lo);
      if (random() * max < f(x)) return x;
    }
  };
  return {
    aCatch: random(),
    aMiss: random(),
    b: pick(MAX_B, 0, bPrior, bPrior(B_SCALE) * 1.0001),
    k: pick(MAX_K, -MAX_K, kPrior, 1),
  };
}

// The rival explanation: no learning at all. It averages two stories, each with
// an unknown strength that starts out equally likely anywhere from 0 to 1:
//   staying   the player repeats the last pond with some fixed chance
//   side      the player picks the left pond with some fixed chance
// For a yes/no count, that average works out to yes! no! / (yes + no + 1)!
const logFact = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; };
const logRun = (yes, no) => logFact(yes) + logFact(no) - logFact(yes + no + 1);
export class Habit {
  constructor() { this.stay = 0; this.move = 0; this.left = 0; this.right = 0; this.lastPond = null; }
  observe(pond) {
    if (this.lastPond !== null) pond === this.lastPond ? this.stay++ : this.move++;
    pond === LEFT ? this.left++ : this.right++;
    this.lastPond = pond;
  }
  logEvidence() {
    const first = this.lastPond === null ? 0 : Math.log(0.5);
    const a = first + logRun(this.stay, this.move), b = logRun(this.left, this.right), top = Math.max(a, b);
    return top + Math.log((Math.exp(a - top) + Math.exp(b - top)) / 2);
  }
}

export class Learner {
  constructor({ kappas = KAPPAS } = {}) {
    this.kappas = kappas;
    const nA = ALPHAS.length, nB = BETAS.length, nK = kappas.length;
    this.nPair = nA * nA;
    this.nRest = nB * nK;
    this.qL = new Float64Array(this.nPair).fill(START_VALUE);
    this.qR = new Float64Array(this.nPair).fill(START_VALUE);
    this.w = new Float64Array(this.nPair * this.nRest);
    this.p = new Float64Array(this.w.length);
    let sum = 0;
    for (let i = 0; i < this.w.length; i++) {
      const rest = i % this.nRest;
      sum += this.w[i] = bPrior(BETAS[Math.floor(rest / nK)]) * kPrior(kappas[rest % nK]);
    }
    for (let i = 0; i < this.w.length; i++) this.w[i] /= sum;
    this.habit = new Habit();
    this.last = 0;
    this.casts = 0;
    this.logEvidence = 0;
    this.ready = false;
  }

  // Chance that the next cast is left, using only the casts already seen.
  predict() {
    const nK = this.kappas.length;
    let total = 0, i = 0;
    for (let a = 0; a < this.nPair; a++) {
      const gap = this.qL[a] - this.qR[a];
      for (let b = 0; b < BETAS.length; b++) {
        const x = BETAS[b] * gap;
        for (let k = 0; k < nK; k++, i++) {
          const p = 1 / (1 + Math.exp(-(x + this.kappas[k] * this.last)));
          this.p[i] = p;
          total += this.w[i] * p;
        }
      }
    }
    this.ready = true;
    this.pLeft = total;
    return total;
  }

  observe(pond, outcome) {
    if (!this.ready) this.predict();
    const seen = pond === LEFT ? this.pLeft : 1 - this.pLeft;
    for (let i = 0; i < this.w.length; i++) this.w[i] *= (pond === LEFT ? this.p[i] : 1 - this.p[i]) / seen;
    this.logEvidence += Math.log(seen);

    this.habit.observe(pond);

    const nA = ALPHAS.length;
    const q = pond === LEFT ? this.qL : this.qR;
    for (let a = 0; a < this.nPair; a++) {
      q[a] += (outcome ? ALPHAS[Math.floor(a / nA)] : ALPHAS[a % nA]) * (outcome - q[a]);
    }
    this.last = pond === LEFT ? 1 : -1;
    this.casts++;
    this.ready = false;
  }

  // How likely each pair of learning rates is, 16 catch rates by 16 miss rates.
  pairs() {
    const out = new Float64Array(this.nPair);
    for (let i = 0; i < this.w.length; i++) out[Math.floor(i / this.nRest)] += this.w[i];
    return out;
  }

  // Best guesses, 80% ranges, and how sure the catch/miss comparison is.
  read() {
    const nA = ALPHAS.length, nB = BETAS.length, nK = this.kappas.length;
    const m = [new Float64Array(nA), new Float64Array(nA), new Float64Array(nB), new Float64Array(nK)];
    let more = 0, i = 0;
    for (let a = 0; a < this.nPair; a++) {
      const c = Math.floor(a / nA), s = a % nA;
      for (let b = 0; b < nB; b++) for (let k = 0; k < nK; k++, i++) {
        const w = this.w[i];
        m[0][c] += w; m[1][s] += w; m[2][b] += w; m[3][k] += w;
        more += c > s ? w : c === s ? w / 2 : 0;
      }
    }
    return {
      aCatch: summary(ALPHAS, m[0], 0, 1),
      aMiss: summary(ALPHAS, m[1], 0, 1),
      b: summary(BETAS, m[2], 0, MAX_B),
      k: summary(this.kappas, m[3], -MAX_K, MAX_K),
      moreFromCatches: more,
      learningOdds: Math.exp(this.logEvidence - this.habit.logEvidence()),
      casts: this.casts,
    };
  }
}

// Mean and central 80% range of weights spread evenly across each grid cell.
export function summary(values, weights, lo, hi, level = 0.8) {
  const width = (hi - lo) / values.length;
  const at = (target) => {
    let c = 0;
    for (let i = 0; i < weights.length; i++) {
      if (c + weights[i] >= target) return lo + (i + (target - c) / weights[i]) * width;
      c += weights[i];
    }
    return hi;
  };
  return {
    mean: values.reduce((s, v, i) => s + v * weights[i], 0),
    low: at((1 - level) / 2),
    high: at(1 - (1 - level) / 2),
  };
}

export const ODDS_NEEDED = 10; // learning must explain the casts 10 times better than habit
export const SURE = 0.9;

// What the page is allowed to say about a player.
export function verdict(read) {
  if (!(read.learningOdds >= ODDS_NEEDED)) return { learning: false, lean: null };
  const lean = read.moreFromCatches >= SURE ? 'catches' : read.moreFromCatches <= 1 - SURE ? 'misses' : 'same';
  return { learning: true, lean };
}

// The value of each pond and the surprise on every cast, for given numbers.
export function trace(casts, aCatch, aMiss) {
  const q = [START_VALUE, START_VALUE];
  return casts.map(({ pond, outcome }) => {
    const before = [...q];
    const surprise = step(q, pond, outcome, aCatch, aMiss);
    return { before, after: [...q], surprise };
  });
}

// Simple rivals for guessing the next cast. Cast one is a coin flip for all.
export const guessRepeat = (casts) => (casts.length ? casts.at(-1).pond : null);
export const guessWinStay = (casts) => {
  if (!casts.length) return null;
  const { pond, outcome } = casts.at(-1);
  return outcome ? pond : 1 - pond;
};

// Run a whole game through a fresh Learner, scoring every guess before the cast.
export function replay(casts, options) {
  const learner = new Learner(options);
  const hits = { model: 0, repeat: 0, winStay: 0, scored: Math.max(0, casts.length - 1) };
  const guesses = casts.map((cast, t) => {
    const pLeft = learner.predict();
    if (t > 0) {
      const past = casts.slice(t - 1, t);
      if ((pLeft >= 0.5 ? LEFT : RIGHT) === cast.pond) hits.model++;
      if (guessRepeat(past) === cast.pond) hits.repeat++;
      if (guessWinStay(past) === cast.pond) hits.winStay++;
    }
    learner.observe(cast.pond, cast.outcome);
    return pLeft;
  });
  return { learner, read: learner.read(), hits, guesses };
}
