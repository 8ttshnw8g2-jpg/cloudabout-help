// Makes data/today.json for the Local tab: seven days of weather for each city, Sydney beach water, fire danger, and the list of daily tips from data/tips.mjs. Free, no keys.
// Weather: Open-Meteo.com, CC BY 4.0, free for apps with no ads or subscriptions. Beach water: NSW Beachwatch, Creative Commons Attribution. Fire danger: © State of New South Wales (NSW Rural Fire Service), CC BY 4.0.
import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs';
import { TIPS } from '../data/tips.mjs'; import { gone, known } from './pages.mjs'; import { marks, why } from '../data/fresh.mjs'; import { wet } from '../data/dry.mjs';
export const PLACES = { Sydney: [-33.87, 151.21], Melbourne: [-37.81, 144.96], Brisbane: [-27.47, 153.03], Adelaide: [-34.93, 138.6], Perth: [-31.95, 115.86], Canberra: [-35.28, 149.13], Hobart: [-42.88, 147.33], Auckland: [-36.85, 174.76], Wellington: [-41.29, 174.78], Christchurch: [-43.53, 172.64], Queenstown: [-45.03, 168.66], Dunedin: [-45.87, 170.5] };
const KNOWN = ['Bondi Beach', 'Coogee Beach', 'Manly', 'Bronte Beach', 'Balmoral', 'Cronulla', 'Dee Why', 'Palm Beach'], day = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(d);
const inside = (x, a, b) => typeof x === 'number' && x >= a && x <= b;

// Sunrise and sunset in the city's own time, or nothing if either is odd
const sun = (a, b, t) => { const g = x => String(x).match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)$/), r = g(a), s = g(b); return r?.[1] === t && s?.[1] === t && r[2] > '03:30' && r[2] < '09:00' && s[2] > '16:00' && s[2] < '22:00' ? { rise: r[2], set: s[2] } : {}; };
export function sky(list) {
  const names = Object.keys(PLACES), out = {}; if (!Array.isArray(list) || list.length !== names.length) throw Error('weather layout changed');
  list.forEach((p, i) => { const d = p.daily; out[names[i]] = d.time.map((t, k) => ({ d: t, code: d.weather_code[k], hi: d.temperature_2m_max[k], lo: d.temperature_2m_min[k], rain: d.precipitation_probability_max[k], uv: d.uv_index_max[k], ...sun(d.sunrise?.[k], d.sunset?.[k], t) })).filter(x => inside(x.hi, -15, 52) && inside(x.lo, -20, 45) && x.lo <= x.hi && inside(x.code, 0, 99)); });
  return out;
}
// Sydney's own beaches only, and only a forecast made today. Beaches with no forecast are left out, never counted as clean.
export function swim(geo, today) {
  const all = (geo?.features || []).filter(f => { const [x, y] = f.geometry?.coordinates || [], p = f.properties || {}; return x > 150.9 && x < 151.36 && y > -34.18 && y < -33.57 && /^(Unlikely|Possible|Likely)$/.test(p.pollutionForecast) && !isNaN(Date.parse(p.pollutionForecastTimeStamp)) && day(new Date(p.pollutionForecastTimeStamp)) === today; }).map(f => [String(f.properties.siteName).replace(/[<>]/g, '').slice(0, 60), f.properties.pollutionForecast]);
  if (all.length < 10) return null;
  const bad = all.filter(b => b[1] !== 'Unlikely').map(b => b[0]).sort(), ok = all.filter(b => b[1] === 'Unlikely'), good = KNOWN.map(k => ok.find(b => b[0].startsWith(k))?.[0]).filter(Boolean).slice(0, 4), share = ok.length / all.length;
  return { d: today, say: share >= .8 ? 'Most beaches look clean today.' : share >= .4 ? 'Some beaches may be dirty today.' : 'Skip the swim today.', more: [share >= .4 && good.length ? 'Good bets: ' + good.join(', ') + '.' : '', bad.length ? (bad.length > 5 ? `Not today: ${bad.slice(0, 4).join(', ')} and ${bad.length - 4} more.` : 'Not today: ' + bad.join(', ') + '.') : ''].filter(Boolean).join(' ') };
}
// The fire feed says only "today", so the day is the day we read it
export function fire(xml, today) {
  const s = String(xml).match(/<District>(?:(?!<\/District>)[\s\S])*<Name>Greater Sydney Region<\/Name>[\s\S]*?<\/District>/)?.[0] || '', g = k => s.match(new RegExp(`<${k}>([^<]*)</${k}>`))?.[1].trim(), ban = g('FireBanToday'), level = (g('DangerLevelToday') || '').toUpperCase();
  return /^(Yes|No)$/i.test(ban || '') && /^(NO RATING|MODERATE|HIGH|EXTREME|CATASTROPHIC)$/.test(level) ? { d: today, ban: /yes/i.test(ban), level: level[0] + level.slice(1).toLowerCase() } : null;
}

// A tip whose page is gone, changed or not read for too long is left out. With few left in a city, the app uses the tips for the whole country more often
export const tipsLeft = (bad, S = known(), today = new Date().toISOString().slice(0, 10)) => Object.fromEntries(Object.entries(TIPS).map(([c, l]) => [c, l.filter(x => !bad.includes(x.u) && !wet(x).length && !why({ us: [x.u], checked: x.checked, marks: marks(x.b) }, S, today))]));
if (import.meta.main) {
  const get = async (u, kind) => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error('answered ' + r.status); return kind ? await r.text() : await r.json(); } catch (x) { if (i > 1) throw x; await new Promise(d => setTimeout(d, 2000)); } };
  const file = (process.argv.find(a => a.startsWith('--out=')) || '--out=data/today.json').slice(6), old = existsSync(file) ? JSON.parse(read(file, 'utf8')) : { sky: {} }, now = new Date(), P = Object.values(PLACES), out = { v: 1, made: now.toISOString(), sky: old.sky, swim: null, fire: null, tips: tipsLeft(gone()) };
  await Promise.all([
    get(`https://api.open-meteo.com/v1/forecast?latitude=${P.map(p => p[0])}&longitude=${P.map(p => p[1])}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset&forecast_days=7&timezone=auto`).then(j => { out.sky = sky(j); }).catch(x => console.log('Weather kept from before: ' + x.message)),
    get('https://api.beachwatch.nsw.gov.au/public/sites/geojson').then(j => { out.swim = swim(j, day(now)); }).catch(x => console.log('No beach report: ' + x.message)),
    get('https://www.rfs.nsw.gov.au/feeds/fdrToban.xml', 'text').then(x => { out.fire = fire(x, day(now)); }).catch(x => console.log('No fire report: ' + x.message)),
  ]);
  write(file, JSON.stringify(out) + '\n'); console.log(`Today made: weather for ${Object.values(out.sky).filter(l => l.length).length} cities. Beaches: ${out.swim ? out.swim.say + ' ' + out.swim.more : 'none'} Fire: ${out.fire ? out.fire.level + (out.fire.ban ? ', total fire ban' : '') : 'none'}. Tips: ${Object.values(out.tips).flat().length}.`);
}
