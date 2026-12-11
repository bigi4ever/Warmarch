// End-to-end: two clients play through the real server. Run: NODE_USE_ENV_PROXY=1 node test/online-e2e.js [seconds]
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai', 'lockstep', 'net']) require('../src/' + f + '.js');
if (process.env.WM_SERVER) WM.SERVER = process.env.WM_SERVER;
const SECONDS = +process.argv[2] || 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const code = await WM.RoomClient.create();
  console.log('room', code, await WM.RoomClient.info(code));
  const seed = 777, factions = ['kingdom', 'undead'];
  const clients = [];
  for (let i = 0; i < 2; i++) {
    const net = new WM.RoomClient(code);
    const c = { net, desync: null, rtt: [] };
    net.on.hello = (m) => { c.side = m.side; if (!c.g) setup(c); };
    net.on.message = (m) => { if (m.k === 'turn') c.ls.receive(m); };
    net.on.state = (s) => console.log(`  client ${i}: ${s}`);
    clients.push(c);
    net.connect();
    await sleep(300);
  }
  function setup(c) {
    c.g = new WM.Game({ difficulty: 'hard', factions, seed, me: c.side, pvp: true });
    c.ls = new WM.Lockstep({ game: c.g, side: c.side, send: (m) => c.net.send(m), onDesync: (n) => { c.desync = n; } });
    c.ai = new WM.AI(c.g, c.side);
    c.ai.issue = (cmd) => c.ls.local(cmd);
  }
  while (!clients.every((c) => c.g && c.net.peer)) await sleep(50);
  // a third player is turned away
  const third = new WM.RoomClient(code); let err = null;
  third.on.error = (e) => { err = e; }; third.connect();
  const t0 = Date.now(); let last = t0, dropped = false, maxWait = 0;
  while (Date.now() - t0 < SECONDS * 1000 && !clients[0].g.over) {
    await sleep(1000 / 60);
    const now = Date.now(), dt = (now - last) / 1000; last = now;
    for (const c of clients) { c.ls.step(dt); c.ai.update(dt); if (c.ls.stall > maxWait) maxWait = c.ls.stall; }
    if (!dropped && now - t0 > SECONDS * 500) { dropped = true; console.log('  dropping client 1 connection'); clients[1].net.reconnectNow(); }
  }
  // let them settle on the same turn
  for (let k = 0; k < 300 && clients[0].ls.turn !== clients[1].ls.turn; k++) { await sleep(16); const behind = clients[0].ls.turn < clients[1].ls.turn ? clients[0] : clients[1]; behind.ls.step(0.016); }
  const [a, b] = clients;
  const same = a.ls.turn === b.ls.turn && WM.checksum(a.g) === WM.checksum(b.g);
  console.log(`third player: ${err}`);
  console.log(`turns ${a.ls.turn}/${b.ls.turn} (${(a.ls.turn * 4 / 60).toFixed(0)} s of battle in ${((Date.now() - t0) / 1000).toFixed(0)} s), commands ${a.ls.log.length}, buildings ${a.g.buildings.length}, units ${a.g.units.length}, longest wait ${maxWait.toFixed(2)} s`);
  console.log(same && a.desync == null && b.desync == null && err === 'full' ? 'PASS: in sync through the real server' : 'FAIL');
  for (const c of clients) c.net.close(); third.close();
  process.exit(same ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
