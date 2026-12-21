// Room and rating rules of the online server, run locally with fake sockets and in-memory
// Durable Objects (no network). Run: node test/server-room.mjs
import { Room, Players } from '../server/worker.js';

function storage() {
  const m = new Map();
  return {
    async get(k) { return m.get(k); }, async put(k, v) { if (typeof k === 'object') for (const x in k) m.set(x, structuredClone(k[x])); else m.set(k, structuredClone(v)); },
    async list({ prefix }) { return new Map([...m].filter(([k]) => k.startsWith(prefix))); },
  };
}
const objs = new Map();
const env = {};
env.PLAYERS = { idFromName: (n) => n, get: (n) => { if (!objs.has(n)) objs.set(n, new Players({ storage: storage() }, env)); const o = objs.get(n); return { fetch: (u, init) => o.fetch(new Request(u, init)) }; } };

// a fake server-side socket: what the room sends is recorded, the test plays the client
function sock() {
  const L = {}, s = { sent: [], closed: false };
  s.addEventListener = (k, f) => { (L[k] = L[k] || []).push(f); };
  s.send = (d) => { if (!s.closed) s.sent.push(JSON.parse(d)); };
  s.close = () => { if (s.closed) return; s.closed = true; (L.close || []).forEach((f) => f()); };
  s.msg = (o) => (L.message || []).forEach((f) => f({ data: typeof o === 'string' ? o : JSON.stringify(o) }));
  s.of = (k) => s.sent.filter((m) => m.k === k);
  return s;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// a clock the test moves forward: 15 turns a second, like a real battle (the rate limit is real)
let clock = Date.now();
const realNow = Date.now;
Date.now = () => clock;
const tick = (ms) => { clock += ms; };
let failures = 0;
const ok = (c, m) => { if (!c) failures++; console.log((c ? '  ok   ' : '  FAIL ') + m); };
let pidN = 0;
const pid = () => 'player-' + (++pidN) + '-' + Math.random().toString(36).slice(2, 10);

// a room with two players and a started battle; turns(n) sends turn messages up to n from both
async function battle(opts = {}) {
  const r = new Room({ storage: storage() }, env);
  await r.fetch(new Request('https://room/claim?code=1234', { method: 'POST' }));
  const a = sock(), b = sock();
  const pa = opts.pa || pid(), pb = opts.pb || pid();
  r.join(a, null, 0, false, 'v', pa); r.join(b, null, 0, false, 'v', pb);
  a.msg({ k: 'start', seed: 1, f: ['orcs', 'kingdom'], v: 'v' });
  const turns = (from, to, who = [a, b]) => { for (let n = from; n <= to; n++) { tick(67); for (const s of who) s.msg({ k: 'turn', n, c: [] }); } };
  return { r, a, b, pa, pb, turns };
}

console.log('1. a lone "end" does not stop the battle or rate it');
{
  const { r, a, b, turns } = await battle();
  turns(3, 1000);
  b.msg({ k: 'end', winner: 1 }); // a false claim from the losing side
  const before = a.of('turn').length;
  turns(1001, 1010);
  ok(!r.ended && a.of('turn').length === before + 10 && r.watchT, `turns still relayed after the lone report (${a.of('turn').length - before}), referee running`);
  ok(!r.rated && !a.of('rated').length, 'no rating from one report');
  // the real end: the other player reports a different winner → unrated
  a.msg({ k: 'end', winner: 0 });
  await sleep(10);
  ok(r.ended && r.rated && r.rated.none && r.rated.why === 'mismatch', `mismatching reports: unrated (${r.rated && r.rated.why})`);
  clearInterval(r.watchT);
}

console.log('2. matching reports after a real battle are rated');
{
  const { r, a, b, turns } = await battle();
  turns(3, 1000);
  a.msg({ k: 'end', winner: 0 }); b.msg({ k: 'end', winner: 0 });
  await sleep(20);
  const m = a.of('rated')[0];
  ok(m && m.d[0] === 16 && m.d[1] === -16 && m.r[0] === 1016, `two new players: ${JSON.stringify(m && m.d)} → ${m && m.r}`);
  clearInterval(r.watchT);
  // an established player (5+ battles) gains nothing from beating a brand-new id
  const vet = pid();
  objs.set('p:' + vet, new Players({ storage: storage() }, env));
  await objs.get('p:' + vet).ctx.storage.put('p:' + vet, { r: 1100, g: 12, w: 8 });
  const t = await battle({ pa: vet });
  t.turns(3, 1000);
  t.a.msg({ k: 'end', winner: 0 }); t.b.msg({ k: 'end', winner: 0 });
  await sleep(20);
  const m2 = t.a.of('rated')[0];
  ok(m2 && m2.d[0] === 0 && m2.d[1] < 0, `established beats new: ${JSON.stringify(m2 && m2.d)} (the established player does not gain)`);
  clearInterval(t.r.watchT);
}

console.log('3. rating farming does not work');
{
  // a quick start-and-leave against fresh ids
  const main = pid();
  for (let i = 0; i < 3; i++) {
    const { r, b } = await battle({ pa: main });
    b.msg({ k: 'bye' });
    await sleep(10);
    ok(r.rated && r.rated.why === 'short', `start + bye at once: unrated (${r.rated && r.rated.why})`);
  }
  // long battles against the same partner: only 3 a day count
  const x = pid(), y = pid();
  const results = [];
  for (let i = 0; i < 4; i++) {
    const { r, a, b, turns } = await battle({ pa: x, pb: y });
    turns(3, 950);
    a.msg({ k: 'end', winner: 0 }); b.msg({ k: 'end', winner: 0 });
    await sleep(20);
    results.push(r.rated.none ? r.rated.why : 'rated');
    clearInterval(r.watchT);
  }
  ok(results.join() === 'rated,rated,rated,pair-limit', `same pair, 4 battles in a day: ${results.join(', ')}`);
}

console.log('4. both players silent at the same turn: nobody is ruled out');
{
  const { r, a, b, turns } = await battle();
  turns(3, 500);
  // both stop at the same turn (both phones locked) for longer than the grace time
  tick(70000); // both silent for 70 s
  r.watch();
  ok(!r.ended && !a.of('abandon').length, 'no abandon when both are silent');
  // only b stopped (a is ahead, waiting): b is ruled out
  turns(501, 503, [a]);
  r.watch(); // b becomes "away"
  tick(70000);
  a.msg('"ping"');
  r.watch();
  const ab = a.of('abandon')[0];
  ok(ab && ab.side === 1 && ab.why === 'away', `the one holding the battle up loses: ${JSON.stringify(ab)}`);
  clearInterval(r.watchT);
}

console.log('5. chat is rate-limited and never counted');
{
  const { r, a, b } = await battle();
  const recv = r.slots[0].recv;
  for (let i = 0; i < 20; i++) { tick(50); a.msg({ k: 'chat', i: 7 }); }
  ok(b.of('chat').length === 1 && r.slots[0].recv === recv, `20 chats in 1 s → ${b.of('chat').length} delivered, recv unchanged`);
  clearInterval(r.watchT);
}

console.log('6. dropped messages still count, so a re-send lines up');
{
  const { r, a } = await battle();
  const recv = r.slots[0].recv;
  a.msg('x'.repeat(5000)); a.msg('not json'); a.msg({ nok: 1 });
  ok(r.slots[0].recv === recv + 3, `oversized, broken and shapeless messages counted: +${r.slots[0].recv - recv}`);
  clearInterval(r.watchT);
}

console.log('7. a full room log closes the room instead of sending unlogged messages');
{
  const { r, a, b, turns } = await battle();
  r.bytes = 8 * 1024 * 1024 - 10;
  const before = b.of('turn').length;
  turns(3, 3, [a]);
  ok(b.of('turn').length === before && r.ended && a.of('error')[0] && a.of('error')[0].e === 'too-big', 'nothing unlogged was sent; both told the room is full');
  clearInterval(r.watchT);
}

console.log('8. an abandon after the player had reported the end is unrated');
{
  const { r, a, b, turns } = await battle();
  turns(3, 1000);
  b.msg({ k: 'end', winner: 1 });
  b.msg({ k: 'bye' });
  await sleep(10);
  ok(r.rated && r.rated.none && r.rated.why === 'reported', `reported, then left: unrated (${r.rated && r.rated.why})`);
  clearInterval(r.watchT);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
