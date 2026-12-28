// The whole app in Hindi: the switch, every screen, and what must not be translated.
import { a, is, text, S, h1, end } from './kit.mjs';
import { PICS } from '../../www/js/pics.js'; import { PRACTICES, CHAKRAS, MUDRAS, TOPICS } from '../../www/js/data.js'; import { NEEDS } from '../../www/js/guide.js';
const press = (k, v = '') => a.ev(`{const b=document.createElement('button');b.dataset.a='${k}';b.dataset.v='${v}';document.body.append(b);b.click();b.remove()}`);
is('starts in English here', await text('[data-a=go]'), 'Start'); await a.tap('lang', 'hi'); is('welcome in Hindi', await h1(), 'आकाश'); is('told the phone', (await a.ev('calls')).at(-1), ['language', 'hi']); is('page language', await a.ev('document.documentElement.lang'), 'hi');
await a.tap('go', 'goal'); await a.tap('goal', 'sleep'); await a.tap('healthdone'); await a.tap('start', 0); is('set-up works in Hindi', await h1(), 'आकाश कैसे काम करता है'); is('the buttons below', await text('#nav button'), 'आज');
// every screen, in several lives: nothing may be left in English
const now = Date.now(), D = 864e5, J = (n, l, f) => Array.from({ length: n }, (_, i) => ({ id: ['seat', 'slow', 'nidra'][i % 3], level: l, at: now - i * D * 2 - 3e6, min: i ? 10 : 0, feel: f, note: i ? undefined : 'Back' }));
const screens = ['welcome', 'goal', 'health', 'begin', 'guide', 'before:nidra', 'before:seat', 'before:slow', 'before:trataka', 'home', 'sessions', 'you', 'path', 'sound', 'library', 'chakras', 'mudras', 'stop', 'help', 'answers', 'check', 'journal', 'reminder', 'backup', 'recheck:5', 'about', 'ready', 'topic:first', 'topic:words', ...NEEDS.map((n) => `need:${n.id}`), ...Array.from({ length: 9 }, (_, i) => `level:${i}`), ...[[PRACTICES, 'practice'], [CHAKRAS, 'chakra'], [MUDRAS, 'mudra'], [TOPICS, 'topic']].flatMap(([l, k]) => l.map((x) => `${k}:${x.id}`)), ...Object.keys(PICS).map((k) => `pic:${k}`)];
const lives = [{ level: 3, goal: 'sleep', health: {}, journal: J(9, 3, 'steady') }, { level: 0, health: {}, journal: [] }, { level: 7, health: { heart: true, epilepsy: true, psychosis: true, pregnant: true, eyes: true, sleep: true, lungs: true, trauma: true, lowmood: true, dissociation: true, minor: true }, journal: J(3, 7, 'shaken') }, { level: 5, remind: 420, health: { dissociation: true, lungs: true }, journal: J(4, 5, 'spacey'), checks: [{ sleep: 1, mood: 1, unreal: 1, coping: 1, at: now - 9 * D }, { sleep: 2, mood: 2, unreal: 1, coping: 1, at: now - 2 * D }] }];
const left = new Set(), look = async () => (await a.ev(`import('/js/lang.js').then((m)=>{const x=[...m.missed];m.missed.clear();return x})`)).forEach((x) => left.add(x));
for (const life of lives) {
  await a.ev(`localStorage.akasha=${JSON.stringify(JSON.stringify({ lang: 'hi', seen: true, toured: true, started: now - 30 * D, levelSince: now - 20 * D, ...life }))}`); await a.send('Page.reload'); await a.sleep(900);
  for (const s of screens) await press('tab', s); await look();
  for (const c of [0, 1, 2]) { await press('go', 'check'); for (const k of ['sleep', 'mood', 'unreal', 'coping']) await press('check', `${k}:${c}`); await press('checked'); } await look();
}
await press('tab', 'backup'); for (const x of ['onBackup(true)', 'onBackup(false)', `onRestore('x')`]) await a.ev(x); await look(); is('nothing left in English', [...left], []);
await press('tab', 'journal'); is('a note stays as it was written', await text('[data-raw]'), 'Back');
await press('tab', 'home'); await press('sit', 'ground'); await a.sleep(400); await a.ev('window.__skip+=5'); await a.sleep(1300); is('session buttons', await text('#pz'), 'रोकें'); is('the caption is Hindi', /[ऀ-ॿ]/.test(await text('#say')), true); await press('pause'); is('paused', await text('#pz'), 'आगे बढ़ें'); await press('stop'); await a.sleep(300);
await press('tab', 'you'); await a.tap('lang', 'en'); is('back to English', await h1(), 'You'); is('buttons too', await text('#nav button'), 'Today'); is('remembered', (await S()).lang, 'en');
await a.tap('lang', 'hi'); await press('tab', 'about'); await press('erase'); await press('erase'); is('a clean start keeps the language', await h1(), 'आकाश');
end('hindi');
