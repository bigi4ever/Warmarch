// End-to-end: clients play through the real server.
// Run: NODE_USE_ENV_PROXY=1 node test/online-e2e.js [--long]
//   --long also runs the 60-second "player gone" ruling by the server.
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai', 'lockstep', 'net']) require('../src/' + f + '.js');
if (process.env.WM_SERVER) WM.SERVER = process.env.WM_SERVER;
const LONG = process.argv.includes('--long');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const ok = (cond, msg) => { if (!cond) failures++; console.log((cond ? '  ok   ' : '  FAIL ') + msg); };

// a client like online.js: a room connection, a game with an AI as the player, a lockstep
function client(code, opts) {
  opts = opts || {};
  const net = new WM.RoomClient(code, { token: opts.token, own: !!opts.token, pid: opts.pid });
  const c = { net, own: [], early: [], desync: null, err: null, chats: [], ratings: null, rated: null };
  net.on.chat = (i) => c.chats.push(i);
  net.on.rating = (m) => { if (m.k === 'ratings') c.ratings = m.r; else if (!m.pending) { c.ratedMsg = m; if (m.r) c.rated = m; } };
  net.on.own = (list) => c.own.push(...list);
  net.on.hello = (m) => { if (!c.g) setup(c, m.side); };
  net.on.error = (e) => { c.err = e; };
  net.on.message = (m) => {
    if (!c.ls) { c.early.push(m); return; }
    if (m.k === 'turn') c.ls.receive(m);
    else if (m.k === 'abandon') c.ls.abandon(m.side);
  };
  function setup(c, side) {
    if (opts.noGame) { c.side = side; return; }
    c.side = side;
    c.g = new WM.Game({ difficulty: 'hard', factions: ['kingdom', 'undead'], seed: 777, me: side, pvp: true });
    c.ls = new WM.Lockstep({ game: c.g, side, send: (m) => net.send(m), onDesync: (n) => { c.desync = n; } });
    if (c.own.length) c.ls.restoreOwn(c.own);
    for (const m of c.early.splice(0)) net.on.message(m);
    c.ai = new WM.AI(c.g, side);
    c.ai.issue = (cmd) => c.ls.local(cmd);
  }
  net.connect();
  return c;
}

async function run(clients, seconds, each) {
  const t0 = Date.now(); let last = t0, maxWait = 0;
  while (Date.now() - t0 < seconds * 1000) {
    await sleep(1000 / 60);
    const now = Date.now(), dt = (now - last) / 1000; last = now;
    for (const c of clients) if (c.ls && !c.stopped) { c.ls.step(dt); c.ai.update(dt); if (c.ls.stall > maxWait) maxWait = c.ls.stall; }
    if (each) each(now - t0);
    if (clients.every((c) => !c.ls || c.g.over)) break;
  }
  return maxWait;
}
// let the clients settle on the same turn, then compare
async function settle(a, b) {
  for (let k = 0; k < 400 && a.ls.turn !== b.ls.turn; k++) {
    await sleep(16);
    const behind = a.ls.turn < b.ls.turn ? a : b;
    behind.ls.step(0.016);
  }
  return a.ls.turn === b.ls.turn && WM.checksum(a.g) === WM.checksum(b.g);
}
async function pair(pids) {
  pids = pids || [];
  const code = await WM.RoomClient.create();
  const a = client(code, { pid: pids[0] }); while (a.side == null) await sleep(50);
  const b = client(code, { pid: pids[1] });
  while (!(a.g && b.g && a.net.peer && b.net.peer)) await sleep(50);
  a.net.send({ k: 'start', seed: 777, f: ['kingdom', 'undead'], v: WM.NET_VERSION }); // marks the battle started on the server
  return { code, a, b };
}

(async () => {
  console.log('1. play, with a forced reconnect and a silently dying socket');
  {
    const { a, b } = await pair();
    let dropped = false, silent = false;
    const wait = await run([a, b], 40, (t) => {
      if (!dropped && t > 10000) { dropped = true; b.net.reconnectNow(); }
      if (!silent && t > 20000) {
        // the socket still looks open but swallows everything for 3 s, then dies
        silent = true;
        const ws = b.net.ws, real = ws.send.bind(ws);
        ws.send = () => {};
        setTimeout(() => { ws.send = real; b.net.reconnectNow(); }, 3000);
      }
    });
    const same = await settle(a, b);
    ok(same && a.desync == null && b.desync == null, `in sync at turn ${a.ls.turn} (${(a.ls.turn * 4 / 60).toFixed(0)} s), longest wait ${wait.toFixed(1)} s, ${a.ls.log.length} commands`);
    a.net.close(); b.net.close();
  }

  console.log('2. a page reload in the middle of a battle: rejoin and rebuild');
  {
    const { code, a, b } = await pair();
    await run([a, b], 15);
    // b's page "reloads": the old client is gone without a word, a new one rejoins with the token
    const token = b.net.token;
    b.stopped = true; b.net.ws.onclose = null; b.net.closedByUs = true; try { b.net.ws.close(); } catch (e) { /* gone */ }
    await sleep(3000);
    const b2 = client(code, { token });
    while (!b2.g) await sleep(50);
    const wait = await run([a, b2], 15);
    const same = await settle(a, b2);
    ok(same && a.desync == null && b2.desync == null && !a.g.over, `rebuilt from ${b2.own.length} own messages; in sync at turn ${a.ls.turn}, longest wait ${wait.toFixed(1)} s`);
    a.net.close(); b2.net.close();
  }

  console.log('3. different versions are kept apart');
  {
    const code = await WM.RoomClient.create();
    const a = client(code, { noGame: true }); while (a.side == null) await sleep(50);
    const v = WM.NET_VERSION; WM.NET_VERSION = v + '-other';
    const b = client(code, { noGame: true }); WM.NET_VERSION = v;
    await sleep(1500);
    ok(b.err === 'version' && a.err == null, `newer client refused: ${b.err}`);
    a.net.close(); b.net.close();
  }

  console.log('4. leaving the room before the battle frees the seat');
  {
    const code = await WM.RoomClient.create();
    const a = client(code, { noGame: true }); while (a.side == null) await sleep(50);
    const b = client(code, { noGame: true }); while (b.side == null) await sleep(50); await sleep(300);
    const full = await WM.RoomClient.info(code);
    b.net.send({ k: 'bye' }); await sleep(800);
    const after = await WM.RoomClient.info(code);
    const c = client(code, { noGame: true }); await sleep(1000);
    ok(full.players === 2 && after.players === 1 && c.side === 1 && c.err == null, `players ${full.players} → ${after.players}, a newcomer got seat ${c.side}`);
    a.net.close(); c.net.close();
  }

  console.log('5. a player who leaves (bye) loses on both screens');
  {
    const { a, b } = await pair();
    await run([a, b], 8);
    b.ls.local({ t: 'quit' }); b.ls.flush(b.ls.sent + 1); b.net.send({ k: 'bye' });
    await run([a, b], 5);
    ok(a.g.over && a.g.over.winner === 0 && b.g.over && b.g.over.winner === 0, `winner on both screens: ${a.g.over && a.g.over.winner} / ${b.g.over && b.g.over.winner}`);
    a.net.close(); b.net.close();
  }

  const uid = () => 'test-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  console.log('8. quick chat, and a short battle is not rated');
  {
    const pa = uid(), pb = uid();
    const { a, b } = await pair([pa, pb]);
    await sleep(1500);
    a.net.sendVolatile({ k: 'chat', i: 7 });
    await run([a, b], 6);
    const gotBefore = b.net.got;
    b.ls.local({ t: 'quit' }); b.ls.flush(b.ls.sent + 1);
    await run([a, b], 4);
    for (const c of [a, b]) c.net.send({ k: 'end', winner: c.g.over ? c.g.over.winner : -1 });
    for (let k = 0; k < 40 && !(a.ratedMsg && b.ratedMsg); k++) await sleep(250);
    ok(b.chats.join() === '7' && a.chats.length === 0, `chat arrived once (${b.chats.join()}), outside the counted stream (got ${gotBefore})`);
    ok(a.ratings && a.ratings[0] === 1000 && a.ratings[1] === 1000, `both start at 1000: ${a.ratings}`);
    ok(a.ratedMsg && a.ratedMsg.none && a.ratedMsg.why === 'short', `a 10-second battle is unrated (${a.ratedMsg && a.ratedMsg.why})`);
    a.net.close(); b.net.close();
  }

  if (LONG) {
    console.log('6. the server rules out a player gone for 60 s, and a late return agrees');
    const { code, a, b } = await pair();
    await run([a, b], 8);
    const token = b.net.token;
    b.stopped = true; b.net.ws.onclose = null; b.net.closedByUs = true; try { b.net.ws.close(); } catch (e) { /* gone */ }
    await run([a], 70);
    const b2 = client(code, { token });
    while (!b2.g) await sleep(50);
    await run([b2], 10);
    ok(a.g.over && a.g.over.winner === 0 && b2.g.over && b2.g.over.winner === 0, `winner 0 for both (a: ${a.g.over && a.g.over.winner}, late b: ${b2.g.over && b2.g.over.winner})`);
    a.net.close(); b2.net.close();
  }

  if (LONG) {
    console.log('7. an app left in the background (socket open, no turns): the opponent is told, then wins');
    const { a, b } = await pair();
    await run([a, b], 8);
    let away = null;
    a.net.on.peer = (on, m) => { if (!on && m && m.away && away == null) away = m.left; };
    b.stopped = true; // keeps its socket (pings go on) but sends no more turns
    await run([a], 75);
    ok(away != null && a.g.over && a.g.over.winner === 0, `told "not responding" (${away} s left), then won: ${a.g.over && a.g.over.winner}`);
    a.net.close(); b.net.close();
  }

  if (LONG) {
    console.log('9. a full battle (over 60 s) is rated');
    const pa = uid(), pb = uid();
    const { a, b } = await pair([pa, pb]);
    await run([a, b], 75);
    b.ls.local({ t: 'quit' }); b.ls.flush(b.ls.sent + 1);
    await run([a, b], 4);
    for (const c of [a, b]) c.net.send({ k: 'end', winner: c.g.over ? c.g.over.winner : -1 });
    for (let k = 0; k < 40 && !(a.ratedMsg && b.ratedMsg); k++) await sleep(250);
    const ra = await WM.RoomClient.rating(pa), rb = await WM.RoomClient.rating(pb);
    ok(a.rated && a.rated.d[0] === 16 && a.rated.d[1] === -16 && ra.rating === 1016 && rb.rating === 984 && ra.wins === 1 && rb.games === 1,
      `winner +${a.rated && a.rated.d[0]}, loser ${a.rated && a.rated.d[1]}; stored ${ra.rating} / ${rb.rating}${a.ratedMsg && a.ratedMsg.none ? ' — unrated: ' + a.ratedMsg.why + ', turns ' + a.ls.turn : ''}`);
    a.net.close(); b.net.close();
  }

  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
