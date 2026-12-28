// The app in two languages. English is the source; hi.js holds the Hindi for every line, keyed by its English.
import { SAID, SHOWN } from './hi.js';

let hindi = false;
export const setLang = (l) => { hindi = l === 'hi'; };
export const isHindi = () => hindi;
export const both = (en, hi) => (hindi ? hi : en);
export const missed = new Set();                          // lines with no Hindi yet; the tests want this empty

/** A line of a session, in the language it will be spoken in. */
export const said = (s) => { if (!hindi) return s; if (!SAID[s]) missed.add(s); return SAID[s] || s; };

// Numbers are kept out of the dictionary: "Begin 5 minutes" is looked up as "Begin # minutes". {2} is the second number, where Hindi turns them round.
function look(s) {
  if (SHOWN[s]) return SHOWN[s];
  const n = []; let i = 0; const v = SHOWN[s.replace(/\d+/g, (d) => { n.push(d); return '#'; })];
  return v && v.replace(/#|\{(\d)\}/g, (m, k) => n[k ? k - 1 : i++]);
}
/** Words on the screen. A text that is not in the dictionary whole is tried sentence by sentence. */
export function tr(s) {
  if (!hindi || !/[A-Za-z]/.test(s)) return s;
  const core = s.trim().replace(/\s+/g, ' '), whole = look(core);
  const parts = whole ? [whole] : core.split(/(?<=[.?!।]) (?=[A-Z])/).map((x) => (/[A-Za-z]/.test(x) ? look(x) : x));
  if (parts.some((x) => !x)) { missed.add(core); return s; }
  return s.match(/^\s*/)[0] + parts.join(' ') + s.match(/\s*$/)[0];
}
/** A sentence with its full stop. */
export const dot = (s) => (hindi ? `${tr(s).replace(/[।.]$/, '')}।` : `${s}.`);

const flat = (s) => s.replace(/[ङञणनम]्(?=[क-ह])/g, 'ं').replace(/[\s\u200c\u200d:ऽ्]/g, '');      // कुण्डलिनी and कुंडलिनी are one word
/** One screen, translated on its way in. What the person wrote (data-raw) and the English report (.doc) are left alone. */
export function local(html) {
  if (!hindi) return html;
  const box = document.createElement('template'); box.innerHTML = html;
  const walk = document.createTreeWalker(box.content, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (!n.parentElement?.closest('.doc, [data-raw], textarea')) n.data = tr(n.data); }
  for (const e of box.content.querySelectorAll('[alt], [aria-label], [placeholder]')) for (const k of ['alt', 'aria-label', 'placeholder']) if (e.getAttribute(k)) e.setAttribute(k, tr(e.getAttribute(k)));
  // The Sanskrit beside a name says nothing new when the name itself is now in the same script.
  for (const e of box.content.querySelectorAll('button .sa, h3 .sa, p.sa')) {
    const name = e.matches('p') ? e.nextElementSibling?.textContent : e.parentElement.firstChild.textContent;
    if (e.closest('button') || (name && flat(name).includes(flat(e.textContent)))) e.remove();
  }
  return box.innerHTML;
}
