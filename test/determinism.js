// Determinism tests for online play. Run: node test/determinism.js
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai', 'lockstep']) require('../src/' + f + '.js');

const STEP = 1 / 60;
const FACS = WM.FACTION_ORDER;
let failures = 0;
const ok = (cond, msg) => { if (!cond) { failures++; console.log('  FAIL', msg); } else console.log('  ok  ', msg); };

// 1) same seed → same battle; checksums every simulated second
function aiBattle(seed, factions, seconds, record) {
  const g = new WM.Game({ difficulty: 'hard', factions, seed });
  const ais = [new WM.AI(g, 0), new WM.AI(g, 1)];
  let tick = 0;
  if (record) for (const ai of ais) ai.issue = (cmd) => { record.push([tick, ai.side, JSON.parse(JSON.stringify(cmd))]); return g.command(ai.side, cmd); };
  const sums = [];
  for (; tick < seconds * 60 && !g.over; tick++) {
    ais[0].update(STEP); ais[1].update(STEP); g.update(STEP);
    if (tick % 60 === 0) sums.push(WM.checksum(g));
  }
  return { g, sums, ticks: tick };
}

console.log('1. same seed, same battle');
for (const seed of [1, 42, 123456789]) {
  const f = [FACS[seed % 3], FACS[(seed + 1) % 3]];
  const a = aiBattle(seed, f, 600), b = aiBattle(seed, f, 600);
  ok(a.sums.join() === b.sums.join() && a.ticks === b.ticks, `seed ${seed} (${f.join(' v ')}): ${a.ticks} ticks, winner ${a.g.over ? a.g.over.winner : '-'}, ${a.g.units.length} units`);
}
{
  const a = aiBattle(7, ['kingdom', 'orcs'], 120), b = aiBattle(8, ['kingdom', 'orcs'], 120);
  ok(a.sums.join() !== b.sums.join(), 'different seeds give different battles');
}

// 2) the command log captures every action: replaying it without any AI reproduces the battle
console.log('2. command log replay');
for (const seed of [5, 99]) {
  const log = [];
  const a = aiBattle(seed, ['undead', 'kingdom'], 600, log);
  const g = new WM.Game({ difficulty: 'hard', factions: ['undead', 'kingdom'], seed });
  let i = 0;
  for (let tick = 0; tick < a.ticks; tick++) {
    while (i < log.length && log[i][0] === tick) { g.command(log[i][1], log[i][2]); i++; }
    g.update(STEP);
  }
  ok(WM.checksum(g) === WM.checksum(a.g), `seed ${seed}: ${log.length} commands replayed, checksums match`);
}

// 3) two clients over a laggy relay, each with an AI playing its own side through the lockstep
function netBattle(seed, factions, opts) {
  const relay = new WM.LocalRelay({ latency: opts.latency, jitter: opts.jitter, rand: new WM.RNG(seed + 1).next.bind(new WM.RNG(seed + 1)) });
  const clients = [0, 1].map((side) => {
    const g = new WM.Game({ difficulty: 'hard', factions, seed, me: side, pvp: true });
    const ep = relay.endpoint(side);
    const c = { g, desync: null };
    c.ls = new WM.Lockstep({ game: g, side, send: ep.send, onDesync: (n, a, b) => { c.desync = n; } });
    ep.bind((m) => c.ls.receive(m));
    c.ai = new WM.AI(g, side);
    c.ai.issue = (cmd) => c.ls.local(cmd);
    return c;
  });
  // each client runs on its own slightly different frame clock
  const frame = [1 / 60, 1 / 57];
  const fr = new WM.RNG(seed);
  let t = 0, stalls = 0;
  const tamper = opts.tamper;
  while (t < opts.seconds && !(clients[0].g.over && clients[1].g.over)) {
    const dt = 1 / 60;
    t += dt; relay.advance(dt);
    for (const c of clients) {
      const d = frame[c.ls.side] * (0.8 + fr.next() * 0.4);
      const ran = c.ls.step(d);
      if (c.ls.waiting) stalls++;
      // AIs think between turns, on their own client
      c.ai.update(d);
    }
    if (tamper && t > tamper) { clients[1].g.sides[0].gold += 1; opts.tamper = null; }
  }
  // drain: let both finish the same number of turns
  for (let k = 0; k < 400 && clients[0].ls.turn !== clients[1].ls.turn; k++) {
    relay.advance(1 / 60);
    for (const c of clients) c.ls.step(1 / 60);
  }
  return { clients, stalls, t };
}

console.log('3. two clients through a laggy relay');
for (const [seed, lat, jit] of [[11, 0.03, 0.02], [12, 0.08, 0.06], [13, 0.15, 0.1], [14, 0.25, 0.2]]) {
  const f = [FACS[seed % 3], FACS[(seed + 2) % 3]];
  const r = netBattle(seed, f, { latency: lat, jitter: jit, seconds: 900 });
  const [a, b] = r.clients;
  const same = a.ls.turn === b.ls.turn && WM.checksum(a.g) === WM.checksum(b.g);
  ok(same && a.desync == null && b.desync == null,
    `seed ${seed}, ${lat * 1000}±${jit * 1000} ms: turn ${a.ls.turn}/${b.ls.turn}, ${a.ls.log.length} commands, winner ${a.g.over ? a.g.over.winner : '-'}, frames waiting >0.4s: ${r.stalls}`);
}

console.log('4. a desync is detected');
{
  const r = netBattle(21, ['kingdom', 'orcs'], { latency: 0.05, jitter: 0.02, seconds: 60, tamper: 20 });
  const [a, b] = r.clients;
  ok(a.desync != null || b.desync != null, `tampered client caught at turn ${a.desync ?? b.desync}`);
}

console.log('5. forfeit ends the battle the same way on both clients');
{
  const relay = new WM.LocalRelay({ latency: 0.05 });
  const cs = [0, 1].map((side) => {
    const g = new WM.Game({ factions: ['orcs', 'undead'], seed: 3, me: side, pvp: true });
    const ep = relay.endpoint(side);
    const ls = new WM.Lockstep({ game: g, side, send: ep.send });
    ep.bind((m) => ls.receive(m));
    return { g, ls };
  });
  for (let i = 0; i < 600; i++) {
    relay.advance(1 / 60);
    if (i === 100) cs[0].ls.local({ t: 'keep', c: 1, r: 4 });
    if (i === 130) cs[1].ls.local({ t: 'keep', c: 8, r: 3 });
    if (i === 400) cs[1].ls.local({ t: 'quit' });
    for (const c of cs) c.ls.step(1 / 60);
  }
  ok(cs[0].g.over && cs[1].g.over && cs[0].g.over.winner === 0 && cs[1].g.over.winner === 0 && cs[0].ls.turn === cs[1].ls.turn,
    `both clients: winner 0 at turn ${cs[0].ls.turn}`);
}

console.log('6. malformed messages from the network are ignored, never crash');
{
  const relay = new WM.LocalRelay({ latency: 0.03 });
  const cs = [0, 1].map((side) => {
    const g = new WM.Game({ factions: ['orcs', 'kingdom'], seed: 9, me: side, pvp: true });
    const ep = relay.endpoint(side);
    const ls = new WM.Lockstep({ game: g, side, send: ep.send });
    ep.bind((m) => ls.receive(m));
    return { g, ls };
  });
  let threw = null;
  const bad = [null, {}, { k: 'turn' }, { k: 'turn', n: 'x', c: [] }, { k: 'turn', n: 1e9, c: [] }, { k: 'turn', n: -4, c: [] },
    { k: 'turn', n: 3.5, c: [] }, { k: 'turn', n: 4, c: { t: 'quit' } }, { k: 'turn', n: 5, c: [null, 7, 'x', [1], { t: 5 }, { t: 'build', k: 'nope', c: 1, r: 1 }] },
    { k: 'turn', n: 6, c: [], h: 'bad' }, { k: 'turn', n: 7, c: [], h: [1] }];
  try { for (const m of bad) cs[0].ls.receive(m); } catch (e) { threw = e.message; }
  // the real batches 4..7 still arrive later and are ignored as duplicates of the cleaned ones
  for (let i = 0; i < 600; i++) { relay.advance(1 / 60); for (const c of cs) { try { c.ls.step(1 / 60); } catch (e) { threw = e.message; } } }
  ok(!threw && cs[0].ls.turn > 100 && cs[1].ls.turn > 100, `no crash, both kept going (turns ${cs[0].ls.turn}/${cs[1].ls.turn})${threw ? ' — threw ' + threw : ''}`);
}

console.log('7. an abandon ruling ends the battle for the waiting player');
{
  const relay = new WM.LocalRelay({ latency: 0.03 });
  const cs = [0, 1].map((side) => {
    const g = new WM.Game({ factions: ['orcs', 'kingdom'], seed: 9, me: side, pvp: true });
    const ep = relay.endpoint(side);
    const ls = new WM.Lockstep({ game: g, side, send: ep.send });
    ep.bind((m) => ls.receive(m));
    return { g, ls };
  });
  for (let i = 0; i < 300; i++) { relay.advance(1 / 60); for (const c of cs) c.ls.step(1 / 60); }
  relay.dropped = true; // side 1 vanishes
  for (let i = 0; i < 120; i++) { relay.advance(1 / 60); cs[0].ls.step(1 / 60); }
  const stuck = cs[0].ls.turn;
  cs[0].ls.abandon(1); cs[1].ls.abandon(1);
  for (let i = 0; i < 60; i++) { relay.advance(1 / 60); cs[0].ls.step(1 / 60); }
  ok(cs[0].g.over && cs[0].g.over.winner === 0 && cs[1].g.over && cs[1].g.over.winner === 0, `waiting player wins at turn ${cs[0].ls.turn} (was stuck at ${stuck}); the absent one also sees the loss`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
