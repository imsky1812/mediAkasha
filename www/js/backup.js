// A copy of everything, for a new phone. Reading one back trusts nothing in the file.
import { PRACTICES, HEALTH, RAGAS } from './data.js';
import { NEEDS } from './guide.js';

export const pack = (s) => JSON.stringify({ app: 'akasha', version: 1, saved: Date.now(), state: { ...s, live: null } });

const num = (v, lo, hi, or) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const FEEL = ['steady', 'tired', 'spacey', 'shaken'];
/** The saved state, cleaned, or null when the text is not a copy from this app. */
export function unpack(text, now = Date.now()) {
  let x; try { x = JSON.parse(text); } catch { return null; }
  const s = x?.app === 'akasha' && x.state; if (!s || typeof s !== 'object' || !Array.isArray(s.journal)) return null;
  const ids = new Set(PRACTICES.map((p) => p.id)), level = Math.round(num(s.level, 0, 7, 0));
  const journal = s.journal.filter((j) => j && ids.has(j.id) && Number.isFinite(j.at)).slice(-5000).map((j) => ({ id: j.id, level: PRACTICES.find((p) => p.id === j.id).level, at: num(j.at, 0, now, now), min: Math.round(num(j.min, 0, 120, 0)), feel: FEEL.includes(j.feel) ? j.feel : undefined, note: typeof j.note === 'string' && j.note ? j.note.slice(0, 600) : undefined }));
  const checks = (Array.isArray(s.checks) ? s.checks : []).filter((c) => c && Number.isFinite(c.at)).slice(-500).map((c) => ({ at: num(c.at, 0, now, now), ...Object.fromEntries(['sleep', 'mood', 'unreal', 'coping'].map((k) => [k, Math.round(num(c[k], 0, 2, 0))])) }));
  const mins = Object.fromEntries(PRACTICES.filter((p) => p.mins.includes(s.mins?.[p.id])).map((p) => [p.id, s.mins[p.id]]));
  const sound = Object.fromEntries(['tanpura', 'flute', 'om', 'river', 'rain'].map((k, i) => [k, num(s.sound?.[k], 0, 1, [0.6, 0.5, 0, 0.25, 0][i])]));
  return { seen: true, toured: true, prepared: !!s.prepared, told: { breath: !!s.told?.breath }, goal: NEEDS.some((n) => n.id === s.goal) ? s.goal : null, health: Object.fromEntries(HEALTH.filter((h) => s.health?.[h.id] === true).map((h) => [h.id, true])),
    level, top: Math.round(num(s.top, level, 7, level)), levelSince: num(s.levelSince, 0, now, now), started: num(s.started, 0, now, now), journal, checks, mins, sound, voice: s.voice !== false, pace: s.pace !== false, dim: s.dim !== false, ending: ['wake', 'sleep'].includes(s.ending) ? s.ending : null, raga: RAGAS.some((r) => r.id === s.raga) ? s.raga : 'auto', remind: null, live: null };
}
