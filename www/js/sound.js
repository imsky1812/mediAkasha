// Generated music: tanpura, bansuri, singing bowl, temple bell, Om, river, rain. No samples.
// Music takes any BaseAudioContext, so tests can render it offline and measure it.
import { rng } from './vendor/vawe/springs.js';
import { RAGAS } from './data.js';

export const SA = 138.59;
// Just intonation, so every note locks to the drone.
const RATIO = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];
export const hz = (s, sa = SA) => { const o = Math.floor(s / 12); return sa * RATIO[s - o * 12] * 2 ** o; };
const RATE = 24000;

// A plucked tanpura string. The curved bridge makes a band of overtones glow and sink as it decays.
function pluck(ctx, freq, secs = 6.5) {
  const n = Math.floor(RATE * secs), buf = ctx.createBuffer(1, n, RATE), out = buf.getChannelData(0);
  const H = Math.min(28, Math.floor(9000 / freq)), block = 240;
  for (let h = 1; h <= H; h++) {
    const w = (2 * Math.PI * freq * h * (1 + 0.00004 * h * h)) / RATE, c = 2 * Math.cos(w);
    let a = 0, b = Math.sin(w), g0 = 0;
    for (let i = 0; i < n; i += block) {
      const t = (i + block) / RATE, centre = 3 + 13 * Math.exp(-t * 0.75), glow = Math.exp(-((h - centre) ** 2) / 22);
      const g1 = (0.28 / h ** 0.7 + 0.5 * glow / h ** 0.35) * Math.exp(-t * (0.42 + 0.035 * h)) * Math.min(1, t * 60);
      for (let k = 0; k < block && i + k < n; k++) { out[i + k] += b * (g0 + ((g1 - g0) * k) / block); const x = c * b - a; a = b; b = x; }
      g0 = g1;
    }
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const fade = RATE * 0.8;
  for (let i = 0; i < n; i++) out[i] *= (0.8 / peak) * Math.min(1, (n - i) / fade);
  return buf;
}
function noise(ctx, secs, seed) {                        // loops without a click: the tail is mixed into the head
  const n = RATE * secs, x = RATE * 1, r = rng(seed), raw = new Float32Array(n + x);
  for (let i = 0; i < raw.length; i++) raw[i] = r() * 2 - 1;
  const buf = ctx.createBuffer(1, n, RATE), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const u = i < x ? i / x : 1; d[i] = raw[i] * Math.sqrt(u) + (i < x ? raw[n + i] * Math.sqrt(1 - u) : 0); }
  return buf;
}
function hall(ctx) {
  const n = Math.floor(ctx.sampleRate * 3), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), r = rng(31 + ch); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (r() * 2 - 1 - lp) * (0.55 - 0.45 * u); d[i] = lp * (1 - u) ** 3.2 * Math.min(1, i / 400); } }
  return b;
}

// The slow parts, one at a time, so they can be made in quiet moments instead of all at once when a session begins.
const fifthOf = (r) => ([...r.up, ...r.down].includes(7) ? 7 : 5);   // Malkauns has no Pa, so its drone uses Ma
export function* parts(ctx, raga, store) {
  if (!store.hall) { store.hall = hall(ctx); yield; }
  if (!store.air) { store.air = noise(ctx, 5, 3); yield; }
  for (const n of [11, 12]) if (!store[`n${n}`]) { store[`n${n}`] = noise(ctx, 7, n); yield; }     // the river
  for (const [i, s] of [fifthOf(raga) - 12, 0, 0, -12].entries()) { const k = `${s}${i === 2 ? 'b' : ''}`; if (!store[k]) { store[k] = pluck(ctx, hz(s) * (i === 2 ? 1.0012 : 1)); yield; } }
}

export class Music {
  constructor(ctx, { raga = 'bhupali', seed = 7, store = {} } = {}) {
    this.cache = store; for (const _ of parts(ctx, RAGAS.find((r) => r.id === raga), store));
    this.ctx = ctx; this.random = rng(seed);
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    this.duck = ctx.createGain();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 5; lim.attack.value = 0.01; lim.release.value = 0.4;
    this.duck.connect(this.master).connect(lim).connect(ctx.destination);
    this.room = ctx.createConvolver(); this.room.buffer = store.hall;
    const wet = ctx.createGain(); wet.gain.value = 0.75; this.room.connect(wet).connect(this.duck);
    this.bus = {};
    for (const [k, send, vol] of [['tanpura', 0.25, 0], ['flute', 0.7, 0], ['om', 0.4, 0], ['river', 0, 0], ['rain', 0, 0], ['bells', 0.6, 0.8], ['breath', 0.35, 1]]) {
      const g = ctx.createGain(); g.gain.value = vol; g.connect(this.duck);
      if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.room); }
      this.bus[k] = g;
    }
    // the voice: dry and close, with a little of the same hall, and never lowered by its own ducking
    this.voice = ctx.createGain(); this.voice.gain.value = 1.15; this.voice.connect(this.master); const near = ctx.createGain(); near.gain.value = 0.2; this.voice.connect(near).connect(this.room);
    this.setRaga(raga);
    this.next = { tanpura: 0, flute: 0 }; this.stringNo = 0; this.at = 1;
  }
  setRaga(id) {
    this.raga = RAGAS.find((r) => r.id === id);
    for (const _ of parts(this.ctx, this.raga, this.cache)); const fifth = fifthOf(this.raga);
    this.strings = [fifth - 12, 0, 0, -12].map((s, i) => { return this.cache[`${s}${i === 2 ? 'b' : ''}`]; });
  }
  // levels: { tanpura, flute, om, river, rain } each 0..1
  mix(levels, secs = 4, t = this.ctx.currentTime) {
    for (const k of ['tanpura', 'flute', 'om', 'river', 'rain']) {
      const v = levels[k] ?? 0, g = this.bus[k].gain;
      if ((k === 'river' || k === 'rain') && v > 0) this.water(k);
      if (k === 'om' && v > 0) this.chant();
      g.cancelScheduledValues(t); g.setTargetAtTime(v, t, secs / 3);
    }
    this.levels = levels;
  }
  // Queue every sound that starts before `until`. Call it every so often with currentTime + a few seconds.
  schedule(until) {
    const now = this.ctx.currentTime;
    if (this.next.tanpura < now) this.next.tanpura = now + 0.1;
    while (this.next.tanpura < until) {
      if (this.levels?.tanpura) this.string(this.next.tanpura);
      this.next.tanpura += [1.25, 1.05, 1.05, 1.95][this.stringNo % 4]; this.stringNo++;
    }
    if (this.next.flute < now) this.next.flute = now + 5;
    while (this.next.flute < until) this.next.flute = this.levels?.flute ? this.phrase(this.next.flute) : this.next.flute + 4;
  }
  string(t) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    s.buffer = this.strings[this.stringNo % 4]; g.gain.value = 0.46 + this.random() * 0.07; p.pan.value = [-0.35, -0.1, 0.1, 0.35][this.stringNo % 4];
    s.connect(g).connect(p).connect(this.bus.tanpura); s.start(t);
  }
  // One slow bansuri phrase: a few steps along the raga, landing on a resting note.
  phrase(t0) {
    const r = this.random, ctx = this.ctx, R = this.raga, steps = 2 + Math.floor(r() * 4), rising = this.at < 5 ? r() < 0.75 : r() < 0.3;
    const line = rising ? R.up : R.down;
    let i = line.reduce((best, s, k) => (Math.abs(s - this.at) < Math.abs(line[best] - this.at) ? k : best), 0);
    const notes = [];
    for (let k = 0; k < steps && i < line.length; k++, i++) notes.push(line[i]);
    const last = notes.at(-1), home = R.rest.concat(12).reduce((a, s) => (Math.abs(s - last) < Math.abs(a - last) ? s : a));
    if (home !== last) notes.push(home);
    this.at = home;
    const osc = ctx.createOscillator(), two = ctx.createOscillator(), g2 = ctx.createGain(), env = ctx.createGain(), lp = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vg = ctx.createGain();
    const air = ctx.createBufferSource(), ag = ctx.createGain(), bp = ctx.createBiquadFilter();
    osc.type = 'sine'; two.type = 'triangle'; g2.gain.value = 0.22; lp.type = 'lowpass'; lp.frequency.value = 2200;
    vib.frequency.value = 4.6; vg.gain.setValueAtTime(0, t0);
    air.buffer = this.cache.air; air.loop = true; bp.type = 'bandpass'; bp.Q.value = 3; ag.gain.value = 0.05;
    env.gain.setValueAtTime(0, t0);
    let t = t0;
    notes.forEach((s, k) => {
      const hzv = hz(s + 12), end = k === notes.length - 1, d = end ? 3.4 + r() * 2.4 : 0.9 + r() * 1.3, glide = k ? 0.09 + r() * 0.16 : 0;
      for (const o of [osc.frequency, two.frequency, bp.frequency]) { if (!k) o.setValueAtTime(hzv, t); else o.setTargetAtTime(hzv, t, glide / 2); }
      env.gain.setTargetAtTime(end ? 0.13 : 0.11, t, k ? 0.12 : 0.28); if (!end) env.gain.setTargetAtTime(0.085, t + d * 0.7, 0.12);
      vg.gain.setTargetAtTime(end ? hzv * 0.006 : hzv * 0.002, t + d * 0.35, 0.5);
      t += d;
    });
    env.gain.setTargetAtTime(0, t - 0.9, 0.38);
    const stop = t + 1.6;
    osc.connect(env); two.connect(g2).connect(env); air.connect(bp).connect(ag).connect(env); env.connect(lp).connect(this.bus.flute);
    vib.connect(vg); vg.connect(osc.frequency); vg.connect(two.frequency);
    for (const n of [osc, two, vib, air]) { n.start(t0); n.stop(stop); }
    return stop + 5 + r() * 8;
  }
  water(kind) {
    if (this[kind]) return; this[kind] = true;
    const ctx = this.ctx;
    for (const [seed, type, fq, q, vol, sway] of kind === 'river' ? [[11, 'lowpass', 420, 0.4, 0.42, 0.07], [12, 'bandpass', 1100, 0.7, 0.12, 0.13]] : [[13, 'highpass', 2600, 0.3, 0.05, 0.05], [14, 'bandpass', 900, 0.5, 0.14, 0.09]]) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = this.cache[`n${seed}`] || (this.cache[`n${seed}`] = noise(ctx, 7, seed)); s.loop = true; fl.type = type; fl.frequency.value = fq; fl.Q.value = q; g.gain.value = vol; lfo.frequency.value = sway; lg.gain.value = vol * 0.3;
      lfo.connect(lg).connect(g.gain); s.connect(fl).connect(g).connect(this.bus[kind]); s.start(); lfo.start();
    }
  }
  chant() {                                              // a low choir-like Om, always open
    if (this.om) return; this.om = true;
    const ctx = this.ctx, src = ctx.createGain(); src.gain.value = 0.16;
    for (const [s, cents] of [[-12, -5], [-12, 5], [0, 3], [-5, -3]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(s); o.detune.value = cents; o.connect(src); o.start(); }
    for (const [fq, q, v] of [[350, 7, 1], [720, 9, 0.5], [2300, 10, 0.07]]) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; g.gain.value = v; src.connect(b).connect(g).connect(this.bus.om); }
  }
  strike(partials, t, vol) {
    for (const [ratio, amp, decay] of partials) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = ratio;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(this.bus.bells); o.start(t); o.stop(t + decay + 0.05);
    }
  }
  bowl(t = this.ctx.currentTime + 0.02, vol = 0.3) { const b = SA * 1.5; this.strike([[b, 1, 11], [b + 0.9, 0.7, 11], [b * 2.71, 0.45, 7], [b * 2.71 + 1.6, 0.3, 7], [b * 5.15, 0.16, 4], [b * 8.2, 0.05, 2]], t, vol); }
  bell(t = this.ctx.currentTime + 0.02, vol = 0.16) { const b = SA * 4; this.strike([[b, 1, 5], [b * 1.19, 0.4, 4], [b * 1.5, 0.35, 3.5], [b * 2, 0.6, 3], [b * 2.74, 0.25, 2], [b * 3.76, 0.12, 1.4]], t, vol); }
  // One breath you can hear: soft air and a low note, rising on the way in and falling on the way out.
  breath(t, secs, inhale, side) {
    const ctx = this.ctx, air = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ag = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(), pan = ctx.createStereoPanner(), peak = t + secs * (inhale ? 0.7 : 0.22), end = t + secs - 0.05;
    const [lo, hi] = [SA, SA * 1.5], sweep = inhale ? [320, 860] : [760, 260], note = inhale ? [lo, hi] : [hi, lo];
    air.buffer = this.cache.air; air.loop = true; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(sweep[0], t); bp.frequency.linearRampToValueAtTime(sweep[1], end);
    o.type = 'sine'; o.frequency.setValueAtTime(note[0], t); o.frequency.exponentialRampToValueAtTime(note[1], end);
    for (const [g, v] of [[ag, 0.3], [og, 0.085]]) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, peak); g.gain.linearRampToValueAtTime(0, end); }
    pan.pan.value = side === 'left' ? -0.6 : side === 'right' ? 0.6 : 0;
    air.connect(bp).connect(ag).connect(pan); o.connect(og).connect(pan); pan.connect(this.bus.breath);
    for (const s of [air, o]) { s.start(t); s.stop(end + 0.05); }
  }
  speaking(on) { this.duck.gain.setTargetAtTime(on ? 0.45 : 1, this.ctx.currentTime, on ? 0.25 : 0.9); }
}

// --- the one live player the app uses --------------------------------------------------------------
export const store = {};
let ctx, music, timer, rest, talking; const lines = new Map(), words = new Map(); let ahead = [];
const open = () => { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback', sampleRate: RATE }); ctx.onstatechange = () => { if (ctx.state === 'interrupted') setTimeout(() => { if (ctx.state === 'interrupted' && !document.hidden) window.onAudioLost?.(); }, 600); }; } return ctx; };     // iPhone: a call or another player took the sound
// A recorded line, decoded ahead of time. Resolves to null when there is no recording.
const line = (id) => { if (!lines.has(id)) { if (lines.size > 6) lines.delete(lines.keys().next().value); lines.set(id, fetch(`voice/${id}.ogg`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && new Promise((ok, no) => open().decodeAudioData(b, ok, no))).catch(() => null)); } return lines.get(id); };
export const player = {
  get on() { return !!timer; },
  get music() { return music; },
  time: () => (ctx ? ctx.currentTime : 0),
  start(ragaId, levels, fade = 4) {
    open(); clearTimeout(rest); ctx.resume();
    if (!music) music = new Music(ctx, { raga: ragaId, seed: (Date.now() % 1e6) + 1, store }); else if (music.raga.id !== ragaId) music.setRaga(ragaId);
    music.mix(levels, fade);
    clearInterval(timer);
    const tick = () => music.schedule(ctx.currentTime + 4);   // far enough ahead for slowed timers when the screen is off
    tick(); timer = setInterval(tick, 700);
  },
  mix(levels, fade) { music?.mix(levels, fade); },
  // Get ready while nothing is happening, one small piece at a time.
  warm(ragaId) { const p = parts(open(), RAGAS.find((r) => r.id === ragaId), store), next = () => { if (p.next().done) { if (!music) music = new Music(ctx, { raga: ragaId, seed: (Date.now() % 1e6) + 1, store }); } else setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(next, { timeout: 900 }) : next()), 180); }; if (!timer) ctx.suspend(); next(); },
  prepare(id) { line(id); },
  // Breathing: the short words stay ready, and everything is placed on the clock a few seconds early.
  ready(ids) { for (const id of ids) if (!words.has(id)) { words.set(id, null); fetch(`voice/${id}.ogg`).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => open().decodeAudioData(b, ok, no))).then((b) => words.set(id, b)).catch(() => words.delete(id)); } },
  breathe(at, c, id) {
    if (!music || at < ctx.currentTime) return; const g = music.bus.breath.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(1, ctx.currentTime); music.breath(at, c.secs, c.inhale, c.side);
    const b = id && words.get(id); if (!b) return; const s = ctx.createBufferSource(), v = ctx.createGain(); v.gain.value = 0.8; s.buffer = b; s.connect(v).connect(music.voice); s.start(at + 0.05); ahead.push(s); s.onended = () => { ahead = ahead.filter((x) => x !== s); };
  },
  still() { for (const s of ahead) try { s.stop(); } catch { /* already over */ } ahead = []; if (music) music.bus.breath.gain.setTargetAtTime(0, ctx.currentTime, 0.12); },
  // Speaks a recorded line on the same clock as the music, so pausing stops both in the same instant. False: no recording.
  async say(id, still) {
    const b = await line(id); if (!b || !music) return false; if (!still()) return true;
    this.hush(0.25); const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + 0.35; s.buffer = b; s.connect(g).connect(music.voice); music.speaking(true); s.start(t);
    const me = (talking = { s, g }); s.onended = () => { if (talking === me) { talking = null; music.speaking(false); } }; return true;
  },
  hush(secs = 0.3) { if (!talking) return; const { s, g } = talking, t = ctx.currentTime; talking = null; g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + secs); s.stop(t + secs + 0.02); music.speaking(false); },
  stop(fade = 3) { if (!timer) return; clearInterval(timer); timer = null; music.mix({}, fade); rest = setTimeout(() => ctx.suspend(), fade * 2000 + 4000); },
  cut() { clearInterval(timer); timer = null; ctx?.suspend(); },           // it ended while out of sight: no fade is needed
  pause() { ctx?.suspend(); }, resume() { ctx?.resume(); },
  // While the phone's own player has taken over, this one is silent and its clock stands still.
  hide() { if (!music) return; music.master.gain.setTargetAtTime(0, ctx.currentTime, 0.06); setTimeout(() => { if (this.hidden) ctx.suspend(); }, 250); this.hidden = true; this.hush(0.1); this.still(); },
  show() { this.hidden = false; if (music) { music.master.gain.cancelScheduledValues(ctx.currentTime); music.master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.15); } },
};
