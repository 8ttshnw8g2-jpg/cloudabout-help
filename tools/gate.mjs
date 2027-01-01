// The last door before the phones. Runs in every scheduled update, right before the lists go out, and looks at the finished files.
// 1. No words against the age rating answers given to Apple (data/rated.mjs, data/dry.mjs).
// 2. Nothing we wrote goes out until a reader has held it against those answers: each sentence must be in data/approved.json. A word list can't see new wording, this can.
//    After reading new text: node tools/gate.mjs --approve   (it lists what is new, so read that list)
// A file that fails is not sent: the one phones have now stays. If that can't be had, nothing at all goes out. Run: node tools/gate.mjs --dir=public --live=https://…/
import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { wet } from '../data/dry.mjs';
export const FILES = ['pages.json', 'today.json', 'events.json'], sign = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
// Sentences a person wrote. Left out: web addresses, dates, codes, the council's own titles (rule 1 covers those) and live weather, beach and fire reports
export function written(name, j) {
  const out = new Set, code = /^(id|k|i|g|pic|art|c|made|updated|checked|until|s0|e|a|z|back|u|v1|rise|set|d)$/, go = (x, k = '') => { if (typeof x === 'string') { if (!/^(https?:|\d{4}-\d\d-\d\d|[\d\s$.,:–-]*$)/.test(x) && !code.test(k)) out.add(x); } else if (x && typeof x === 'object') for (const [q, y] of Object.entries(x)) go(y, Array.isArray(x) ? k : q); };
  if (name === 'events.json') for (const e of j.events) go(e.by ? { b: e.b } : { t: e.t, full: e.full, venue: e.v, b: e.b, cost: e.cost, rain: e.rain, pram: e.pram, time: e.time });
  else if (name === 'today.json') go(j.tips); else go({ local: j.local, visit: j.visit }); return [...out];
}
export function look(name, text, approved) {
  let j; try { j = JSON.parse(text); if (j.v !== 1) throw 0; } catch { return ['not a whole file']; }
  return [...wet(j), ...written(name, j).filter(s => !approved.includes(sign(s))).map(s => 'not read yet: ' + s.slice(0, 160))];
}
export async function gate(dir, approved, live) {
  const say = []; let stop = false;
  for (const n of FILES) { const f = dir + '/' + n, bad = look(n, existsSync(f) ? read(f, 'utf8') : '', approved); if (!bad.length) continue;
    const old = await live(n).catch(() => ''), good = old && !look(n, old, approved).length; if (good) write(f, old); else stop = true;
    say.push(`${n} was held back. ${good ? 'Phones keep the one they have.' : 'There is no good one to fall back on, so nothing goes out.'}`, ...bad.map(x => '- ' + x)); }
  return { say, stop };
}
if (import.meta.main) {
  const opt = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3), A = new URL('../data/approved.json', import.meta.url), approved = existsSync(A) ? JSON.parse(read(A, 'utf8')) : [], dir = opt('dir') || 'public';
  if (process.argv.includes('--approve')) {
    const { base } = await import('./pages.mjs'), { TIPS } = await import('../data/tips.mjs'), { bare } = await import('../data/okpages.mjs'), rows = [...(await import('../data/hand.mjs')).default, ...(await import('../data/hand-nz.mjs')).default], ev = rows.map(([t, full, , v, , , , , , b, x = {}]) => ({ t, full, v, b, ...x }));
    const all = [...new Set([...written('pages.json', { ...base, visit: { a: [...Object.values(base.visit).flat(), ...Object.values(base.visit).flat().map(bare)] } }), ...written('today.json', { tips: TIPS }), ...written('events.json', { events: ev }), ...JSON.parse(read(opt('events') || dir + '/events.json', 'utf8')).events.map(e => e.b)])], no = wet(all);
    if (no.length) { console.error('Against the age rating, nothing approved:\n' + no.join('\n')); process.exit(1); }
    const fresh = all.filter(s => !approved.includes(sign(s))); console.log(`Approved, ${fresh.length} new:\n` + fresh.join('\n')); write(A, JSON.stringify(all.map(sign).sort()) + '\n');
  } else {
    const { say, stop } = await gate(dir, approved, async n => { const r = await fetch(opt('live') + n, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error(r.status); return r.text(); });
    write('gate.txt', (say.length ? say.join('\n') : 'Every list keeps to the age rating answers.') + '\n'); console.log(read('gate.txt', 'utf8')); if (stop) process.exit(1);
  }
}
