// The iPhone soon freezes a page whose app is out of sight, and its sound with it. So the phone has a second player, outside the page.
// This gives it everything ahead of time: the music as a loop, the bowl, bell and breaths as clips, and a timetable of what comes when.
import { Music, store } from './sound.js';
const RATE = 24000, LONG = 150, SHORT = 30, SEAM = 8, WARM = 10, nap = (ms) => new Promise((r) => setTimeout(r, ms));
const offline = (secs) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(secs * RATE), RATE);
const text = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8190) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8190)); return btoa(s); };

/** A loop without a join you can hear: what follows the end is mixed into the beginning. */
export async function loop(raga, levels, LOOP = LONG) {
  const c = offline(WARM + LOOP + SEAM), m = new Music(c, { raga, seed: (Date.now() % 1e6) + 1, store }); m.mix(levels, 0.01, 0); m.schedule(WARM + LOOP + SEAM - 2);
  const b = await c.startRendering(), a = WARM * RATE, n = LOOP * RATE, x = SEAM * RATE;
  return [0, 1].map((ch) => { const d = b.getChannelData(ch), o = d.slice(a, a + n); for (let i = 0; i < x; i++) { const u = i / x; o[i] = o[i] * Math.sqrt(u) + d[a + n + i] * Math.sqrt(1 - u); } return o; });
}
const breath = (c) => `breath:${c.secs}:${c.inhale ? 1 : 0}:${c.side || ''}`;
async function clip(key) {
  const [kind, secs, inhale, side] = key.split(':'), c = offline(kind === 'bowl' ? 13 : kind === 'bell' ? 7 : +secs + 2.5), m = new Music(c, { store });
  if (kind === 'breath') m.breath(0.01, +secs, inhale === '1', side || undefined); else m[kind](0.01);
  const b = await c.startRendering(); return [b.getChannelData(0), b.getChannelData(1)];
}

/** The timetable of a session: what the page itself would play, second by second. */
export function timetable({ pl, b, quiet, voice, idOf }) {
  const events = [], turn = pl.cues.find((c) => c.part === 'return'), end = pl.total + 6, level = [];
  if (voice) for (const c of pl.cues) events.push({ t: c.t, voice: idOf(c.text), gain: 1.03 });
  for (const c of b) { events.push({ t: c.t, clip: breath(c), gain: 1 }); if (voice && c.word) events.push({ t: c.t + 0.05, voice: idOf(c.word), gain: 0.83 }); }
  events.push({ t: 0.4, clip: 'bowl', gain: 1 }); if (!pl.sleep) { if (turn) events.push({ t: turn.t, clip: 'bowl', gain: 1 }); events.push({ t: pl.total, clip: 'bell', gain: 1 }); }
  if (quiet) { level.push([pl.midFrom, 0, 20]); if (turn) level.push([turn.t, 1, 8]); }
  const fade = pl.sleep ? 45 : 5; level.push([end, 0, fade]);
  return { events: events.sort((x, y) => x.t - y.t), level, total: pl.total, stop: end + fade + 1 };
}

export class Away {
  constructor(phone) { this.phone = phone; this.sent = new Set(); this.want = null; this.work = Promise.resolve(); }
  /** plan: a timetable, or null when nothing is playing. at: where in it we are now. */
  follow(plan, at = 0, music = null) {
    clearTimeout(this.id);
    const key = music && Object.values(music.levels).some((v) => v > 0) ? `${music.raga}|${JSON.stringify(music.levels)}` : ''; this.phone.plan(plan ? JSON.stringify({ ...plan, bed: key }) : '', at); this.want = plan ? key : null; if (!plan) return;
    const clips = [...new Set(plan.events.map((e) => e.clip).filter(Boolean))].filter((k) => !this.sent.has(k));
    this.id = setTimeout(() => { this.work = this.work.then(async () => {
      const bed = async (secs) => { if (key && key !== this.bed && this.want === key) { await this.send(key, await loop(music.raga, music.levels, secs), () => this.want !== key); if (this.want === key && secs === LONG) this.bed = key; } };
      await bed(SHORT);                                                     // a short one first, in case the phone is locked at once
      for (const k of clips) if (!this.sent.has(k)) { await this.send(k, await clip(k)); this.sent.add(k); }
      await bed(LONG);
    }).catch((e) => { window.awayProblem = String(e); }); }, 1200);          // if this fails, the phone goes on without music
  }
  async send(key, [l, r], stop = () => false) {
    for (let i = 0, step = RATE * 4; i < l.length; i += step) {
      if (stop()) return; const n = Math.min(step, l.length - i), o = new Int16Array(n * 2); for (let k = 0; k < n; k++) { o[2 * k] = Math.max(-1, Math.min(1, l[i + k])) * 32767; o[2 * k + 1] = Math.max(-1, Math.min(1, r[i + k])) * 32767; }
      this.phone.piece(key, text(new Uint8Array(o.buffer)), i === 0, i + step >= l.length); await nap(document.hidden ? 0 : 25);
    }
  }
}
