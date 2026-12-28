// Everything the app remembers, on this phone only.
const KEY = 'akasha', fresh = () => ({ lang: null, seen: false, goal: null, prepared: false, told: {}, remind: null, live: null, ending: null, pace: true, dim: true, top: 0, health: {}, level: 0, levelSince: Date.now(), started: Date.now(), journal: [], checks: [], mins: {}, voice: true, raga: 'auto', sound: { tanpura: 0.6, flute: 0.5, om: 0, river: 0.25, rain: 0 } });
let state;
try { state = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { state = fresh(); }
export const S = state;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or off: the app still works, it just forgets */ } };
// The language belongs to the person holding the phone, so neither a copy nor a clean start changes it.
export const replace = (next) => { const { lang } = S; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh(), next, { lang }); save(); };
export const erase = () => { const { lang } = S; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh(), { lang }); try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } };
