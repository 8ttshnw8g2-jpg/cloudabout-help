// Makes pages.json: Explore, Just visiting, and the links on the app's own screens. Phones download it, so a changed link or fact needs no new App Store version.
// A card whose page has been gone for three daily checks (data/gone.json, from tools/links.mjs) is left out until the page is back or the link is fixed. Run: node tools/pages.mjs --out=public/pages.json
import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs';
import { LOCAL } from '../data/local.mjs'; import { VISIT } from '../data/visit.mjs'; import { LINKS } from '../data/links.mjs'; import { okPages, bare } from '../data/okpages.mjs'; import { wet } from '../data/dry.mjs'; import { TIPS } from '../data/tips.mjs'; import { marks, why } from '../data/fresh.mjs'; import AU from '../data/hand.mjs'; import NZ from '../data/hand-nz.mjs';
export const gone = () => { const f = new URL('../data/gone.json', import.meta.url); return existsSync(f) ? Object.entries(JSON.parse(read(f, 'utf8'))).filter(([, x]) => x.n >= 3).map(([u]) => u) : []; };
// A card with facts goes if any of its pages is gone, as the facts may be from that one. A card that is only a door loses that link. Emergency answers always stay
export function prune({ local, visit, links }, bad) {
  const dead = u => bad.includes(u), kept = x => x.rows ? (x.links.some(l => dead(l[1])) ? null : x) : { ...x, links: x.links.filter(l => !dead(l[1])) }, cards = l => l.map(kept).filter(x => x?.links.length);
  return { links, visit: Object.fromEntries(Object.entries(visit).map(([c, l]) => [c, l.filter(x => /^(help|air|pay)/.test(x.k) || !x.links.some(y => dead(y[1])))])),
    local: Object.fromEntries(Object.entries(local).map(([c, L]) => [c, Object.fromEntries(Object.entries(L).map(([k, x]) => [k, k === 'handy' ? cards(x) : k === 'glow' ? (x.links.some(l => dead(l[1])) ? { ...x, rows: [], links: [] } : x) : Array.isArray(x) ? x.filter(y => !dead(y.u)) : x]))])) };
}
// What the nightly check knows: data/watch.json (pages it opened, and our prices and dates on them) and data/read.json (pages a reader opened, for sites that turn machines away)
const file0 = n => { const f = new URL('../data/' + n, import.meta.url); return existsSync(f) ? JSON.parse(read(f, 'utf8')) : {}; }; export const known = () => ({ watch: file0('watch.json'), read: file0('read.json') });
const urls = x => x.links ? x.links.map(l => l[1]) : [x.u], words = x => JSON.stringify({ b: x.b, s: x.s, rows: x.rows, more: x.more }), shown = x => marks(words(x), x.breaks ? [x.back, ...x.breaks.flat(), ...x.days.map(d => d[0])] : []); export const eventMarks = (z, x = {}) => marks([x.cost, x.time].join(' '), [z]);
// Nothing that can't be confirmed stays (data/fresh.mjs). A card goes, a door goes, a visitor answer keeps its question and its link to the official page but loses its facts. Emergency numbers stay
export function current(j, S, today, out = []) {
  const no = (x, n) => { const y = why({ us: urls(x), checked: x.checked, marks: shown(x) }, S, today); if (y) out.push(`${n}, ${x.t || ''}: ${y} (${urls(x).join(' ')})`); return !!y; };
  const door = (x, n) => { if (x.checked || x.links.length < 2) return no(x, n) ? null : x; const l = x.links.filter(l => { const y = why({ us: [l[1]] }, S, today); if (y) out.push(`${n}, ${x.t}: ${y} (${l[1]})`); return !y; }); return l.length ? { ...x, links: l } : null; };
  return { ...j, visit: Object.fromEntries(Object.entries(j.visit).map(([c, l]) => [c, l.map(x => no(x, c) && !/^help/.test(x.k) ? bare(x) : x)])),
    local: Object.fromEntries(Object.entries(j.local).map(([c, L]) => [c, Object.fromEntries(Object.entries(L).map(([k, x]) => [k, k === 'handy' ? x.map(y => door(y, c)).filter(Boolean) : Array.isArray(x) ? x.filter(y => !no(y, c)) : k === 'glow' ? (x.links.length && no(x, c + ' sunrise') ? { rows: [], links: [] } : x) : no(x, c + ' ' + k) ? null : x]).filter(([, x]) => x))])) };
}
// Every page with the prices, dates and times we show from it
export function wanted() { const o = {}, put = (us, m) => us.forEach(u => (o[u] = [...new Set([...(o[u] || []), ...m])])); for (const L of Object.values(LOCAL)) for (const x of Object.values(L).flat()) put(urls(x), shown(x)); for (const x of [...Object.values(VISIT), ...Object.values(TIPS)].flat()) put(urls(x), shown(x)); for (const r of [...AU, ...NZ]) put([r[8]], eventMarks(r[5], r[10])); return o; }
export const pages = (bad, made) => JSON.parse(JSON.stringify({ v: 1, made, ...prune({ local: LOCAL, visit: VISIT, links: LINKS }, bad) }));
export const base = { local: LOCAL, visit: VISIT, links: LINKS };
if (import.meta.main) {
  const file = (process.argv.find(a => a.startsWith('--out=')) || '--out=data/pages.json').slice(6), bad = gone(), out = [], j = current(pages(bad, new Date().toISOString()), known(), new Date().toISOString().slice(0, 10), out);
  if (!okPages(j, base)) { console.error('pages.json would be refused by the app. Nothing written. Look at the last change in data/'); process.exit(1); }
  if (wet(j).length) { console.error('Alcohol words, nothing written: ' + wet(j).join(' | ')); process.exit(1); }
  // Stamped every day, also with no change, so an app built since the last change still takes it
  write(file, JSON.stringify(j) + '\n');
  const soon = []; current(pages(bad, new Date().toISOString()), { ...known(), watch: Object.fromEntries(Object.entries(known().watch).map(([u, w]) => [u, { ...w, ok: w.ok && Date.now() - Date.parse(w.ok) < 4 * 864e5 ? '2999-01-01' : w.ok }])) }, new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10), soon); const due = soon.filter(x => !out.some(y => y.split(': ')[0] === x.split(': ')[0]));
  write('held.txt', (due.length ? 'Read these within 10 days, or they come out:\n' + due.map(x => '- ' + x).join('\n') + '\n\n' : '') + (out.length ? 'Left out of Explore and Just visiting until the page is read again:\n' + out.map(x => '- ' + x).join('\n') : 'Nothing is left out of Explore or Just visiting.') + '\n');
  console.log(`Pages made. Held back: ${out.length}. ${bad.length ? 'Left out because the page is gone: ' + bad.join(', ') : 'No page is gone.'}`);
}
