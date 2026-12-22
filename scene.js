// The stage: the words "Two Ponds", whose two o's are real ponds. Pressing start
// slides the other letters away and grows the same two ponds into the game.
// Both ponds always hold the same fish, so the picture never hints at the better one.
import { Koi, pad, lotus } from './koi.js';

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - ((-2 * t + 2) ** 4) / 2);
const OUTER = 134, RING = 27;
// Letter shapes, drawn as strokes. The baseline is y = 0.
const LETTERS = [
  [0, 'M0-277H200M100-277V0', -1, -1], [0, 'M173-200V-90a67 67 0 0 0 134 0V-200M307-90a67 67 0 0 0 134 0V-200', 0.2, -1.4],
  [1, 'M23 0V-277H95a83.5 83.5 0 0 1 0 167H23', -1.3, 0.5], [1, 'M511 0V-200M511-110a67 67 0 0 1 134 0V0', 0.3, 1.5],
  [1, 'M867-300V0M867-100a77 77 0 1 1-154 0a77 77 0 1 1 154 0', 1, 1.2], [1, 'M1037-150C1025-172 1001-177 975-177C942-177 923-162 923-139C923-112 949-106 977-101C1009-95 1033-86 1033-60C1033-36 1009-23 975-23C945-23 923-32 911-54', 1.6, 0.6],
];
const O = [[0, 612, -100], [1, 344, -100]];

export function hero(w, h) {
  const m = clamp(w * 0.045, 20, 72), top = 76;
  if (w < 900) {
    const a = Math.min((w - 2 * m) / 746, h * 0.3 / 330), b = Math.min((w - 2 * m) / 1060, h * 0.26 / 345), tall = 336 * a + 345 * b + 26 + (w < 560 ? 236 : 170), y = top + 300 * a + Math.max(0, (h - top - tall - 20) * 0.45);
    return { m, lines: [[m, y, a], [m, y + 36 * a + 312 * b, b]], copy: [m, y + 36 * a + 345 * b + 26, w - 2 * m] };
  }
  // Tall windows: the words fill the width and the text goes underneath.
  const full = (w - 2 * m) / 1060;
  if (top + 675 * full + 180 < h) { const y = top + 300 * full + (h - top - 675 * full - 180) * 0.4; return { m, row: true, lines: [[m, y, full], [m, y + 345 * full, full]], copy: [m, y + 375 * full + 44, w - 2 * m] }; }
  const s = Math.min(full, (h - top - 56) / 675, (w - 2 * m - 420) / 746), y = top + (h - top - 40 - 675 * s) / 2 + 300 * s;
  return { m, lines: [[m, y, s], [w - m - 1060 * s, y + 345 * s, s]], copy: [m + 746 * s + 56, y - 300 * s, w - m - (m + 746 * s + 56)] };
}
export function ponds(w, h) {
  const top = w < 700 ? 118 : 104, low = h - (w < 700 ? 178 : 150), cy = (top + low) / 2, gap = clamp(w * 0.03, 24, 48), side = clamp(w * 0.04, 14, 60);
  const rx = Math.min((w - 2 * side - gap) / 4, 330), ry = rx > 190 ? Math.min(rx, (low - top) / 2) : Math.min((low - top) / 2, rx * 2.4), dx = rx + gap / 2;
  return [[w / 2 - dx, cy, rx, ry], [w / 2 + dx, cy, rx, ry]];
}

const FRAG = `precision highp float;
uniform vec2 res;uniform float time,unit;uniform vec4 pond[2];uniform vec4 ring[8];uniform vec2 mouse;
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float cap(vec2 p,vec4 o){float r=min(o.z,o.w);vec2 q=abs(p-o.xy)-(o.zw-r);return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float web(vec2 p,float t){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);o=.5+.42*sin(t+6.283*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return b-a;}
void main(){vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/unit;
 float d0=cap(p,pond[0]),d1=cap(p,pond[1]);vec4 o=d0<d1?pond[0]:pond[1];float d=min(d0,d1);
 if(d>3.){gl_FragColor=vec4(0.);return;}
 float R=min(o.z,o.w);vec2 n=vec2(0.);float crest=0.;
 for(int i=0;i<8;i++){float t=time-ring[i].z;if(ring[i].w>0.&&t>0.&&t<3.){vec2 v=p-ring[i].xy;float l=length(v)+.01,f=t*170.;
  float e=exp(-pow((l-f)/(14.+f*.16),2.))*exp(-t*1.5)*ring[i].w;float w=sin((l-f)*.2)*e;n+=v/l*w*12.;crest+=max(w,0.)*1.5;}}
 float md=length(p-mouse);crest+=.22*max(sin(md*.16-time*7.),0.)*exp(-md*.03);
 vec2 q=(p+n)/(R*.2+30.);q+=.16*vec2(sin(q.y*2.1+time*.6),cos(q.x*2.3-time*.5))+.07*vec2(sin(q.y*5.3-time*.9),cos(q.x*4.7+time*.8));
 float c1=pow(1.-smoothstep(.0,.34,web(q,time*.6)),3.2),c2=pow(1.-smoothstep(.0,.55,web(q*.55+7.,time*.4)),2.);
 c1*=.35+.9*c2;
 vec2 u=(p-o.xy)/o.zw;float light=clamp(.52-.36*u.y-.22*u.x,0.,1.);
 vec3 col=mix(vec3(.035,.235,.70),vec3(.13,.52,.93),light);
 col=mix(col,vec3(.22,.66,.96),c2*.42);col=mix(col,vec3(.70,.94,1.),clamp(c1*(.28+.5*light),0.,.8));
 col=mix(col,vec3(.93,.99,1.),clamp(crest,0.,.9));
 float lip=cap(p-vec2(R*.045,R*.085)-2.,o);col=mix(col,vec3(.02,.13,.40),.55*smoothstep(-R*.05,R*.02,lip));
 float a=1.-smoothstep(1.,3.,d);gl_FragColor=vec4(col*a,a);}`;

export function water(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['res', 'time', 'unit', 'pond', 'ring', 'mouse'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  let lost = false; canvas.addEventListener('webglcontextlost', () => { lost = true; });
  return {
    get ok() { return !lost; },
    size(w, h) { const k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.2e6 / (w * h || 1))); canvas.width = w * k; canvas.height = h * k; gl.viewport(0, 0, canvas.width, canvas.height); this.unit = k; },
    draw(time, now, rings, mouse) {
      gl.uniform2f(at.res, canvas.width, canvas.height); gl.uniform1f(at.unit, this.unit); gl.uniform1f(at.time, time);
      gl.uniform4fv(at.pond, now.flat()); gl.uniform4fv(at.ring, rings); gl.uniform2f(at.mouse, ...mouse); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export function startScene(stage, still) {
  const $ = (s) => stage.querySelector(s), life = $('#life'), ctx = life.getContext('2d'), svg = $('#letters'), wet = water($('#water'));
  const shade = document.createElement('canvas'), dark = shade.getContext('2d'); // Shadows are drawn solid here, then faded once, so fins don't overlap.
  const NS = 'http://www.w3.org/2000/svg', el = (n, parent) => parent.appendChild(document.createElementNS(NS, n));
  const letters = LETTERS.map(([line, d, ox, oy]) => { const e = el('path', svg); e.setAttribute('d', d); return { e, line, ox, oy, y: 0, v: 0, r: 0, w: 0 }; });
  const banks = O.map(() => el('rect', svg));
  let w = 0, h = 0, home, game, now, go = 0, goal = 0, goT = 0, jump = null, jumper = null, next = 2.2, awake = true, queued = false, last = 0, mouse = [-999, -999];
  const rings = new Float32Array(32); let slot = 0, fish = [], drops = [], leaps = [], bobs = [];
  const t0 = performance.now(), clock = () => 30 + (performance.now() - t0) / 1000;
  const spot = (i, l) => { const [line, x, y] = O[i], [ox, oy, s] = l.lines[line]; return [ox + x * s, oy + y * s, (OUTER - RING) * s, (OUTER - RING) * s]; };
  const length = (p) => Math.min(p[2], p[3]) * 0.62 + 26;

  function blend() { const t = ease(go); now = [0, 1].map((i) => home[i].map((v, k) => mix(v, game[i][k], t))); }
  function layout() {
    const old = now && now.map((p) => [...p]); w = stage.clientWidth; h = stage.clientHeight;
    const l = hero(w, h); home = [0, 1].map((i) => spot(i, l)); game = ponds(w, h); stage.lines = l.lines; blend();
    const k = Math.min(devicePixelRatio || 1, 2); life.width = w * k; life.height = h * k; ctx.setTransform(k, 0, 0, k, 0, 0);
    shade.width = w; shade.height = h; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); wet?.size(w, h);
    $('#copy').classList.toggle('row', !!l.row); const c = $('#copy').style; [c.left, c.top, c.width] = l.copy.map((v) => `${v}px`);
    game.forEach(([x, y, rx, ry], i) => Object.assign($(`#pond-${i}`).style, { left: `${x - rx}px`, top: `${y - ry}px`, width: `${2 * rx}px`, height: `${2 * ry}px` }));
    old ? carry(old) : stock(); paint(still ? 30 : clock()); draw(); // Paint now, so the title never waits for a frame.
  }
  // Move the fish along with their pond when it grows, shrinks or slides.
  function carry(old) {
    for (const f of [...fish, ...(jumper && !jump ? [jumper] : [])]) {
      const a = old[f.pond], b = now[f.pond], k = length(b) / length(a);
      f.koi.shift((x) => b[0] + (x - a[0]) * (b[2] / a[2]), (y) => b[1] + (y - a[1]) * (b[3] / a[3]), k);
    }
  }
  function stock() {
    fish = [];
    for (const i of [0, 1]) for (let k = 0; k < 3; k++) { const [x, y, rx, ry] = now[i], a = k * 2.1 + i * 1.3; fish.push({ pond: i, koi: new Koi(x + Math.cos(a) * rx * 0.42, y + Math.sin(a) * ry * 0.42, a + 1.6, length(now[i]) * (1 - k * 0.09), k) }); }
    const [x, y] = now[0]; jumper = { pond: 0, koi: new Koi(x, y, 0.6, length(now[0]) * 1.08, 1) };
  }
  function steer(f, dt, t) {
    const k = f.koi, [px, py, rx, ry] = now[f.pond], r = Math.min(rx, ry), ax = px + clamp(k.x - px, r - rx, rx - r), ay = py + clamp(k.y - py, r - ry, ry - r);
    const ox = k.x - ax, oy = k.y - ay, far = Math.hypot(ox, oy) / r, wander = Math.sin(t * 0.5 + k.roam * 5) * 0.8 + Math.sin(t * 0.21 + k.roam) * 0.6;
    let dx = Math.cos(k.a) - Math.sin(k.a) * wander * 0.5, dy = Math.sin(k.a) + Math.cos(k.a) * wander * 0.5, pace = 0.75 + 0.35 * Math.sin(t * 0.3 + k.roam * 3);
    const inward = Math.max(0, far - 0.42) * 4.6; dx -= (ox / (far * r + 1)) * inward; dy -= (oy / (far * r + 1)) * inward;
    if (goal === 0 && Math.hypot(mouse[0] - px, mouse[1] - py) < r) { const mx = mouse[0] - k.x, my = mouse[1] - k.y, m = Math.hypot(mx, my) + 1; if (m > k.size * 0.3) { dx += (mx / m) * 1.7; dy += (my / m) * 1.7; pace = 1.5; } }
    for (const o of fish) if (o !== f && o.pond === f.pond) { const sx = k.x - o.koi.x, sy = k.y - o.koi.y, m = Math.hypot(sx, sy) + 1; if (m < k.size * 0.6) { dx += (sx / m) * 0.7; dy += (sy / m) * 0.7; } }
    k.swim(dt, dx, dy, pace);
  }
  const ripple = (x, y, power) => { rings.set([x, y, clock(), power], slot * 4); slot = (slot + 1) % 8; };
  function splash(x, y, n, power) { ripple(x, y, power); if (!still) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (120 + Math.random() * 230) * Math.sqrt(power); drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.6 + Math.random() * 4.4, floor: y + Math.random() * 14 }); } }
  // A landing fish makes the letters hop, the nearest ones most.
  function knock(x, y, power) { for (const l of letters) { const b = l.e.getBBox(), [ox, oy, s] = stage.lines[l.line], d = Math.hypot(ox + (b.x + b.width / 2) * s - x, oy + (b.y + b.height / 2) * s - y) / s; const f = Math.exp(-d / 330) * power; l.v -= 520 * f; l.w += (Math.random() - 0.5) * 160 * f; } }
  function leap(koi, from, to, high, time, done, grow = 0.35) { leaps.push({ koi, from, to, high, time, done, grow, t: 0, size: koi.size }); }

  function update(dt, t) {
    if (go !== goal) { const old = now.map((p) => [...p]); goT = Math.min(1, goT + dt / 1.05); go = goal ? goT : 1 - goT; if (goT >= 1) go = goal; blend(); carry(old); }
    for (const f of fish) steer(f, dt, t);
    if (goal === 0 && go === 0) {
      next -= dt; if (!jump) steer(jumper, dt, t);
      if (next < 0 && !jump) {
        const a = jumper.pond, b = 1 - a, k = jumper.koi, to = [now[b][0], now[b][1]]; jump = true; splash(k.x, k.y, 12, 0.9);
        leap(k, [k.x, k.y], to, Math.max(90, now[0][2] * 1.5), 1.15, () => { jumper.pond = b; k.size = length(now[b]) * 1.08; jump = null; next = 2.6 + Math.random() * 1.6; splash(...to, 18, 1.35); knock(...to, 1); });
      }
    }
    for (const l of leaps) {
      l.t += dt / l.time; const u = Math.min(1, l.t), x = mix(l.from[0], l.to[0], u), lift = Math.sin(u * Math.PI) * l.high;
      l.lift = lift; l.koi.phase += dt * 16; l.koi.size = l.size * (1 + l.grow * Math.sin(u * Math.PI)); l.koi.pull(x, mix(l.from[1], l.to[1], u) - lift);
    }
    for (const l of leaps) if (l.t >= 1) l.done?.();
    leaps = leaps.filter((l) => l.t < 1);
    for (const d of drops) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    drops = drops.filter((d) => d.vy < 0 || d.y < d.floor);
    for (const l of letters) { l.v += (-190 * l.y - 11 * l.v) * dt; l.y += l.v * dt; l.w += (-150 * l.r - 9 * l.w) * dt; l.r += l.w * dt; }
    for (const b of bobs) b.t += dt; bobs = bobs.filter((b) => b.t < b.end);
  }
  const shape = ([x, y, rx, ry], grow = 0) => { ctx.beginPath(); ctx.roundRect(x - rx - grow, y - ry - grow, 2 * (rx + grow), 2 * (ry + grow), Math.min(rx, ry) + grow); };
  function garden(i, t) {
    const [x, y, rx, ry] = now[i], r = Math.min(rx, ry), g = ease(go);
    [[-0.62, -0.5, 0.2], [0.72, 0.36, 0.16], [0.5, 0.63, 0.22], [-0.42, 0.72, 0.13]].forEach(([u, v, s], k) => {
      const sx = i ? -1 : 1, px = x + sx * u * rx * 0.98 + Math.sin(t * 0.5 + k) * r * 0.008, py = y + v * ry * 0.98 + Math.cos(t * 0.4 + k * 2) * r * 0.008, size = r * s * mix(1.05, 0.82, g), a = k * 2.2 + i * 2 + Math.sin(t * 0.3 + k) * 0.06;
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#04205c'; ctx.beginPath(); ctx.arc(px + r * 0.025, py + r * 0.045, size, 0, TAU); ctx.fill(); ctx.restore();
      pad(ctx, px, py, size, a, k % 2); if (k === 2) lotus(ctx, px - size * 0.1, py - size * 0.12, size * 0.72, a);
    });
  }
  function paint(t) {
    if (wet?.ok) wet.draw(t, now, rings, mouse);
    ctx.clearRect(0, 0, w, h);
    for (const i of [0, 1]) {
      ctx.save(); shape(now[i], 1); if (!wet?.ok) { ctx.fillStyle = '#1b6fe0'; ctx.fill(); } ctx.clip();
      const here = [...fish.filter((f) => f.pond === i), ...(goal === 0 && go === 0 && !jump && jumper.pond === i ? [jumper] : [])];
      for (const f of here) f.koi.shadow(ctx, f.koi.size * 0.07, f.koi.size * 0.13, 'rgb(4 26 92 / .3)');
      for (const f of here) f.koi.draw(ctx);
      garden(i, t); ctx.restore();
    }
    for (const b of bobs) {
      const drop = Math.min(1, b.t / 0.2), sink = b.sink !== undefined ? Math.max(0, b.t - b.sink) : 0, y = b.y - (1 - drop) ** 2 * 120 + Math.sin(b.t * 9) * 2.2;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - sink * 4) * Math.min(1, b.t * 12); ctx.translate(b.x, y + sink * 30); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0471a'; ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#0e3b2e'; ctx.fillRect(-2, -24, 4, 12); ctx.restore();
    }
    if (leaps.length) { dark.clearRect(0, 0, w, h); for (const l of leaps) l.koi.shadow(dark, 0, l.lift * 0.9, '#0e3b2e'); ctx.globalAlpha = 0.18; ctx.drawImage(shade, 0, 0, w, h); ctx.globalAlpha = 1; for (const l of leaps) l.koi.draw(ctx); }
    ctx.fillStyle = '#8fdcff'; for (const d of drops) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); }
    const g = ease(go), out = clamp(go * 1.7, 0, 1) ** 2;
    for (const l of letters) { const [x, y, s] = stage.lines[l.line]; l.e.setAttribute('transform', `translate(${x + l.ox * out * w * 0.75} ${y + l.y * 0.5 + l.oy * out * h}) rotate(${l.r * 0.12 + l.ox * out * 30} ${300 * s} ${-120 * s}) scale(${s})`); l.e.style.display = out >= 1 ? 'none' : ''; }
    banks.forEach((b, i) => { const [x, y, rx, ry] = now[i], s = stage.lines[O[i][0]][2], ring = mix(RING * s, clamp(w * 0.011, 8, 16), g), o = ring / 2; b.setAttribute('x', x - rx - o); b.setAttribute('y', y - ry - o); b.setAttribute('width', 2 * (rx + o)); b.setAttribute('height', 2 * (ry + o)); b.setAttribute('rx', Math.min(rx, ry) + o); b.setAttribute('stroke-width', ring + 1); });
  }
  function draw() {
    if (queued) return; queued = true;
    requestAnimationFrame((ms) => {
      queued = false; if (!awake || document.hidden || !w) { last = 0; return; }
      const dt = last ? Math.min(0.04, (ms - last) / 1000) : 0.016; last = ms;
      if (still) { if (go !== goal) { const old = now.map((p) => [...p]); go = goal; blend(); carry(old); } } else update(dt, clock());
      paint(still ? 30 : clock()); if (!still) draw();
    });
  }
  new ResizeObserver(() => { if (stage.clientWidth && (stage.clientWidth !== w || stage.clientHeight !== h)) layout(); }).observe(stage);
  new IntersectionObserver(([e]) => { awake = e.isIntersecting; if (awake) draw(); }).observe(stage);
  document.addEventListener('visibilitychange', draw);
  if (!still && matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', (e) => { const b = stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; mouse = [x, y];
      if (goal === 0) for (const l of letters) { const q = l.e.getBoundingClientRect(); if (e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom) { l.v -= Math.min(60, Math.abs(e.movementY) * 6 + 8); l.w += clamp(e.movementX * 5, -40, 40); } } });
    stage.addEventListener('pointerleave', () => { mouse = [-999, -999]; });
  }
  layout();
  return {
    play(on) { goal = on ? 1 : 0; goT = still ? 1 : 0; leaps = []; bobs = []; if (jump) { jump = null; next = 2; } if (on === false) go = 0, blend(), stock(); draw(); },
    aim(pond) { const [x, y, rx, ry] = game[pond]; return [x + (Math.random() - 0.5) * rx * 0.9, y + (Math.random() - 0.3) * ry * 0.7]; },
    drop(x, y) { bobs.push({ x, y, t: still ? 0.3 : 0, end: 1.4 }); setTimeout(() => ripple(x, y, 0.7), still ? 0 : 190); draw(); },
    land(x, y, caught) {
      const b = bobs.at(-1);
      if (caught) {
        bobs = []; splash(x, y, 20, 1.2); if (still || leaps.length > 4) return draw();
        const size = length(game[0]) * 0.95, side = Math.random() < 0.5 ? -1 : 1, koi = new Koi(x, y, -Math.PI / 2, size * 0.7, Math.floor(Math.random() * 3)); koi.size = size;
        const to = [x + side * size * 0.75, y + 8]; leap(koi, [x, y], to, size * 1.35, 0.78, () => splash(...to, 10, 0.8), 0.2);
      } else if (b) { b.sink = b.t; b.end = b.t + 0.3; ripple(x, y, 0.4); }
      draw();
    },
    clear() { bobs = []; },
  };
}
