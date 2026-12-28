// Who may do what, and when. Pure functions, so tests can cover every case.
import { LEVELS, PRACTICES } from './data.js';

// health answer -> test on a practice -> reason shown to the person
const BLOCKS = [
  ['psychosis', (p) => !p.tags.includes('ground'), 'With a history of psychosis, bipolar disorder or mania, only grounding practices are open here. Ask your clinician before going further.'],
  ['dissociation', (p) => p.tags.includes('boundary'), 'This loosens the sense of the body, which can make feelings of unreality worse.'],
  ['epilepsy', (p) => p.id === 'trataka' || p.level === 7, 'Fixed gazing and broken sleep can be a risk with epilepsy.'],
  ['heart', (p) => p.tags.includes('inversion'), 'Raising the legs or turning upside down is not advised with heart disease, high blood pressure or a past stroke.'],
  ['eyes', (p) => p.tags.includes('gaze') || p.tags.includes('inversion'), 'This can strain the eyes or raise the pressure in them.'],
  ['pregnant', (p) => p.tags.includes('pelvic') || p.tags.includes('inversion'), 'Leave this one until after pregnancy.'],
  ['lowmood', (p) => p.tags.includes('lowmood'), 'The manual this comes from advises against it during depression.'],
  ['minor', (p) => p.level > 2, 'Levels 0 to 2 are open to people under 18.'],
  ['sleep', (p) => p.level === 7, 'Dream practices disturb sleep. Leave them while your sleep is poor.'],
];

export function healthBlock(p, health = {}) {
  if (health.crisis) return 'Please talk to someone now. Practice can wait.';
  const hit = BLOCKS.find(([k, test]) => health[k] && test(p));
  return hit ? hit[2] : null;
}

export const BREATH_SAFETY = 'Sit or lie down. Never do this while driving, or in or near water. If you feel dizzy, breathe normally.';
export function healthNotes(p, health = {}) {
  const n = p.tags.includes('breathwork') ? [BREATH_SAFETY] : [];
  if (health.trauma && (p.level >= 2 || p.id === 'breath')) n.push('Keep your eyes open if that feels safer, and skip any part you like.');
  if (health.pregnant && ['nidra', 'shavasana', 'scan', 'float', 'threshold', 'beyond', 'dream'].includes(p.id)) n.push('Lie on your side, not your back.');
  if (health.lungs && p.tags.includes('breathwork')) n.push('Keep it gentle. Stop if your chest feels tight, and keep your inhaler near.');
  if (health.dissociation && p.tags.includes('inward')) n.push('Keep it short, with your eyes open.');
  return n;
}

export function lengths(p, health = {}, gentle = false) {
  if (!gentle && !(health.dissociation && p.tags.includes('inward'))) return p.mins;
  const short = p.mins.filter((m) => m <= 15);
  return short.length ? short : [p.mins[0]];
}

// A level is closed for good while a health answer rules out all of its practices.
export function levelHealthBlock(n, health = {}) {
  const ps = PRACTICES.filter((p) => p.level === n);
  if (!ps.length) return null;
  const reasons = ps.map((p) => healthBlock(p, health));
  return reasons.every(Boolean) ? reasons[0] : null;
}

const DAY = 864e5;
// Different days of practice before a level can open the next one. Levels are earned by practising, not by tapping.
export const NEED = [1, 3, 4, 6, 6, 8, 10];
const dayOf = (at) => new Date(at).toDateString();
export function readiness(state, now) {
  const n = state.level, L = LEVELS[n], since = state.levelSince || 0;
  const days = Math.floor((now - (state.levelSince || now)) / DAY), mine = state.journal.filter((j) => j.at >= since && j.level >= n && (j.min ?? 5) >= 3);
  const done = new Set(mine.map((j) => dayOf(j.at))).size, need = n < (state.top ?? n) ? 1 : NEED[n] ?? 1;      // a level reached before opens again after one day
  return { next: n < 7 ? n + 1 : null, days, sits: mine.length, done, need, enough: done >= need, suggested: L.weeks * 7, early: days < L.weeks * 7, questions: L.ready };
}
// The research asks for the health questions again before the stronger levels.
export const ASK_AGAIN = [3, 5, 6, 7];

/** How careful to be right now: help, back, unsettled (grounding only), gentle (no boundary work, short sits) or fine. */
export function care(s, now = Date.now()) {
  const w = weekly(s.checks || []); if (w === 'help' || w === 'back') return w;
  const checked = w === 'fine' ? s.checks.at(-1).at : 0, days = new Map();              // a good check-in clears the slate
  const recent = (s.journal || []).filter((j) => j.at > Math.max(checked, now - 14 * DAY)), odd = (j) => j.feel === 'spacey' || j.feel === 'shaken';
  for (const j of recent) days.set(dayOf(j.at), (days.get(dayOf(j.at)) || 0) || +odd(j));
  if ([...days.values()].slice(-3).reduce((a, b) => a + b, 0) >= 2) return 'unsettled';
  return w === 'watch' || recent.some((j) => odd(j) && now - j.at < 1.5 * DAY) ? 'gentle' : 'fine';
}
export function careBlock(p, s, now) {
  const c = care(s, now);
  if (c === 'help' && p.level > 0) return 'Your last check-in was hard. Only grounding is open until a check-in is easier.';
  if (c === 'back' && !p.tags.includes('ground')) return 'Your last two check-ins were hard. Only gentle sessions are open until a check-in is easier.';
  if (c === 'unsettled' && !p.tags.includes('ground')) return 'You have felt spacey or shaken more than once lately. Only gentle sessions are open until that settles.';
  if (c === 'gentle' && (p.tags.includes('boundary') || p.level === 7)) return 'Things have been a little rough lately. Leave this one for a few days.';
  return null;
}

// Levels 0 to 2 are gentle, so anyone may try them. The research asks for more care after dissociation, trauma or hard weeks: then it goes strictly by level.
export const TRY = 2;
export const freeUpTo = (s) => (s.health?.dissociation || s.health?.trauma || ['back', 'help', 'unsettled'].includes(care(s)) ? s.level : Math.max(TRY, s.level));
export const isOpen = (p, state) => p.level <= freeUpTo(state) && !careBlock(p, state);

// Research section 7.4: two bad weeks in a row means step back; the strongest signs mean stop and get help.
export function weekly(checks) {
  const last = checks.at(-1);
  if (!last) return 'none';
  if (last.unreal === 2 || last.coping === 2) return 'help';
  const bad = (c) => c && c.sleep + c.mood + c.unreal + c.coping >= 3;
  if (bad(last) && bad(checks.at(-2))) return 'back';
  return bad(last) ? 'watch' : 'fine';
}
// After a hard check-in the next one comes sooner, and never waits for sessions: it is the way out.
export const checkDue = (state, now) => { const c = care(state, now), since = now - (state.checks.at(-1)?.at ?? state.started); return c === 'unsettled' || (['help', 'back'].includes(c) ? since >= 2 * DAY : state.journal.length >= 3 && since >= 7 * DAY); };
