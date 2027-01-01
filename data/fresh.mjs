// How long something may stay in the app without being confirmed. Nothing old stays: what can't be confirmed goes out by itself, in the nightly lists and, as a last stop, on the phone.
// An event: 14 days since it was read. 21 if the nightly check still opens its page and finds its dates or prices there.
// Anything else (a tip, a card, a visitor answer): 100 days since it was read if the nightly check opens its page. 35 days if the site turns machines away, so only a reader can tell.
export const LIMIT = { event: 14, eventWatched: 21, page: 100, blocked: 35 };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// What to look for on a page: prices and dates count, clock times and phone numbers only ask for a new read
export function marks(text, days = []) {
  const s = String(text), price = [...s.matchAll(/\$\d[\d,]*(?:\.\d\d)?/g)].map(m => m[0]), dates = [...s.matchAll(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/g)].map(m => `${+m[1]} ${m[2].toLowerCase()}`), own = days.map(d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)}`);
  const time = [...s.matchAll(/\b\d{1,2}(?:[:.]\d\d)? ?[ap]m\b/gi)].map(m => '~' + m[0].toLowerCase().replace(/\s/g, '').replace('.', ':'));
  return [...new Set([...price, ...dates, ...own, ...time])];
}
export function onPage(html) {
  const t = String(html).replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, ' ').replace(/<[^>]+?(?:datetime|content)=["'](20\d\d-\d\d-\d\d)[^>]*>/gi, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;|\s+/gi, ' ').replace(/&#36;|&dollar;/gi, '$').toLowerCase(), tight = t.replace(/(\d)\.(\d\d) ?([ap])\.?m/g, '$1:$2$3m').replace(/(\d):00 ?([ap])\.?m\b\.?/g, '$1$2m').replace(/(\d) ?([ap])\.?m\b/g, '$1$2m');
  return m => { if (m[0] === '$') return new RegExp('\\$ ?' + m.slice(1).replace(/[.]/g, '\\.') + (/\.\d\d$/.test(m) ? '' : '(?:\\.00)?') + '(?![\\d]|[.,]\\d)').test(t);
    if (m[0] === '~') return tight.includes(m.slice(1).replace(':00', '')); const [d, mo] = m.split(' '), M = `(?:${mo}|${MONTHS.find(x => x.startsWith(mo))})`; return new RegExp(`\\b0?${d}(?:st|nd|rd|th)?(?: of)? ${M}\\b|\\b${M}\\.? 0?${d}(?:st|nd|rd|th)?\\b(?! ?:)`).test(t) || new RegExp(`\\b20\\d\\d-${String(MONTHS.findIndex(x => x.startsWith(mo)) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`).test(t); };
}
// state[u] = { ok: last day it opened, seen: marks found there, miss: { mark: { n: days in a row, since, last } } }
export function watch(old, res, want, today) {
  const next = {}, lost = [];
  for (const { u, s, has } of res) { const o = old[u] || { seen: [], miss: {} }; if (s !== 'ok' || !has) { if (old[u]) next[u] = o; continue; }
    const now = (want[u] || []).filter(has), miss = {}; for (const m of (want[u] || [])) if (o.seen.includes(m) && !now.includes(m)) { const q = o.miss[m]; miss[m] = q?.last === today ? q : { n: (q?.n || 0) + 1, since: q?.since || today, last: today }; if (!q) lost.push(m); }
    next[u] = { ok: today, seen: [...new Set([...now, ...Object.keys(miss)])], ...(Object.keys(miss).length ? { miss } : { miss: {} }) }; }
  // If a great many go at once, the trouble is ours
  const all = Object.values(old).reduce((n, o) => n + o.seen.length, 0); return lost.length > Math.max(8, all * .15) ? { state: old, halted: lost.length } : { state: next };
}
// Why something must go, or '' if it may stay. `S` = { watch, read }, x = { us: pages, checked, marks }
export function why(x, S, today, event = false) {
  x = { ...x, us: x.us.filter(u => !u.startsWith('https://maps.apple.com/')) }; if (!x.us.length && !x.checked) return ''; // a search in Maps is always live, and the link check skips it
  const last = [x.checked || '', ...(x.checked ? [] : x.us.map(u => S.read[u] || ''))].sort().pop(), ws = x.us.map(u => S.watch[u]);
  for (const w of ws) for (const m of x.marks || []) { const q = w?.miss?.[m]; if (q && m[0] !== '~' && q.n >= 2 && !(last > q.since)) return `${m} is no longer on the page`; }
  const open = w => w && gap(w.ok, today) <= 3;
  if (event) return gap(last, today) > (open(ws[0]) && (x.marks || []).some(m => ws[0].seen.includes(m) && !ws[0].miss[m]) ? LIMIT.eventWatched : LIMIT.event) ? `not read since ${last}` : '';
  if (!x.checked) return x.us.every((u, i) => open(ws[i]) || (S.read[u] && gap(S.read[u], today) <= LIMIT.blocked)) ? '' : 'nobody has opened the page lately'; // only a door: it has no facts
  return gap(last, today) > (ws.every(open) ? LIMIT.page : LIMIT.blocked) ? `not read since ${last}` : '';
}
