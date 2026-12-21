// Daily challenge endpoint, run locally against in-memory Durable Objects. Run: node test/server-daily.mjs
import worker, { Daily } from '../server/worker.js';

function storage() {
  const m = new Map(); let alarm = null;
  return {
    async list({ prefix }) { return new Map([...m].filter(([k]) => k.startsWith(prefix))); },
    async put(k, v) { if (typeof k === 'object') for (const x in k) m.set(x, structuredClone(k[x])); else m.set(k, structuredClone(v)); },
    async get(k) { return m.get(k); },
    async getAlarm() { return alarm; }, async setAlarm(t) { alarm = t; }, async deleteAll() { m.clear(); },
    get size() { return m.size; }, get alarm() { return alarm; },
  };
}
const objs = new Map();
const ns = (Cls) => ({ idFromName: (n) => n, get: (n) => { if (!objs.has(n)) objs.set(n, new Cls({ storage: storage() })); const o = objs.get(n); return { fetch: (u, init) => o.fetch(new Request(u, init)) }; } });
const env = { DAILY: ns(Daily) };
const today = new Date().toISOString().slice(0, 10), old = '2020-01-01';
let failures = 0;
const ok = (c, m) => { if (!c) failures++; console.log((c ? '  ok   ' : '  FAIL ') + m); };
const post = async (body, ip = '1.1.1.1') => { const r = await worker.fetch(new Request('https://x/daily', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }), env); return [r.status, await r.json(), r.headers.get('Access-Control-Allow-Origin')]; };
const get = async (d) => { const r = await worker.fetch(new Request('https://x/daily?d=' + d), env); return r.json(); };

const P = (n) => 'player-' + n + '-abcdef';
let [st, res, cors] = await post({ d: today, pid: P(1), name: '  Lior\u0007 ', time: 95.37, steps: 6022 });
ok(st === 200 && res.rank === 1 && res.top[0].name === 'Lior' && res.top[0].time === 95.4 && cors === '*', `first entry: rank ${res.rank}, name "${res.top[0] && res.top[0].name}", CORS ${cors}`);
[, res] = await post({ d: today, pid: P(2), name: 'Ben', time: 80, steps: 5100 }, '2.2.2.2');
ok(res.rank === 1 && res.top.map((e) => e.name).join() === 'Ben,Lior', `a faster time leads: ${res.top.map((e) => e.name + ' ' + e.time).join(', ')}`);
[, res] = await post({ d: today, pid: P(1), name: 'Lior', time: 120, steps: 7500 });
ok(res.rank === 2 && res.n === 2 && res.top.find((e) => e.pid === P(1)).time === 95.4, `a slower time keeps the best (95.4), rank ${res.rank}`);
[, res] = await post({ d: today, pid: P(1), name: 'Lior', time: 60, steps: 3900 });
ok(res.rank === 1, `a better time moves up: rank ${res.rank}`);
const bad = [[{ d: old, pid: P(3), name: 'x', time: 50 }, 'bad-day'], [{ d: today, pid: 'x', name: 'x', time: 50 }, 'bad-player'],
  [{ d: today, pid: P(3), name: 'x', time: 5 }, 'bad-time'], [{ d: today, pid: P(3), name: 'x', time: 9999 }, 'bad-time'],
  [{ d: today, pid: P(3), name: '\u200f\u0000 ', time: 50, steps: 3300 }, 'bad-name'], [{ d: today, pid: P(3), name: 'x', time: '50' }, 'bad-time'],
  [{ d: today, pid: P(3), name: 'x', time: 50 }, 'bad-steps'], [{ d: today, pid: P(3), name: 'x', time: 50, steps: 600 }, 'bad-steps'],
  [{ d: today, pid: P(3), name: 'x', time: 50, steps: 3000 + 36001 + 60 }, 'bad-steps'], [{ d: today, pid: P(3), name: 'x', time: 50, steps: 3000.5 }, 'bad-steps']];
for (const [b, e] of bad) { [st, res] = await post(b, '3.3.3.3'); ok(st === 400 && res.error === e, `refused: ${e}`); }
[, res] = await post({ d: today, pid: P(4), name: 'A very long name that goes on', time: 70, steps: 4500 }, '4.4.4.4');
ok(res.top.find((e) => e.pid === P(4)).name.length === 16, 'long names are cut to 16 characters');
let limited = 0;
for (let i = 0; i < 12; i++) { [st] = await post({ d: today, pid: P(10 + i), name: 'spam', time: 100 + i, steps: (100 + i) * 60 + 300 }, '9.9.9.9'); if (st === 429) limited++; }
ok(limited === 2, `rate limit per IP: ${limited} of 12 refused`);
for (let i = 0; i < 25; i++) await post({ d: today, pid: P(50 + i), name: 'p' + i, time: 200 + i, steps: (200 + i) * 60 + 300 }, '10.0.0.' + i);
const t = await get(today);
ok(t.top.length === 20 && t.n === 3 + 10 + 25 && t.top[0].time <= t.top[19].time, `GET: top ${t.top.length} of ${t.n}, sorted`);
const o = objs.get('daily-' + today);
ok(o.ctx.storage.alarm > Date.now() + 6 * 86400000, 'the table is set to be deleted in a week');
await o.alarm(); ok((await get(today)).n === 0, 'after a week the table is empty');
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
