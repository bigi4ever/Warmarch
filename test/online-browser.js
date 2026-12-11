// Two real browsers play a battle through the live server. Run: node test/online-browser.js
// Screenshots go to $SHOTS (default: test/shots).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '../index.html');
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;

(async () => {
  const browser = await chromium.launch({ proxy, args: ['--ignore-certificate-errors'] });
  const mk = async (lang) => {
    const ctx = await browser.newContext({ viewport: { width: 780, height: 360 }, locale: lang === 'he' ? 'he-IL' : 'en-US' });
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
    return p;
  };
  const A = await mk('he'), B = await mk('en');
  await A.goto(URL); await A.waitForFunction(() => WM.ready && WM.online);
  await A.evaluate(() => { document.getElementById('rotateOk').click(); document.querySelector('#fac [data-f="orcs"]').click(); });
  await A.screenshot({ path: SHOTS + '/1-start-he.png' });
  await A.click('#friendBtn');
  await A.screenshot({ path: SHOTS + '/2-online-menu-he.png' });
  await A.click('[data-a="create"]');
  await A.waitForSelector('.on-code', { timeout: 15000 });
  const code = (await A.textContent('.on-code')).trim();
  console.log('room', code);
  await A.screenshot({ path: SHOTS + '/3-room-created-he.png' });

  await B.goto(URL + '?room=' + code); await B.waitForFunction(() => WM.ready && WM.online);
  await B.evaluate(() => document.getElementById('rotateOk').click());
  await B.waitForFunction(() => document.querySelector('.on-status').textContent.includes('Waiting for the room creator'), null, { timeout: 15000 });
  await B.click('[data-of="undead"]');
  await A.waitForSelector('[data-a="start"]:not([disabled])', { timeout: 15000 });
  await A.waitForFunction(() => document.querySelector('.on-status').textContent.includes('אל-מתים') || document.querySelector('.on-status').textContent.length > 3);
  await A.screenshot({ path: SHOTS + '/4-friend-here-he.png' });
  await B.screenshot({ path: SHOTS + '/4-guest-en.png' });
  await A.click('[data-a="start"]');
  await A.waitForFunction(() => WM.game && WM.game.me === 0);
  await B.waitForFunction(() => WM.game && WM.game.me === 1, null, { timeout: 15000 });

  // tap on the canvas at a world point, like a finger
  const tapWorld = async (p, wx, wy) => {
    const pt = await p.evaluate(([wx, wy]) => {
      const v = WM.view, r = document.getElementById('cv').getBoundingClientRect();
      return { x: r.left + ((wx - v.camX) * v.scale + v.ox) / v.dpr, y: r.top + ((wy - (v.camY || 0)) * v.scale + v.oy) / v.dpr };
    }, [wx, wy]);
    await p.mouse.click(pt.x, pt.y);
  };
  const cellWorld = (p, side, c, r) => p.evaluate(([s, c, r]) => WM.cellCenter(s, c, r), [side, c, r]);
  const keepWorld = (p, side, c, r) => p.evaluate(([s, c, r]) => ({ x: WM.ZONE_X[s] + (c + 1) * WM.CELL, y: WM.ZONE_TOP + (r + 1) * WM.CELL }), [side, c, r]);
  const centerOn = (p, x, y) => p.evaluate(([x, y]) => { const v = WM.view; v.camX = Math.max(0, Math.min(WM.W - v.vw, x - v.vw / 2)); v.camY = Math.max(0, Math.min(Math.max(0, WM.H - v.vh), y - v.vh / 2)); }, [x, y]);

  let k = await keepWorld(A, 0, 1, 4); await centerOn(A, k.x, k.y); await tapWorld(A, k.x, k.y);
  k = await keepWorld(B, 1, 4, 3); await centerOn(B, k.x, k.y); await tapWorld(B, k.x, k.y);
  await B.screenshot({ path: SHOTS + '/5-guest-setup-en.png' });
  for (const p of [A, B]) await p.waitForFunction(() => WM.game.phase === 'battle', null, { timeout: 20000 });
  // build through the real UI: card, then tile
  const build = async (p, side, type, c, r) => {
    await p.click(`.bcard[data-k="${type}"]`);
    const w = await cellWorld(p, side, c, r); await centerOn(p, w.x, w.y); await tapWorld(p, w.x, w.y);
  };
  await build(A, 0, 'barracks', 3, 4);
  await build(B, 1, 'barracks', 2, 3);
  await A.waitForTimeout(2500);
  await build(A, 0, 'range', 3, 6);
  await build(B, 1, 'range', 2, 5);
  await A.waitForTimeout(20000);
  await B.screenshot({ path: SHOTS + '/6-guest-battle-en.png' });
  await A.screenshot({ path: SHOTS + '/6-host-battle-he.png' });
  const st = async (p) => p.evaluate(() => ({ me: WM.game.me, turn: WM.lockstep.turn, sum: WM.checksum(WM.game), b: WM.game.buildings.map((b) => b.side + b.type).join(','), u: WM.game.units.length, gold: WM.game.sides.map((s) => Math.floor(s.gold)), desync: WM.lockstep.desynced, colors: WM.SIDE_COLORS[0].name }));
  // compare at the same turn: pause B's view of time by reading both quickly, then align
  let a = await st(A), b = await st(B);
  console.log('A', JSON.stringify(a)); console.log('B', JSON.stringify(b));
  // the guest leaves through the pause menu: the host should win by forfeit
  await B.click('#pauseBtn'); await B.click('#menuBtn'); await B.click('#menuBtn');
  await A.waitForFunction(() => WM.game.over, null, { timeout: 15000 });
  await A.waitForTimeout(1500);
  await A.screenshot({ path: SHOTS + '/7-host-wins-he.png' });
  const end = await A.evaluate(() => ({ over: WM.game.over, sub: document.getElementById('endSub').textContent, title: document.getElementById('endTitle').textContent }));
  console.log('end', JSON.stringify(end));
  console.log('errors A', A.errs, 'B', B.errs);
  const ok = !a.desync && !b.desync && a.b.split(',').sort().join() === b.b.split(',').sort().join() && end.over.winner === 0 && !A.errs.length && !B.errs.length && b.colors === 'Crimson';
  console.log(ok ? 'PASS' : 'CHECK');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
