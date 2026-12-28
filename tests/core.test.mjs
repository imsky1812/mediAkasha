import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, PRACTICES, CHAKRAS, RAGAS, ragaAt, HEALTH, TOPICS } from '../www/js/data.js';
import { healthBlock, healthNotes, lengths, levelHealthBlock, readiness, weekly, checkDue, care, isOpen, NEED } from '../www/js/rules.js';
import { plan, breathAt, stepAt, speakTime, breathCues, voiceId } from '../www/js/session.js';
import { MORE, POOLS, POOL_OF, OPENINGS, RETURNS, SLEEP_RETURNS, BREATH_WORDS } from '../www/js/script.js';
import { VOICE } from '../www/js/voice.js';
import { pack, unpack } from '../www/js/backup.js';
import fs from 'node:fs';
import { SIT, CROPS, BODY } from '../www/js/light.js';

test('content is complete', () => {
  assert.equal(LEVELS.length, 9);
  assert.equal(new Set(PRACTICES.map((p) => p.id)).size, PRACTICES.length);
  for (let n = 0; n < 8; n++) assert.ok(PRACTICES.some((p) => p.level === n), `level ${n}`);
  assert.ok(!PRACTICES.some((p) => p.level === 8), 'level 8 is never guided');
  for (const p of PRACTICES) for (const k of ['sa', 'source', 'about']) assert.ok(p[k], `${p.id}.${k}`);
  for (const t of TOPICS) if (t.go) assert.ok(PRACTICES.find((p) => p.id === t.go));
});
test('petal letters match petal counts', () => {
  for (const c of CHAKRAS.slice(0, 6)) assert.equal(c.letters.split(' ').length, c.petals, c.name);
});
test('every practice has a picture, and the body scan has a place for every cue', () => {
  for (const p of PRACTICES) { assert.ok(SIT[p.id], p.id); assert.ok(CROPS[SIT[p.id][0]], p.id); }
  assert.equal(BODY.length, PRACTICES.find((p) => p.id === 'scan').mid.length);
});
test('no guided practice holds the breath', () => {
  for (const p of PRACTICES) if (p.breath) assert.deepEqual(Object.keys(p.breath).filter((k) => !['in', 'out', 'alt'].includes(k)), [], p.id);
});
test('every plan at every length: ordered, no overlapping speech, always returns', () => {
  for (const p of PRACTICES) for (const m of p.mins) {
    const pl = plan(p, m), id = `${p.id} ${m}`;
    pl.cues.forEach((c, i) => { const nx = pl.cues[i + 1]; if (nx) assert.ok(nx.t - c.t >= speakTime(c.text), `${id}: "${c.text}" ${(nx.t - c.t).toFixed(1)}s`); });
    const last = pl.cues.at(-1);
    assert.equal(last.part, 'return'); assert.ok(last.t + speakTime(last.text) <= pl.total, id);
  }
});
test('breath is smooth and alternate nostrils go L-in R-out R-in L-out', () => {
  const b = { in: 4, out: 6, alt: true };
  assert.deepEqual([1, 5, 11, 15].map((t) => breathAt(t, b)).map((x) => [x.inhale, x.side]), [[true, 'left'], [false, 'right'], [true, 'right'], [false, 'left']]);
  for (let t = 0; t < 40; t += 0.02) assert.ok(Math.abs(breathAt(t + 0.02, b).full - breathAt(t, b).full) < 0.02);
});
test('steps cover the middle', () => {
  const p = PRACTICES.find((x) => x.id === 'chakras'), pl = plan(p, 15);
  assert.equal(stepAt(pl, 0, 8).i, -1); assert.equal(stepAt(pl, pl.midFrom + 1, 8).i, 0); assert.equal(stepAt(pl, pl.total, 8).i, 7);
});
const P = (id) => PRACTICES.find((p) => p.id === id);
test('health answers close what the research says', () => {
  assert.ok(PRACTICES.every((p) => healthBlock(p, { crisis: true })));
  assert.ok(healthBlock(P('float'), { psychosis: true })); assert.equal(healthBlock(P('ground'), { psychosis: true }), null);
  for (const id of ['float', 'empty', 'beyond']) assert.ok(healthBlock(P(id), { dissociation: true }), id);
  assert.ok(healthBlock(P('trataka'), { epilepsy: true })); assert.ok(healthBlock(P('legs'), { eyes: true }));
  assert.ok(healthBlock(P('root'), { pregnant: true })); assert.ok(healthBlock(P('slow'), { minor: true }));
  assert.ok(healthBlock(P('dream'), { sleep: true })); assert.deepEqual(lengths(P('nidra'), { dissociation: true }), [15]);
  assert.ok(levelHealthBlock(6, { psychosis: true })); assert.equal(levelHealthBlock(6, {}), null);
  for (const p of PRACTICES) assert.equal(healthBlock(p, {}), null);
  assert.equal(HEALTH.length, 12);
});
test('readiness and weekly check', () => {
  const now = 1e12, D = 864e5, s = { level: 1, levelSince: now - 10 * D, started: now - 30 * D, checks: [], journal: [{ level: 1, at: now - D }, { level: 0, at: now - D }, { level: 1, at: now - 20 * D }] };
  const r = readiness(s, now); assert.deepEqual([r.days, r.sits, r.early, r.next], [10, 1, true, 2]);
  assert.equal(readiness({ ...s, level: 7 }, now).next, null); assert.ok(checkDue(s, now));
  const bad = { sleep: 2, mood: 1, unreal: 0, coping: 0 }, ok = { sleep: 0, mood: 0, unreal: 0, coping: 0 };
  assert.deepEqual([weekly([]), weekly([ok]), weekly([ok, bad]), weekly([bad, bad]), weekly([{ ...ok, unreal: 2 }])], ['none', 'fine', 'watch', 'back', 'help']);
});
test('a raga for every hour', () => { for (let h = 0; h < 24; h++) assert.equal(RAGAS.filter((r) => (r.from < r.to ? h >= r.from && h < r.to : h >= r.from || h < r.to)).length, 1, h); assert.equal(ragaAt(2).id, 'malkauns'); });

const PLANS = PRACTICES.flatMap((p) => p.mins.flatMap((m) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((seed) => [!!p.sleep, true].map((sleep) => ({ p, m, seed, sleep, pl: plan(p, m, { seed, sleep }) })))));
test('every spoken line has a recording', () => {
  const all = [...PRACTICES.flatMap((p) => [...p.intro, ...p.mid]), ...OPENINGS, ...RETURNS.flat(), ...SLEEP_RETURNS.flat(), ...Object.values(BREATH_WORDS), ...Object.values(POOLS).flat(), ...Object.values(MORE).flat(2)];
  for (const x of all) assert.ok(VOICE[voiceId(x)] && fs.existsSync(new URL(`../www/voice/${voiceId(x)}.ogg`, import.meta.url)), `no recording: ${x}`);
  for (const p of PRACTICES) { assert.equal(MORE[p.id]?.length, p.mid.length, p.id); if (POOL_OF[p.id]) assert.ok(POOLS[POOL_OF[p.id]], p.id); }
});
test('no line runs into the next, whatever is added', () => {
  for (const { p, m, seed, pl } of PLANS) pl.cues.forEach((c, i) => { const next = pl.cues[i + 1]?.t ?? pl.total, len = VOICE[voiceId(c.text)]; assert.ok(c.t + 0.35 + len + 0.4 < next, `${p.id} ${m} min, seed ${seed}: "${c.text}" (${len} s) runs on after ${(next - c.t).toFixed(1)} s`); });
});
test('long sessions stay guided, and no two are the same', () => {
  const most = [60, 60, 60, 75, 90, 95, 110, 110];
  for (const { p, m, seed, pl } of PLANS) {
    let quiet = 0; pl.cues.forEach((c, i) => { quiet = Math.max(quiet, (pl.cues[i + 1]?.t ?? pl.total) - c.t - speakTime(c.text)); }); assert.ok(quiet <= most[p.level], `${p.id} ${m} min, seed ${seed}: ${Math.round(quiet)} s of silence`);
    const said = pl.cues.map((c) => c.text); assert.equal(new Set(said).size, said.length, `${p.id} ${m} min says a line twice`);
    assert.deepEqual(pl.cues.filter((c) => c.part === 'mid').map((c) => c.text), p.mid, `${p.id}: every step is there, in order`);
  }
  for (const p of PRACTICES) { const say = (seed) => plan(p, p.mins.at(-1), { seed }).cues.map((c) => c.text).join('|'); assert.notEqual(say(1), say(2), p.id); assert.equal(say(3), say(3), p.id); }
});
test('yoga nidra goes round the whole body', () => {
  const said = plan(P('nidra'), 15, { seed: 1 }).cues.map((c) => c.text); for (const x of MORE.nidra.slice(0, 3).flat()) assert.ok(said.includes(x), x);
});
test('the breath can be followed with closed eyes', () => {
  for (const { p, m, pl } of PLANS.filter((x) => x.p.breath)) {
    const cues = breathCues(p, pl), id = `${p.id} ${m} min`; assert.ok(cues.length > 10, id); assert.ok(cues.filter((c) => c.word).length >= 4, `${id}: words`);
    cues.forEach((c, i) => { assert.ok(c.t >= pl.midFrom && c.t + c.secs <= pl.returnAt + 0.01, id); assert.equal(breathAt(c.t - pl.midFrom + 0.05, p.breath).inhale, c.inhale, `${id}: sound and light agree`); if (cues[i + 1]) assert.ok(cues[i + 1].t >= c.t + c.secs - 0.01, id); });
    for (const c of cues.filter((x) => x.word)) { const end = c.t + 0.05 + VOICE[voiceId(c.word)]; assert.ok(VOICE[voiceId(c.word)] < c.secs, `${id}: "${c.word}" is longer than the breath`); for (const l of pl.cues) assert.ok(end < l.t + 0.35 || c.t > l.t + 0.35 + VOICE[voiceId(l.text)], `${id}: "${c.word}" over "${l.text}"`); }
  }
});
test('rest can end without waking anyone', () => {
  for (const id of ['nidra', 'shavasana', 'scan']) { const end = plan(P(id), P(id).mins[0], { sleep: true }).cues.filter((c) => c.part === 'return').map((c) => c.text); assert.ok(SLEEP_RETURNS.some((x) => x.join() === end.join()), id); }
  assert.ok(plan(P('dream'), 10).sleep); assert.ok(!plan(P('nidra'), 15).sleep);
});
const D = 864e5, NOW = new Date(2026, 5, 15, 12).getTime(), hardWeek = { sleep: 2, mood: 2, unreal: 2, coping: 2 }, goodWeek = { sleep: 0, mood: 0, unreal: 0, coping: 0 }, roughWeek = { sleep: 1, mood: 1, unreal: 0, coping: 1 };
const me = (x = {}) => ({ level: 7, top: 7, health: {}, checks: [], journal: [], levelSince: NOW - 90 * D, started: NOW - 200 * D, ...x }), sat = (day, feel, id = 'breath') => ({ id, level: P(id).level, at: NOW - day * D, min: 10, feel });
test('a hard week closes the strong sessions, and a better one opens them', () => {
  const t = Date.now(), open = (s) => PRACTICES.filter((p) => isOpen(p, s)).map((p) => p.id);
  assert.deepEqual(open(me({ checks: [{ ...hardWeek, at: t - D }] })), ['seat', 'ground']);
  assert.ok(open(me({ checks: [{ ...roughWeek, at: t - 9 * D }, { ...roughWeek, at: t - D }] })).every((id) => P(id).tags.includes('ground')));
  assert.ok(!open(me({ checks: [{ ...roughWeek, at: t - D }] })).includes('float')); assert.equal(open(me({ checks: [{ ...hardWeek, at: t - 8 * D }, { ...goodWeek, at: t - D }] })).length, PRACTICES.length);
  assert.ok(checkDue(me({ checks: [{ ...hardWeek, at: NOW - 3 * D }] }), NOW)); assert.ok(!checkDue(me({ checks: [{ ...hardWeek, at: NOW - D }] }), NOW));
});
test('feeling spacey or shaken is remembered, and settles again', () => {
  assert.equal(care(me({ journal: [sat(3, 'spacey'), sat(2, 'steady'), sat(1, 'shaken')] }), NOW), 'unsettled'); assert.equal(care(me({ journal: [sat(1, 'spacey')] }), NOW), 'gentle');
  assert.equal(care(me({ journal: [sat(4, 'spacey'), sat(3, 'shaken'), sat(2, 'steady'), sat(1.6, 'steady'), sat(0.5, 'steady')] }), NOW), 'fine'); assert.equal(care(me({ journal: [sat(30, 'spacey'), sat(29, 'shaken')] }), NOW), 'fine');
  assert.equal(care(me({ journal: [sat(3, 'spacey'), sat(2, 'spacey')], checks: [{ ...goodWeek, at: NOW - D }] }), NOW), 'fine'); assert.equal(care({ checks: [] }, NOW), 'fine');
});
test('a level opens after practice on different days', () => {
  const at = (journal, more) => readiness(me({ level: 1, top: 1, journal, ...more }), NOW);
  assert.equal(at([sat(1), sat(1), sat(1)]).enough, false); assert.equal(at([sat(1), sat(2), sat(3)]).enough, true); assert.equal(at([sat(1), sat(2), { ...sat(3), min: 1 }]).enough, false);
  assert.equal(at([sat(1)], { top: 4 }).enough, true); assert.equal(NEED.length, 7);
});
test('every breath session carries its safety line', () => { for (const p of PRACTICES) assert.equal(healthNotes(p).some((n) => /driving/.test(n) && /water/.test(n)), p.tags.includes('breathwork'), p.id); });
test('a copy comes back whole, and a bad file cannot do harm', () => {
  const s = me({ journal: [sat(1, 'steady')], goal: 'sleep', health: { heart: true }, mins: { breath: 10 }, sound: { rain: 0.5 }, voice: false }), back = unpack(pack(s), NOW);
  assert.deepEqual([back.level, back.journal.length, back.journal[0].feel, back.goal, back.health, back.mins, back.sound.rain, back.voice], [7, 1, 'steady', 'sleep', { heart: true }, { breath: 10 }, 0.5, false]);
  for (const x of ['', 'null', '[]', '{}', '{"app":"akasha"}', '{"app":"other","state":{"journal":[]}}']) assert.equal(unpack(x, NOW), null, x);
  const evil = unpack(JSON.stringify({ app: 'akasha', state: { level: 99, top: -5, levelSince: 'x', health: { heart: 'yes', nope: true }, goal: '<b>', raga: '<i>', mins: { breath: 9999 }, sound: { rain: 'loud' }, checks: [null, { at: 1, sleep: 50 }], journal: [null, { id: 'nope', at: 1 }, { id: 'breath', at: 5e15, min: 1e9, feel: '<img onerror=x>', note: 7 }] } }), NOW);
  assert.deepEqual([evil.level, evil.top, evil.health, evil.goal, evil.raga, evil.mins, evil.sound.rain, evil.checks[0].sleep, evil.journal.length, evil.journal[0].feel, evil.journal[0].note, evil.journal[0].min, evil.journal[0].at], [7, 7, {}, null, 'auto', {}, 0, 2, 1, undefined, undefined, 120, NOW]);
});

test('no light or word ever switches in a single frame', async () => {
  const { sessionScene } = await import('../www/js/light.js');
  for (const p of PRACTICES) { for (const sleep of [false, true]) { const pl = plan(p, p.mins[0], { sleep }); let t = 0, was; const s = sessionScene(p, pl, () => t);
    for (; t < pl.total; t += 1 / 30) { const now = s.at(); if (was) for (const [k, most] of [['lx', 0.03], ['ly', 0.03], ['r', 0.06], ['power', 0.12], ['aura', 0.08], ['br', 0.12]]) assert.ok(Math.abs(now[k] - was[k]) < most, `${p.id} at ${t.toFixed(1)} s: ${k} jumps ${was[k].toFixed(3)} to ${now[k].toFixed(3)}`); was = now; } } }
});

test('the lotus stays dark for sleep and for gazing, and is there everywhere else', async () => {
  const { sessionScene, still, dark, night, SIT } = await import('../www/js/light.js');
  for (const p of PRACTICES) for (const sleep of [false, true]) { const pl = plan(p, p.mins[0], { sleep }), mode = SIT[p.id][1]; let t = 0, most = 0, late = 0; const s = sessionScene(p, pl, () => t);
    for (; t < pl.total; t += 0.5) { const x = s.at(); assert.ok(x.aura >= 0 && x.aura <= 1 && x.br >= 0 && x.br <= 1, p.id); if (t < pl.returnAt) most = Math.max(most, x.aura); late = x.aura; }
    if (mode === 'point') assert.equal(most, 0, p.id); else if (sleep || mode === 'night') assert.ok(most <= 0.05, `${p.id} ${most}`); else assert.ok(most > 0.5, `${p.id} ${most}`);
    if (sleep) assert.ok(late <= 0.02, `${p.id} ends at ${late}`); }
  assert.ok(dark.at().aura < 0.15 && night.at().aura < 0.02 && still('whole').at(0, 0).aura === 1);
});

test('every session is explained in plain words and can be found by need', async () => {
  const { GIST, NEEDS, START } = await import('../www/js/guide.js'), found = new Set(NEEDS.flatMap((n) => n.has));
  for (const p of PRACTICES) { assert.ok(GIST[p.id]?.length <= 72, p.id); assert.ok(found.has(p.id) , `${p.id} is in no need`); }
  assert.equal(Object.keys(GIST).length, PRACTICES.length); for (const id of found) assert.ok(PRACTICES.find((p) => p.id === id), id);
  for (const n of NEEDS) assert.ok(CROPS[n.crop], n.id); for (const t of START) assert.ok(t.parts.length);
});
test('gentle levels are open to try, strong ones are not, and care comes first', async () => {
  const at = (level, more = {}) => ({ level, health: {}, checks: [], ...more }), max = (s) => Math.max(...PRACTICES.filter((p) => isOpen(p, s)).map((p) => p.level));
  assert.equal(max(at(0)), 2); assert.equal(max(at(2)), 2); assert.equal(max(at(5)), 5);
  for (const k of ['dissociation', 'trauma']) assert.equal(max(at(0, { health: { [k]: true } })), 0);
  assert.equal(max(at(0, { checks: [{ sleep: 2, mood: 2, unreal: 2, coping: 2 }] })), 0);
});

test('every picture is there, small enough, described and credited', async () => {
  const p = await import('../www/js/pics.js'), { existsSync, statSync, readdirSync } = await import('node:fs'), { MUDRAS } = await import('../www/js/data.js'), { NEEDS } = await import('../www/js/guide.js'), at = (n) => new URL(`../www/img/m/${n}.webp`, import.meta.url), extra = ['seated', 'lap', 'dancer'], used = new Set();
  for (const [id, x] of Object.entries(p.PICS)) { for (const f of [id, `${id}-s`, ...(x.hand ? [`${id}-hand`] : [])]) { assert.ok(existsSync(at(f)), f); assert.ok(statSync(at(f)).size < 200e3, f); used.add(`${f}.webp`); } for (const k of ['name', 'what', 'at', 'no', 'alt', 'note']) assert.ok(x[k], `${id} ${k}`); }
  for (const f of extra) used.add(`${f}-s.webp`);
  assert.deepEqual(readdirSync(new URL('../www/img/m/', import.meta.url)).filter((f) => !used.has(f)), []);
  const ok = (id, small) => assert.ok(p.PICS[id] || (small && extra.includes(id)), id);
  for (const [id, line] of Object.values(p.CHAKRA_PICS)) { ok(id); assert.ok(line); }
  for (const l of [p.SIT_PICS, p.TOPIC_PICS]) Object.values(l).forEach((id) => ok(id)); p.MUSIC_PICS.forEach((id) => ok(id));
  for (const l of [p.NEED_PICS, p.LEARN_PICS]) Object.values(l).forEach((id) => ok(id, true));
  for (const c of CHAKRAS) assert.ok(p.CHAKRA_PICS[c.id], c.id); for (const n of NEEDS) assert.ok(p.NEED_PICS[n.id], n.id);
  for (const id of Object.keys(p.SIT_PICS)) assert.ok(PRACTICES.some((x) => x.id === id), id);
  for (const m of MUDRAS.filter((x) => x.pic && !x.pic.startsWith('lap'))) assert.ok(p.PICS[m.pic].hand, m.id);
});

test('every script of the app can be read', async () => {
  const { spawnSync } = await import('node:child_process'), { readdirSync } = await import('node:fs');
  for (const f of readdirSync('www/js').filter((x) => x.endsWith('.js'))) assert.equal(spawnSync(process.execPath, ['--check', `www/js/${f}`]).status, 0, f);
});
