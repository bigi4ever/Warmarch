// Balance harness: the AI plays itself many times in every pairing of peoples and reports who wins.
// Run: node test/balance.js [--games=40] [--difficulty=hard] [--minutes=15] [--jobs=4] [--out=file.md]
// Each pairing is played from both sides of the map with the same seeds, so a side advantage cancels out.
// Mirror matches (a people against itself) show how fair the map and the AI are on their own.
global.window = global; global.WM = {};
for (const f of ['config', 'i18n', 'rng', 'game', 'ai']) require('../src/' + f + '.js');
const os = require('os'), cp = require('child_process'), fs = require('fs');

// try a change without editing the game: --set=bonearcher.plague=0,knight.hp=300
function applySets(spec) {
  for (const it of (spec || '').split(',').filter(Boolean)) {
    const [path, v] = it.split('='), [u, k] = path.split('.');
    if (!WM.UNITS[u]) throw new Error('no unit ' + u);
    WM.UNITS[u][k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
  }
}

const arg = (k, d) => { const a = process.argv.find((s) => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
applySets(arg('set', ''));
const STEP = 1 / 60;

// ---- one battle ----------------------------------------------------------------------------
function battle(seed, factions, difficulty, minutes) {
  // pvp: both sides earn the same (against a human the right-hand AI gets a difficulty income bonus)
  const g = new WM.Game({ difficulty, factions, seed, pvp: true });
  const ais = [new WM.AI(g, 0), new WM.AI(g, 1)];
  const born = new Map(), units = {}, builds = {};
  const U = (side, type) => { const k = side + '|' + type; return units[k] || (units[k] = { side, type, n: 0, died: 0, life: 0, taken: 0 }); };
  // count what each side built, and what happened to every soldier
  for (const ai of ais) {
    const side = ai.side;
    ai.issue = (cmd) => {
      const r = g.command(side, cmd);
      if (r && cmd.t === 'build') { const k = side + '|' + cmd.k; builds[k] = (builds[k] || 0) + 1; }
      return r;
    };
  }
  const dmg = g.damage.bind(g);
  g.damage = (t, amount, fromSide, vsB, fx) => {
    const before = t.hp; dmg(t, amount, fromSide, vsB, fx);
    if (t.kind === 'unit') U(t.side, t.type).taken += Math.max(0, before - Math.max(0, t.hp));
  };
  const spawn = g.spawnUnit.bind(g);
  g.spawnUnit = (side, type, level, y) => { const u = spawn(side, type, level, y); born.set(u, g.time); U(side, type).n++; return u; };
  const limit = minutes * 60 * 60;
  let tick = 0;
  for (; tick < limit && !g.over; tick++) {
    ais[0].update(STEP); ais[1].update(STEP); g.update(STEP);
    if (tick % 30 === 0) for (const [u, t0] of born) if (u.hp <= 0) { const s = U(u.side, u.type); s.died++; s.life += g.time - t0; born.delete(u); }
  }
  for (const [u, t0] of born) { const s = U(u.side, u.type); if (u.hp <= 0) s.died++; s.life += g.time - t0; }
  // an unfinished battle goes to the side with more building health left (reported apart as a timeout)
  let winner = g.over ? g.over.winner : -1, timeout = !g.over;
  if (timeout) {
    const hp = [0, 1].map((s) => g.buildings.filter((b) => b.side === s).reduce((a, b) => a + Math.max(0, b.hp), 0));
    winner = hp[0] === hp[1] ? -1 : hp[0] > hp[1] ? 0 : 1;
  }
  return { seed, factions, winner, timeout, time: g.time, units: Object.values(units), builds };
}

// ---- workers -------------------------------------------------------------------------------
if (process.argv.includes('--worker')) {
  process.on('message', (job) => {
    if (!job) return process.exit(0);
    process.send(battle(job.seed, job.factions, job.difficulty, job.minutes));
  });
  return;
}

const GAMES = +arg('games', 40), DIFF = arg('difficulty', 'hard'), MIN = +arg('minutes', 15);
const JOBS = Math.max(1, +arg('jobs', os.cpus().length));
const FACS = WM.FACTION_ORDER;
const jobs = [];
for (let i = 0; i < FACS.length; i++) for (let j = i; j < FACS.length; j++) {
  for (let k = 0; k < GAMES; k++) {
    const seed = 1000 + k * 7919;
    jobs.push({ seed, factions: [FACS[i], FACS[j]], difficulty: DIFF, minutes: MIN });
    if (i !== j) jobs.push({ seed, factions: [FACS[j], FACS[i]], difficulty: DIFF, minutes: MIN });
  }
}
const results = [];
const t0 = Date.now();
let next = 0, live = 0;
console.log(`balance: ${jobs.length} battles, ${DIFF}, up to ${MIN} min each, ${JOBS} workers`);
for (let w = 0; w < Math.min(JOBS, jobs.length); w++) {
  const c = cp.fork(__filename, ['--worker', '--set=' + arg('set', '')]);
  live++;
  const feed = () => { if (next < jobs.length) c.send(jobs[next++]); else c.send(null); };
  c.on('message', (r) => {
    results.push(r);
    if (results.length % 20 === 0) process.stdout.write(`  ${results.length}/${jobs.length}\n`);
    feed();
  });
  c.on('exit', () => { if (--live === 0) report(); });
  feed();
}

// ---- report --------------------------------------------------------------------------------
function wilson(w, n) { // 95% interval for a win rate
  if (!n) return [0, 0];
  const z = 1.96, p = w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [(c - m) / d, (c + m) / d];
}
const pct = (x) => Math.round(x * 100) + '%';
function report() {
  const L = [];
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  L.push(`# Warmarch balance report`, '', `${results.length} AI-vs-AI battles · difficulty ${DIFF} · limit ${MIN} min · ${secs} s to run` + (arg('set', '') ? ` · changes: ${arg('set')}` : ''), '');

  // 1. people against people
  L.push('## Win rate of the row against the column', '', '| | ' + FACS.join(' | ') + ' |', '|---|' + FACS.map(() => '---|').join(''));
  const pair = (a, b) => {
    let w = 0, n = 0, to = 0, len = 0;
    for (const r of results) {
      const sa = r.factions[0] === a && r.factions[1] === b ? 0 : r.factions[1] === a && r.factions[0] === b ? 1 : -1;
      if (sa < 0) continue;
      if (a === b) { n++; if (r.winner === 0) w++; else if (r.winner === -1) w += 0.5; } // mirror: left side's share
      else { n++; if (r.winner === sa) w++; else if (r.winner === -1) w += 0.5; }
      if (r.timeout) to++; len += r.time;
    }
    return { w, n, to, len: n ? len / n : 0 };
  };
  const overall = {};
  for (const a of FACS) {
    const row = [];
    let W = 0, N = 0;
    for (const b of FACS) {
      const p = pair(a, b);
      if (a === b) { row.push(`left side ${pct(p.w / p.n)}`); continue; }
      const [lo, hi] = wilson(p.w, p.n);
      row.push(`**${pct(p.w / p.n)}** (${pct(lo)}–${pct(hi)})`);
      W += p.w; N += p.n;
    }
    overall[a] = { w: W, n: N };
    L.push(`| ${a} | ${row.join(' | ')} |`);
  }
  L.push('', 'The range in brackets is the 95% confidence interval. Fair is about 50%; a range that stays above 55% or below 45% is a real imbalance, not luck.', '');

  L.push('## Overall', '', '| people | win rate vs the others | games |', '|---|---|---|');
  for (const a of FACS) { const o = overall[a], [lo, hi] = wilson(o.w, o.n); L.push(`| ${a} | **${pct(o.w / o.n)}** (${pct(lo)}–${pct(hi)}) | ${o.n} |`); }
  const sideWins = [0, 1].map((s) => results.filter((r) => r.winner === s).length);
  const tos = results.filter((r) => r.timeout).length;
  const avg = results.reduce((a, r) => a + r.time, 0) / results.length;
  L.push('', `Left side won ${sideWins[0]}, right side ${sideWins[1]}. Battles that hit the time limit: ${tos}. Average length: ${(avg / 60).toFixed(1)} min.`, '');

  // 2. per soldier: how long it lives and how much punishment it soaks, per gold of the building that makes it
  L.push('## Soldiers', '', 'Per type across all battles. *Won when built* is the win rate of a side that built at least two of that building (how many such games in brackets): well above 50% means that soldier is probably too strong. *Life* is the average seconds a soldier survives; *soaked* is the damage it takes before dying (its real toughness after armour, healing and lifesteal); *built* is how often the AI chose its building.', '');
  L.push('| people | soldier | building | cost | made | built | life (s) | soaked | dies % | won when built |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const f of FACS) {
    for (const bk of WM.BUILD_ORDER) {
      const ut = WM.FACTIONS[f].units[bk];
      if (!ut) continue;
      let n = 0, died = 0, life = 0, taken = 0, built = 0, games = 0, won = 0;
      for (const r of results) {
        for (const s of [0, 1]) {
          if (r.factions[s] !== f) continue;
          const nb = r.builds[s + '|' + bk] || 0;
          built += nb;
          if (nb >= 2) { games++; if (r.winner === s) won++; }
          const u = r.units.find((x) => x.side === s && x.type === ut);
          if (u) { n += u.n; died += u.died; life += u.life; taken += u.taken; }
        }
      }
      L.push(`| ${f} | ${WM.UNITS[ut].names[0]} | ${bk} | ${WM.BUILDINGS[bk].cost} | ${n} | ${built} | ${n ? (life / n).toFixed(0) : '-'} | ${n ? (taken / n).toFixed(0) : '-'} | ${n ? pct(died / n) : '-'} | ${games >= 10 ? pct(won / games) + ' (' + games + ')' : '-'} |`);
    }
  }
  const out = L.join('\n');
  console.log('\n' + out);
  const file = arg('out', null);
  if (file) { fs.writeFileSync(file, out + '\n'); console.log('\nwritten to ' + file); }
}
