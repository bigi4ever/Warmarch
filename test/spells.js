// Spells: what they do, that battles stay deterministic, and that nobody has them online.
// Run: node test/spells.js [--balance]   (--balance: how much they help the player, about a minute)
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai']) require('../src/' + f + '.js');
const STEP = 1 / 60;
let bad = 0;
const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) bad++; };

function field(opts) { // two keeps, past the countdown, all spells ready
  const g = new WM.Game(Object.assign({ factions: ['kingdom', 'orcs'], seed: 5, spells: true }, opts));
  g.placeKeep(0, 0, 5); g.placeKeep(1, 5, 5);
  while (g.phase !== 'battle') g.update(STEP);
  if (g.spells) for (const k in g.spells) g.spells[k] = 0;
  return g;
}
const put = (g, side, type, x, y) => { const u = g.spawnUnit(side, type, 1, y); u.x = x; u.y = y; return u; };

// a simple player: casts each spell as soon as enough soldiers are in reach
function caster(g) {
  for (const k of WM.SPELL_ORDER) {
    if (g.spells[k] > 0) continue;
    let best = null, n = k === 'bolt' ? 1 : 2;
    for (const u of g.units) { const h = g.spellTargets(0, k, u.x, u.y).list.length; if (h > n) { n = h; best = u; } }
    if (best) return { t: 'spell', k, x: Math.round(best.x), y: Math.round(best.y) };
  }
  return null;
}
function battle(seed, spells, log, difficulty, minutes) {
  const F = WM.FACTION_ORDER, g = new WM.Game({ difficulty, factions: [F[seed % 3], F[(seed >> 1) % 3]], seed, spells });
  const a = [new WM.AI(g, 0), new WM.AI(g, 1)];
  let i = 0, casts = 0;
  for (; i < minutes * 3600 && !g.over; i++) {
    if (spells && i % 30 === 0 && g.phase === 'battle') { const c = caster(g); if (c && g.command(0, c)) { casts++; if (log) log.push([i, c]); } }
    g.update(STEP); a[0].update(STEP); a[1].update(STEP);
  }
  return { g, casts, steps: i };
}

if (!process.argv.includes('--balance')) {
  let g = field();
  const foe = put(g, 1, 'knight', 1500, 450), far = put(g, 1, 'archer', 1900, 450);
  ok(g.command(0, { t: 'spell', k: 'bolt', x: 1560, y: 470 }) && foe.hp <= foe.maxHp - WM.SPELLS.bolt.dmg && far.hp === far.maxHp, 'the bolt finds the nearest enemy, through armour, and spares the far one');
  ok(!g.command(0, { t: 'spell', k: 'bolt', x: 1500, y: 450 }), 'it cannot be cast again before it recharges');
  g = field();
  ok(!g.command(0, { t: 'spell', k: 'bolt', x: 2400, y: 450 }) && g.spells.bolt === 0, 'a spell that reaches nobody keeps its charge');
  const mine = put(g, 0, 'footman', 1500, 450); mine.hp = 20; mine.plague = 3;
  ok(g.command(0, { t: 'spell', k: 'heal', x: 1500, y: 450 }) && mine.hp > 60 && !mine.plague, 'healing gives health back and cures plague');
  const f1 = put(g, 1, 'wolfrider', 2300, 450);
  g.command(0, { t: 'spell', k: 'freeze', x: 2300, y: 450 });
  const x0 = f1.x;
  for (let i = 0; i < 170; i++) g.update(STEP);
  const still = Math.abs(f1.x - x0) < 1;
  for (let i = 0; i < 120; i++) g.update(STEP);
  ok(still && f1.x < x0 - 50, 'a frozen soldier stands still, then marches on');
  ok(!field({ spells: false }).command(0, { t: 'spell', k: 'heal', x: 1, y: 1 }) && !new WM.Game({ pvp: true }).spells, 'no spells unless the battle is given them');
  const log = [], a = battle(11, true, log, 'normal', 8);
  const F = WM.FACTION_ORDER, r = new WM.Game({ difficulty: 'normal', factions: [F[11 % 3], F[(11 >> 1) % 3]], seed: 11, spells: true });
  const ais = [new WM.AI(r, 0), new WM.AI(r, 1)];
  for (let i = 0, c = 0; i < a.steps; i++) { while (c < log.length && log[c][0] === i) r.command(0, log[c++][1]); r.update(STEP); ais[0].update(STEP); ais[1].update(STEP); }
  ok(log.length > 5 && WM.checksum(r) === WM.checksum(a.g), `a battle with ${log.length} spells replays exactly`);
  console.log(bad ? bad + ' FAILED' : 'all passed');
} else {
  // one process per difficulty and case; a battle not over after 12 minutes counts half
  const arg = process.argv[process.argv.indexOf('--balance') + 1];
  if (arg) {
    const [d, sp] = arg.split(','), n = 10; let w = 0, c = 0;
    for (let s = 1; s <= n; s++) { const r = battle(s * 31, sp === '1', null, d, 12); w += r.g.over ? +(r.g.over.winner === 0) : 0.5; c += r.casts; }
    console.log(`${d.padEnd(6)} ${sp === '1' ? 'with spells   ' : 'without spells'}: an AI player wins ${w}/${n}` + (c ? ` (${(c / n).toFixed(0)} casts a battle)` : ''));
  } else for (const d of ['normal', 'hard']) for (const sp of [0, 1]) require('child_process').spawn(process.execPath, [__filename, '--balance', d + ',' + sp], { stdio: 'inherit' });
}
if (bad) process.exitCode = 1;
