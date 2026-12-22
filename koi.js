// Koi, lily pads and lotus flowers, drawn in code. A koi is a chain of points:
// the head swims, each point follows the one before it, and the body is a skin
// stretched over the chain. That is why it bends like a fish.
const TAU = Math.PI * 2, N = 13;
const WIDTH = [0.05, 0.092, 0.118, 0.132, 0.136, 0.131, 0.12, 0.104, 0.085, 0.065, 0.048, 0.036, 0.029];
// Each mark is [how far down the body, how far to one side, length, width].
export const COATS = [
  { base: '#fffaf4', patch: '#ee3f16', fin: '255 240 232', marks: [[0.4, 0.1, 0.085, 0.075], [3.4, 0.25, 0.12, 0.115], [4.6, -0.55, 0.085, 0.07], [7.3, 0.35, 0.085, 0.08], [10, 0, 0.06, 0.05]] },
  { base: '#ff6d24', patch: '#ffa562', fin: '255 176 120', marks: [[2.4, 0.95, 0.12, 0.05], [2.4, -0.95, 0.12, 0.05], [5.6, 1, 0.13, 0.045], [5.6, -1, 0.13, 0.045]] },
  { base: '#fffaf4', patch: '#14395a', fin: '226 238 248', marks: [[1.6, -0.5, 0.075, 0.07], [4, 0.45, 0.12, 0.1], [6.4, -0.55, 0.09, 0.07], [8.4, 0.3, 0.07, 0.07]] },
];
export const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Koi {
  constructor(x, y, angle, size, coat) {
    Object.assign(this, { size, coat: COATS[coat], a: angle, phase: x * 0.37 + y, roam: Math.random() * 9, speed: 1 });
    this.pts = Array.from({ length: N }, (_, i) => [x - Math.cos(angle) * i * this.gap, y - Math.sin(angle) * i * this.gap]);
  }
  get gap() { return this.size / (N + 3); }
  get x() { return this.pts[0][0]; }
  get y() { return this.pts[0][1]; }

  // Swim forward, steering toward the direction (dx, dy).
  swim(dt, dx, dy, pace = 1) {
    this.speed += (pace - this.speed) * Math.min(1, dt * 2);
    this.phase += dt * (3.2 + this.speed * 3.4);
    this.a += Math.max(-1, Math.min(1, turn(this.a, Math.atan2(dy, dx)))) * dt * 1.9 * (0.6 + this.speed * 0.5);
    const a = this.a + Math.sin(this.phase) * 0.3, v = this.size * 0.42 * this.speed * dt;
    this.pull(this.x + Math.cos(a) * v, this.y + Math.sin(a) * v);
  }
  // Move the head to a point. The rest of the body follows.
  pull(x, y) {
    const p = this.pts; p[0] = [x, y];
    let before = null;
    for (let i = 1; i < N; i++) {
      let a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
      if (before !== null) a = before + Math.max(-0.34, Math.min(0.34, turn(before, a)));
      p[i] = [p[i - 1][0] + Math.cos(a) * this.gap, p[i - 1][1] + Math.sin(a) * this.gap];
      before = a;
    }
  }
  // Keep the shape when the whole picture is resized or moved.
  shift(fx, fy, k) { this.pts = this.pts.map(([x, y]) => [fx(x), fy(y)]); this.size *= k; }

  skin(ctx) {
    const s = this.size, p = this.pts, left = [], right = [];
    for (let i = 0; i < N; i++) {
      const [ax, ay] = p[Math.max(0, i - 1)], [bx, by] = p[Math.min(N - 1, i + 1)], a = Math.atan2(ay - by, ax - bx), w = WIDTH[i] * s;
      left.push([p[i][0] + Math.sin(a) * w, p[i][1] - Math.cos(a) * w]); right.push([p[i][0] - Math.sin(a) * w, p[i][1] + Math.cos(a) * w]);
    }
    const a = Math.atan2(p[0][1] - p[1][1], p[0][0] - p[1][0]), nose = [p[0][0] + Math.cos(a) * s * 0.075, p[0][1] + Math.sin(a) * s * 0.075];
    const ring = [nose, ...left, ...right.reverse()];
    ctx.beginPath();
    ring.forEach(([x, y], i) => { const [u, v] = ring[(i + 1) % ring.length], m = [(x + u) / 2, (y + v) / 2]; i ? ctx.quadraticCurveTo(x, y, ...m) : ctx.moveTo(...m); });
    const [u, v] = ring[1]; ctx.quadraticCurveTo(...nose, (nose[0] + u) / 2, (nose[1] + v) / 2); ctx.closePath();
  }
  angleAt(i) { const p = this.pts; return Math.atan2(p[i - 1][1] - p[i][1], p[i - 1][0] - p[i][0]); }
  // Fins are fans with fine rays. rays is null when only the outline is wanted.
  fins(ctx, rays) {
    const s = this.size, beat = Math.sin(this.phase * 0.8);
    const fan = (x, y, a, len, spread, n) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-len * 0.06, 0);
      ctx.quadraticCurveTo(len * 0.35, -len * spread * 0.95, len * 0.9, -len * spread); ctx.quadraticCurveTo(len * 1.12, -len * spread * 0.15, len * 0.78, len * spread * 0.62); ctx.quadraticCurveTo(len * 0.35, len * spread * 0.6, -len * 0.06, 0); ctx.fill();
      if (rays) { ctx.beginPath(); for (let i = 0; i < n; i++) { const v = -spread * 0.88 + (i / (n - 1)) * spread * 1.4, r = len * (0.93 - Math.abs(v + 0.1) * 0.1); ctx.moveTo(len * 0.12, len * v * 0.12); ctx.quadraticCurveTo(r * 0.55, r * v * 0.62, r * Math.cos(v * 0.5), r * v); } ctx.stroke(); }
      ctx.restore();
    };
    if (rays) { ctx.strokeStyle = rays; ctx.lineWidth = Math.max(0.5, s * 0.006); ctx.lineCap = 'round'; }
    for (const [i, len, spread, open] of [[3, 0.23, 0.52, 0.8], [8, 0.12, 0.5, 0.6]]) for (const side of [-1, 1]) {
      const a = this.angleAt(i), w = WIDTH[i] * s * 0.82;
      ctx.save(); ctx.translate(this.pts[i][0] - Math.sin(a) * w * side, this.pts[i][1] + Math.cos(a) * w * side); ctx.rotate(a); ctx.scale(1, side); fan(0, 0, Math.PI - open - beat * 0.14 * side, len * s, spread, 6); ctx.restore();
    }
    const [x, y] = this.pts[N - 1], a = this.angleAt(N - 1) + Math.PI, sway = Math.sin(this.phase - 2.4) * 0.34;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + sway); ctx.beginPath(); const z = (u, v) => [u * s, v * s];
    ctx.moveTo(...z(-0.05, -0.028)); ctx.bezierCurveTo(...z(0.06, -0.05), ...z(0.17, -0.15), ...z(0.34, -0.16)); ctx.bezierCurveTo(...z(0.29, -0.09), ...z(0.2, -0.03), ...z(0.19, 0)); ctx.bezierCurveTo(...z(0.2, 0.03), ...z(0.29, 0.09), ...z(0.34, 0.16)); ctx.bezierCurveTo(...z(0.17, 0.15), ...z(0.06, 0.05), ...z(-0.05, 0.028)); ctx.fill();
    if (rays) { ctx.beginPath(); for (const v of [-0.13, -0.095, -0.06, -0.025, 0.025, 0.06, 0.095, 0.13]) { ctx.moveTo(...z(0.02, v * 0.14)); ctx.quadraticCurveTo(...z(0.13, v * 0.55), ...z(0.17 + Math.abs(v) * 1.02, v)); } ctx.stroke(); }
    ctx.restore();
  }
  shadow(ctx, dx, dy, color) { ctx.save(); ctx.translate(dx, dy); ctx.fillStyle = color; this.fins(ctx); this.skin(ctx); ctx.fill(); ctx.restore(); }
  draw(ctx) {
    const s = this.size, c = this.coat;
    ctx.fillStyle = `rgb(${c.fin} / .8)`; this.fins(ctx, 'rgb(255 255 255 / .55)');
    ctx.save(); this.skin(ctx); ctx.fillStyle = c.base; ctx.fill(); ctx.clip();
    ctx.fillStyle = c.patch;
    for (const [at, off, long, wide] of c.marks) {
      const i = Math.max(1, Math.min(N - 1, Math.round(at))), a = this.angleAt(i), w = WIDTH[i] * s * off, [x, y] = this.pts[i];
      ctx.beginPath(); ctx.ellipse(x - Math.sin(a) * w, y + Math.cos(a) * w, long * s, wide * s, a + off * 0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // The fin along the back leans with each swing of the tail.
    const lean = Math.sin(this.phase - 1.1) * 0.05 * s, back = [3, 4, 5, 6, 7, 8].map((i) => this.pts[i]), n = this.angleAt(6);
    ctx.fillStyle = `rgb(${c.fin} / .9)`; ctx.beginPath(); ctx.moveTo(...back[0]); for (const q of back.slice(1)) ctx.lineTo(...q);
    ctx.quadraticCurveTo(back[3][0] - Math.sin(n) * (lean + s * 0.03 * Math.sign(lean)), back[3][1] + Math.cos(n) * (lean + s * 0.03 * Math.sign(lean)), ...back[0]); ctx.fill();
    ctx.lineCap = 'round';
    const a = this.angleAt(1), [x, y] = this.pts[0];
    ctx.fillStyle = '#0c1c22';
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(x - Math.sin(a) * s * 0.058 * side, y + Math.cos(a) * s * 0.058 * side, s * 0.0165, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = c.base; ctx.lineWidth = s * 0.009;
    for (const side of [-1, 1]) { ctx.beginPath(); const bx = x + Math.cos(a) * s * 0.06 - Math.sin(a) * s * 0.03 * side, by = y + Math.sin(a) * s * 0.06 + Math.cos(a) * s * 0.03 * side; ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a + side * 0.9) * s * 0.05, by + Math.sin(a + side * 0.9) * s * 0.05, bx + Math.cos(a + side * 1.7) * s * 0.075, by + Math.sin(a + side * 1.7) * s * 0.075); ctx.stroke(); }
  }
}

export function pad(ctx, x, y, r, a, tone = 0) {
  if (r < 0.4) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(r * 0.12, 0); ctx.arc(0, 0, r, 0.2, TAU - 0.2); ctx.closePath();
  ctx.fillStyle = tone ? '#3f9a5b' : '#58b368'; ctx.fill();
  if (r > 6) {
    ctx.strokeStyle = tone ? 'rgb(190 235 170 / .42)' : 'rgb(222 250 190 / .5)'; ctx.lineWidth = Math.max(0.7, r * 0.035); ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 9; i++) { const v = 0.62 + i * (TAU - 1.24) / 8; ctx.moveTo(Math.cos(v) * r * 0.16, Math.sin(v) * r * 0.16); ctx.lineTo(Math.cos(v) * r * 0.84, Math.sin(v) * r * 0.84); }
    ctx.stroke();
  }
  ctx.restore();
}

export function lotus(ctx, x, y, r, a = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const petal = (len, wide, fill) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.35, -wide, len * 0.8, -wide * 0.8, len, 0); ctx.bezierCurveTo(len * 0.8, wide * 0.8, len * 0.35, wide, 0, 0); ctx.fillStyle = fill; ctx.fill(); };
  for (const [n, len, wide, fill, off] of [[9, 1, 0.34, '#ff7fa6', 0], [8, 0.78, 0.29, '#ffb0c8', 0.35], [6, 0.52, 0.22, '#ffe1ea', 0.1]])
    for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(off + (i * TAU) / n); petal(r * len, r * wide, fill); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, TAU); ctx.fillStyle = '#ffc53d'; ctx.fill(); ctx.restore();
}
