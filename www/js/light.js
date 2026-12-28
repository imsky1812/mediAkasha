// One statue, one light on it, and a lotus of light behind it that breathes. Every picture is a pure function of time (vawe's rule),
// and vawe's spring carries the view from one screen to the next.
import { track, noise1 } from './vendor/vawe/springs.js';
import { clamp01, lerp, easeInOutSine } from './vendor/vawe/curves.js';
import { breathAt, stepAt, REST } from './session.js';
import { CHAKRAS } from './data.js';
import { Aura } from './aura.js';

const TAU = Math.PI * 2, WARM = [255, 236, 208];
// Where to look. z: picture width in screen widths. x, y: the point of the picture placed at height ay of the screen.
const crop = (img, z, x, y, ay = 0.34) => ({ img, z, x, y, ay });
export const CROPS = {
  whole: crop('jina', 1.04, 0.497, 0.47, 0.33), bust: crop('jina', 1.5, 0.497, 0.36), face: crop('jina', 2.5, 0.497, 0.215), heart: crop('jina', 2.1, 0.497, 0.42),
  hands: crop('jina', 2.2, 0.497, 0.68), base: crop('jina', 1.5, 0.497, 0.72), dance: crop('nataraja', 1.12, 0.49, 0.45), shiva: crop('nataraja', 2.5, 0.487, 0.36), foot: crop('nataraja', 2.0, 0.44, 0.6), ring: crop('nataraja', 1.9, 0.49, 0.29),
};
export const LEVEL_CROP = ['hands', 'bust', 'face', 'dance', 'shiva', 'heart', 'foot', 'ring', 'whole'];
// Places on the seated bronze for the eighteen cues of the body scan, then the whole body twice.
export const BODY = [[0.27, 0.725], [0.33, 0.735], [0.36, 0.78], [0.12, 0.77], [0.25, 0.74], [0.497, 0.74], [0.497, 0.668], [0.497, 0.625], [0.497, 0.42], [0.497, 0.325], [0.497, 0.285], [0.497, 0.25], [0.497, 0.197], [0.497, 0.18], [0.497, 0.155], [0.497, 0.09], null, null];
export const SEATS = { root: 0.745, sacral: 0.685, navel: 0.625, heart: 0.42, throat: 0.325, brow: 0.18, crown: 0.09 };

// What each practice looks like: [crop, how the light behaves]
export const SIT = {
  seat: ['whole', 'rest'], ground: ['base', 'rest'], breath: ['bust', 'rest'], count: ['hands', 'rest'], maitri: ['heart', 'grow'],
  scan: ['whole', 'body'], nidra: ['whole', 'night'], shavasana: ['face', 'night'],
  slow: ['bust', 'breath'], nadi: ['face', 'sides'], bhramari: ['face', 'breath'], ujjayi: ['heart', 'breath'], sitali: ['face', 'breath'], legs: ['foot', 'rest'],
  soham: ['bust', 'soham'], om: ['shiva', 'om'], trataka: ['whole', 'point'], shambhavi: ['face', 'rest'],
  nada: ['dance', 'fade'], elements: ['whole', 'elements'], chakras: ['whole', 'chakras'], sanctuary: ['heart', 'grow'], root: ['base', 'rest'], cave: ['face', 'night'],
  joy: ['heart', 'grow'], float: ['whole', 'float'], empty: ['whole', 'float'], clearsky: ['dance', 'grow'],
  threshold: ['face', 'night'], dream: ['ring', 'night'], beyond: ['whole', 'beyond'], mirror: ['whole', 'mirror'],
};
const ELEMENTS = [['square', [255, 206, 96], 'लं'], ['moon', [222, 232, 250], 'वं'], ['triangle', [255, 118, 78], 'रं'], ['hexagram', [150, 172, 196], 'यं'], ['circle', [140, 176, 255], 'हं']];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lightOf = (hex) => { const c = rgb(hex), m = Math.max(...c); return c.map((v) => Math.round(255 * lerp(v / m, 1, 0.32))); };
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// A look is { crop, dy, lx, ly, r, power, amb, tint, mark, aura, lift }. lx, ly, r are fractions of the picture.
// aura: how bright the lotus is. lift: how much of its light falls on the rest of the bronze.
const look = (name, o = {}) => ({ ...CROPS[name], dy: 0, lx: CROPS[name].x, ly: CROPS[name].y, r: 0.62 / CROPS[name].z, power: 1, amb: 0.04, tint: WARM, aura: 1, lift: 0.3, ...o });
const EYE = { jina: [0.497, 0.255], nataraja: [0.487, 0.5] };      // the middle of the flower: behind his head, and in the middle of the ring of fire

export const still = (name, o) => ({ key: `${name}${JSON.stringify(o ?? {})}`, at: (t, since = 0) => { const b = lerp(breathAt(t, REST).full, 0.5, easeInOutSine(clamp01((since - 110) / 8))), l = look(name, o); return { ...l, br: b, power: l.power * (0.93 + 0.07 * b), r: l.r * (0.97 + 0.05 * b) }; } });   // it settles after a while, so a waiting screen does not use the battery
export const dark = { key: 'dark', off: true, at: () => look('whole', { power: 0, amb: 0, aura: 0.125, br: 0.7 }) };       // pages to read: only a trace of the lotus
export const night = { key: 'night', off: true, at: () => look('whole', { power: 0, amb: 0, aura: 0.012, br: 0.3 }) };   // after a sleep session

const NIGHT = 0.05;                                       // sleep and the edge of sleep: hardly there
const MODES = {
  rest: ({ br, l }) => ({ power: 0.62 + 0.3 * br, r: l.r * (0.9 + 0.16 * br) }),
  breath: ({ br, b, on, l }) => ({ power: 0.34 + 0.66 * br, r: l.r * (0.66 + 0.5 * br), mark: on && { text: b.inhale ? 'Breathe in' : 'Breathe out', a: 0.9 } }),
  sides: ({ br, b, on, onk, l }) => { const side = b.side === 'left' ? -1 : 1, s = b.inhale ? side : side * lerp(-1, 1, easeInOutSine(clamp01(b.u * 2.5))); return { lx: l.x + s * 0.11 * onk, r: lerp(l.r, 0.12 + 0.04 * br, onk), power: lerp(0.7, 0.45 + 0.55 * br, onk), mark: on && { text: `${b.inhale ? 'In' : 'Out'} on the ${b.side}`, a: 0.9 } }; },
  grow: ({ u, br, l }) => ({ r: l.r * (0.42 + 0.85 * u + 0.05 * br), power: 0.6 + 0.35 * u + 0.05 * br }),
  fade: ({ u, br, l }) => ({ power: lerp(0.8, 0.3, clamp01(u * 5)) + 0.06 * br, aura: lerp(1, 0.4, clamp01(u * 5)), r: l.r * (0.9 + 0.05 * br) }),
  night: ({ br, l }) => ({ power: 0.24 + 0.08 * br, r: l.r * 0.85, tint: [205, 216, 255], aura: NIGHT }),
  body: ({ t, pl, n, br }) => {
    const dur = (pl.returnAt - pl.midFrom) / n, k = BODY.filter(Boolean), at = (j) => track(t, [[0, k[0][j]], ...k.map((q, i) => [pl.midFrom + i * dur, q[j]])], 5, 4.5), all = clamp01((t - pl.midFrom - 16 * dur) / 5);
    return { lx: lerp(at(0), 0.497, all), ly: lerp(at(1), 0.45, all), r: lerp(0.115, 0.62, all), power: 0.86 + 0.14 * br, amb: 0.07, lift: 0.14 };
  },
  soham: ({ br, b, l }) => ({ power: 0.36 + 0.44 * br, r: l.r * (0.75 + 0.25 * br), mark: { deva: b.inhale ? 'सो' : 'हम्', a: Math.sin(Math.PI * b.u) ** 0.6 } }),
  om: ({ st, br, l }) => { const v = [1, 0.95, 0.6, 0.3, 0.12, 0.05]; return { power: 0.5 + 0.35 * br, r: l.r * 0.95, mark: { deva: 'ॐ', a: st.i < 0 ? 1 : lerp(v[st.i], v[st.i + 1] ?? 0.05, st.u) } }; },
  point: ({ st, ret, on }) => ({ power: ret * 0.8, amb: 0, aura: 0, point: on ? ([0.1, 1, 1, 0.1][st.i] ?? 1) : 1 - ret }),
  elements: ({ st, br, onk }) => { if (st.i < 0) return { power: 0.5 }; const [shape, col, deva] = ELEMENTS[st.i], from = st.i ? ELEMENTS[st.i - 1][1] : WARM; return { power: lerp(0.5, 0.6 + 0.2 * br, onk), tint: mix(from, col, clamp01(st.u * 8)), mark: { deva, shape, a: clamp01(st.u * 12) * (st.i < 4 ? clamp01((1 - st.u) * 12) : 1) } }; },
  chakras: ({ t, st, pl, n, br, onk }) => {
    const dur = (pl.returnAt - pl.midFrom) / n, ys = CHAKRAS.map((c) => SEATS[c.id]), down = pl.midFrom + 7 * dur;
    const ly = track(t, [[0, ys[0]], ...ys.map((y, i) => [pl.midFrom + i * dur, y]), ...[5, 4, 3, 2, 1, 0].map((i, k) => [down + (k + 1) * dur / 8, ys[i]])], 4, 4);
    const i = Math.max(0, Math.min(6, st.i)), c = CHAKRAS[st.i === 7 ? 0 : i]; if (st.i < 0) return { ly, r: 0.13, power: 0.7, amb: 0.06, lift: 0.14 };
    return { ly, r: 0.125 + 0.025 * br, power: lerp(0.7, 0.85 + 0.15 * br, onk), amb: 0.06, lift: 0.14, tint: st.i === 7 ? mix(WARM, lightOf(c.old), 0.4) : mix(i ? lightOf(CHAKRAS[i - 1].old) : WARM, lightOf(c.old), clamp01(st.u * 8)), mark: st.i < 7 && c.bija && { deva: c.bija, a: clamp01(st.u * 12) * clamp01((1 - st.u) * 12) } };
  },
  float: ({ t, u, ret, br }) => { const up = easeInOutSine(clamp01(u * 1.4)) * (1 - easeInOutSine(ret)); return { dy: -0.075 * up + 0.006 * up * noise1(t / 6, 4), r: 0.5 + 0.14 * up, power: 0.55 + 0.35 * up + 0.07 * br, amb: 0.03 }; },
  beyond: ({ t, pl, n, br }) => { const dur = (pl.returnAt - pl.midFrom) / n, up = track(t, [[0, 0], [pl.midFrom + 1.15 * dur, 0.6], [pl.midFrom + 2.15 * dur, 1], [pl.midFrom + 5.15 * dur, 0]], 1, 2); return { ly: lerp(0.42, -0.02, up), r: 0.34, power: 0.7 + 0.12 * br, amb: 0.05 }; },
  mirror: ({ br, l }) => ({ z: 0.74, ay: 0.25, r: l.r, power: 0.7 + 0.2 * br, mirror: 1 }),
};

/** The picture for a guided session. time() is the session clock in seconds. */
export function sessionScene(p, pl, time) {
  const [name, mode] = SIT[p.id], n = p.mid.length;
  return { key: `sit-${p.id}-${pl.total}`, at: () => {
    const t = time(), rest = breathAt(t, REST), on = t >= pl.midFrom && t < pl.returnAt, listen = p.hush?.includes(stepAt(pl, t, n).i), b = p.breath && t >= pl.midFrom ? breathAt(t - pl.midFrom, p.breath) : { ...rest, side: 'left' };
    const lu = listen ? stepAt(pl, t, n).u * (pl.returnAt - pl.midFrom) / n : 0, ll = listen ? clamp01(lu / 3) * clamp01(((pl.returnAt - pl.midFrom) / n - lu) / 3) : 0;    // a step for listening drifts to a resting breath and back
    const br = on ? lerp(lerp(rest.full, b.full, clamp01((t - pl.midFrom) / 3)), rest.full, ll) : lerp(b.full, rest.full, clamp01((t - pl.returnAt) / 3)), ret = clamp01((t - pl.returnAt) / 14);
    const u = clamp01((t - pl.midFrom) / (pl.returnAt - pl.midFrom)), st = t >= pl.returnAt ? { i: n - 1, u: 1 } : stepAt(pl, t, n), base = look(name), onk = easeInOutSine(clamp01((t - pl.midFrom) / 4));
    const s = { ...base, br, ...MODES[mode]({ t, pl, n, b, br, on: on && !(listen && mode === 'breath'), onk, u, st, ret, l: base }) };
    if (pl.sleep) s.aura = Math.min(s.aura, NIGHT);
    if (ret && s.mark) s.mark = { ...s.mark, a: s.mark.a * (1 - ret) };
    // every session closes the same way: warm light comes back over the whole figure (dimmer before sleep)
    return blend(s, { ...base, power: pl.sleep ? 0.2 : 0.95, amb: pl.sleep ? 0 : 0.1, aura: pl.sleep ? 0.012 : 1, dy: 0 }, easeInOutSine(ret));
  } };
}

const NUM = ['z', 'x', 'y', 'ay', 'dy', 'lx', 'ly', 'r', 'power', 'amb', 'aura', 'lift'];
function blend(a, b, u) { if (u <= 0) return a; const o = { ...a, tint: mix(a.tint, b.tint, u), point: (a.point || 0) * (1 - u) }; for (const k of NUM) o[k] = lerp(a[k], b[k], u); return o; }

function shapePath(c, kind, r) {
  const tri = (s) => { for (let i = 0; i < 3; i++) { const a = s * Math.PI / 2 + (i * TAU) / 3; c[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); } c.closePath(); };
  c.beginPath();
  if (kind === 'square') c.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); else if (kind === 'triangle') tri(1); else if (kind === 'hexagram') { tri(1); tri(-1); } else if (kind === 'moon') { c.arc(0, -r * 0.25, r, 0.12, Math.PI - 0.12); c.quadraticCurveTo(0, r * 0.62, r * 0.993, -r * 0.13); } else c.arc(0, 0, r * 0.9, 0, TAU);
}

// What the eye follows. Each value chases its target like a weight on a critically damped spring: it keeps its
// speed when the target changes halfway, so nothing ever jumps, whenever a button is pressed.
const FOLLOW = ['x', 'y', 'ay', 'dy', 'lx', 'ly', 'r', 'power', 'amb', 'mirror'];
const goal = (s) => [Math.log(s.z), ...FOLLOW.map((k) => +s[k] || 0), ...s.tint.map((v) => v / 255)];
export function chase(at, speed, to, w, dt) {            // exact step, so it is the same at 30, 60 or 120 frames a second
  const e = Math.exp(-w * dt); let fastest = 0;
  for (let i = 0; i < to.length; i++) { const d = at[i] - to[i], k = (speed[i] + w * d) * dt; at[i] = to[i] + (d + k) * e; speed[i] = (speed[i] - w * k) * e; fastest = Math.max(fastest, Math.abs(speed[i])); }
  return fastest;
}

export class Stage {
  constructor(canvas, { still = false } = {}) {
    Object.assign(this, { canvas, still, c: canvas.getContext('2d'), raf: 0, last: 0, since: 0, layers: {}, point: [[0], [0]], word: { m: null, a: 0 } });
    this.pics = {}; this.aura = Aura.on(canvas, () => this.wake()); this.flower = null; this.glow = [[0, 0.5], [0, 0]];   // the flower's place, and its light and breath
    const load = (k) => new Promise((done) => { const im = new Image(), set = (pic) => { this.pics[k] = pic; this.c.drawImage(pic, 0, 0, 1, 1); this.wake(); done(); };
      im.onload = () => (window.createImageBitmap ? createImageBitmap(im).then(set, () => set(im)) : set(im)); im.onerror = done; im.src = `img/${k}.webp`; });   // decoded and sent to the graphics chip before it is needed
    this.ready = Promise.all(['jina', 'nataraja'].map(load)); if (this.aura) this.ready.then(() => ['jina-rim', 'nataraja-rim'].map(load));
    addEventListener('resize', () => { this.fit(); this.wake(); }); this.fit();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }
  fit() { const d = Math.min(2, devicePixelRatio || 1); this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight; this.canvas.width = Math.round(this.w * d); this.canvas.height = Math.round(this.h * d); this.d = d; this.over = null; }
  show(scene) { if (this.scene?.key !== scene.key) this.since = 0; this.scene = scene; this.wake(); }
  rest(on) { this.asleep = on; if (!on) this.wake(); }                                // behind a dark screen nothing needs drawing
  wake() { if (!this.raf && !document.hidden && !this.asleep) this.raf = requestAnimationFrame((n) => this.loop(n / 1000)); }
  loop(now) {
    this.raf = 0; if (document.hidden || !this.scene || this.asleep) return;
    const gap = now - this.last, calm = this.since > 3 && this.fastest < 0.05;     // full speed while anything moves, 30 a second for slow light
    if (!calm || gap > 0.03) { this.last = now; this.step(now, gap); }
    const settled = calm && (this.scene.off || (this.since > 120 && !this.scene.key.startsWith('sit')));
    if (!this.still ? !settled : this.scene.key.startsWith('sit') || this.since < 0.2) this.raf = requestAnimationFrame((n) => this.loop(n / 1000));
  }
  step(now, gap) {
    const { c, w, h, d } = this; if (!w) return;
    const dt = Math.min(0.05, Math.max(0, gap)), snap = this.still, s = this.scene.at(now, this.since), off = !!this.scene.off, key = s.img + (s.flip ? '-' : '');
    this.since += dt; this.fastest = 0; if (this.aura) s.amb = Math.max(s.amb, s.lift * s.aura * Math.min(1, s.power * 1.6));
    const hold = lerp(3.3, 13, easeInOutSine(clamp01((this.since - 1.2) / 2)));    // unhurried between screens, close behind during a breath
    if (!off && !this.layers[key]) this.layers[key] = { img: s.img, flip: s.flip, at: goal(s), speed: goal(s).fill(0), glow: [0], gs: [0] };
    for (const [k, l] of Object.entries(this.layers)) {
      const mine = !off && k === key;
      if (mine) { const to = goal(s); if (l.glow[0] < 0.02 && this.since < 0.1) { l.at = to.slice(); l.at[0] -= snap ? 0 : 0.05; l.speed.fill(0); } if (snap) l.at = to; else this.fastest = Math.max(this.fastest, chase(l.at, l.speed, to, hold, dt)); }
      if (snap) l.glow[0] = mine ? 1 : 0; else this.fastest = Math.max(this.fastest, chase(l.glow, l.gs, [mine ? 1 : 0], mine ? 3.6 : 5.5, dt));
    }
    if (snap) this.point[0][0] = +s.point || 0; else chase(...this.point, [off ? 0 : +s.point || 0], 5, dt);
    c.setTransform(d, 0, 0, d, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); this.lotus(s, off, now, dt, hold);
    let first = true;
    for (const l of Object.values(this.layers)) {
      if (l.glow[0] < 0.004) continue;
      const o = { img: l.img, flip: l.flip, z: Math.exp(l.at[0]), tint: l.at.slice(-3).map((v) => clamp01(v) * 255) }; FOLLOW.forEach((k, i) => { o[k] = l.at[i + 1]; }); o.amb = Math.max(0, o.amb); o.show = clamp01(l.glow[0]);
      if (first) { this.paint(c, o); first = false; continue; }
      // two statues at once: the second is lit on its own sheet and laid over
      if (!this.over) { this.over = document.createElement('canvas'); this.over.width = this.canvas.width; this.over.height = this.canvas.height; }
      const v = this.over.getContext('2d'); v.setTransform(d, 0, 0, d, 0, 0); v.globalAlpha = 1; v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, w, h); this.paint(v, o);
      c.globalAlpha = 1; c.drawImage(this.over, 0, 0, w, h);
    }
    this.finish({ point: this.point[0][0] });
    const want = !off && s.mark && s.mark.a > 0.01 ? s.mark : null, id = (m) => m && (m.deva || m.text) + (m.shape || ''), W = this.word;    // a new word waits until the old one has faded
    if (id(want) === id(W.m)) { if (want) W.m = want; W.a = snap ? (want?.a ?? 0) : W.a + ((want?.a ?? 0) - W.a) * (1 - Math.exp(-6 * dt)); } else { W.a = snap ? 0 : W.a * Math.exp(-9 * dt); if (W.a < 0.03) { W.m = want; W.a = 0; } }
    if (W.m) this.mark({ mark: { ...W.m, a: W.a } }, 1);
  }
  lotus(s, off, now, dt, hold) {                         // behind the statue wherever the statue goes, and on the same springs
    if (!this.aura) return; const { w, h } = this, H = Math.min(h, w * 2.4); let sum = 0; const to = [0, 0, 0];
    for (const l of Object.values(this.layers)) { const im = this.pics[l.img], a = l.glow[0]; if (!im || a < 0.01) continue; const W = Math.exp(l.at[0]) * Math.min(w, h * 0.62), v = Object.fromEntries(FOLLOW.map((k, i) => [k, l.at[i + 1]])), x = w / 2 + (EYE[l.img][0] - v.x) * W, y = (v.ay + v.dy) * H + (EYE[l.img][1] - v.y) * (W * im.height) / im.width; sum += a; [(l.flip ? w - x : x) / w, y / h, Math.log(W / w)].forEach((q, i) => { to[i] += q * a; }); }
    if (sum > 0) { to.forEach((q, i) => { to[i] = q / sum; }); if (!this.flower || this.still) this.flower = [to, [0, 0, 0]]; else if (!off) chase(...this.flower, to, 7, dt); } else if (!this.flower) { if (!this.pics.jina) return; this.flower = [[0.5, 0.2, 0], [0, 0, 0]]; }
    const light = s.aura * (off ? 1 : lerp(0.55, 1, clamp01(s.power))), G = this.glow, F = this.flower[0];
    if (this.still) G[0] = [light, 0.8]; else { const l = [G[0][0]], ls = [G[1][0]], b = [G[0][1]], bs = [G[1][1]]; this.fastest = Math.max(this.fastest, chase(l, ls, [light], 3.6, dt)); const m = chase(b, bs, [s.br ?? 0.5], hold, dt); if (off) this.fastest = Math.max(this.fastest, m); G[0] = [l[0], b[0]]; G[1] = [ls[0], bs[0]]; }
    this.aura.draw({ w, h, x: F[0] * w, y: F[1] * h, wide: Math.exp(F[2]) * w, t: this.still ? 0 : now, br: clamp01(G[0][1]), light: Math.max(0, G[0][0]), low: off ? 0 : 1 });
  }
  paint(c, s) {                                          // one statue under one light, on a clear sheet
    const { w, h } = this, im = this.pics[s.img], H = Math.min(h, w * 2.4), W = s.z * Math.min(w, h * 0.62);
    if (im && (s.power > 0.003 || s.amb > 0.003)) {
      const PH = (W * im.height) / im.width, X = w / 2 - s.x * W, Y = (s.ay + s.dy) * H - s.y * PH;
      c.globalAlpha = 1; if (s.flip) { c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(im, X, Y, W, PH); c.restore(); } else c.drawImage(im, X, Y, W, PH);
      c.globalAlpha = 1; c.globalCompositeOperation = 'multiply';
      const lx = X + s.lx * W, ly = Y + s.ly * PH, R = Math.max(4, s.r * W * 1.75), g = c.createRadialGradient(lx, ly, 0, lx, ly, R);
      for (let i = 0; i <= 12; i++) { const u = i / 12, k = Math.min(1, s.amb + (s.power - s.amb) * Math.max(0, Math.exp(-u * u * 3.1) - 0.045 * u)); g.addColorStop(u, `rgb(${s.tint.map((v) => Math.round(v * Math.max(0, k)))})`); }
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const place = (pic) => { if (s.flip) { c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(pic, X, Y, W, PH); c.restore(); } else c.drawImage(pic, X, Y, W, PH); };
      c.globalCompositeOperation = 'destination-in'; c.globalAlpha = s.show; place(im);                       // only the bronze stays; around it the sheet is clear
      c.globalCompositeOperation = 'source-over'; const rim = this.aura && this.pics[`${s.img}-rim`]; if (rim) { c.globalAlpha = 0.62 * s.show * clamp01(this.glow[0][0]); place(rim); } c.globalAlpha = 1;    // the lotus lights his outline
      if (s.mirror > 0.01) { const y0 = Y + PH * 0.935; c.globalCompositeOperation = 'destination-out'; c.globalAlpha = s.mirror; c.fillStyle = '#000'; c.fillRect(0, y0, w, h); c.globalCompositeOperation = 'source-over'; c.save(); c.globalAlpha = 0.3 * s.mirror * s.show; c.beginPath(); c.rect(0, y0, w, PH * 0.42); c.clip(); c.translate(0, 2 * y0); c.scale(1, -1); c.drawImage(im, X, Y, W, PH); c.restore(); const k = c.createLinearGradient(0, y0, 0, y0 + PH * 0.42); k.addColorStop(0, 'rgba(0,0,0,.1)'); k.addColorStop(1, '#000'); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = s.mirror; c.fillStyle = k; c.fillRect(0, y0, w, PH * 0.42 + 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
  }
  finish(s) {                                            // the dark below, where the words are, and the gazing point
    const { c, w, h } = this, a = 1;
    const f = c.createLinearGradient(0, h * 0.46, 0, h * 0.64); f.addColorStop(0, 'rgba(6,3,10,0)'); f.addColorStop(1, 'rgba(6,3,10,.86)'); c.fillStyle = f; c.globalAlpha = 1; c.fillRect(0, h * 0.46, w, h);
    if (s.point) { const y = h * 0.36, r = w * 0.022, g = c.createRadialGradient(w / 2, y, 0, w / 2, y, r * 5); g.addColorStop(0, 'rgba(214,62,38,.5)'); g.addColorStop(1, 'rgba(214,62,38,0)'); c.globalAlpha = s.point; c.fillStyle = g; c.fillRect(0, y - r * 5, w, r * 10); c.fillStyle = '#E2452B'; c.beginPath(); c.arc(w / 2, y, r, 0, TAU); c.fill(); }
  }
  mark(s, a) {                                           // the one word, syllable or shape under the statue
    const { c, w, h } = this, m = s.mark; if (!m || a <= 0.01 || m.a <= 0.01) return;
    c.save(); c.globalAlpha = a * m.a; c.translate(w / 2, h * 0.6); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#F3EBDD';
    if (m.shape) { c.strokeStyle = '#F3EBDD'; c.lineWidth = 1.5; c.lineJoin = 'round'; shapePath(c, m.shape, w * 0.105); c.stroke(); }
    c.font = m.deva ? `${m.shape ? w * 0.075 : w * 0.13}px Tiro, serif` : `${Math.max(18, w * 0.052)}px Tiro, serif`; c.fillText(m.deva || m.text, 0, m.shape === 'triangle' ? -w * 0.012 : 0); c.restore();
  }
}
