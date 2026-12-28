// Session timing as pure functions of t (seconds), the same rule vawe uses for film.
import { clamp01, easeInOutSine } from './vendor/vawe/curves.js';
import { OPENINGS, RETURNS, SLEEP_RETURNS, MORE, POOLS, POOL_OF, PACE, FLOW, BREATH_WORDS } from './script.js';
import { VOICE } from './voice.js';

// The recording of a line is named after its words, so a changed line never plays an old recording.
export function voiceId(text) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); }

export const speakTime = (s) => Math.max(3, VOICE[voiceId(s)] ?? s.length / 11);   // the real length, or about 11 letters a second

// The same seed always gives the same session, so one that was stopped can go on where it was.
function random(seed) { let a = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(xs, r) { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const some = (xs, k, r) => (k >= xs.length ? xs : shuffle(xs.map((_, i) => i), r).slice(0, k).sort((a, b) => a - b).map((i) => xs[i]));   // k of them, still in order
const talk = (xs) => xs.reduce((s, x) => s + speakTime(x), 0);

/** Every line of a session and when it is said. seed changes what is added; sleep ends it without waking anyone; say turns a line into the listener's language, so it is timed as it will be heard. */
export function plan(p, minutes, { sleep = !!p.sleep, seed = 0, say = (s) => s } = {}) {
  const total = minutes * 60, r = random(seed), end = (sleep ? SLEEP_RETURNS : RETURNS)[seed % 3].map(say), n = p.mid.length, cues = [];
  let t = 4;
  for (const text of [...(total >= 300 && p.id !== 'ground' ? [OPENINGS[seed % OPENINGS.length]] : []), ...p.intro].map(say)) { cues.push({ t, text, part: 'intro' }); t += speakTime(text) + (total <= 300 ? 3.5 : 5); }
  const gap = total <= 240 ? 2 : 6, closing = talk(end) + gap * end.length + 4, returnAt = total - closing, room = returnAt - t, midFrom = t;

  // How many lines to add to each step: enough to keep the pace, first the step's own, then shared ones.
  const more = p.mid.map((_, i) => (MORE[p.id]?.[i] ?? []).map(say)), pool = shuffle((POOLS[POOL_OF[p.id]] ?? []).map(say), r), flow = FLOW[p.id], add = more.map(() => 0);
  let want = flow ? Math.round(room / flow.pace) - n : n * (Math.ceil(room / n / PACE[p.level] - 0.25) - 1), shared = pool.length;
  for (const i of flow?.full ?? []) { const k = Math.min(want, more[i].length); add[i] = Math.max(0, k); want -= add[i]; }
  for (; want > 0; want--) {
    const open = add.map((k, i) => i).filter((i) => !(flow?.full.includes(i)) && (add[i] < more[i].length || (shared && !(flow && more.some((m, j) => add[j] < m.length))))); if (!open.length) break;
    const i = open.reduce((a, b) => ((add[b] + 1) / (flow ? 1 + more[b].length : 1) < (add[a] + 1) / (flow ? 1 + more[a].length : 1) ? b : a));
    if (add[i] >= more[i].length) shared--; add[i]++;
  }
  const all = n + add.reduce((a, b) => a + b, 0); let from = t;
  p.mid.map(say).forEach((text, i) => {
    const w = flow ? (room * (1 + add[i])) / all : room / n, lead = p.breath && !i ? Math.min(0.45 * w, 2 * (p.breath.in + p.breath.out) + 0.5) : Math.min(0.15 * w, 6);
    const own = some(more[i], add[i], r), lines = [text, ...own, ...pool.splice(0, add[i] - own.length)];
    while (lines.length > 1 && (w - lead - talk(lines)) / lines.length < 7) lines.pop();                    // never crowded
    const quiet = (w - lead - talk(lines)) / lines.length; let at = from + lead;
    lines.forEach((x, k) => { cues.push({ t: at, text: x, part: k ? 'more' : 'mid', i }); at += speakTime(x) + quiet; });
    from += w;
  });
  let at = returnAt;
  for (const text of end) { cues.push({ t: at, text, part: 'return' }); at += speakTime(text) + gap; }
  return { total, returnAt, midFrom, cues, sleep };
}

// Which middle step is current: { i, u } with u running 0..1 inside it. i is -1 before the first.
export function stepAt(pl, t, n) {
  const x = ((t - pl.midFrom) / (pl.returnAt - pl.midFrom)) * n;
  if (x < 0) return { i: -1, u: 0 };
  const i = Math.min(n - 1, Math.floor(x));
  return { i, u: clamp01(x - i) };
}

export function breathAt(t, b) {
  const len = b.in + b.out, k = Math.floor(t / len), x = t - k * len, inhale = x < b.in;
  const u = inhale ? x / b.in : (x - b.in) / b.out;
  const full = inhale ? easeInOutSine(u) : 1 - easeInOutSine(u);
  let side = null;                                       // in left, out right, in right, out left
  if (b.alt) side = (k % 2 === 0) === inhale ? 'left' : 'right';
  return { inhale, u, full, side, round: k, left: Math.ceil(inhale ? b.in - x : len - x) };
}
// A resting breath for scenes with no set rhythm.
export const REST = { in: 4.5, out: 6 };

/** The breath as something to hear, so eyes can stay closed: one sound for each in and out, and words now and then. */
export function breathCues(p, pl, say = (s) => s) {
  const b = p.breath; if (!b) return [];
  const out = [], len = b.in + b.out, n = p.mid.length, busy = pl.cues.map((c) => [c.t - 0.4, c.t + 0.35 + speakTime(c.text) + 0.4]); let since = 0;
  for (let k = 0; pl.midFrom + (k + 1) * len <= pl.returnAt; k++) {
    const t0 = pl.midFrom + k * len; if (p.hush?.includes(stepAt(pl, t0, n).i) || p.hush?.includes(stepAt(pl, t0 + len, n).i)) continue;    // a step for listening
    const free = !busy.some(([a, z]) => a < t0 + b.in + 2.4 && z > t0), aloud = free && (k < 4 || since >= 5); since = aloud ? 0 : since + 1;
    for (const inhale of [true, false]) {
      const t = inhale ? t0 : t0 + b.in, side = breathAt(t - pl.midFrom + 0.01, b).side, word = p.words?.[inhale ? 0 : 1] ?? `${inhale ? 'in' : 'out'}${side ?? ''}`;
      out.push({ t, secs: inhale ? b.in : b.out, inhale, side, word: aloud ? say(BREATH_WORDS[word]) : null });
    }
  }
  return out;
}
