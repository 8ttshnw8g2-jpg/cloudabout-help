// Is a downloaded pages file whole and safe? Used before it goes out, and again on the phone. Anything odd turns the whole file down, and the phone keeps the last good one.
// `base` is the copy inside the app: the same cities and screen links must be there.
export function okPages(j, base) {
  const s = (x, n = 600) => typeof x === 'string' && x.length > 0 && x.length <= n && !/[<>]/.test(x), day = x => /^\d{4}-\d\d-\d\d$/.test(x), web = x => s(x, 400) && /^https:\/\/[^\s"'<>]+$/.test(x), word = x => /^[a-z][a-z0-9-]{0,20}$/.test(x);
  const all = (l, f, min = 0) => Array.isArray(l) && l.length >= min && l.length < 200 && l.every(f), opt = (x, f) => x === undefined || f(x), link = l => Array.isArray(l) && l.length === 2 && s(l[0], 80) && web(l[1]);
  const row = r => Array.isArray(r) && r.length >= 2 && r.length <= 4 && s(r[0]) && typeof r[1] === 'string' && !/[<>]/.test(r[1]) && r[1].length <= 600 && opt(r[2], x => /^[\d +]{2,20}$/.test(x)) && opt(r[3], s);
  const months = x => all(x, m => m >= 1 && m <= 12, 1), bit = x => x && s(x.t) && s(x.b) && web(x.u) && s(x.by) && day(x.checked) && opt(x.until, day) && opt(x.months, months);
  const card = x => x && ['around', 'kids', 'walk', 'eat', 'home', 'people'].includes(x.g) && word(x.i) && s(x.t) && opt(x.b, s) && opt(x.more, s) && opt(x.rows, r => all(r, row)) && opt(x.checked, day) && all(x.links, link, 1);
  const ask = x => x && word(x.k) && word(x.i) && s(x.t) && s(x.s) && all(x.rows, row) && all(x.links, link, 1) && day(x.checked) && opt(x.until, day) && opt(x.after, s);
  const ONE = { ride: x => web(x.u) && s(x.by), swim: x => web(x.u) && s(x.by), glow: x => all(x.rows, row) && all(x.links, link) && opt(x.checked, day),
    works: x => web(x.u) && s(x.by) && day(x.checked) && all(x.rows, r => day(r.a) && day(r.z) && s(r.t) && all(r.b, y => s(y))), school: x => day(x.back) && day(x.checked) && all(x.breaks, b => all(b, day, 2)) && all(x.days, d => Array.isArray(d) && day(d[0]) && s(d[1])) && all(x.links, link, 1), handy: x => all(x, card) };
  const place = L => L && typeof L === 'object' && Object.entries(L).every(([k, x]) => x && (ONE[k] ? ONE[k](x) : ['season', 'say', 'cheap', 'suburb', 'fresh'].includes(k) && all(x, bit)));
  try {
    return !!j && j.v === 1 && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(j.made) && Object.keys(base.links).every(k => web(j.links[k]))
      && Object.keys(base.local).every(c => place(j.local[c]) && !!j.local[c].glow === !!base.local[c].glow)
      && Object.keys(base.visit).every(c => all(j.visit[c], ask, 6) && ['help', 'air', 'pay'].every(k => j.visit[c].some(x => x.k.startsWith(k))) && j.visit[c].some(x => /^help/.test(x.k) && x.rows.some(r => r[2])));
  } catch { return false; }
}
// An answer with its facts taken off: the question and the official page stay
export function bare(x) { const { after, until, ...y } = x; return { ...y, s: 'See the official page.', rows: [] }; }
// The last stop, on the phone. Facts read over 100 days ago go. If the phone has had no new pages for 35 days, the limit is 35
export function agePages(j, today) {
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), max = gap(j.made.slice(0, 10), today) > 35 ? 35 : 100, late = x => !!x.checked && gap(x.checked, today) > max;
  return { ...j, visit: Object.fromEntries(Object.entries(j.visit).map(([c, l]) => [c, l.map(x => late(x) && !/^help/.test(x.k) ? bare(x) : x)])), local: Object.fromEntries(Object.entries(j.local).map(([c, L]) => [c, Object.fromEntries(Object.entries(L).map(([k, x]) => [k, Array.isArray(x) ? x.filter(y => !late(y)) : !late(x) ? x : k === 'glow' ? { rows: [], links: [] } : null]).filter(([, x]) => x))])) };
}
