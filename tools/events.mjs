// Makes the event list the app reads. `npm run events` = hand-checked events only. `npm run events -- --brisbane` also reads Brisbane City Council's open data (CC BY 4.0, refreshed daily).
// Nothing else is collected by machine: the museums' and city guides' terms don't clearly allow it. See SOURCES.md.
import { readFileSync as read, writeFileSync as write, existsSync, mkdirSync } from 'node:fs';
import { giveArt } from '../data/art.mjs'; import { gone, known, eventMarks } from './pages.mjs'; import { why } from '../data/fresh.mjs'; import { unrated } from '../data/rated.mjs'; import { ABOUT, SHOWN } from '../data/dry.mjs';
const args = process.argv.slice(2), opt = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
export const CITIES = ['Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Perth', 'Canberra', 'Hobart', 'Auckland', 'Wellington', 'Christchurch', 'Queenstown', 'Dunedin'];
export const PICS = ['calendar', 'cloud', 'dino', 'frame', 'moon', 'picnic', 'star', 'tent', 'ticket', 'tulip'];
const today = opt('today') || new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date());
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), real = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

export function problems(e) {
  const p = [], say = (ok, m) => ok || p.push(m);
  say(e.id && e.t && e.t.length <= 26, 'short name missing or over 26 letters'); say(e.full && e.full.length <= 140, 'full name'); say(CITIES.includes(e.c), 'city'); say(e.v && e.v.length <= 60, 'place');
  say(real(e.s) && real(e.e) && e.s <= e.e, 'dates'); say(PICS.includes(e.pic), 'picture'); say(/^0?1?2?3?4?$/.test(e.g) && e.g, 'ages'); say(/^https:\/\/[^\s"'<>]+$/.test(e.u), 'page'); say(real(e.checked), 'checked date');
  say(e.b && e.b.length <= 48, 'plain words missing or over 48 letters'); for (const k of ['cost', 'rain', 'pram', 'time']) say(!e[k] || e[k].length <= 26, k + ' too long');
  say(!SHOWN.test([e.t, e.full, e.v, e.b, e.cost].join(' ')), 'an alcohol word (data/dry.mjs)'); for (const x of unrated([e.t, e.full, e.v, e.b, e.cost, e.time])) p.push('against the age rating: ' + x); say(!e.late || e.late.every(d => d >= 0 && d <= 6), 'late days'); return p;
}

// Brisbane: the council's calendar feed gives one row for each time an event runs. We keep public events for families, art and festivals, one per name and place.
const field = (r, ...names) => { for (const n of names) { const f = (r.customFields || []).find(f => f.label?.toLowerCase() === n); if (f?.value) return clean(f.value); } return ''; };
const NAMED = { amp: '&', quot: '"', apos: '’', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '–', hellip: '…', eacute: 'é', lt: ' ', gt: ' ', nbsp: ' ' };
const clean = s => String(s).replace(/<[^>]*>/g, ' ').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (_, k) => { if (k[0] !== '#') return NAMED[k.toLowerCase()] ?? ' '; const n = /x/i.test(k[1]) ? parseInt(k.slice(2), 16) : +k.slice(1); return n > 31 && n < 65536 ? String.fromCharCode(n) : ' '; }).replace(/[<>]/g, ' ').replace(/'/g, '’').replace(/[\s​]+/g, ' ').trim();
const cut = (s, n) => { if (s.length <= n) return s; s = s.slice(0, n + 1).replace(/[\s:,&(–-]+[^\s]*$/, ''); while (/\s(in|the|for|and|with|of|at|a|an|to|&|–|-|on|new|by|from)$/i.test(s)) s = s.replace(/[\s:,&(–-]+\S+$/, ''); return s.replace(/[\s:,&(–-]+$/, ''); };
const short = s => cut(s.length > 26 && /^.{5,26}?(?=: | [-–] )/.test(s) ? s.match(/^.{5,26}?(?=: | [-–] )/)[0] : s.length > 26 ? s.replace(/^(First 5 Forever|The)\s+(\S)/i, (_, a, c) => c.toUpperCase()) : s, 26);
const before = d => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10), GROUPS = [[0, 4], [5, 8], [9, 12], [13, 17], [18, 99]];
// Ages: the organiser's words first ("8+", "3 to 8 years"), then the council's own age boxes.
function ageGroups(age, box) {
  const span = (lo, hi) => GROUPS.map(([a, b], i) => a <= hi && b >= lo ? i : '').join(''), a = age.toLowerCase(); let m;
  if (/all ages|suitable for all|everyone/.test(a)) return '01234';
  if (m = a.match(/(\d+)\s*(months?|years?)?\s*(?:-|–|to)\s*(\d+)\s*(months?)?/)) return m[4] ? '0' : span(m[2]?.startsWith('month') ? 0 : +m[1], +m[3]);
  if (m = a.match(/(\d+)\s*(?:\+|(?:years?|yrs?)?\s*(?:old\s*)?(?:and|or)\s*(?:over|older|up|above))/)) return span(+m[1], 99);
  if (/^(suitable for )?(adults?|seniors?)( only)?\.?$/.test(a)) return '4';
  const b = (a + ' ' + box.toLowerCase()), got = [/infant|toddler|preschool|baby|babies/, /\bkids|children/, /\bkids|children/, /teen/, /adult|senior/].map((r, i) => r.test(b) ? i : '').join('');
  return got;
}
export function brisbane(rows, now = today) {
  // The feed stops at 2,000 rows, about a month ahead. Anything still repeating near that edge has no known last day, so it is marked `more`.
  const out = new Map(), edge = rows.length >= 2000 ? rows.reduce((m, r) => (r.startDateTime || '') > m ? r.startDateTime : m, '').slice(0, 10) : '';
  for (const r of rows) {
    const full = clean(r.title || ''), type = field(r, 'event type') + ' ' + field(r, 'primary event type'), age = field(r, 'age'), box = field(r, 'age range'), s = (r.startDateTime || '').slice(0, 10), u = r.permaLinkUrl || r.webLink || '', hour = +(r.startDateTime || '').slice(11, 13);
    // The feed's end is the moment it stops: midnight means the day before, and a party that ends at 1am belongs to the night it began.
    let end = (r.endDateTime || r.startDateTime || '').slice(0, 10); const stop = (r.endDateTime || '').slice(11, 16);
    if (real(s) && real(end) && end > s && (r.allDay || stop === '00:00' || (gap(s, end) === 1 && +stop.slice(0, 2) < 6))) end = before(end);
    if (!full || full.length > 140 || !real(s) || !real(end) || end < now || gap(now, s) > 120 || r.canceled || r.reservationFull) continue;
    if (ABOUT.test([full, type, clean(r.location || ''), clean(r.description || '')].join(' '))) continue; // nothing about wine, beer or other alcohol
    // The long description is never shown, but it tells what the event is really about
    if (unrated([full, type, clean(r.description || '')].join(' ')).some(x => !/^medical/.test(x)) || unrated(full).length) continue;
    if (/cancel|postpone|sold out|fully booked|booked out/i.test([full, field(r, 'bookings'), field(r, 'status')].join(' '))) continue;
    if (!/famil|\bkid|child|\barts?\b|creativ|exhib|festival|light|cultur|music|market/i.test(type) || !/^https:\/\//.test(u)) continue;
    const g0 = ageGroups(age, box), kids = g0 ? /[01]/.test(g0) && (!g0.includes('4') || /famil|\bkid|child/i.test(field(r, 'primary event type') + ' ' + full)) : /famil|\bkid|child|baby|toddler/i.test(type + ' ' + full), g = g0 || (kids ? '012' : '34');
    const v = cut(field(r, 'venue') || clean(r.location || '').split(',')[0], 60), cost = field(r, 'cost'), prices = [...cost.matchAll(/\$\s?(\d+(?:\.\d\d)?)/g)].map(m => +m[1]), id = 'bne-' + slug(full + '-' + v).slice(0, 70);
    if (!v) continue;
    const m = (r.startDateTime || '').slice(14, 16), time = r.allDay ? '' : `From ${hour % 12 || 12}${m === '00' ? '' : ':' + m}${hour < 12 ? 'am' : 'pm'}`, late = hour >= 17 && !r.allDay ? new Date(s).getUTCDay() : -1, had = out.get(id);
    if (had) {
      if (s !== end) had.range = 1; if (!had.days.includes(s)) had.days.push(s);
      if (end > had.e) had.e = end; if (s < had.s) had.s = s; if (time !== had.time) had.time = late >= 0 && had.late.length && had.time ? [time, had.time].sort((a, b) => parseFloat(a.slice(5).replace(':', '.')) - parseFloat(b.slice(5).replace(':', '.')))[0] : ''; if (late >= 0 && !had.late.includes(late)) had.late.push(late); continue;
    }
    const low = Math.min(...prices), money = Number.isInteger(low) ? low : low.toFixed(2);
    out.set(id, { id, t: short(full), full, c: 'Brisbane', v, s, e: end, days: [s], range: s === end ? 0 : 1, pic: /light|night|planetarium|\bstars?\b|mars|moon/i.test(full + ' ' + v) ? 'moon' : /market|garden|plant|nature/i.test(full + ' ' + type) ? 'tulip' : /music|rhyme|song/i.test(full + ' ' + field(r, 'primary event type')) ? 'star' : /story|stories/i.test(full) ? 'cloud' : /\barts?\b|creat|exhib|craft/i.test(full + ' ' + field(r, 'primary event type')) ? 'frame' : kids ? 'tent' : 'ticket', g, org: kids ? 1 : 0, cost: prices.length ? (low ? 'From $' + money : 'See page') : /^free\b/i.test(cost) ? 'Free' : '', rain: '', pram: '', time, late: late >= 0 ? [late] : [], b: (kids ? 'For kids and families.' : 'On Brisbane council’s list.') + (/^yes/i.test(field(r, 'bookings required')) ? ' Book first.' : ''), u, checked: now, by: 'Brisbane City Council' });
  }
  return [...out.values()].map(({ range, ...e }) => ({ ...e, days: range ? [] : e.days.sort(), late: e.late.sort(), ...(edge && !range && e.days.length > 1 && gap(e.e, edge) <= 14 && { more: 1 }) })).filter(e => !problems(e).length);
}
// The council runs the same rhyme time in dozens of libraries. Two places for each name, kids' events and other events in turn, soonest first.
export function trim(list, hand = [], max = 120) {
  const key = s => slug(s).replace(/^the-/, ''), seen = {}, known = new Set(hand.filter(e => e.c === 'Brisbane').flatMap(e => [key(e.t), key(e.full)]));
  const ok = [...list].sort((a, b) => a.s.localeCompare(b.s) || b.days.length - a.days.length).filter(e => !known.has(key(e.full)) && (seen[key(e.full)] = (seen[key(e.full)] || 0) + 1) <= 2), kids = ok.filter(e => e.org), rest = ok.filter(e => !e.org), out = [];
  while (out.length < max && (kids.length || rest.length)) { out.push(...kids.splice(0, 2), ...rest.splice(0, 1)); }
  return out.slice(0, max);
}

if (import.meta.main) {
  const { default: rows, CHECKED } = await import(opt('hand') || '../data/hand.mjs');
  const nz = opt('hand') ? [] : (await import('../data/hand-nz.mjs')).default, hand = [...rows, ...nz].map(([t, full, c, v, s, e, pic, g, u, b, x = {}]) => ({ id: slug(t), t, full, c, v, s, e, pic, g, org: x.kids ? 1 : 0, cost: x.cost || '', rain: x.rain || '', pram: x.pram || '', time: x.time || '', late: x.late || [], ...(x.lateTo && { lateTo: x.lateTo }), ...(x.days && { days: x.days }), b, u, checked: x.checked || CHECKED }));
  const bad = hand.flatMap(e => problems(e).map(p => `${e.t}: ${p}`)), ids = new Set(); for (const e of hand) { if (ids.has(e.id)) bad.push(`${e.t}: used twice`); ids.add(e.id); }
  if (bad.length) { console.error('Fix data/hand.mjs:\n' + bad.join('\n')); process.exit(1); }
  const file = opt('out') || 'data/events.json', old = existsSync(file) ? JSON.parse(read(file, 'utf8')) : { events: [] }, oldB = old.events.filter(e => e.by && e.e >= today), notes = [];
  let council = [];
  if (args.includes('--brisbane') || opt('file')) {
    try {
      const raw = opt('file') ? read(opt('file'), 'utf8') : await (async () => { const r = await fetch('https://www.trumba.com/calendars/brisbane-city-council.json', { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Error('answered ' + r.status); return r.text(); })();
      council = trim(brisbane(JSON.parse(raw)), hand);
      // An odd change is held back: a sudden drop usually means the feed broke, not that the events ended.
      if (oldB.length > 10 && council.length < oldB.length / 2) { notes.push(`Brisbane fell from ${oldB.length} to ${council.length} events. Kept yesterday's list.`); council = oldB; }
    } catch (x) { notes.push(`Brisbane could not be read (${x.message}). Kept the last list.`); council = oldB; }
  } else council = oldB;
  council = trim(council, hand);
  const dead = opt('hand') ? [] : gone(), S = known(), held = [], fresh = e => { const r = opt('hand') ? '' : why({ us: [e.u], checked: e.checked, marks: eventMarks(e.e, e) }, S, today, true); if (r) held.push(`- ${e.t} (${e.c}): ${r}: ${e.u}`); return !r; }, events = [...hand.filter(e => e.e >= today && !dead.includes(e.u) && fresh(e)), ...council.filter(e => !ids.has(e.id))];
  const had = Object.fromEntries(old.events.map(e => [e.id, e.art])), ART = JSON.parse(read(new URL('../data/art.json', import.meta.url), 'utf8'));
  giveArt(events.map(e => (e.art = had[e.id] || '', e)), ART); const bare = events.filter(e => !ART.own.includes(e.id) && !e.by); if (bare.length) notes.push(`No drawing of their own yet (a spare one is used): ${bare.map(e => e.id).join(', ')}.`);
  // The time goes after the date, so a second list on the same day also counts as newer on a phone. Phones read only the first three parts as the date
  const at = new Intl.DateTimeFormat('en-GB', { timeZone: 'Australia/Sydney', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date()).replace(/:/g, '');
  write(file, `{"v":1,"updated":"${today}-${at}","events":[\n${events.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`);
  // An event comes out after 14 days without a read, or 21 if the nightly check still finds its dates on the page (data/fresh.mjs). So: close ones, and ones only a reader can check = every week, the rest = every second week
  const close = d => gap(today, d) >= 0 && gap(today, d) <= 14, stale = hand.filter(e => e.e >= today && gap(e.checked, today) >= (close(e.s) || close(e.e) || (e.days || []).some(close) || !(S.watch[e.u]?.seen || []).length ? 6 : 8)), low = CITIES.map(c => [c, events.filter(e => e.c === c).length]).filter(([, n]) => n < 5);
  const report = [`Event list made ${today}: ${events.length} events (${events.length - council.length} checked by hand, ${council.length} from Brisbane City Council).`, ...notes, ...low.map(([c, n]) => `${c} is running low: ${n} events.`), ...(stale.length ? ['', 'Read these pages again and update data/hand.mjs:', ...stale.map(e => `- ${e.t} (${e.c}, last read ${e.checked}): ${e.u}`)] : ['No hand-checked event needs reading again yet.']), ...(held.length ? ['', 'Taken out of the app until read again:', ...held] : [])].join('\n');
  if (opt('report')) write(opt('report'), report + '\n'); console.log(report);
}
