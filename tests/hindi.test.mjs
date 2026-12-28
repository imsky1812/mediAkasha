import test from 'node:test';
import assert from 'node:assert/strict';
import { SAID, SHOWN } from '../www/js/hi.js';
import { setLang, tr, said, dot, missed } from '../www/js/lang.js';
import { LEVELS, PRACTICES, TEACHER_ONLY, CHOOSE_TEACHER, CHAKRAS, MUDRAS, RAGAS, HEALTH, STOP, HELPLINES, TOPICS } from '../www/js/data.js';
import { GIST, NEEDS, START, TOUR } from '../www/js/guide.js';
import { PICS } from '../www/js/pics.js';
import { MORE, POOLS, OPENINGS, RETURNS, SLEEP_RETURNS, BREATH_WORDS } from '../www/js/script.js';
import fs from 'node:fs';
import { plan, breathCues, speakTime, voiceId } from '../www/js/session.js';
import { VOICE } from '../www/js/voice.js';
import { healthBlock, healthNotes, careBlock } from '../www/js/rules.js';

const spoken = [...new Set([...PRACTICES.flatMap((p) => [...p.intro, ...p.mid]), ...OPENINGS, ...RETURNS.flat(), ...SLEEP_RETURNS.flat(), ...Object.values(BREATH_WORDS), ...Object.values(POOLS).flat(), ...Object.values(MORE).flat(2)])];
const hindi = (s) => SAID[s];
const inHindi = (f) => { setLang('hi'); missed.clear(); try { f(); return [...missed]; } finally { setLang('en'); missed.clear(); } };

test('every spoken line has Hindi, and nothing is left over', () => {
  assert.deepEqual(spoken.filter((s) => !SAID[s]), []); const now = new Set(spoken); assert.deepEqual(Object.keys(SAID).filter((s) => !now.has(s)), []);
  for (const h of Object.values(SAID)) { assert.doesNotMatch(h, /[A-Za-z]/, h); assert.match(h, /[।?]$|^[^ ।?]+( [^ ।?]+)*$/, h); assert.ok(h.length <= 160, h); }
});
test('Hindi never says whether the listener is a man or a woman', () => { for (const h of Object.values(SAID)) assert.doesNotMatch(h, /आप [^।]*(रहे|रही|सकते|सकती|करते|करती) (हो|है)(?!ं)/, h); });

test('everything in the data has Hindi for the screen', () => {
  const lines = [...PRACTICES.flatMap((p) => [p.name, p.about, p.source, ...p.steps, GIST[p.id]]), ...LEVELS.flatMap((l) => [l.name, l.aim, l.back, ...(l.ready ?? [])]), ...TEACHER_ONLY.flatMap((x) => [x.name, x.text]), ...CHOOSE_TEACHER, ...HEALTH.map((h) => h.q), ...Object.values(STOP).flat(), ...HELPLINES.flatMap((h) => [h.name, h.where]),
    ...CHAKRAS.flatMap((c) => [c.name, c.at, c.mean, c.oldName, c.element, c.with, c.modernSays]), ...MUDRAS.flatMap((m) => [m.name, m.mean[0].toUpperCase() + m.mean.slice(1), m.warn, ...m.how]), ...RAGAS.flatMap((r) => [r.name, r.mood]), ...[...TOPICS, ...START].flatMap((x) => [x.name, x.lead, ...x.parts.flat()]), ...NEEDS.flatMap((n) => [n.name, n.goal, n.sub]), ...TOUR.flatMap(([, a, b]) => [a, b]), ...Object.values(PICS).flatMap((p) => [p.name, p.short, p.what, p.at, p.alt, p.note])];
  assert.deepEqual(inHindi(() => lines.filter(Boolean).forEach(tr)), []);
});
test('every safety message has Hindi', () => {
  const now = 1e12, off = { level: 7, journal: [], checks: [] }, odd = [1, 2].map((d) => ({ at: now - d * 864e5, feel: 'shaken' })), bad = (n, u) => Array.from({ length: n }, (_, i) => ({ at: now - (n - i) * 1e6, sleep: 1, mood: 1, unreal: u, coping: 1 }));
  const states = [{ ...off, checks: bad(1, 2) }, { ...off, checks: bad(2, 1) }, { ...off, checks: bad(1, 1) }, { ...off, journal: odd }];
  const said_ = PRACTICES.flatMap((p) => [healthBlock(p, { crisis: true }), ...HEALTH.flatMap((h) => [healthBlock(p, { [h.id]: true }), ...healthNotes(p, { [h.id]: true })]), ...states.map((s) => careBlock(p, s, now))]).filter(Boolean);
  assert.ok(new Set(said_).size > 15); assert.deepEqual(inHindi(() => said_.forEach(tr)), []);
});
test('numbers survive, in the order Hindi needs', () => {
  for (const [en, hi] of Object.entries(SHOWN)) if (en.includes('#')) { const n = en.match(/#/g).length, m = (hi.match(/#|\{\d\}/g) ?? []).length; if (!/Kokoro|Chatterbox/.test(en)) assert.equal(m, n, en); }
  setLang('hi'); try { assert.equal(tr('Begin 15 minutes'), '15 मिनट शुरू करें'); assert.match(tr('2 of 3 so far.'), /3 में से 2/); assert.equal(dot('Lie down and let go'), 'लेट जाइए और छोड़ दीजिए।'); assert.equal(tr(' Back '), ' वापस '); } finally { setLang('en'); }
  assert.equal(tr('Back'), 'Back'); assert.equal(said(spoken[0]), spoken[0]);
});
test('Hindi sessions keep the same shape, and no line runs into the next', () => {
  setLang('hi'); try {
    for (const p of PRACTICES) for (const m of p.mins) for (const seed of [0, 7]) {
      const s = plan(p, m, { seed, say: said }), e = plan(p, m, { seed });
      assert.equal(s.total, e.total); assert.ok(s.cues.every((c) => /[ऀ-ॿ]/.test(c.text)), p.id); assert.ok(s.cues.at(-1).t + speakTime(s.cues.at(-1).text) <= s.total + 1, `${p.id} ${m}`);
      s.cues.slice(1).forEach((c, i) => assert.ok(c.t >= s.cues[i].t + speakTime(s.cues[i].text), `${p.id} ${m}: ${c.text}`));
      for (const w of breathCues(p, s, said)) assert.ok(!w.word || /[ऀ-ॿ]/.test(w.word));
    }
  } finally { setLang('en'); }
});
test('every Hindi line has a recording, and it fits', () => {
  assert.deepEqual(Object.values(SAID).filter((h) => !VOICE[voiceId(h)] || !fs.existsSync(new URL(`../www/voice/${voiceId(h)}.ogg`, import.meta.url))), []);
  for (const p of PRACTICES) for (const m of p.mins) for (const seed of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const pl = plan(p, m, { seed, say: hindi }), id = `${p.id} ${m} min, seed ${seed}`, len = (t) => VOICE[voiceId(t)];
    pl.cues.forEach((c, i) => assert.ok(c.t + 0.35 + len(c.text) + 0.4 < (pl.cues[i + 1]?.t ?? pl.total), `${id}: "${c.text}" runs on`));
    for (const c of p.breath ? breathCues(p, pl, hindi).filter((x) => x.word) : []) { assert.ok(len(c.word) < c.secs, `${id}: "${c.word}" is longer than the breath`); for (const l of pl.cues) assert.ok(c.t + 0.05 + len(c.word) < l.t + 0.35 || c.t > l.t + 0.35 + len(l.text), `${id}: "${c.word}" over "${l.text}"`); }
  }
});
