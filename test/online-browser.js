// Two real browsers play a battle through the live server. Run: node test/online-browser.js
// Screenshots go to $SHOTS (default: test/shots).
// For the 3D view serve the folder and set WM_URL (from a file the browser refuses the 3D library and the game falls back to 2D).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const URL = process.env.WM_URL || 'file://' + path.resolve(__dirname, '../index.html');
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;

(async () => {
  const browser = await chromium.launch({ proxy, args: ['--ignore-certificate-errors', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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

  await B.goto(URL + (URL.includes('?') ? '&' : '?') + 'room=' + code); await B.waitForFunction(() => WM.ready && WM.online);
  await B.evaluate(() => document.getElementById('rotateOk').click());
  try {
    await B.waitForFunction(() => document.querySelector('.on-status').textContent.includes('Waiting for the room creator'), null, { timeout: 40000 });
  } catch (e) {
    await B.screenshot({ path: SHOTS + '/fail-guest.png' });
    console.log('guest status:', await B.evaluate(() => [document.querySelector('.on-status') && document.querySelector('.on-status').textContent, WM.lang(), location.href]), B.errs.filter((x) => !x.includes('Fetch API')));
    throw e;
  }
  await B.click('[data-of="undead"]');
  await A.waitForSelector('[data-a="start"]:not([disabled])', { timeout: 40000 });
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

  // place keeps and build through the same command path the UI uses (act() → session.local);
  // the 3D view's camera makes screen taps fiddly to aim from a test
  const cmd = (p, c) => p.evaluate((c) => WM.online.session.local(c), c);
  await cmd(A, { t: 'keep', c: 1, r: 4 });
  await cmd(B, { t: 'keep', c: 4, r: 3 });
  await B.waitForTimeout(1500);
  await B.screenshot({ path: SHOTS + '/5-guest-setup-en.png' });
  for (const p of [A, B]) await p.waitForFunction(() => WM.game.phase === 'battle', null, { timeout: 20000 });
  await cmd(A, { t: 'build', k: 'barracks', c: 3, r: 4 });
  await cmd(B, { t: 'build', k: 'barracks', c: 2, r: 3 });
  await A.waitForTimeout(2500);
  await cmd(A, { t: 'build', k: 'range', c: 3, r: 6 });
  await cmd(B, { t: 'build', k: 'range', c: 2, r: 5 });
  // quick chat: A opens the menu and sends "Well played!", B sees the bubble
  await A.click('#chatBtn');
  await A.screenshot({ path: SHOTS + '/5b-chat-menu-he.png' });
  await B.click('#chatBtn');
  await B.screenshot({ path: SHOTS + '/5b-chat-menu-right-en.png' });
  await B.mouse.click(400, 200); // a tap on the map closes the menu
  const closed = await B.evaluate(() => document.getElementById('chatMenu').classList.contains('hidden'));
  console.log('chat menu closes on a tap elsewhere:', closed);
  await A.click('#chatMenu [data-chat="6"]');
  await B.waitForSelector('#chatBubble:not(.hidden)', { timeout: 10000 });
  const bubble = await B.textContent('#chatBubble');
  console.log('chat bubble on B:', bubble);
  await B.screenshot({ path: SHOTS + '/5c-chat-bubble-en.png' });
  await A.waitForTimeout(16000);
  await B.screenshot({ path: SHOTS + '/6-guest-battle-en.png' });
  await A.screenshot({ path: SHOTS + '/6-host-battle-he.png' });
  const st = async (p) => p.evaluate(() => ({ me: WM.game.me, turn: WM.lockstep.turn, sum: WM.checksum(WM.game), b: WM.game.buildings.map((b) => b.side + b.type).join(','), u: WM.game.units.length, gold: WM.game.sides.map((s) => Math.floor(s.gold)), desync: WM.lockstep.desynced, colors: WM.SIDE_COLORS[0].name }));
  // compare at the same turn: pause B's view of time by reading both quickly, then align
  let a = await st(A), b = await st(B);
  console.log('A', JSON.stringify(a)); console.log('B', JSON.stringify(b));
  // the guest's page reloads mid-battle: it rejoins on its own and rebuilds the battle
  await B.reload();
  await B.waitForFunction(() => WM.ready && WM.game && WM.game.me === 1 && WM.lockstep && WM.lockstep.turn > 100, null, { timeout: 60000 });
  await B.waitForTimeout(6000);
  a = await st(A); b = await st(B);
  console.log('after reload A', JSON.stringify(a)); console.log('after reload B', JSON.stringify(b));
  const rejoined = Math.abs(a.turn - b.turn) < 10 && !b.desync && !a.desync && a.b.split(',').sort().join() === b.b.split(',').sort().join();
  console.log(rejoined ? 'reload: rejoined and in sync' : 'reload: NOT in sync');
  await B.screenshot({ path: SHOTS + '/6b-guest-after-reload-en.png' });
  // the guest leaves through the pause menu: the host should win by forfeit
  // (both taps in one go: headless 3D renders slowly, and the "sure?" window is 3 s)
  await B.click('#pauseBtn'); await B.evaluate(() => { const m = document.getElementById('menuBtn'); m.click(); m.click(); });
  try {
    await A.waitForFunction(() => WM.game.over, null, { timeout: 15000 });
  } catch (e) {
    const dbg = (p) => p.evaluate(() => ({ over: WM.game && WM.game.over, turn: WM.lockstep && WM.lockstep.turn, sent: WM.lockstep && WM.lockstep.sent, in1: WM.lockstep && [...WM.lockstep.inbox[1 - WM.game.me].keys()].slice(-3), session: !!WM.online.session, banner: document.getElementById('netBanner').textContent, start: !document.getElementById('startScreen').classList.contains('hidden'), pause: !document.getElementById('pauseScreen').classList.contains('hidden') }));
    console.log('A dbg', JSON.stringify(await dbg(A))); console.log('B dbg', JSON.stringify(await dbg(B)));
    await B.screenshot({ path: SHOTS + '/fail-B.png' });
    throw e;
  }
  await A.waitForTimeout(1500);
  await A.waitForFunction(() => { const e = document.getElementById('endRating'); return e && !e.hidden && e.textContent; }, null, { timeout: 20000 }).catch(() => {});
  await A.waitForTimeout(800);
  await A.screenshot({ path: SHOTS + '/7-host-wins-he.png' });
  console.log('end rating on A:', await A.evaluate(() => { const e = document.getElementById('endRating'); return e && e.textContent; }));
  const end = await A.evaluate(() => ({ over: WM.game.over, sub: document.getElementById('endSub').textContent, title: document.getElementById('endTitle').textContent }));
  console.log('end', JSON.stringify(end));
  console.log('errors A', A.errs.filter((x) => !x.includes('Fetch API')), 'B', B.errs.filter((x) => !x.includes('Fetch API')));
  const real = (errs) => errs.filter((x) => !/Fetch API cannot load file|three\.min\.js|ERR_FAILED/.test(x));
  // every condition by name, so a failed run says which one (timing flake or real bug)
  const checks = {
    'no desync': !a.desync && !b.desync,
    'same buildings on both screens': a.b.split(',').sort().join() === b.b.split(',').sort().join(),
    'host wins after the guest leaves': !!(end.over && end.over.winner === 0),
    'no page errors': !real(A.errs).length && !real(B.errs).length,
    'guest sees itself in blue': b.colors === 'Crimson',
    'guest rejoined after a reload': rejoined,
    'chat bubble arrived': /Well played/.test(bubble),
  };
  const failed = Object.keys(checks).filter((k) => !checks[k]);
  if (failed.length) console.log('failed:', failed.join('; '), '\n  A:', JSON.stringify(a), '\n  B:', JSON.stringify(b), '\n  end:', JSON.stringify(end), '\n  bubble:', JSON.stringify(bubble));
  console.log(failed.length ? 'CHECK' : 'PASS');
  process.exitCode = failed.length ? 1 : 0;
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
