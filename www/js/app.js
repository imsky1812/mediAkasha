import { LEVELS, PRACTICES, TEACHER_ONLY, CHOOSE_TEACHER, CHAKRAS, MUDRAS, RAGAS, ragaAt, HEALTH, STOP, HELPLINES, TOPICS } from './data.js';
import { healthBlock, healthNotes, lengths, levelHealthBlock, readiness, isOpen, freeUpTo, weekly, checkDue, care, careBlock, ASK_AGAIN } from './rules.js';
import { GIST, NEEDS, START, TOUR } from './guide.js';
import { plan, voiceId, breathCues } from './session.js';
import { pack, unpack } from './backup.js';
import { player } from './sound.js';
import { Away, timetable } from './away.js';
import { Stage, still, dark, night as unlit, sessionScene, LEVEL_CROP, SEATS, SIT } from './light.js';
import { S, save, erase, replace } from './store.js';
import { tr, dot, both, said, local, setLang, isHindi } from './lang.js';
import { PICS, CHAKRA_PICS, SIT_PICS, NEED_PICS, LEARN_PICS, TOPIC_PICS, MUSIC_PICS } from './pics.js';

const $ = (q) => document.querySelector(q), app = $('#app'), nav = $('#nav'), native = window.Android;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const P = (id) => PRACTICES.find((p) => p.id === id), DAY = 864e5;
if (!S.lang) S.lang = !S.seen && /^hi/i.test(navigator.language) ? 'hi' : 'en';      // a new person on a Hindi phone starts in Hindi
setLang(S.lang);
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const CHECK = svg('M5 12.5l4.5 4.5L19 7.5'), BACK = svg('M15 5l-7 7 7 7'), GO = svg('M9 5l7 7-7 7');
const HOW = svg('M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17M9.8 9.7c.2-1.3 1-2 2.3-2 1.3 0 2.2.8 2.2 2 0 1.7-2.2 1.8-2.2 3.5M12.1 16.3v.1');
const ICON = {
  home: svg('M12 8a4 4 0 100 8 4 4 0 000-8M12 2.8v1.7M12 19.5v1.7M2.8 12h1.7M19.5 12h1.7M5.5 5.5l1.2 1.2M17.3 17.3l1.2 1.2M5.5 18.5l1.2-1.2M17.3 6.7l1.2-1.2'),
  sessions: svg('M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17M10.2 8.7v6.6l5.2-3.3z'),
  sound: svg('M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0M19 15.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0'),
  library: svg('M12 6.8C10 5.2 7 4.7 3.8 5.2v13c3.2-.5 6.2 0 8.2 1.6 2-1.6 5-2.1 8.2-1.6v-13C17 4.7 14 5.2 12 6.8zM12 6.8v13'),
  you: svg('M12 4a4 4 0 100 8 4 4 0 000-8M4.5 20.2c.8-3.6 3.8-5.6 7.5-5.6s6.7 2 7.5 5.6'),
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = new Stage($('#stage'), { still: calm });

// --- small pieces ---------------------------------------------------------------------------------------
const btn = (a, v, text, cls = 'main', x = '') => `<button class="${cls}" data-a="${a}" data-v="${v ?? ''}" ${x}>${text}</button>`;
const top = () => `<div class="top"><button class="icon" data-a="back" aria-label="Back">${BACK}</button></div>`;
const row = (a, v, name, sub = '', sa = '', cls = '', pic = '') => `<button data-a="${a}" data-v="${v}" class="${cls}">${pic ? `<img class="th${pic === 'lap2' ? ' flip' : ''}" src="img/m/${pic === 'lap2' ? 'lap' : pic}-s.webp" alt="" width="60" height="60">` : ''}<span class="g"><b>${name}</b>${sa && pic ? `<span class="sa" lang="sa">${sa}</span>` : ''}${sub ? `<small>${sub}</small>` : ''}</span>${sa && !pic ? `<span class="sa" lang="sa">${sa}</span>` : ''}</button>`;
// A museum picture with a line under it. Tapping it opens the whole picture and says where it is from.
const image = (id, close) => `<img src="img/m/${id}${close ? '-hand' : ''}.webp" alt="${PICS[id].alt}" width="${PICS[id][close ? 'hand' : 'size'][0]}" height="${PICS[id][close ? 'hand' : 'size'][1]}">`;
const fig = (id, text = PICS[id].note, close = false) => `<figure><button data-a="go" data-v="pic:${id}">${image(id, close)}</button><figcaption>${text}</figcaption></figure>`;
const ticks = (a, items, on) => `<div class="rows">${items.map(([id, q]) => `<button data-a="${a}" data-v="${id}" aria-pressed="${!!on(id)}"><span class="g">${q}</span><span class="tick">${CHECK}</span></button>`).join('')}</div>`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const clockTime = (m) => { const h = Math.floor(m / 60); return isHindi() ? `${h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात'} ${h % 12 || 12}:${String(m % 60).padStart(2, '0')}` : new Date(2000, 0, 1, h, m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const levelName = (n) => `${tr(`Level ${n}`)}, ${tr(LEVELS[n].name)}`;
const tongue = () => pick('lang', [['en', 'English'], ['hi', 'हिन्दी']], S.lang);
const pick = (a, items, cur, even) => `<div class="pick${even ? ` even n${items.length}` : ''}">${items.map(([v, t]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
const list = (xs, tag = 'ul') => `<${tag}>${xs.map((x) => `<li>${x}</li>`).join('')}</${tag}>`;
const plain = (html) => ({ html: `<div class="plain">${top()}<div class="wrap" style="padding-top:0">${html}</div></div>`, scene: dark, nav: true });
const sheet = (scene, html) => ({ html: `${top()}<div class="sheet" style="margin-top:calc(48vh - 56px)"><div class="wrap">${html}</div></div>`, scene, nav: true });
const lens = (p) => lengths(p, S.health, care(S) === 'gentle');
const minutes = (p) => { const m = lens(p); return m.includes(S.mins[p.id]) ? S.mins[p.id] : m[p.level < 2 ? 0 : Math.min(1, m.length - 1)]; };
const why = (p) => healthBlock(p, S.health) || careBlock(p, S) || (isOpen(p, S) ? null : `Opens at level ${p.level}.`);
// Today's session: the very first is always the seat. After that, days take turns between what the person wants and their level.
const HARD = ['help', 'back', 'unsettled'], breathing = (p) => p.tags.includes('breathwork');
const LIE = ['nidra', 'shavasana', 'scan', 'legs', 'float', 'threshold', 'dream', 'beyond'], RESTS = ['nidra', 'shavasana', 'scan'], LOOK = ['ground', 'trataka', 'shambhavi'];
// Rest sessions can end without waking anyone: by choice, for people who came for sleep, and at night.
const asleep = (p) => !!p.sleep || (RESTS.includes(p.id) && (S.ending ? S.ending === 'sleep' : S.goal === 'sleep' || new Date().getHours() >= 21 || new Date().getHours() < 4));
const midnight = (at) => new Date(at).setHours(0, 0, 0, 0);
function today() {
  if (HARD.includes(care(S))) return P('ground');
  const open = PRACTICES.filter((p) => !why(p)), day = Math.round((midnight(Date.now()) - midnight(S.started)) / DAY) + S.journal.filter((j) => new Date(j.at).toDateString() === new Date().toDateString()).length, turn = (l) => l[Math.floor(day / 2) % l.length];
  if (!S.journal.length && S.level === 0) return open.find((p) => p.id === 'seat') || P('ground');
  const want = (NEEDS.find((n) => n.id === S.goal)?.has ?? []).map(P).filter((p) => !why(p)); let mine = [];
  for (let n = S.level; n >= 0 && !mine.length; n--) mine = open.filter((p) => p.level === n);
  return (day % 2 === 0 && want.length ? turn(want) : turn(mine.length ? mine : [P('ground')]));
}
function nextLevel() { for (let n = S.level + 1; n <= 7; n++) if (!levelHealthBlock(n, S.health)) return n; return null; }

const short = (p) => (healthBlock(p, S.health) ? 'Closed by your health answers' : careBlock(p, S) ? 'Closed for now, to go gently' : why(p));
const item = (p) => row('go', `practice:${p.id}`, p.name, `${GIST[p.id]}<br>${short(p) || `${p.mins[0]} to ${p.mins.at(-1)} minutes`}`, '', why(p) ? 'shut' : '');
const step = (n) => (S.seen && !T.setup ? '' : `<p class="soft small">Step ${n} of 3</p>`);
const by = (v) => pick('tab', [['sessions', 'By need'], ['path', 'By level']], v);
const doneToday = () => S.journal.some((j) => new Date(j.at).toDateString() === new Date().toDateString());

// --- screens ----------------------------------------------------------------------------------------------
const lines = () => `<div class="rows">${HELPLINES.map((h) => `<a href="tel:${h.tel}"><span class="g"><b>${h.name}</b><small>${h.where}</small></span><span class="sa">${h.tel}</span></a>`).join('')}</div>`;
const SCREENS = {
  welcome: () => ({ html: `<div class="foot bare"><p class="sa" lang="sa">आकाश</p><h1>Akasha</h1><p>Learn to meditate with a calm voice, one small step at a time.</p><p class="soft small">Three quick questions, then your first session.</p>${tongue()}${btn('go', 'goal', 'Start')}</div>`, scene: still('whole') }),
  goal: () => ({ html: `<div class="plain">${top()}<div class="wrap" style="padding-top:0">${step(1)}<h1>What would you like most?</h1><p class="soft">Your sessions will lean towards it. You can change it any time.</p><div class="rows" style="margin-top:10px">${NEEDS.map((n) => row('goal', n.id, n.goal, '', '', S.goal === n.id ? 'on' : '')).join('')}</div></div></div>`, scene: dark }),
  health: () => ({ html: `<div class="plain">${top()}<div class="wrap" style="padding-top:0">${step(2)}<h1>Does any of this apply to you?</h1><p class="soft" style="margin:6px 0 8px">Tap what fits. The app then hides what could harm you. Your answers never leave this phone.</p>${ticks('health', HEALTH.map((h) => [h.id, h.q]), (id) => S.health[id])}</div><div class="dock">${btn('healthdone', '', Object.values(S.health).some(Boolean) ? 'Continue' : 'None of these')}</div></div>`, scene: dark }),
  begin: () => ({ html: `<div class="plain">${top()}<div class="wrap" style="padding-top:0">${step(3)}<h1>Have you meditated before?</h1><div class="rows" style="margin-top:10px">${[[0, 'Never, or only a little', 'We start with how to sit and breathe.'], [2, 'Most weeks', 'We start with deep rest and the body.'], [4, 'For years', 'We start with holding attention on one point.']].filter(([n]) => !levelHealthBlock(n, S.health)).map(([n, a, b]) => row('start', n, a, b)).join('')}</div></div></div>`, scene: dark }),
  guide: () => {
    const first = !S.toured;
    return { html: `<div class="plain">${top()}<div class="wrap" style="padding-top:0"><h1>How Akasha works</h1><p class="soft">Everything is in the five buttons below.</p><div class="rows" style="margin-top:8px">${TOUR.map(([k, a, b]) => `<button data-a="tab" data-v="${k}"><span class="ic">${ICON[k]}</span><span class="g"><b>${a}</b><small>${b}</small></span></button>`).join('')}</div><h2>How you grow</h2><p>You start with gentle sessions. After some days of practice, when a level feels easy, answer two short questions and the next one opens. There are no streaks and no rush.</p><h2>You are in control</h2><p>Pause or Stop is always at the top of a session.</p><p style="margin-top:24px">${first ? btn('tab', 'home', 'Go to my first session') : btn('back', '', 'Got it')}</p></div></div>`, scene: dark, nav: true, tab: 'home' };
  },
  before: (id) => { const p = P(id), lie = LIE.includes(id); return { html: `<div>${top()}<div class="foot bare"><h1>Before you begin</h1><ul class="three"><li>${lie ? 'Lie down somewhere comfortable.' : 'Sit on a chair, a cushion or your bed.'}</li>${breathing(p) ? '<li class="lamp">Never do this while driving, or in or near water. If you feel dizzy, breathe normally.</li>' : ''}<li>Turn the sound up. Headphones help.</li><li>${LOOK.includes(id) ? 'Keep the phone where you can see it.' : breathing(p) ? 'Close your eyes and follow the sound of the breath.' : 'Put the phone down and just listen.'}${S.dim && !LOOK.includes(id) ? ' The screen goes dark by itself. Tap it to light it.' : ''}</li></ul>${btn('sit', id, `Begin ${minutes(p)} minutes`)}</div></div>`, scene: still(sitCrop(p), BIG ? { power: 0.4 } : undefined) }; },

  home: () => {
    if (S.health.crisis) return SCREENS.help();
    const p = today(), c = care(S), hard = HARD.includes(c), r = readiness(S, Date.now()), many = lens(p).length > 1, due = checkDue(S, Date.now());
    const label = c === 'unsettled' ? 'You have felt shaken lately, so today is only grounding.' : hard ? 'Your last check-in was hard, so today is only grounding.' : !S.journal.length ? 'Your first session' : doneToday() ? 'Done for today. One more, if you like' : 'Today’s session';
    const first = hard ? btn('go', 'help', 'Find support', 'quiet') : due ? btn('go', 'check', 'Weekly check', 'quiet') : r.next && nextLevel() && !r.early && r.enough ? btn('go', 'ready', `Ready for level ${nextLevel()}?`, 'quiet') : many ? btn('cycle', p.id, 'Change length', 'quiet') : '';
    return { html: `<div class="top bar"><button data-a="go" data-v="level:${S.level}" class="lv">${levelName(S.level)}${GO}</button><button class="icon" data-a="go" data-v="guide" aria-label="How Akasha works">${HOW}</button></div><div class="foot"><p class="lamp small">${label}</p><h1>${p.name}</h1><p class="soft">${GIST[p.id]}${asleep(p) ? ' It ends quietly, so you can fall asleep.' : ''}</p>${btn('sit', p.id, `Begin ${minutes(p)} minutes`)}<div class="two">${first}${hard && due ? btn('go', 'check', 'Check in again', 'quiet') : btn('tab', 'sessions', 'Other sessions', 'quiet')}</div></div>`, scene: still(LEVEL_CROP[S.level], BIG ? { power: 0.45 } : undefined), nav: true, tab: 'home' };
  },
  sessions: () => ({ html: `<div class="plain"><div class="wrap" style="padding-top:26px"><h1>What do you need?</h1>${by('sessions')}<div class="rows">${NEEDS.map((n) => { const ps = n.has.map(P), open = ps.filter((p) => !why(p)).length, later = ps.filter((p) => !healthBlock(p, S.health)); const state = open ? `${open} ${open === 1 ? 'session' : 'sessions'} open now` : later.length ? `Opens at level ${Math.min(...later.map((p) => p.level))}` : 'Closed by your health answers'; return row('go', `need:${n.id}`, n.name, `${n.sub}<br><span class="${open ? 'lamp' : ''}">${state}</span>`, '', open ? '' : 'shut', NEED_PICS[n.id]); }).join('')}</div></div></div>`, scene: dark, nav: true, tab: 'sessions' }),
  need: (id) => {
    const n = NEEDS.find((x) => x.id === id), ps = n.has.map(P), open = ps.filter((p) => !why(p)), later = ps.filter((p) => why(p) && !healthBlock(p, S.health)).sort((a, b) => a.level - b.level), shut = ps.filter((p) => healthBlock(p, S.health));
    const read = n.read === 'chakras' ? row('go', 'chakras', 'Read about the chakras', 'The seven lotuses, one by one') : n.read ? row('go', `topic:${n.read}`, id === 'light' ? 'Can you really float?' : 'Can you really leave your body?', 'What the texts say, and what is known') : '';
    return sheet(still(n.crop), `<h1>${n.name}</h1><p class="soft">${dot(n.sub)}</p>${open.length ? `<div class="rows" style="margin-top:8px">${open.map(item).join('')}</div>` : ''}${later.length ? `<h2>${open.length ? 'Later on your path' : 'These open later'}</h2><p class="soft small">You are at level ${S.level}. ${btn('go', `level:${S.level}`, 'See how to move up', 'quiet inl')}</p><div class="rows">${later.map(item).join('')}</div>` : ''}${shut.length ? `<h2>Not for you right now</h2><div class="rows">${shut.map(item).join('')}</div>` : ''}${read || n.music ? `<h2>Also for this</h2><div class="rows">${read}${n.music ? row('tab', 'sound', 'Music to fall asleep to', 'Set it to stop by itself') : ''}</div>` : ''}`);
  },
  path: () => ({ html: `<div class="plain"><div class="wrap" style="padding-top:30px"><h1>Your path</h1>${by('path')}<p class="soft">Each level prepares you for the next. When yours feels easy, tap it to move up.</p><div class="rows" style="margin-top:14px">${LEVELS.map((L) => { const h = L.n < 8 && levelHealthBlock(L.n, S.health), state = L.n === S.level ? '<span style="color:var(--lamp)">You are here</span>' : h ? 'Closed by your health answers' : L.n <= freeUpTo(S) ? (L.n < S.level ? 'Open' : 'Open to try') : L.n === 8 ? 'To read, not to practise alone' : ''; return row('go', `level:${L.n}`, `${L.n}. ${tr(L.name)}`, [L.aim, state].filter(Boolean).join('<br>'), L.sa, L.n > freeUpTo(S) && L.n < 8 ? 'shut' : ''); }).join('')}</div></div></div>`, scene: dark, nav: true, tab: 'sessions' }),
  level: (v) => {
    const n = +v, L = LEVELS[n], ps = PRACTICES.filter((p) => p.level === n), h = n < 8 && levelHealthBlock(n, S.health);
    if (n === 8) return sheet(still(LEVEL_CROP[8]), `<p class="sa" lang="sa">${L.sa}</p><h1>${L.name}</h1><p class="soft">${L.aim} This app describes these and never guides them.</p>${TEACHER_ONLY.map((t) => `<h3>${t.name} <span class="sa" lang="sa" style="font-size:18px">${t.sa}</span></h3><p>${t.text}</p>`).join('')}<h2>Choosing a teacher</h2>${fig('ascetics')}${list(CHOOSE_TEACHER)}`);
    const r = readiness(S, Date.now()), move = n === S.level && nextLevel() ? `<h2>Moving up</h2><p>When this level feels easy, answer two short questions to open level ${nextLevel()}.</p><p class="soft small">${r.enough ? 'You have practised enough here to move on.' : `First practise here on ${r.need === 1 ? 'one day' : `${r.need} different days`}. ${r.done ? `You have done ${r.done}.` : ''}`}</p><p style="margin-top:14px">${btn('go', 'ready', 'Am I ready?')}</p>` : n < S.level ? `<p style="margin-top:22px">${btn('down', n, `Go back to level ${n}`)}</p>` : '';
    return sheet(still(LEVEL_CROP[n]), `<p class="sa" lang="sa">${L.sa}</p><h1>${L.name}</h1><p class="lamp small">Level ${n}${n === S.level ? ', you are here' : ''}</p><p>${L.aim}</p><p class="soft small">${L.length}. Most people stay ${L.weeks < 2 ? 'about a week' : `about ${L.weeks} weeks`}.</p>${h ? `<p class="alert">${h}</p>` : ''}${n === S.level ? move : ''}<h2>Sessions in this level</h2><div class="rows">${ps.map(item).join('')}</div>${L.back ? `<h2>When to step back</h2><p>${L.back}</p>` : ''}${n === S.level ? '' : move}`);
  },
  ready: () => {
    const r = readiness(S, Date.now()), n = nextLevel(), c = care(S);
    if (HARD.includes(c)) return plain(`<h1>Not yet</h1><p>${c === 'unsettled' ? 'You have felt spacey or shaken more than once lately.' : 'Your last check-in was hard.'} Stay here, or step back a level, until things are steady again.</p><p style="margin-top:22px">${btn('go', 'help', 'Find support')}</p>`);
    if (!r.enough) return plain(`<h1>A little more here first</h1><p>Each level gets you ready for the next, so it opens after practice at this one on ${r.need === 1 ? 'one day' : `${r.need} different days`}. A session of 3 minutes or more counts.</p><p class="lamp">${r.done} of ${r.need} so far.</p><p style="margin-top:22px">${btn('go', `level:${S.level}`, 'See the sessions')}</p>`);
    return plain(`<h1>Are these true for you?</h1><p class="soft" style="margin-top:8px">Nobody else sees this, so be honest.</p><div style="margin-top:12px">${ticks('ready', r.questions.map((q, i) => [i, q]), (i) => T.ready.has(+i))}</div>${r.early ? `<p class="soft" style="margin-top:16px">${r.days < 1 ? 'You started this level today' : `You have been at this level ${r.days === 1 ? '1 day' : `${r.days} days`}`}. Most people take about ${r.suggested} days. You can still move on.</p>` : ''}<p style="margin-top:24px">${btn('up', n, `Open level ${n}`, 'main', T.ready.size === r.questions.length ? '' : 'disabled')}</p>`);
  },
  recheck: (v) => {
    const n = nextLevel(), same = n === +v;
    return plain(`<h1>Before level ${v}</h1><p>This level is stronger. Has anything about your health changed?</p>${ticks('health', HEALTH.map((h) => [h.id, h.q]), (id) => S.health[id])}<p style="margin-top:24px">${same ? '' : `Your answers close level ${v}. `}${n == null ? btn('tab', 'home', 'Stay at my level') : btn('up', n, `Open level ${n}`)}</p>`);
  },
  practice: (id) => {
    const p = P(id), block = why(p), ms = lens(p), notes = healthNotes(p, S.health);
    return sheet(still(sitCrop(p)), `<p class="sa" lang="sa">${p.sa}</p><h1>${p.name}</h1><p>${GIST[id]}</p>${block ? `<p class="${healthBlock(p, S.health) || careBlock(p, S) ? 'alert' : 'lamp'}" style="margin-top:14px">${block}</p>${healthBlock(p, S.health) || careBlock(p, S) ? '' : `<p>${btn('go', `level:${S.level}`, `See my level, ${S.level}`, 'quiet', 'style="padding:0"')}</p>`}` : `${ms.length > 1 ? pick('mins', ms.map((m) => [`${id}:${m}`, `${m} min`]), `${id}:${minutes(p)}`, 1) : `<p class="soft">${ms[0]} minutes</p>`}${notes.map((n) => `<p class="small" style="color:var(--lamp)">${n}</p>`).join('')}<p style="margin-top:16px">${btn('sit', id, 'Begin')}</p>`}<h2>What happens</h2>${list(p.steps, 'ol')}${RESTS.includes(id) ? `<h2>At the end</h2>${pick('ending', [['wake', 'Wake me gently'], ['sleep', 'Let me sleep']], asleep(p) ? 'sleep' : 'wake')}` : ''}${breathing(p) ? `<h2>Follow the breath by</h2>${pick('pace', [[1, 'Sound and light'], [0, 'Light only']], S.pace ? 1 : 0)}` : ''}<h2>Voice</h2>${pick('voice', [[1, 'Spoken and written'], [0, 'Written only']], S.voice ? 1 : 0)}<h2>Where it comes from</h2><p>${p.about}</p><p class="soft small">${p.source}</p>${SIT_PICS[id] ? fig(SIT_PICS[id]) : ''}`);
  },
  done: () => {
    const d = T.done;
    const ask = d.whole && native?.remind && !T.denied && S.remind == null && !['spacey', 'shaken'].includes(d.feel);
    if (d.night) return { html: `<div class="foot bare"><h1>Sleep well</h1><p class="soft">${tr(P(d.id).name)}, ${dot(`${d.min} minutes`)} It is saved in your journal.</p>${btn('finish', '', 'Done', 'quiet')}</div>`, scene: unlit };
    return { html: `<div class="sheet done"><div class="wrap"><h1>How do you feel?</h1><p class="soft">${d.whole ? `${tr(P(d.id).name)}, ${dot(`${d.min} minutes`)}` : `You stopped early, and that is fine. ${btn('resume', '', 'Go back to it', 'quiet inl')}`}</p>${pick('feel', [['steady', 'Steady'], ['tired', 'Tired'], ['spacey', 'Spacey or unreal'], ['shaken', 'Shaken']], d.feel, 1)}${['spacey', 'shaken'].includes(d.feel) ? `<p>Open your eyes. Press your feet into the floor. Drink some water and eat something.</p><p style="margin:14px 0">${btn('sit', 'ground', 'Ground for 3 minutes')}</p><p class="soft small">If it does not fade, stop practising for now. ${btn('go', 'help', 'Find support', 'quiet')}</p>` : ''}<textarea id="note" maxlength="600" aria-label="A note for your journal" placeholder="A few words, if you like">${esc(d.note || '')}</textarea><p>${btn('finish', '', 'Done')}</p><p class="soft small">${d.entry ? 'Saved in your journal, under You.' : 'Under a minute, so it is only saved if you add something.'}</p>${ask ? `<p>${btn('remind', 'now', 'Remind me every day at this time', 'quiet', 'style="padding:0"')}</p>` : T.denied ? '<p class="alert small">Notifications are turned off for Akasha. You can allow them in your phone’s settings.</p>' : d.whole && S.remind != null && T.justSet ? `<p class="lamp small">${both(`Set for ${clockTime(S.remind)} each day. Change it under You.`, `रोज़ ${clockTime(S.remind)} बजे। इसे “आप” में बदल सकते हैं।`)}</p>` : ''}</div></div>`, scene: still(sitCrop(P(d.id)), { power: 0.8 }) };
  },
  sound: () => {
    const cur = S.raga === 'auto' ? ragaAt(new Date().getHours()) : RAGAS.find((r) => r.id === S.raga);
    return { html: `<div class="sheet" style="margin-top:44vh"><div class="wrap center"><p class="sa" lang="sa">${cur.sa}</p><h1>${cur.name}</h1><p class="soft">${dot(cur.mood)} Music for rest, work or sleep.</p><p style="margin:16px 0 22px">${btn('play', '', T.playing ? 'Stop' : 'Listen')}</p></div><div class="wrap"><h2 style="margin-top:0">Mix the sounds</h2>${[['tanpura', 'Drone'], ['flute', 'Flute'], ['om', 'Om'], ['river', 'River'], ['rain', 'Rain']].map(([k, t]) => `<label class="fade"><span>${t}</span><input type="range" min="0" max="100" value="${Math.round(S.sound[k] * 100)}" style="--v:${Math.round(S.sound[k] * 100)}%" data-s="${k}"></label>`).join('')}<h2>Stop after</h2>${pick('timer', [[0, 'Never'], [15, '15 min'], [30, '30 min'], [60, '1 hour']], T.timer, 1)}<h2>Choose the mood</h2><p class="soft small">Each raga is a set of notes with its own feeling.</p><div class="rows">${row('raga', 'auto', 'Follow the time of day', 'The traditional raga for this hour', '', S.raga === 'auto' ? 'on' : '')}${RAGAS.map((r) => row('raga', r.id, r.name, `${r.when}. ${r.mood}.`, r.sa, S.raga === r.id ? 'on' : '')).join('')}</div><h2>Instruments and ragas, in old pictures</h2><div class="strip">${MUSIC_PICS.map((id) => `<button data-a="go" data-v="pic:${id}"><img src="img/m/${id}-s.webp" alt="" width="112" height="112">${PICS[id].short ?? PICS[id].name}</button>`).join('')}</div><p class="soft small" style="margin-top:14px">The music is generated on your phone, so it never repeats. Your mix also plays under guided sessions.</p></div></div>`, scene: still('dance'), nav: true, tab: 'sound' };
  },

  library: () => { const t = (id) => { const x = [...START, ...TOPICS].find((q) => q.id === id); return row('go', `topic:${id}`, x.name, x.lead, x.sa, '', LEARN_PICS[id]); }; return { html: `<div class="plain"><div class="wrap" style="padding-top:26px"><h1>Learn</h1><h2 style="margin-top:14px">Start here</h2><div class="rows">${t('first')}${t('words')}</div><h2>Body and energy</h2><div class="rows">${row('go', 'chakras', 'Chakras', 'Seven lotuses, from the old text and today', 'चक्र', '', LEARN_PICS.chakras)}${row('go', 'mudras', 'Mudras', 'Hand gestures, and the statues that make them', 'मुद्रा', '', LEARN_PICS.mudras)}${t('kundalini')}</div><h2>Floating and leaving the body</h2><div class="rows">${t('floating')}${t('leaving')}</div><h2>Where it all comes from</h2><div class="rows">${t('texts')}${t('evidence')}${row('go', 'research', 'The full research', 'Everything behind this app, with sources', '', '', LEARN_PICS.research)}${row('go', 'level:8', 'Only with a teacher', 'What this app will not guide', 'गुरु', '', LEARN_PICS.teacher)}</div></div></div>`, scene: dark, nav: true, tab: 'library' }; },
  you: () => { const n = S.journal.length, m = S.journal.reduce((a, j) => a + j.min, 0); return { html: `<div class="plain"><div class="wrap" style="padding-top:26px"><h1>You</h1><p class="soft">${n ? `${n} ${n === 1 ? 'session' : 'sessions'} so far, ${m} minutes in all.` : 'Your progress will show here after your first session.'}</p><div class="rows" style="margin-top:6px">${row('go', `level:${S.level}`, levelName(S.level), 'Your level, and how to move up')}${row('go', 'journal', 'Journal', 'Your sessions and notes')}${row('go', 'backup', 'Keep a copy', 'For a new phone, or just to be safe')}${row('go', 'check', 'Weekly check', 'Four questions about sleep and mood')}</div><h2>Settings</h2><p class="soft small">Language</p>${tongue()}<p class="soft small">Guidance in sessions</p>${pick('voice', [[1, 'Voice and words'], [0, 'Words only']], S.voice ? 1 : 0)}<p class="soft small">Screen in sessions</p>${pick('dim', [[1, 'Goes dark'], [0, 'Stays on']], S.dim ? 1 : 0)}<div class="rows">${row('go', 'goal', 'What you want most', NEEDS.find((x) => x.id === S.goal)?.goal ?? 'Not chosen yet')}${native?.remind ? row('go', 'reminder', 'Daily reminder', S.remind == null ? 'Off' : both(`About ${clockTime(S.remind)}`, `लगभग ${clockTime(S.remind)} बजे`)) : ''}${row('go', 'answers', 'Health answers', 'Changes what is open to you')}${row('setup', '', 'Do the set-up again', 'Your journal stays')}</div><h2>Help</h2><div class="rows">${row('go', 'guide', 'How Akasha works', 'A one-minute tour')}${row('go', 'stop', 'When to stop', 'Signs to take seriously')}${row('go', 'help', 'Find support', 'People to call')}${row('go', 'about', 'About', 'The statues, the voice, your data')}</div></div></div>`, scene: dark, nav: true, tab: 'you' }; },
  chakras: () => plain(`<h1>Chakras</h1><p class="soft">The colours and petals follow the Sat-Cakra-Nirupana of 1577. The rainbow colours most people know are a 20th-century addition. These are places to rest attention. No organ or energy has been measured there.</p><div class="rows" style="margin-top:10px">${CHAKRAS.map((c) => row('go', `chakra:${c.id}`, c.name, c.at, c.sa, '', CHAKRA_PICS[c.id][0])).join('')}</div><p style="margin-top:20px">${btn('go', 'practice:chakras', 'See the lotus path practice', 'quiet', 'style="padding:0"')}</p>`),
  chakra: (id) => { const c = CHAKRAS.find((x) => x.id === id); return sheet(still('whole', { ly: SEATS[id], r: 0.15, amb: 0.07, lift: 0.14 }), `<p class="sa" lang="sa">${c.sa}</p><h1>${c.name}</h1><p class="soft">${c.mean}</p><div class="rows" style="margin-top:12px">${[['Place', c.at], ['Petals', id === 'crown' ? 'A thousand' : c.petals], ['Colour in the text', c.oldName], ['Element', c.element], ['Seed sound', c.bija ? `<span class="sa" lang="sa">${c.bija}</span> ${both(c.say, '')}` : 'Silence'], ...(c.letters ? [['Letters on the petals', `<span class="sa" lang="sa" style="font-size:18px">${c.letters}</span>`]] : []), ['Practise with', c.with], ['Modern books say', c.modernSays]].map(([a, b]) => `<div><span class="g"><small>${a}</small>${b}</span></div>`).join('')}</div><p class="soft small" style="margin-top:12px">Sat-Cakra-Nirupana, verses ${c.verses}</p>${fig(...CHAKRA_PICS[id])}`); },
  mudras: () => plain(`<h1>Mudras</h1><p class="soft">Hand gestures that give the hands a settled place to rest. They do not treat illness.</p>${[['Made by the statues', (m) => m.pic], ['From the yoga manuals', (m) => !m.pic]].map(([h, f]) => `<h2>${h}</h2><div class="rows">${MUDRAS.filter(f).map((m) => row('go', `mudra:${m.id}`, m.name, cap(m.mean), m.sa, '', m.pic)).join('')}</div>`).join('')}`),
  mudra: (id) => {
    const m = MUDRAS.find((x) => x.id === id), pic = { bhairava: {}, bhairavi: { flip: 1 } }[id];
    const text = `<p class="sa" lang="sa">${m.sa}</p><h1>${m.name}</h1><p class="soft">${cap(m.mean)}</p>${PICS[m.pic] ? fig(m.pic, undefined, true) : ''}${m.warn ? `<p class="alert" style="margin-top:12px">${m.warn}</p>` : ''}<h2>How to</h2>${list(m.how, 'ol')}`;
    return pic ? sheet(still('hands', { ...pic, power: 1, r: 0.34 }), `${text}<p class="soft small" style="margin-top:18px">${pic.flip ? 'The picture is the same bronze, mirrored.' : 'The bronze in the picture is making this gesture.'}</p>`) : plain(text);
  },
  topic: (id) => { const t = [...START, ...TOPICS].find((x) => x.id === id); return sheet(still({ first: 'bust', words: 'hands', floating: 'foot', leaving: 'ring', kundalini: 'base', texts: 'face', evidence: 'heart' }[id]), `<p class="sa" lang="sa">${t.sa}</p><h1>${t.name}</h1><p class="soft">${t.lead}</p>${t.parts.map(([a, b]) => `<h3>${a}</h3><p>${b}</p>`).join('')}${TOPIC_PICS[id] ? fig(TOPIC_PICS[id]) : ''}${t.go ? `<p style="margin-top:24px">${btn('go', `practice:${t.go}`, 'See the practice')}</p>` : ''}`); },
  pic: (id) => { const p = PICS[id]; return plain(`<h1>${p.name}</h1><figure class="whole">${image(id)}</figure><p>${p.note}</p><p class="soft small" style="margin-top:14px">${dot(p.what)} ${tr(p.at)}, ${p.no}${both('. Free to use.', '। सबके लिए मुफ़्त।')}</p>`); },
  stop: () => plain(`<h1>When to stop</h1><h2>Stop now if you feel</h2>${list(STOP.now)}<h2>Step back a level if you have</h2>${list(STOP.back)}<h2>Get help if you notice</h2>${list(STOP.help)}<p style="margin-top:22px">${btn('go', 'help', 'Find support')}</p>`),
  help: () => ({ html: `<div class="plain">${S.health.crisis && stack.length < 2 ? '<div style="height:34px"></div>' : top()}<div class="wrap"><h1>Talk to someone</h1><p>If you might harm yourself, or you are frightened by what is happening, please call now. Practice can wait.</p>${lines()}<p class="soft small">In danger right now? Call your local emergency number. Elsewhere, findahelpline.com lists numbers by country. Cheetah House helps people who are struggling after meditation.</p><p style="margin-top:20px">${btn('sit', 'ground', 'Ground for 3 minutes', 'quiet', 'style="padding:0"')}</p>${S.health.crisis ? `<p>${btn('go', 'answers', 'Change my health answers', 'quiet', 'style="padding:0"')}</p>` : ''}</div></div>`, scene: dark, nav: true, tab: S.health.crisis ? 'home' : '' }),
  answers: () => plain(`<h1>Health answers</h1><p class="soft">These close the practices that could harm you.</p>${ticks('health', HEALTH.map((h) => [h.id, h.q]), (id) => S.health[id])}`),
  check: () => {
    const Q = [['sleep', 'How have you slept?', ['Well', 'Unevenly', 'Badly']], ['mood', 'How has your mood been?', ['Steady', 'Up and down', 'Low, anxious or racing']], ['unreal', 'Have you felt unreal or cut off?', ['No', 'Briefly', 'For more than a day']], ['coping', 'How is daily life?', ['Fine', 'Harder', 'I am not managing']]];
    return plain(`<h1>This week</h1>${Q.map(([k, q, o]) => `<h3>${q}</h3>${pick('check', o.map((t, i) => [`${k}:${i}`, t]), `${k}:${T.check[k]}`)}`).join('')}<p style="margin-top:20px">${btn('checked', '', 'Save', 'main', Object.keys(T.check).length === 4 ? '' : 'disabled')}</p>`);
  },
  result: () => {
    const w = weekly(S.checks), [h, t] = { fine: ['Good. Carry on.', 'Nothing here says you need to change anything.'], watch: ['Take it gently', 'Keep sessions short this week, and leave out anything that stirs you up.'], back: ['Step back for now', 'Two hard weeks in a row is a sign to rest. Grounding is all this app will suggest until a check-in is easier.'], help: ['Please pause and get support', 'Feeling unreal for long, or not managing, is a reason to stop and talk to a doctor or someone you trust.'] }[w] || ['', ''];
    return plain(`<h1>${h}</h1><p>${t}</p><p style="margin-top:24px">${w === 'help' ? btn('go', 'help', 'Find support') : w === 'back' && S.level ? btn('down', S.level - 1, `Go back to level ${S.level - 1}`) : btn('tab', 'home', 'Done')}</p>`);
  },
  reminder: () => plain(`<h1>Daily reminder</h1><p class="soft">One quiet notification a day. None on days you have already practised.</p>${pick('remind', [['-1', 'Off'], [420, both('Morning, ', '') + clockTime(420)], [780, both('Midday, ', '') + clockTime(780)], [1140, both('Evening, ', '') + clockTime(1140)], [1320, both('Bedtime, ', 'सोते समय, ') + clockTime(1320)]], S.remind ?? -1)}<label class="fade own"><span>Your own time</span><input type="time" id="own" value="${S.remind == null ? '' : `${String(Math.floor(S.remind / 60)).padStart(2, '0')}:${String(S.remind % 60).padStart(2, '0')}`}"></label>${T.denied ? '<p class="alert">Notifications are turned off for Akasha. Allow them in your phone’s settings, then choose a time again.</p>' : S.remind != null ? `<p class="lamp">${both(`Set for about ${clockTime(S.remind)} each day.`, `रोज़ लगभग ${clockTime(S.remind)} बजे।`)}</p>` : ''}`),
  backup: () => plain(`<h1>Keep a copy</h1><p>Your journal, level and answers are only on this phone. Save them to a file, and bring them back on a new phone.</p><p class="soft small">The file is not locked. Anyone who opens it can read your notes and health answers, so keep it somewhere private.</p>${T.copy ? `<p class="${T.copy[0] ? 'lamp' : 'alert'}">${T.copy[1]}</p>` : ''}<p style="margin-top:22px">${btn('copyout', '', 'Save a copy')}</p><h2>Bring back a copy</h2><p class="soft">This replaces what is on this phone now.</p><p>${btn('copyin', '', T.sure ? 'Tap again to choose the file' : 'Choose a file', 'quiet', 'style="padding:0"')}</p>`),
  journal: () => plain(`<h1>Journal</h1>${S.journal.length ? `<div class="rows">${[...S.journal].sort((a, b) => b.at - a.at).slice(0, 200).map((j) => `<div><span class="g"><b>${P(j.id)?.name ?? ''}</b><small>${new Date(j.at).toLocaleDateString(both(undefined, 'hi-IN'), { weekday: 'short', day: 'numeric', month: both('short', 'long') })}, ${tr(j.min ? `${j.min} min` : 'under a minute')}${j.feel ? `, ${tr(j.feel)}` : ''}</small>${j.note ? `<span data-raw>${esc(j.note)}</span>` : ''}</span></div>`).join('')}</div>` : `<p class="soft">Nothing here yet. After a session you can write a few words.</p>`}`),
  research: () => plain(`${both('', '<p class="soft small">यह रिपोर्ट अभी सिर्फ़ अंग्रेज़ी में है।</p>')}<div class="doc">${T.doc ?? '<p class="soft">Opening…</p>'}</div>`),
  about: () => plain(`<h1>About</h1><h3>The statues</h3><p>The seated figure is a Jain Tirthankara in meditation, bronze with silver, Rajasthan, 900s to 1000s. The dancer is Shiva as Nataraja, Chola bronze, Tamil Nadu, 1000s. Both photographs are from the Cleveland Museum of Art, free to use (CC0). The backdrops were removed and the light was changed.</p><h3>The other pictures</h3><p>All are in the public domain. Statues had their backdrops removed; paintings were cropped.</p><div class="rows">${Object.entries(PICS).map(([id, p]) => row('go', `pic:${id}`, p.name, `${tr(p.at)}, ${p.no}`, '', '', id)).join('')}</div><h3>Is it Vedic?</h3><p>Partly. Om and the early Upanishads are Vedic. The chakras and most hand gestures come later, from Tantra and Hatha yoga. Some practices here are Buddhist. Each one names its source. The nine levels are this app’s own way of ordering them.</p><h3>The music</h3><p>Made live on your phone, so it never repeats.</p><h3>The voice</h3><p>A computer voice, recorded for this app: English with Kokoro (Apache 2.0), Hindi with Chatterbox by Resemble AI (MIT). The Hindi recordings carry a mark you cannot hear that says a computer made them. The phone’s own voice is used only if a recording is missing.</p><h3>Your data</h3><p>It stays on this phone, unless you save a copy yourself. The app cannot use the internet.</p><p style="margin-top:14px">${btn('erase', '', T.erase ? 'Tap again to erase everything' : 'Erase my answers and journal', 'quiet', 'style="padding:0"')}</p><h3>Please know</h3><p>This app is not medical care, and no doctor or senior teacher has reviewed it yet.</p><h3>Thanks</h3><p class="soft small">Typefaces Tiro Devanagari Sanskrit and Mukta (SIL Open Font License). Motion from vawe (Apache 2.0).</p>`),
};
function sitCrop(p) { return SIT[p.id][0]; }

// --- moving between screens -------------------------------------------------------------------------------
let BIG = false;
const T = { ready: new Set(), check: {}, timer: 0, playing: false };
let stack = [], sit = null, timerId = 0;
const here = () => stack.at(-1);
const TABS = TOUR.map(([k, t]) => [k, t]);
nav.className = 'off'; nav.inert = true;
// What stays on the page while screens come and go: the buttons below, the dark screen, and the language itself.
function dress() {
  document.documentElement.lang = S.lang; nav.setAttribute('aria-label', tr('Main')); veil.textContent = tr('Tap to light the screen'); native?.language?.(S.lang);
  nav.innerHTML = `${TABS.map(([k, t]) => `<button data-a="tab" data-v="${k}">${ICON[k]}${tr(t)}</button>`).join('')}<i></i>`;
}
let ghost;
// The old screen fades away as itself while the new one arrives. way: 1 deeper, -1 back, 0 sideways.
function swap(html, way = 0) {
  if (ghost) ghost.remove();
  const y = app.scrollTop; let old;
  if (app.firstChild) {
    old = ghost = app.cloneNode(true); old.removeAttribute('id'); old.className = 'scr gone'; old.inert = true; old.setAttribute('aria-hidden', 'true');
    for (const e of old.querySelectorAll('[id],[data-a],[aria-live]')) { e.removeAttribute('id'); e.removeAttribute('data-a'); e.removeAttribute('aria-live'); }
    old.style.setProperty('--way', way); app.before(old); setTimeout(() => { old.remove(); if (ghost === old) ghost = null; }, 300);
  }
  app.classList.remove('in'); app.innerHTML = local(html); app.style.setProperty('--way', way);
  app.scrollTop = 0; if (old && y) old.scrollTop = y;      // everything is changed first, so the page is laid out once
  void app.offsetWidth; app.classList.add('in');
}
// Same screen, new state: change only what differs, so switches and buttons can glide.
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b.cloneNode(true));
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'TEXTAREA') return;
  const x = [...a.childNodes], y = [...b.childNodes]; y.forEach((n, i) => (x[i] ? morph(x[i], n) : a.append(n.cloneNode(true)))); x.slice(y.length).forEach((n) => n.remove());
}
function menu(tab) {
  nav.classList.toggle('off', !tab); nav.inert = !tab; if (!tab) return;
  TABS.forEach(([k], i) => { const b = nav.children[i]; if (k === tab) { b.setAttribute('aria-current', 'page'); nav.style.setProperty('--at', i); } else b.removeAttribute('aria-current'); });
}
function render(fresh = true, way = 0) {
  if (!stack.includes('goal')) T.setup = false;           // left the set-up halfway
  const [name, ...v] = here().split(':'), s = SCREENS[name](v.join(':'));
  if (fresh) swap(s.html, way); else { const t = document.createElement('main'); t.innerHTML = local(s.html); const x = [...app.childNodes]; [...t.childNodes].forEach((n, i) => (x[i] ? morph(x[i], n) : app.append(n))); x.slice(t.childNodes.length || 1).forEach((n) => n.remove()); }
  stage.show(s.scene); if (s.tab) TAB = s.tab; menu(s.nav && (s.tab ?? TAB));
}
let TAB = 'home';
const go = (to) => { if (to === 'ready') T.ready.clear(); if (to === 'check') T.check = {}; if (to === 'research') research(); T.erase = T.sure = false; T.copy = null; stack.push(to); render(true, 1); };
const reset = (to) => { stack = [to]; render(); };
// In a session the first Back only pauses, so a stray swipe never ends it. The second one ends it.
function back() { if (shaded) { shade(false); return true; } if (sit) { if (sit.paused) stop(); else pause(); return true; } if (stack.length > 1 && here() !== 'done') { stack.pop(); render(true, -1); return true; } if (S.seen && here() !== 'home') { if (here() === 'done') ACT.finish(); else reset('home'); return true; } return false; }
window.onAppBack = back;
// a phone call, another player, or headphones pulled out
window.onMedia = (what) => {
  if (sit) { if (what === 'stop') stop(); else if ((what === 'play') === sit.paused) pause(); }
  else if (T.playing && what !== 'play') { music(false); if (here() === 'sound') render(false); }
};
// Reminders stop while someone needs people more than practice.
const syncReminder = () => native?.remind?.(S.health.crisis || S.remind == null ? -1 : S.remind);
window.onReminder = (ok) => { if (ok) return; S.remind = null; T.justSet = false; T.denied = true; save(); if (here() === 'reminder' || here() === 'done') { if (here() === 'done') T.done.note = $('#note')?.value; render(false); } };
window.onAudioLost = () => { if (sit && !sit.paused) pause(); else if (T.playing) { music(false); if (here() === 'sound') render(false); } };

// --- the phone's own player, for when the page is out of sight (iPhone) --------------------------------------------
const away = native?.plan ? new Away(native) : null;
function follow() {
  if (!away) return; const music = { raga: ragaNow(), levels: mixNow() };
  if (sit && !sit.paused) away.follow(sit.table || (sit.table = timetable({ pl: sit.pl, b: sit.b, quiet: sit.p.quiet, voice: S.voice, idOf: voiceId })), sit.time(), music);
  else if (T.playing) { const left = T.until ? Math.max(0, (T.until - Date.now()) / 1000) : null; away.follow({ events: [], level: left == null ? [] : [[left, 0, 12]], total: null, stop: left == null ? null : left + 13 }, 0, music); }
  else away.follow(null);
}
window.onAway = () => { T.away = true; player.hide(); };
// Back in sight: go on from where the phone's player is now.
window.onBack = (x) => {
  if (!T.away) return; T.away = false; player.show(); shade(false);
  if (sit) {
    const { p, pl } = sit, t = Math.min(x.t, pl.total + 6); sit.t0 = player.time() - t; sit.i = pl.cues.filter((c) => c.t <= t).length; sit.bi = sit.b.findIndex((c) => c.t > t); sit.rung = t >= pl.total; sit.back = pl.cues.some((c) => c.part === 'return' && c.t <= t); sit.until = t; sit.lit = performance.now();
    if (p.quiet) { sit.quieted = t > pl.midFrom; player.mix(sit.quieted && !sit.back ? {} : mixNow(), 1); }
    if (x.over) { player.cut(); end(t >= pl.total); if (T.done.entry) { T.done.entry.at = x.at; save(); } native.hold(false, '', false); follow(); return; }
    if (x.paused) return pause();
  } else if (T.playing) {
    if (x.over || x.paused) { player.cut(); music(false); if (here() === 'sound') render(false); return; }
    if (T.until) timer();
  } else return;
  player.resume(); follow();
};

const mixNow = () => S.sound, ragaNow = () => (S.raga === 'auto' ? ragaAt(new Date().getHours()).id : S.raga);
function music(on) { T.playing = on; clearTimeout(timerId); if (on) { player.start(ragaNow(), mixNow()); native?.hold(true, tr('Music'), false); T.until = T.timer ? Date.now() + T.timer * 6e4 : 0; if (T.timer) timer(); } else { player.stop(); native?.hold(false, '', false); } follow(); }
function timer() { clearTimeout(timerId); timerId = setTimeout(() => { player.stop(12); T.playing = false; setTimeout(() => { if (!T.playing && !sit) { native?.hold(false, '', false); follow(); } }, 13000); if (here() === 'sound') render(false); }, T.until - Date.now()); }

const ACT = {
  go, back, tab: (to) => { if (S.seen && !S.toured) { S.toured = true; save(); } reset(to); },
  goal: (id) => { S.goal = id; save(); if (!S.seen || T.setup) go('health'); else back(); },
  setup: () => { T.setup = true; go('goal'); },
  health: (id) => { S.health[id] = !S.health[id]; save(); if (id === 'crisis') syncReminder(); render(false); },
  remind: (v) => { if (here() === 'done') T.done.note = $('#note')?.value; const n = new Date(), m = v === 'now' ? n.getHours() * 60 + n.getMinutes() : +v; S.remind = m < 0 ? null : m; T.denied = false; T.justSet = v === 'now'; save(); syncReminder(); render(false); },
  healthdone: () => { if (S.health.crisis) { S.seen = true; T.setup = false; save(); reset('home'); } else go('begin'); },
  start: (n) => { S.level = S.top = +n; S.levelSince = S.started = Date.now(); S.seen = true; T.setup = false; save(); stack = ['home', 'guide']; render(true, 1); },
  cycle: (id) => { const p = P(id), m = lens(p); S.mins[id] = m[(m.indexOf(minutes(p)) + 1) % m.length]; save(); render(false); },
  mins: (v) => { const [id, m] = v.split(':'); S.mins[id] = +m; save(); render(false); },
  lang: (v) => { S.lang = v; save(); setLang(v); dress(); render(false); },
  voice: (v) => { S.voice = v === '1'; save(); render(false); },
  ready: (i) => { T.ready.has(+i) ? T.ready.delete(+i) : T.ready.add(+i); render(false); },
  ending: (v) => { S.ending = v; save(); render(false); }, pace: (v) => { S.pace = v === '1'; save(); render(false); }, dim: (v) => { S.dim = v === '1'; save(); render(false); },
  copyout: () => { const text = pack(S); if (native?.backup) return native.backup(text); const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: 'akasha.json' }); a.click(); window.onBackup(true); },
  copyin: () => { if (!T.sure) { T.sure = true; return render(false); } T.sure = false; if (native?.restore) return native.restore(); const f = Object.assign(document.createElement('input'), { type: 'file' }); f.onchange = async () => window.onRestore(await f.files[0].text()); f.click(); },
  up: (n) => { if (!here().startsWith('recheck') && ASK_AGAIN.some((k) => k > S.level && k <= +n)) return go(`recheck:${n}`); if (levelHealthBlock(+n, S.health)) return render(false); S.level = +n; S.top = Math.max(S.top || 0, S.level); S.levelSince = Date.now(); save(); stack = ['home', `level:${n}`]; render(true, 1); },     // show what has just opened
  down: (n) => { S.top = Math.max(S.top || 0, S.level); S.level = +n; S.levelSince = Date.now(); save(); reset('home'); },
  sit: (id) => { const p = P(id), told = here().startsWith('before'); if (!told && id !== 'ground' && ((!S.prepared && !S.journal.length) || (breathing(p) && !S.told?.breath))) return go(`before:${id}`); if (told) { S.prepared = true; if (breathing(p)) S.told = { ...S.told, breath: true }; save(); stack.pop(); } begin(P(id), here() === 'done' || here() === 'help' ? 3 : minutes(P(id))); },
  feel: (v) => { T.done.note = $('#note')?.value; T.done.feel = keep().feel = v; save(); render(false); },
  resume: () => { const d = T.done; if (d.entry) S.journal = S.journal.filter((j) => j !== d.entry); save(); stack.pop(); if (!stack.length) stack = ['home']; begin(P(d.id), d.len, d.pl, d.t); },
  finish: () => { const n = $('#note')?.value.trim(); if (n || T.done.entry?.note) { keep().note = n || undefined; save(); } T.justSet = false; reset('home'); },
  play: () => { music(!T.playing); render(false); },
  raga: (id) => { S.raga = id; save(); if (T.playing) music(true); render(false); },
  timer: (m) => { T.timer = +m; if (T.playing) music(true); render(false); },
  check: (v) => { const [k, i] = v.split(':'); T.check[k] = +i; render(false); },
  checked: () => { S.checks.push({ ...T.check, at: Date.now() }); save(); stack.pop(); go('result'); },
  erase: () => { if (!T.erase) { T.erase = true; render(false); } else { music(false); erase(); syncReminder(); T.erase = false; reset('welcome'); } },
  stop: () => stop(), pause: () => pause(),
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b.dataset.v); });
document.addEventListener('input', (e) => { if (e.target.id === 'note' && T.done) { const n = e.target.value.trim(); if (n || T.done.entry) { keep().note = n || undefined; clearTimeout(noteId); noteId = setTimeout(save, 400); } return; } const k = e.target.dataset?.s; if (!k) return; S.sound = { ...S.sound, [k]: e.target.value / 100 }; e.target.style.setProperty('--v', `${e.target.value}%`); save(); if (T.playing) { player.mix(mixNow(), 0.6); follow(); } });
document.addEventListener('change', (e) => { if (e.target.id === 'own' && e.target.value) { const [h, m] = e.target.value.split(':'); ACT.remind(+h * 60 + +m); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });

// --- voice ----------------------------------------------------------------------------------------------------
// Recorded lines first. The phone's own voice only steps in if a recording is missing.
const voice = {
  async say(text) { const mine = sit; if (!(await player.say(voiceId(text), () => sit === mine && sit && !sit.paused)) && sit === mine && sit) this.phone(text); },
  phone(text) { if (native?.speak) return native.speak(text); const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = both('en-IN', 'hi-IN'); u.rate = 0.82; u.pitch = 0.9; u.onstart = () => window.onSpeech(true); u.onend = u.onerror = () => window.onSpeech(false); s.speak(u); },
  hush() { player.hush(); native?.hush ? native.hush() : window.speechSynthesis?.cancel(); window.onSpeech(false); },
};
window.onSpeech = (on) => player.music?.speaking(on);

// --- the dark screen: eyes are closed, so the light can go. One tap brings it back ----------------------------------
let shaded = false, shadeId = 0, noteId = 0;
const veil = document.createElement('button'); veil.id = 'veil'; dress(); document.body.append(veil); veil.tabIndex = -1;
function shade(on) {
  if (on === shaded) return; shaded = on; veil.classList.toggle('on', on); veil.tabIndex = on ? 0 : -1; native?.dim?.(on); clearTimeout(shadeId);
  if (on) shadeId = setTimeout(() => stage.rest(true), 4600); else stage.rest(false);
  if (sit) { sit.lit = performance.now(); sit.stay = 180; }
}
veil.addEventListener('click', () => shade(false));
document.addEventListener('pointerdown', () => { if (sit) sit.lit = performance.now(); });

// --- a guided session -------------------------------------------------------------------------------------------
// The session is in the journal the moment it ends. What the person adds afterwards goes into the same entry.
function keep() { const d = T.done; if (!d.entry) { d.entry = { id: d.id, level: P(d.id).level, at: Date.now(), min: d.min }; S.journal.push(d.entry); } return d.entry; }
function begin(p, min, old, from = 0) {
  if (why(p) && p.id !== 'ground') return;
  clearTimeout(timerId); T.playing = false;
  const pl = old || plan(p, min, { sleep: asleep(p), seed: S.journal.length * 5 + new Date().getDate(), say: said }); player.start(ragaNow(), mixNow(), 5);
  const b = S.pace ? breathCues(p, pl, said) : []; if (b.length && S.voice) player.ready([...new Set(b.map((c) => c.word).filter(Boolean))].map(voiceId));
  sit = { p, pl, min, t0: player.time() + 0.3 - from, i: Math.max(0, pl.cues.filter((c) => c.t <= from).length - 1), b, bi: b.findIndex((c) => c.t > from), paused: false, quieted: false, lit: performance.now(), stay: 60, noted: 0 }; T.done = null;
  const time = () => (sit ? Math.max(0, player.time() - sit.t0) : pl.total);
  sit.time = time; player.music.bowl(player.time() + 0.4); if (S.voice) player.prepare(voiceId(pl.cues[sit.i].text));
  menu(null);
  swap(`<div class="sit"><div class="bar"><button data-a="stop">Stop</button><button data-a="pause" id="pz">Pause</button></div><p class="say" id="say" aria-live="${S.voice ? 'off' : 'polite'}"></p><p class="rest">Paused<small>Go on or stop, at the top.</small></p><p class="left" id="left"></p></div>`);
  stage.show(sessionScene(p, pl, glide(time)));
  native?.hold(true, tr(p.name), true); follow(); sit.id = setInterval(tick, 200); tick();
}
// The audio clock moves in small steps on many phones. The light needs an even one: run on screen time, lean towards the sound.
function glide(time) {
  let t = time(), last = performance.now();
  return () => { const now = performance.now(), dt = (now - last) / 1000, real = time(), off = real - t; last = now; if (sit?.paused || !sit || Math.abs(off) > 0.6) t = sit?.paused && Math.abs(off) < 0.6 ? t : real; else t += dt + (off - dt) * Math.min(1, dt * 3); return t; };
}
function tick() {
  if (!sit || sit.paused || T.away) return;
  const { p, pl } = sit, t = sit.time(), say = $('#say');
  if (sit.i < pl.cues.length && t >= pl.cues[sit.i].t) {
    while (sit.i + 1 < pl.cues.length && t >= pl.cues[sit.i + 1].t) sit.i++;   // after a long sleep, speak only the latest line
    const c = pl.cues[sit.i++]; say.style.opacity = 0; const text = c.text; setTimeout(() => { if (say.isConnected) { say.textContent = text; fitSay(say); say.style.opacity = 1; } }, calm ? 0 : 650); sit.until = t + Math.max(9, text.length / 7);
    if (c.part === 'return' && !sit.back) { sit.back = true; if (!pl.sleep) player.music.bowl(); if (p.quiet) player.mix(mixNow(), 8); }
    if (S.voice) { voice.say(text); if (pl.cues[sit.i]) player.prepare(voiceId(pl.cues[sit.i].text)); }
  } else if (sit.until && t > sit.until) { say.style.opacity = 0; sit.until = 0; }
  while (sit.bi >= 0 && sit.bi < sit.b.length && sit.b[sit.bi].t < t + 4) { const c = sit.b[sit.bi++]; player.breathe(sit.t0 + c.t, c, S.voice && c.word && voiceId(c.word)); }
  if (t - sit.noted > 15) { sit.noted = t; native?.now?.(t); if (t >= 60) { S.live = { id: p.id, at: Date.now(), min: Math.floor(t / 60) }; save(); } }      // so a phone that dies mid-session loses nothing
  if (!shaded && S.dim && S.voice && !LOOK.includes(p.id) && !(p.breath && !S.pace) && performance.now() - sit.lit > sit.stay * 1000) shade(true);
  if (p.quiet && !sit.quieted && t > pl.midFrom) { sit.quieted = true; player.mix({}, 20); }
  const left = Math.max(0, Math.ceil((pl.total - t) / 60)); $('#left').textContent = t >= pl.total ? '' : tr(left === 1 ? 'Last minute' : `${left} minutes left`);
  if (t >= pl.total && !sit.rung) { sit.rung = true; if (!pl.sleep) player.music.bell(); }
  if (t >= pl.total + 6) end(true);
}
// Long lines and large text: the caption shrinks until it clears the time below it.
function fitSay(el) { el.style.fontSize = el.style.top = ''; const end = $('#left').getBoundingClientRect().top - 10; if (el.getBoundingClientRect().bottom > end) el.style.top = '62%'; for (let k = 20; k > 9 && el.getBoundingClientRect().bottom > end; k--) el.style.fontSize = `${k}px`; }
function pause() { shade(false); sit.paused = !sit.paused; $('#pz').textContent = tr(sit.paused ? 'Go on' : 'Pause'); $('.sit').classList.toggle('paused', sit.paused); if (sit.paused) { native?.hush?.(); player.pause(); if (native?.rest) native.rest(tr(sit.p.name)); else native?.hold(false, '', false); } else { player.resume(); native?.hold(true, tr(sit.p.name), true); } follow(); }
function stop() { end(false); }
function end(whole) {
  const { p, pl, min, id } = sit, t = Math.min(sit.time(), pl.total), night = whole && pl.sleep; clearInterval(id); voice.hush(); player.still(); if (sit.paused) player.resume(); player.stop(night ? 45 : 5); sit = null;
  if (night) native?.hold(true, tr(p.name), false); else shade(false);      // asleep: the screen may go off, and the music takes its time
  if (night) away?.follow({ events: [], level: [[0, 0, 45]], total: null, stop: 46 }, 0, { raga: ragaNow(), levels: mixNow() }); else follow();
  const mine = (T.fade = {}); setTimeout(() => { if (T.fade === mine && !sit && !T.playing) { native?.hold(false, '', false); follow(); } }, night ? 60000 : 6000);
  T.done = { id: p.id, min: whole ? min : Math.floor(t / 60), len: min, whole, night, t, pl }; S.live = null; if (T.done.min >= 1) { keep(); native?.practised?.(); } save();
  if (!whole && t < 20) { stack = stack.filter((x) => x !== 'done'); if (!stack.length) stack = ['home']; render(); } else { stack.push('done'); render(); }
}

// --- the research report, from its own Markdown -------------------------------------------------------------
async function research() {
  if (T.doc) return;
  try { T.doc = markdown(await (await fetch('research.md')).text()); } catch { T.doc = '<p>The report could not be opened.</p>'; }
  if (here() === 'research') render(false);
}
export function markdown(src) {
  const inl = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2">$2</a>');
  const out = [], L = src.replace(/\r/g, '').split('\n'); let i = 0;
  const isTable = (x) => /^\s*\|/.test(x), item = /^(\s*)([-*]|\d+\.)\s+(.*)/;
  while (i < L.length) {
    const x = L[i]; let m;
    if (!x.trim() || /^---+$/.test(x)) { i++; continue; }
    if ((m = x.match(/^(#{1,4})\s+(.*)/))) { out.push(`<h${Math.min(3, m[1].length)}>${inl(m[2])}</h${Math.min(3, m[1].length)}>`); i++; continue; }
    if (isTable(x)) { const rows = []; while (i < L.length && isTable(L[i])) rows.push(L[i++].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())); const body = rows.filter((r) => !r.every((c) => /^:?-+:?$/.test(c))); out.push(`<div class="tb"><table>${body.map((r, k) => `<tr>${r.map((c) => (k ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`)).join('')}</tr>`).join('')}</table></div>`); continue; }
    if (item.test(x)) { const tag = /\d/.test(x.match(item)[2]) ? 'ol' : 'ul', it = []; while (i < L.length && (item.test(L[i]) || (/^\s+\S/.test(L[i]) && it.length))) { const k = L[i].match(item); if (k) it.push(k[3]); else it[it.length - 1] += ` ${L[i].trim()}`; i++; } out.push(`<${tag}>${it.map((q) => `<li>${inl(q)}</li>`).join('')}</${tag}>`); continue; }
    if (/^>/.test(x)) { const q = []; while (i < L.length && /^>/.test(L[i])) q.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inl(q.join(' '))}</blockquote>`); continue; }
    const p = []; while (i < L.length && L[i].trim() && !/^(#{1,4}\s|>|---+$)/.test(L[i]) && !isTable(L[i]) && !item.test(L[i])) p.push(L[i++]); out.push(`<p>${inl(p.join(' '))}</p>`);
  }
  return out.join('');
}

window.onBackup = (ok) => { T.copy = ok ? [1, 'Your copy is saved.'] : [0, 'The copy could not be saved. Try another place.']; if (here() === 'backup') render(false); };
window.onRestore = (text) => {
  const next = text && unpack(text); if (!next) T.copy = [0, 'That file is not a copy from Akasha. Nothing was changed.'];
  else { replace(next); syncReminder(); T.copy = [1, `Welcome back. ${next.journal.length} ${next.journal.length === 1 ? 'session is' : 'sessions are'} here again.`]; }
  if (here() === 'backup') render(false);
};

// Text size chosen in the phone's settings.
const probe = document.createElement('p'); probe.className = 'probe'; probe.textContent = 'x'; document.body.append(probe);
const ZOOM = probe.offsetHeight / 100 || 1; BIG = ZOOM > 1.25; probe.remove(); document.documentElement.style.setProperty('--tz', ZOOM); document.documentElement.classList.toggle('big', ZOOM > 1.1);
// The phone or the app stopped in the middle of a session: what was done still counts.
if (S.live) { const { id, at, min } = S.live, p = P(id); S.live = null; if (p && min >= 1) S.journal.push({ id, level: p.level, at, min }); save(); }

// Draw at once: the pictures and fonts join when they are ready, and nothing waits for them.
reset(S.seen ? 'home' : 'welcome');
window.appStarted();
setTimeout(() => player.warm(ragaNow()), 1500);
