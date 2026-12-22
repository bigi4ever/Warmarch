// Campaign missions: every one can be won, plays the same twice, and replays from its command log.
// Run: node test/missions.js [--seeds=4] [--v]
// The computer, held to the mission's own buildings, plays the player's side at three levels.
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai', 'missions']) require('../src/' + f + '.js');
const cp = require('child_process'), os = require('os');
const STEP = 1 / 60, LIMIT = 20 * 60 * 60;
const arg = (k, d) => { const a = process.argv.find((s) => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };

function play(m, seed, level, log) {
  const g = new WM.Game(Object.assign({ seed }, WM.missionGame(m)));
  const foe = m.noAI ? null : new WM.AI(g, 1);
  const pl = log ? null : new WM.AI(g, 0);
  if (pl) { pl.level = WM.DIFFICULTY[level]; pl.think = pl.level.think; }
  const cmds = []; let step = 0, ci = 0;
  if (pl) pl.issue = (c) => { cmds.push([step, c]); return g.command(0, c); };
  for (; step < LIMIT && !g.over; step++) {
    if (pl) pl.update(STEP); else while (ci < log.length && log[ci][0] === step) g.command(0, log[ci++][1]);
    g.update(STEP); if (foe) foe.update(STEP);
    g.sounds.length = g.events.length = g.effects.length = g.floaters.length = 0;
  }
  const k = g.keep(0);
  return { won: !!g.over && g.over.winner === 0, why: g.over ? g.over.why || 'all' : 'none', t: Math.round(g.time), keep: k ? k.hp / k.maxHp : 0, fell: g.sides[0].stats.fell,
    stars: WM.missionStars(m, g).filter(Boolean).length, sum: WM.checksum(g), cmds };
}

if (process.argv.includes('--worker')) {
  process.on('message', ({ id, seed, level, check }) => {
    const m = WM.missionById(id), a = play(m, seed, level);
    const same = !check || (play(m, seed, level).sum === a.sum && play(m, seed, level, a.cmds).sum === a.sum);
    delete a.cmds; process.send(Object.assign(a, { id, seed, level, same }));
  });
  process.on('disconnect', () => process.exit(0));
  return;
}

const seeds = +arg('seeds', 4), jobs = [], out = [];
for (const m of WM.MISSIONS) for (const level of ['easy', 'normal', 'hard']) for (let i = 0; i < seeds; i++) jobs.push({ id: m.id, seed: 100 + i * 7919, level, check: i === 0 && level === 'normal' });
let next = 0;
for (let i = 0; i < Math.min(os.cpus().length, jobs.length); i++) {
  const w = cp.fork(__filename, ['--worker']);
  const feed = () => { if (next < jobs.length) w.send(jobs[next++]); else w.disconnect(); };
  w.on('message', (r) => { out.push(r); if (out.length === jobs.length) report(); feed(); });
  feed();
}
function report() {
  let bad = 0;
  for (const m of WM.MISSIONS) for (const level of ['easy', 'normal', 'hard']) {
    const rs = out.filter((r) => r.id === m.id && r.level === level), wins = rs.filter((r) => r.won);
    // the strong player must be able to win, and after the first battle the weak one must not win every time
    const tooEasy = level === 'easy' && m !== WM.MISSIONS[0] && rs.length > 3 && wins.length === rs.length;
    const ok = (level !== 'hard' || wins.length > 0) && !tooEasy && rs.every((r) => r.same);
    if (!ok) bad++;
    console.log(ok ? '  ok  ' : '  FAIL', m.id, level.padEnd(6), `won ${wins.length}/${rs.length}`, tooEasy ? 'TOO EASY' : '', rs.every((r) => r.same) ? '' : 'NOT DETERMINISTIC');
    if (process.argv.includes('--v')) for (const r of rs) console.log('        ', r.won ? 'won ' : 'lost', r.why.padEnd(6), r.t + 's', 'keep ' + Math.round(r.keep * 100) + '%', 'fell ' + r.fell, '★' + r.stars);
  }
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exitCode = bad ? 1 : 0;
}
