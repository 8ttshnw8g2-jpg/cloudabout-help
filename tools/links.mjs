// Opens every link in the app once a day and notes the ones that are gone. It only asks "is the page there?". Whether the words on it still say the same needs a reader.
// Gone = the site says 404 or 410, or its name no longer exists. Many government sites turn machines away (403) or are slow: those are listed as "could not tell" and nothing is hidden.
import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs';
const wait = ms => new Promise(d => setTimeout(d, ms));
export const found = x => [...new Set(JSON.stringify(x).match(/https:\/\/[^\s"'<>\\]+/g) || [])].filter(u => !u.startsWith('https://maps.apple.com/'));
import { onPage, watch } from '../data/fresh.mjs';
export async function look(u, get = fetch) {
  for (let i = 0; i < 2; i++) try {
    const r = await get(u, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)' } }); await r.status === 200 || r.body?.cancel?.();
    if (r.status === 404 || r.status === 410) return ['gone', r.status]; if (!r.ok) return ['unsure', r.status];
    const a = new URL(u), z = new URL(r.url || u); const html = r.status === 200 && r.text ? (await r.text()).slice(0, 4e6) : ''; return a.pathname.length > 1 && z.pathname.length < 2 && !z.search ? ['moved', z.href, html] : ['ok', a.host + a.pathname !== z.host + z.pathname ? z.href : '', html];
  } catch (x) { if (x.cause?.code === 'ENOTFOUND') return ['gone', 'no such site']; if (i) return ['unsure', x.cause?.code || x.name]; await wait(1500); }
}
// One more bad day is counted once a day at most. If a lot fails at once, the trouble is ours, so nothing is counted
export function tally(old, res, today) {
  const bad = res.filter(r => r.s === 'gone'); if (bad.length > Math.max(5, res.length * .1)) return { state: old, halted: bad.length };
  const state = {}; for (const r of res) { const o = old[r.u]; if (r.s === 'gone') state[r.u] = o?.last === today ? o : { n: (o?.n || 0) + 1, since: o?.since || today, last: today, why: r.x }; else if (r.s === 'unsure' && o) state[r.u] = o; } return { state };
}
if (import.meta.main) {
  const [{ base }, { TIPS }, { default: au }, { default: nz }] = await Promise.all(['./pages.mjs', '../data/tips.mjs', '../data/hand.mjs', '../data/hand-nz.mjs'].map(f => import(f)));
  const today = new Date().toISOString().slice(0, 10), now = [...au, ...nz].filter(r => r[5] >= today), all = found([base, TIPS, now]), hosts = {}; for (const u of all) (hosts[new URL(u).host] ||= []).push(u);
  const res = [], queue = Object.values(hosts).sort((a, b) => b.length - a.length); // one page at a time from each site, with a rest in between
  await Promise.all(Array.from({ length: 16 }, async () => { for (let l; l = queue.shift();) for (const u of l) { const [s, x, html] = await look(u); res.push({ u, s, x, has: html ? onPage(html) : null }); await wait(700); } }));
  const F = new URL('../data/gone.json', import.meta.url), old = existsSync(F) ? JSON.parse(read(F, 'utf8')) : {}, { state, halted } = tally(old, res, today), of = s => res.filter(r => r.s === s); write(F, JSON.stringify(state, null, 1) + '\n');
  // The prices, dates and times we show: are they still on the page? data/watch.json
  const { wanted } = await import('./pages.mjs'), W = new URL('../data/watch.json', import.meta.url), was = existsSync(W) ? JSON.parse(read(W, 'utf8')) : {}, w = watch(was, res.map(r => r.has ? r : { ...r, s: r.s === 'ok' ? 'unsure' : r.s }), wanted(), today), missed = Object.entries(w.state).flatMap(([u, o]) => Object.entries(o.miss).map(([m, q]) => ({ u, x: `${m.replace('~', '')}, since ${q.since}` }))); write(W, JSON.stringify(w.state) + '\n');
  const lines = (h, l) => l.length ? ['', h, ...l.map(r => `- ${r.u} (${r.x})`)] : [], text = [`Links opened ${today}: ${res.length}. Fine: ${of('ok').length}. Gone: ${of('gone').length}. Sent to a front page: ${of('moved').length}. Could not tell: ${of('unsure').length}.`, ...(halted ? [`${halted} failed at once, so nothing was counted.`] : []),
    ...lines('Gone. Hidden in the app after three days. Find the new page:', of('gone')), ...lines('Goes to the front page now. Find the new page:', of('moved')), ...lines('Changed: this is no longer on the page. A price or a date comes out of the app after two days. Read the page:', missed), ...lines('Moved, still opens:', of('ok').filter(r => r.x)), ...lines('The site turns machines away or was slow. Open these by hand:', of('unsure'))].join('\n');
  write('links.txt', text + '\n'); console.log(text);
}
