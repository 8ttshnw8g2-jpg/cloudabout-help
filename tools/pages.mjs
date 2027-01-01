// Makes pages.json: Explore, Just visiting, and the links on the app's own screens. Phones download it, so a changed link or fact needs no new App Store version.
// A card whose page has been gone for three daily checks (data/gone.json, from tools/links.mjs) is left out until the page is back or the link is fixed. Run: node tools/pages.mjs --out=public/pages.json
import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs';
import { LOCAL } from '../data/local.mjs'; import { VISIT } from '../data/visit.mjs'; import { LINKS } from '../data/links.mjs'; import { okPages } from '../data/okpages.mjs'; import { wet } from '../data/dry.mjs';
export const gone = () => { const f = new URL('../data/gone.json', import.meta.url); return existsSync(f) ? Object.entries(JSON.parse(read(f, 'utf8'))).filter(([, x]) => x.n >= 3).map(([u]) => u) : []; };
// A card with facts goes if any of its pages is gone, as the facts may be from that one. A card that is only a door loses that link. Emergency answers always stay
export function prune({ local, visit, links }, bad) {
  const dead = u => bad.includes(u), kept = x => x.rows ? (x.links.some(l => dead(l[1])) ? null : x) : { ...x, links: x.links.filter(l => !dead(l[1])) }, cards = l => l.map(kept).filter(x => x?.links.length);
  return { links, visit: Object.fromEntries(Object.entries(visit).map(([c, l]) => [c, l.filter(x => /^(help|air|pay)/.test(x.k) || !x.links.some(y => dead(y[1])))])),
    local: Object.fromEntries(Object.entries(local).map(([c, L]) => [c, Object.fromEntries(Object.entries(L).map(([k, x]) => [k, k === 'handy' ? cards(x) : k === 'glow' ? (x.links.some(l => dead(l[1])) ? { ...x, rows: [], links: [] } : x) : Array.isArray(x) ? x.filter(y => !dead(y.u)) : x]))])) };
}
export const pages = (bad, made) => JSON.parse(JSON.stringify({ v: 1, made, ...prune({ local: LOCAL, visit: VISIT, links: LINKS }, bad) }));
export const base = { local: LOCAL, visit: VISIT, links: LINKS };
if (import.meta.main) {
  const file = (process.argv.find(a => a.startsWith('--out=')) || '--out=data/pages.json').slice(6), bad = gone(), j = pages(bad, new Date().toISOString());
  if (!okPages(j, base)) { console.error('pages.json would be refused by the app. Nothing written. Look at the last change in data/'); process.exit(1); }
  if (wet(j).length) { console.error('Alcohol words, nothing written: ' + wet(j).join(' | ')); process.exit(1); }
  // Stamped every day, also with no change, so an app built since the last change still takes it
  write(file, JSON.stringify(j) + '\n');
  console.log(`Pages made. ${bad.length ? 'Left out because the page is gone: ' + bad.join(', ') : 'No page is gone.'}`);
}
