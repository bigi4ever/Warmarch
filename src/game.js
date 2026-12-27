// Warmarch — simulation: sides, buildings, units, projectiles, production timers.
(function () {
  // presentation-only randomness (effects); the simulation draws from game.rng
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hyp = WM.hyp || ((dx, dy) => Math.sqrt(dx * dx + dy * dy)); // [net] same rounding everywhere
  const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
  WM.util = { rand, clamp, dist };

  WM.cellCenter = function (side, col, row) {
    return {
      x: WM.ZONE_X[side] + col * WM.CELL + WM.CELL / 2,
      y: WM.ZONE_TOP + row * WM.CELL + WM.CELL / 2,
    };
  };

  WM.cellAt = function (side, x, y) {
    const col = Math.floor((x - WM.ZONE_X[side]) / WM.CELL);
    const row = Math.floor((y - WM.ZONE_TOP) / WM.CELL);
    if (col < 0 || col >= WM.COLS || row < 0 || row >= WM.ROWS) return null;
    return { col, row };
  };

  class Game {
    constructor(opts) {
      this.difficulty = opts.difficulty || 'normal';
      this.factions = opts.factions || ['kingdom', 'kingdom'];
      // [net] deterministic multiplayer: shared seed, local side, and no handicap in PvP
      this.seed = opts.seed != null ? opts.seed >>> 0 : (WM.newSeed ? WM.newSeed() : 1);
      this.rng = WM.RNG ? new WM.RNG(this.seed) : { next: Math.random };
      this.me = opts.me || 0;   // the side this client plays: fog, floaters, alerts follow it
      this.pvp = !!opts.pvp;
      this.nextId = 1;
      this.time = 0;
      this.wave = 0;          // battle time in WAVE_TIME units, used for pacing
      this.units = [];
      this.buildings = [];
      this.projectiles = [];
      this.effects = [];
      this.floaters = [];
      this.over = null;
      this.events = [];
      this.sounds = [];
      const fc = Math.ceil(WM.W / WM.FOG_CELL), fr = Math.ceil(WM.H / WM.FOG_CELL);
      this.fog = { cols: fc, rows: fr, visible: new Uint8Array(fc * fr), explored: new Uint8Array(fc * fr), timer: 0 };
      this.alertTimer = 0;
      this.phase = 'setup'; // setup → countdown → battle
      this.countdown = 0;
      this.sides = [0, 1].map((id) => ({
        id,
        gold: WM.START_GOLD,
        upgrades: { weapons: 0, armor: 0 },
        incomeMult: id === 1 && !this.pvp ? WM.DIFFICULTY[this.difficulty].income : 1,
        faction: this.factions[id],
        builder: { x: -999, y: -999, tx: null, ty: null, task: null, swing: 0, hidden: true },
        stats: { kills: 0, lost: 0, earned: 0, built: 0, spawned: 0, killsBy: {}, hist: [], fell: 0 },
      }));
      // spells: seconds left until each is ready, for the player's side only; null in battles without them
      this.spells = null;
      if (opts.spells) { this.spells = {}; for (const k of WM.SPELL_ORDER) this.spells[k] = WM.SPELLS[k].cd * WM.SPELL_FIRST; }
      this.scn = opts.scn || null; // a campaign mission's own rules (src/missions.js); null in every other battle
      if (this.scn) this.setupScn();
    }

    // ---- campaign missions --------------------------------------------------
    // scn, every field optional; pairs are [side 0, side 1]:
    //   allow: [[types], [types]]   the only buildings a side may build (null = all)
    //   gold, income, keepHp        pairs: starting gold; multipliers of income and of the keep's health
    //   pre: [{ s, k, c, r, lv, hp, seen }]   standing from the start; hp is a share of full health
    //   waves: [{ t, s, u, n, lv }] soldiers that march in at a set time
    //   noBase: side                a side with no buildings at all (it comes only in waves)
    //   sight                       multiplier of how far the player sees
    //   win: { hold: seconds } or { raze: type }, instead of razing everything
    //   lose: { time: seconds, keep: true }   the time limit; the player's keep falling
    setupScn() {
      const sc = this.scn;
      for (const s of this.sides) {
        if (sc.gold) s.gold = sc.gold[s.id];
        if (sc.income) s.incomeMult = sc.income[s.id];
      }
      this.waveAt = 0;
      this.waves = (sc.waves || []).slice().sort((a, b) => a.t - b.t);
      (sc.pre || []).forEach((p, i) => {
        let b;
        if (p.k === 'keep') b = this.placeKeep(p.s, p.c, p.r);
        else {
          const def = WM.BUILDINGS[p.k], c = WM.cellCenter(p.s, p.c, p.r), lv = p.lv || 1;
          const max = Math.round(def.hp * (1 + 0.35 * (lv - 1)));
          b = {
            id: this.nextId++, kind: 'building', type: p.k, side: p.s, col: p.c, row: p.r, x: c.x, y: c.y, fac: this.sides[p.s].faction,
            size: WM.BUILDING_SIZE, radius: WM.BUILDING_SIZE / 2,
            hp: max, maxHp: max, level: lv, state: 'active', progress: 1, cd: 0, invested: def.cost,
          };
          // timers start apart, so the soldiers do not all come out at once
          if (def.every) { b.every = def.every; b.prod = def.every * (0.3 + 0.7 * ((i * 3) % 5) / 5); }
          this.buildings.push(b);
        }
        if (p.hp) b.hp = b.maxHp * p.hp;
        if (p.seen) b.seen = true;
      });
      this.effects.length = 0; this.sounds.length = 0;
    }

    canUse(side, type) { const a = this.scn && this.scn.allow && this.scn.allow[side]; return !a || a.includes(type); }

    endScn(winner, why) {
      if (this.over) return;
      this.over = { winner, time: this.time, why };
      this.events.push({ type: 'over', winner });
    }

    updateScn() {
      const sc = this.scn;
      while (this.waveAt < this.waves.length && this.waves[this.waveAt].t <= this.time) {
        const w = this.waves[this.waveAt++];
        for (let i = 0; i < w.n; i++) this.spawnUnit(w.s, w.u, w.lv || 1, this.rand(WM.LANE_TOP + 150, WM.LANE_BOTTOM - 150));
        this.events.push({ type: 'wave', side: w.s });
      }
      if (sc.win && sc.win.hold && this.time >= sc.win.hold) this.endScn(0, 'held');
      else if (sc.lose && sc.lose.time && this.time >= sc.lose.time) this.endScn(1, 'time');
    }

    // ---- setup phase: each side places its keep (2×2 tiles) -----------------
    canPlaceKeep(side, col, row) {
      if (this.phase !== 'setup' || this.keep(side)) return false;
      return col >= 0 && row >= 0 && col <= WM.COLS - 2 && row <= WM.ROWS - 2;
    }

    placeKeep(side, col, row) {
      if (!this.canPlaceKeep(side, col, row)) return null;
      const x = WM.ZONE_X[side] + (col + 1) * WM.CELL, y = WM.ZONE_TOP + (row + 1) * WM.CELL;
      const k = {
        id: this.nextId++, kind: 'building', type: 'keep', side, col, row, cells: 2, fac: this.sides[side].faction,
        x, y, size: WM.KEEP.size, radius: WM.KEEP.size / 2,
        hp: WM.KEEP.hp, maxHp: WM.KEEP.hp, level: 1, state: 'active', cd: 0, invested: 0,
      };
      if (this.scn && this.scn.keepHp) k.hp = k.maxHp = Math.round(WM.KEEP.hp * this.scn.keepHp[side]);
      this.buildings.push(k);
      const bd = this.sides[side].builder;
      bd.x = x + (side === 0 ? 1 : -1) * 70; bd.y = y + 40; bd.hidden = false;
      bd.x = clamp(bd.x, WM.ZONE_X[side] + 10, WM.ZONE_X[side] + WM.COLS * WM.CELL - 10);
      this.effects.push({ type: 'ring', x, y, r: 20, max: 90, t: 0, life: 0.8, color: WM.SIDE_COLORS[side].light });
      this.sfx('build', x);
      if ([0, 1].every((s) => this.keep(s) || (this.scn && this.scn.noBase === s))) { this.phase = 'countdown'; this.countdown = WM.SETUP_COUNTDOWN; }
      return k;
    }

    rand(a, b) { return a + this.rng.next() * (b - a); } // [net] simulation randomness

    // ---- [net] command layer ----------------------------------------------
    // Every player and AI action can be expressed as a small plain object, so it can be
    // sent over the network and applied on the same tick by every client.
    //   { t: 'keep', c, r }   { t: 'build', k, c, r }   { t: 'up', id }   { t: 'sell', id }
    //   { t: 'res', k }       { t: 'move', x, y }       { t: 'quit' }
    //   { t: 'spell', k, x, y }
    command(side, cmd) {
      if (!cmd || (side !== 0 && side !== 1)) return false;
      const byId = (id) => this.buildings.find((b) => b.id === id && b.side === side);
      const cell = Number.isInteger(cmd.c) && Number.isInteger(cmd.r);
      switch (cmd.t) {
        case 'keep': return cell && this.placeKeep(side, cmd.c, cmd.r);
        case 'build': return cell && this.orderBuild(side, cmd.k, cmd.c, cmd.r);
        case 'up': return this.upgradeBuilding(side, byId(cmd.id));
        case 'sell': return this.sellBuilding(side, byId(cmd.id));
        case 'res': return Object.prototype.hasOwnProperty.call(WM.UPGRADES, cmd.k) && this.research(side, cmd.k);
        case 'move': return Number.isFinite(cmd.x) && Number.isFinite(cmd.y) && (this.moveBuilder(side, cmd.x, cmd.y), true);
        case 'spell': return Number.isFinite(cmd.x) && Number.isFinite(cmd.y) && this.castSpell(side, cmd.k, cmd.x, cmd.y);
        case 'quit': return this.forfeit(side);
      }
      return false;
    }

    // a player who leaves an online battle loses it
    forfeit(side) {
      if (this.over) return false;
      this.over = { winner: 1 - side, time: this.time, forfeit: side };
      this.events.push({ type: 'over', winner: 1 - side, forfeit: side });
      return true;
    }

    // ---- spells ----------------------------------------------------------
    // who a spell cast at (x, y) would touch, and where its middle lands
    spellTargets(side, k, x, y) {
      const S = WM.SPELLS[k], foe = (o) => o.side !== side && o.hp > 0;
      if (k === 'bolt') {
        // a finger is not that exact: the bolt finds the enemy nearest the point
        let best = null, bd = S.r + 80;
        for (const o of this.units) if (foe(o)) { const d = hyp(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
        if (!best) for (const o of this.buildings) if (foe(o) && this.isTargetable(o)) { const d = this.edgeDist({ x, y }, o); if (d < Math.min(bd, S.r)) { bd = d; best = o; } }
        if (!best) return { x, y, list: [] };
        x = best.x; y = best.y;
        const list = this.units.filter((o) => foe(o) && hyp(o.x - x, o.y - y) < S.r + o.radius);
        for (const o of this.buildings) if (foe(o) && this.isTargetable(o) && this.edgeDist({ x, y }, o) < S.r * 0.5) list.push(o);
        return { x, y, list };
      }
      const mine = k === 'heal';
      return { x, y, list: this.units.filter((o) => o.hp > 0 && (o.side === side) === mine && (!mine || o.hp < o.maxHp || o.plague > 0) && hyp(o.x - x, o.y - y) < S.r + o.radius) };
    }

    castSpell(side, k, x, y) {
      if (!this.spells || side !== this.me || this.over || this.phase !== 'battle') return false;
      if (!Object.prototype.hasOwnProperty.call(WM.SPELLS, k) || this.spells[k] > 0) return false;
      const S = WM.SPELLS[k], hit = this.spellTargets(side, k, x, y);
      if (!hit.list.length) return false; // nobody there: the charge is kept
      this.spells[k] = S.cd;
      this.effects.push({ type: 'spell', k, x: hit.x, y: hit.y, r: S.r, t: 0, life: k === 'bolt' ? 2.6 : k === 'freeze' ? S.time + 0.4 : 1.9, who: hit.list });
      this.sfx(k === 'bolt' ? 'zap' : k, hit.x);
      for (const o of hit.list) {
        if (k === 'bolt') this.damage(o, S.dmg, side, S.vsBuilding, { pierce: true });
        else if (k === 'freeze') o.frozen = S.time;
        else {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * S.heal); o.plague = 0;
          this.effects.push({ type: 'heal', x: o.x, y: o.y, sx: o.x, sy: o.y, t: 0, life: 0.7 });
        }
      }
      return true;
    }

    sfx(name, x) { if (this.sounds.length < 40) this.sounds.push({ name, x }); }

    // ---- fog of war (for the local player, this.me) ----------------------
    updateFog() {
      const f = this.fog, C = WM.FOG_CELL, me = this.me, sight = (this.scn && this.scn.sight) || 1;
      f.visible.fill(0);
      const reveal = (x, y, r) => {
        r *= sight;
        const c0 = Math.max(0, Math.floor((x - r) / C)), c1 = Math.min(f.cols - 1, Math.floor((x + r) / C));
        const r0 = Math.max(0, Math.floor((y - r) / C)), r1 = Math.min(f.rows - 1, Math.floor((y + r) / C));
        const rr = (r + C * 0.5) * (r + C * 0.5);
        for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
          const dx = cx * C + C / 2 - x, dy = cy * C + C / 2 - y;
          if (dx * dx + dy * dy <= rr) { const i = cy * f.cols + cx; f.visible[i] = 1; f.explored[i] = 1; }
        }
      };
      // your own territory is always in sight
      const zx = WM.ZONE_X[me], zw = WM.COLS * WM.CELL;
      for (let cy = 0; cy < f.rows; cy++) for (let cx = Math.floor((zx - 40) / C); cx <= Math.floor((zx + zw + 20) / C); cx++) {
        if (cx < 0 || cx >= f.cols) continue;
        const i = cy * f.cols + cx; f.visible[i] = 1; f.explored[i] = 1;
      }
      for (const u of this.units) if (u.side === me && u.hp > 0) reveal(u.x, u.y, WM.UNITS[u.type].flying ? WM.VISION.flyer : WM.VISION.unit);
      for (const b of this.buildings) if (b.side === me) reveal(b.x, b.y, b.type === 'keep' ? WM.VISION.keep : WM.VISION.building);
      const bd = this.sides[me].builder; if (!bd.hidden) reveal(bd.x, bd.y, WM.VISION.builder);
      for (const b of this.buildings) if (b.side !== me && this.isVisible(b.x, b.y)) b.seen = true;
    }

    isVisible(x, y) {
      const f = this.fog, cx = Math.floor(x / WM.FOG_CELL), cy = Math.floor(y / WM.FOG_CELL);
      if (cx < 0 || cy < 0 || cx >= f.cols || cy >= f.rows) return false;
      return f.visible[cy * f.cols + cx] === 1;
    }

    keep(side) { return this.buildings.find((b) => b.type === 'keep' && b.side === side); }

    income(side) {
      let inc = WM.BASE_INCOME;
      for (const b of this.buildings) {
        if (b.side === side && b.type === 'market' && b.state === 'active') inc += WM.BUILDINGS.market.income[b.level - 1];
      }
      return Math.round(inc * this.sides[side].incomeMult);
    }

    buildingAtCell(side, col, row) {
      return this.buildings.find((b) => b.side === side && b.col != null &&
        col >= b.col && col < b.col + (b.cells || 1) && row >= b.row && row < b.row + (b.cells || 1));
    }

    // ---- player / AI commands -------------------------------------------
    canPlace(side, type, col, row) {
      const def = WM.BUILDINGS[type];
      if (!def || this.over || this.phase === 'setup' || !this.canUse(side, type)) return false;
      if (col < 0 || col >= WM.COLS || row < 0 || row >= WM.ROWS) return false;
      if (this.buildingAtCell(side, col, row)) return false;
      return this.sides[side].gold >= def.cost;
    }

    orderBuild(side, type, col, row) {
      if (!this.canPlace(side, type, col, row)) return null;
      const def = WM.BUILDINGS[type];
      const c = WM.cellCenter(side, col, row);
      this.sides[side].gold -= def.cost;
      const b = {
        id: this.nextId++, kind: 'building', type, side, col, row, x: c.x, y: c.y, fac: this.sides[side].faction,
        size: WM.BUILDING_SIZE, radius: WM.BUILDING_SIZE / 2,
        hp: 1, maxHp: def.hp, level: 1, state: 'planned', progress: 0, cd: 0, invested: def.cost,
      };
      this.buildings.push(b);
      return b;
    }

    upgradeCost(b) {
      if (!b || b.type === 'keep' || b.state !== 'active') return null;
      const def = WM.BUILDINGS[b.type];
      return b.level <= def.up.length ? def.up[b.level - 1] : null;
    }

    upgradeBuilding(side, b) {
      const cost = this.upgradeCost(b);
      if (cost == null || b.side !== side || this.sides[side].gold < cost || this.over) return false;
      this.sides[side].gold -= cost;
      b.level++;
      b.invested += cost;
      const ratio = b.hp / b.maxHp;
      b.maxHp = Math.round(WM.BUILDINGS[b.type].hp * (1 + 0.35 * (b.level - 1)));
      b.hp = b.maxHp * ratio;
      this.effects.push({ type: 'ring', x: b.x, y: b.y, r: 10, max: 46, t: 0, life: 0.6, color: '#ffd76a' });
      return true;
    }

    sellBuilding(side, b) {
      if (!b || b.type === 'keep' || b.side !== side || this.over) return false;
      const refund = b.state === 'planned' ? b.invested : Math.floor(b.invested * WM.SELL_RATE);
      this.sides[side].gold += refund;
      b.hp = 0;
      b.sold = true;
      this.removeBuilding(b);
      if (this.sides[side].builder.task === b) this.sides[side].builder.task = null;
      return refund;
    }

    upgradeCostGlobal(side, key) {
      const lvl = this.sides[side].upgrades[key];
      const list = WM.UPGRADES[key].cost;
      return lvl < list.length ? list[lvl] : null;
    }

    research(side, key) {
      const cost = this.upgradeCostGlobal(side, key);
      if (cost == null || this.sides[side].gold < cost || this.over) return false;
      this.sides[side].gold -= cost;
      this.sides[side].upgrades[key]++;
      return true;
    }

    moveBuilder(side, x, y) {
      const bd = this.sides[side].builder;
      const zx = WM.ZONE_X[side];
      bd.tx = clamp(x, zx + 8, zx + WM.COLS * WM.CELL - 8);
      bd.ty = clamp(y, WM.ZONE_TOP + 8, WM.ZONE_TOP + WM.ROWS * WM.CELL - 8);
    }

    // ---- simulation -----------------------------------------------------
    update(dt) {
      if (this.over) { this.updateFx(dt); return; }
      if (this.phase !== 'battle') {
        if (this.phase === 'countdown') {
          this.countdown -= dt;
          if (this.countdown <= 0) {
            this.phase = 'battle'; this.events.push({ type: 'battle' }); this.sfx('horn', null);
            for (const k of this.buildings) if (k.type === 'keep') { k.every = WM.KEEP_INCOME_TIME; k.prod = WM.KEEP_INCOME_TIME; }
          }
        }
        this.fog.timer -= dt;
        if (this.fog.timer <= 0) { this.updateFog(); this.fog.timer = 0.15; }
        for (const s of this.sides) if (!s.builder.hidden) this.updateBuilder(s, dt);
        this.updateFx(dt);
        return;
      }
      this.time += dt;
      // gold earned so far, every 5 seconds, for the end screen's chart
      if (this.time >= (this.histAt || 0)) { this.histAt = (this.histAt || 0) + 5; for (const sd of this.sides) sd.stats.hist.push(sd.stats.earned); }
      this.fog.timer -= dt;
      if (this.fog.timer <= 0) { this.updateFog(); this.fog.timer = 0.15; }
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        const me = this.me, front = me === 0 ? WM.ZONE_X[0] + WM.COLS * WM.CELL : WM.ZONE_X[1];
        const near = this.units.find((u) => u.side !== me && (me === 0 ? u.x < front + 160 : u.x > front - 160));
        if (near) { this.events.push({ type: 'alert', x: near.x }); this.alertTimer = 15; }
      }
      if (this.spells) for (const k of WM.SPELL_ORDER) if (this.spells[k] > 0) this.spells[k] = Math.max(0, this.spells[k] - dt);
      this.wave = Math.floor(this.time / WM.WAVE_TIME);
      for (const s of this.sides) this.updateBuilder(s, dt);
      for (const b of this.buildings) this.updateBuilding(b, dt);
      this.auras = this.units.filter((u) => u.hp > 0 && WM.UNITS[u.type].aura);
      for (const u of this.units) this.updateUnit(u, dt);
      this.separate();
      for (const p of this.projectiles) this.updateProjectile(p, dt);
      this.projectiles = this.projectiles.filter((p) => !p.done);
      this.units = this.units.filter((u) => u.hp > 0);
      if (this.scn && !this.over) this.updateScn();
      this.updateFx(dt);
    }

    updateFx(dt) {
      for (const e of this.effects) {
        e.t += dt;
        if (e.vx != null) { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 420 * dt; }
      }
      this.effects = this.effects.filter((e) => e.t < e.life);
      for (const f of this.floaters) { f.t += dt; f.y -= 22 * dt; }
      this.floaters = this.floaters.filter((f) => f.t < 1.2);
    }

    // A building produces its soldiers or gold, then its timer starts again.
    produce(b) {
      const s = this.sides[b.side];
      const pay = (n) => {
        n = Math.round(n * s.incomeMult);
        s.gold += n; s.stats.earned += n;
        if (b.side === this.me) { this.floaters.push({ x: b.x, y: WM.buildingTop ? WM.buildingTop(b) - 14 : b.y - 60, text: WM.t ? WM.t('goldFloat', { n }) : '+' + n, t: 0, color: '#ffd76a' }); this.sfx('coin', b.x); }
      };
      if (b.type === 'keep') pay(WM.BASE_INCOME);
      else {
        const def = WM.BUILDINGS[b.type];
        if (def.income) pay(def.income[b.level - 1]);
        else if (def.unit) {
          const ut = WM.unitFor(s.faction, b.type), n = WM.countFor(s.faction, b.type);
          for (let i = 0; i < n; i++) this.spawnUnit(b.side, ut, b.level, b.y);
          this.effects.push({ type: 'ring', x: b.x, y: b.y, r: 6, max: 30, t: 0, life: 0.4, color: WM.SIDE_COLORS[b.side].light });
        }
      }
    }

    spawnUnit(side, type, level, y) {
      const d = WM.UNITS[type];
      const m = WM.TIER_MULT[level - 1];
      const dir = side === 0 ? 1 : -1;
      const hp = Math.round(d.hp * m);
      const u = {
        id: this.nextId++, kind: 'unit', type, side, level,
        x: (side === 0 ? WM.ZONE_X[0] + WM.COLS * WM.CELL : WM.ZONE_X[1]) + dir * (24 + this.rand(0, 16)),
        y: clamp(y + this.rand(-18, 18), WM.LANE_TOP, WM.LANE_BOTTOM),
        hp, maxHp: hp, radius: d.radius + (level - 1), cd: this.rand(0, 0.4), target: null, retarget: 0,
        face: dir, anim: rand(0, 6), hitFlash: 0,
      };
      this.units.push(u);
      this.sides[side].stats.spawned++;
      return u;
    }

    unitDamage(u) {
      const d = WM.UNITS[u.type];
      let m = 1;
      // war drums: allies near a drummer hit harder
      if (this.auras) for (const a of this.auras) {
        if (a.side === u.side && a.hp > 0 && Math.abs(a.x - u.x) < WM.UNITS[a.type].auraRange && dist(a, u) < WM.UNITS[a.type].auraRange) { m = 1 + WM.UNITS[a.type].aura; break; }
      }
      return d.dmg * WM.TIER_MULT[u.level - 1] * (1 + 0.15 * this.sides[u.side].upgrades.weapons) * m;
    }

    unitArmor(u) {
      return WM.UNITS[u.type].armor + (u.level - 1) + 2 * this.sides[u.side].upgrades.armor;
    }

    updateBuilder(s, dt) {
      const bd = s.builder;
      bd.swing += dt;
      if (bd.task && (bd.task.hp <= 0 || bd.task.state === 'active' || !this.buildings.includes(bd.task))) bd.task = null;
      if (!bd.task) {
        bd.task = this.buildings.find((b) => b.side === s.id && (b.state === 'planned' || b.state === 'constructing')) || null;
      }
      let tx = bd.tx, ty = bd.ty;
      if (bd.task) { tx = bd.task.x; ty = bd.task.y + 22; }
      if (tx != null) {
        const dx = tx - bd.x, dy = ty - bd.y, l = hyp(dx, dy);
        const step = WM.BUILDER_SPEED * dt;
        if (l > step) { bd.x += (dx / l) * step; bd.y += (dy / l) * step; }
        else {
          bd.x = tx; bd.y = ty;
          if (!bd.task) { bd.tx = null; bd.ty = null; }
        }
      }
      const t = bd.task;
      if (t && hyp(t.x - bd.x, t.y + 22 - bd.y) < 4) {
        if (t.state === 'planned') { t.state = 'constructing'; t.hp = t.maxHp * 0.1; }
        t.progress = Math.min(1, t.progress + dt / WM.BUILD_TIME);
        t.hp = Math.min(t.maxHp, t.hp + (t.maxHp * 0.9 * dt) / WM.BUILD_TIME);
        bd.working = true;
        if (t.progress >= 1) {
          t.state = 'active';
          s.stats.built++;
          const def = WM.BUILDINGS[t.type];
          if (def.every) { t.every = def.every; t.prod = def.every; if (this.phase === 'battle') this.produce(t); }
          this.effects.push({ type: 'ring', x: t.x, y: t.y, r: 8, max: 40, t: 0, life: 0.5, color: WM.SIDE_COLORS[s.id].light });
          if (s.id === this.me) this.sfx('build', t.x);
          bd.task = null;
        }
      } else bd.working = false;
    }

    updateBuilding(b, dt) {
      if (b.state !== 'active' || b.hp <= 0) return;
      if (b.every) {
        b.prod -= dt;
        if (b.prod <= 0) { b.prod += b.every; this.produce(b); }
      }
      let def = null;
      if (b.type === 'keep') def = WM.KEEP;
      else if (b.type === 'tower') {
        const d = WM.BUILDINGS.tower.defense;
        def = { dmg: d.dmg * WM.TIER_MULT[b.level - 1], range: d.range + 15 * (b.level - 1), cd: d.cd };
      }
      if (!def) return;
      b.cd -= dt;
      if (b.cd > 0) return;
      let best = null, bd = def.range;
      for (const u of this.units) {
        if (u.side === b.side || u.hp <= 0) continue;
        const d = dist(u, b) - u.radius;
        if (d < bd) { bd = d; best = u; }
      }
      if (best) {
        b.cd = def.cd;
        this.sfx('bow', b.x);
        this.projectiles.push({ type: 'arrow', x: b.x, y: b.y - b.size * 0.45, target: best, tx: best.x, ty: best.y, speed: 520, dmg: def.dmg, side: b.side, sx: b.x, sy: b.y });
      }
    }

    isTargetable(e) { return e.hp > 0 && (e.kind === 'unit' || e.state !== 'planned'); }

    edgeDist(a, b) {
      if (b.kind === 'building') {
        const h = b.size / 2;
        const dx = Math.max(Math.abs(a.x - b.x) - h, 0), dy = Math.max(Math.abs(a.y - b.y) - h, 0);
        return hyp(dx, dy);
      }
      return dist(a, b) - b.radius;
    }

    findTarget(u) {
      const d = WM.UNITS[u.type];
      const aggro = Math.max(d.range + 60, 190);
      let best = null, bestScore = Infinity;
      for (const e of this.units) {
        if (e.side === u.side || e.hp <= 0 || (!d.air && WM.UNITS[e.type].flying)) continue; // out of reach in the air
        const dd = this.edgeDist(u, e);
        if (dd < aggro && dd < bestScore) { bestScore = dd; best = e; }
      }
      for (const b of this.buildings) {
        if (b.side === u.side || !this.isTargetable(b)) continue;
        let dd = this.edgeDist(u, b);
        if (d.vsBuilding) dd -= 140; // siege prefers buildings
        if (dd < aggro && dd < bestScore) { bestScore = dd; best = b; }
      }
      if (best) return best;
      // nothing nearby: march on the closest enemy building
      for (const b of this.buildings) {
        if (b.side === u.side || !this.isTargetable(b)) continue;
        const dd = dist(u, b);
        if (dd < bestScore) { bestScore = dd; best = b; }
      }
      return best;
    }

    updateUnit(u, dt) {
      if (u.hp <= 0) return;
      const d = WM.UNITS[u.type];
      if (u.frozen > 0) { u.frozen -= dt; u.moving = false; u.attackAnim = 0; u.hitFlash = Math.max(0, u.hitFlash - dt); return; } // in the ice: it can be hit, not act
      u.cd -= dt;
      u.anim += dt;
      if (u.raiseCd > 0) u.raiseCd -= dt;
      // a skeleton just raised is still climbing out of the ground: it can be hit, not act
      if (u.rising > 0) { u.rising -= dt; u.moving = false; return; }
      // war drums also slowly mend nearby allies
      if (this.auras && this.auras.length && u.hp < u.maxHp) for (const a of this.auras) {
        const ad = WM.UNITS[a.type];
        if (ad.regen && a.side === u.side && Math.abs(a.x - u.x) < ad.auraRange && dist(a, u) < ad.auraRange) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * ad.regen * dt); break; }
      }
      if (u.plague > 0) {
        // plague eats a share of maximum health, ignoring armour
        u.plague -= dt;
        u.hp -= u.maxHp * u.plagueRate * dt;
        if (u.hp <= 0) { this.kill(u, u.plagueSide); return; }
      }
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      // clerics heal first
      if (d.heal && u.cd <= 0) {
        let best = null, worst = 0.98;
        for (const a of this.units) {
          if (a.side !== u.side || a.hp <= 0) continue;
          const r = a.hp / a.maxHp;
          if (r < worst && dist(a, u) < d.healRange) { worst = r; best = a; }
        }
        if (best) {
          const amt = d.heal * WM.TIER_MULT[u.level - 1];
          best.hp = Math.min(best.maxHp, best.hp + amt);
          best.plague = 0; // holy healing cures the plague
          u.cd = d.cd;
          this.effects.push({ type: 'heal', x: best.x, y: best.y, sx: u.x, sy: u.y, t: 0, life: 0.45 });
          this.sfx('heal', u.x);
          return;
        }
      }
      u.retarget -= dt;
      if (!u.target || !this.isTargetable(u.target) || u.retarget <= 0) {
        u.target = this.findTarget(u);
        u.retarget = 0.3 + this.rng.next() * 0.2;
      }
      const t = u.target;
      if (!t) {
        // the enemy has no base to march on (a "hold out" mission): stand guard before your own
        if (this.scn) {
          const hx = u.side === 0 ? WM.ROAD[0] + 170 : WM.ROAD[1] - 170, dx = hx - u.x;
          u.moving = Math.abs(dx) > 70;
          if (u.moving) { u.face = dx > 0 ? 1 : -1; u.x += u.face * d.speed * dt; }
        }
        return;
      }
      const dd = this.edgeDist(u, t);
      u.face = t.x >= u.x ? 1 : -1;
      if (dd <= d.range + u.radius * 0.3) {
        u.moving = false;
        if (u.cd <= 0) {
          u.cd = d.cd;
          u.attackAnim = 0.18;
          let dmg = this.unitDamage(u);
          // counters go by kind of soldier, the same for every people (WM.COUNTERS)
          const vs = d.vs && t.kind === 'unit' && d.vs[WM.UNITS[t.type].role];
          if (vs) dmg *= vs;
          const strong = vs > 1 ? vs : 0;
          const fx = (d.pierce || d.plague || d.lifesteal) ? { pierce: d.pierce, plague: d.plague, lifesteal: d.lifesteal, by: u } : null;
          if (d.sfx) this.sfx(d.sfx, u.x);
          if (d.proj) {
            this.projectiles.push({
              type: d.proj, x: u.x + u.face * 8, y: u.y - 6, sx: u.x, sy: u.y, target: t, tx: t.x, ty: t.y,
              speed: d.proj === 'rock' || d.proj === 'corpse' ? 260 : d.proj === 'fire' || d.proj === 'plague' ? 330 : d.proj === 'axe' ? 400 : 480,
              dmg, side: u.side, splash: d.splash || 0, vsBuilding: d.vsBuilding || 1, fx, strong, by: u.type,
            });
          } else {
            this.damage(t, dmg, u.side, 1, fx, u.type);
            if (strong) this.counterHit(t, strong);
            this.effects.push({ type: 'spark', x: (u.x + t.x) / 2, y: (u.y + t.y) / 2, t: 0, life: 0.2 });
            if (d.cleave) {
              // the swing carries on into everyone standing next to the target
              for (const e of this.units) {
                if (e === t || e.side === u.side || e.hp <= 0 || e.rising > 0 || WM.UNITS[e.type].flying) continue;
                if (Math.abs(e.x - t.x) < 44 && dist(e, t) < 44) this.damage(e, dmg * d.cleave, u.side, 1, fx, u.type);
              }
            }
          }
        }
      } else {
        u.moving = true;
        const dx = t.x - u.x, dy = t.y - u.y, l = hyp(dx, dy) || 1;
        const sp = d.speed * dt;
        u.x += (dx / l) * sp;
        u.y += (dy / l) * sp;
      }
      if (u.attackAnim) u.attackAnim = Math.max(0, u.attackAnim - dt);
    }

    separate() {
      const us = this.units;
      for (let i = 0; i < us.length; i++) {
        const a = us[i];
        const af = !!WM.UNITS[a.type].flying;
        for (let j = i + 1; j < us.length; j++) {
          const b = us[j];
          if (af !== !!WM.UNITS[b.type].flying) continue; // flyers only bump into flyers
          const dx = b.x - a.x, dy = b.y - a.y;
          const min = a.radius + b.radius;
          if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
          const l = hyp(dx, dy) || 0.01;
          if (l < min) {
            const push = (min - l) * 0.5;
            const nx = dx / l, ny = dy / l;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
          }
        }
        for (const b of this.buildings) {
          if (af || b.state === 'planned' || b.hp <= 0) continue;
          const h = b.size / 2 + a.radius;
          const dx = a.x - b.x, dy = a.y - b.y;
          if (Math.abs(dx) < h && Math.abs(dy) < h) {
            const ox = h - Math.abs(dx), oy = h - Math.abs(dy);
            if (ox < oy) a.x += Math.sign(dx || 1) * ox; else a.y += Math.sign(dy || 1) * oy;
          }
        }
        a.x = clamp(a.x, 10, WM.W - 10);
        a.y = clamp(a.y, WM.LANE_TOP - 30, WM.LANE_BOTTOM + 30);
      }
    }

    updateProjectile(p, dt) {
      if (p.target && this.isTargetable(p.target)) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, l = hyp(dx, dy);
      const step = p.speed * dt;
      p.angle = Math.atan2(dy, dx);
      if (l <= step + 4) {
        p.done = true;
        const alive = p.target && this.isTargetable(p.target);
        if (alive && p.strong) this.counterHit(p.target, p.strong);
        if (p.splash) {
          this.effects.push({ type: 'boom', x: p.tx, y: p.ty, t: 0, life: 0.45, r: p.splash, fire: p.type === 'fire', plague: p.type === 'plague' || p.type === 'corpse' });
          this.sfx(p.type === 'rock' || p.type === 'corpse' ? 'boom' : 'fireboom', p.tx);
          this.splash(p.tx, p.ty, p.splash, p.dmg, p.side, p.vsBuilding, alive ? p.target : null, p.fx, p.by);
        } else if (alive) {
          this.damage(p.target, p.dmg, p.side, p.vsBuilding || 1, p.fx, p.by);
          if (p.type === 'holy') this.effects.push({ type: 'spark', x: p.tx, y: p.ty, t: 0, life: 0.25, color: '#fff6c2' });
        }
      } else {
        p.x += (dx / l) * step;
        p.y += (dy / l) * step;
      }
    }

    // a hit that lands on what the attacker is strong against: a gold flash, and now and then a
    // "Strong ×1.5" over the target so players see the counter system at work (presentation only)
    counterHit(t, x) {
      this.effects.push({ type: 'counter', x: t.x, y: t.y, t: 0, life: 0.55 });
      if (!(this.time < (t.ctrShown || 0))) {
        t.ctrShown = this.time + 2.5;
        this.floaters.push({ x: t.x, y: t.y - 34, text: WM.t ? WM.t('counterFloat', { x }) : '×' + x, t: 0, color: '#ffc34d', big: true });
      }
    }

    splash(x, y, r, dmg, side, vsB, main, fx, by) {
      if (main) this.damage(main, dmg, side, vsB, fx, by);
      const fxS = fx && fx.lifesteal ? Object.assign({}, fx, { lifesteal: 0 }) : fx;
      for (const u of this.units) {
        // rising > 0: a skeleton this very blow just raised from a corpse; it is not hit again
        if (u.side === side || u.hp <= 0 || u === main || u.rising > 0) continue;
        if (by && !WM.UNITS[by].air && WM.UNITS[u.type].flying) continue; // a stone bursts on the ground
        if (hyp(u.x - x, u.y - y) < r + u.radius) this.damage(u, dmg * 0.6, side, 1, fxS, by);
      }
      for (const b of this.buildings) {
        if (b.side === side || !this.isTargetable(b) || b === main) continue;
        if (this.edgeDist({ x, y }, b) < r) this.damage(b, dmg * 0.6, side, vsB);
      }
    }

    damage(t, amount, fromSide, vsB, fx, by) {
      if (t.hp <= 0) return;
      let armor;
      if (t.kind === 'unit') {
        armor = this.unitArmor(t);
        if (fx) {
          if (fx.pierce) armor = 0;
          if (fx.plague) {
            // a running plague keeps the stronger rate; an expired one is replaced
            t.plagueRate = Math.max(t.plague > 0 ? t.plagueRate || 0 : 0, fx.plague);
            t.plague = WM.PLAGUE_TIME;
            t.plagueSide = fromSide;
          }
        }
      } else { amount *= vsB; armor = t.type === 'keep' ? WM.KEEP.armor : WM.BUILDING_ARMOR + (t.level - 1); }
      const dealt = Math.max(1, amount - armor), hpBefore = Math.max(0, t.hp);
      t.hp -= dealt;
      // lifesteal only counts the life actually taken
      if (fx && fx.lifesteal && fx.by && fx.by.hp > 0) fx.by.hp = Math.min(fx.by.maxHp, fx.by.hp + Math.min(dealt, hpBefore) * fx.lifesteal);
      t.hitFlash = 0.12;
      if (t.hp <= 0) this.kill(t, fromSide, by);
    }

    kill(t, fromSide, by) {
      const killer = this.sides[fromSide];
      let bounty;
      if (t.kind === 'unit') {
        bounty = Math.round(WM.UNITS[t.type].bounty * (1 + 0.6 * (t.level - 1)));
        killer.stats.kills++;
        if (by) killer.stats.killsBy[by] = (killer.stats.killsBy[by] || 0) + 1; // for the end screen
        this.sides[t.side].stats.lost++;
        this.effects.push({ type: 'die', x: t.x, y: t.y, t: 0, life: 0.5, side: t.side });
        this.raiseDead(t);
      } else {
        bounty = t.type === 'keep' ? 0 : 30 + 20 * t.level;
        this.sides[t.side].stats.fell++;
        this.removeBuilding(t);
      }
      if (bounty) {
        killer.gold += bounty;
        killer.stats.earned += bounty;
        if (fromSide === this.me) { this.floaters.push({ x: t.x, y: t.y - 30, text: '+' + bounty, t: 0, color: '#ffd76a' }); this.sfx('coin', t.x); }
      }
    }

    // necromancers raise fallen foot soldiers nearby as skeletons on their side
    raiseDead(t) {
      const td = WM.UNITS[t.type];
      if (td.flying || td.vsBuilding) return;
      for (const n of this.units) {
        const nd = WM.UNITS[n.type];
        if (!nd.raise || n.hp <= 0 || n.raiseCd > 0 || n === t) continue;
        if (Math.abs(n.x - t.x) > nd.raiseRange || dist(n, t) > nd.raiseRange) continue;
        n.raiseCd = nd.raise;
        const sk = this.spawnUnit(n.side, 'skeleton', n.level, t.y);
        sk.x = t.x; sk.face = n.side === 0 ? 1 : -1; sk.rising = WM.RAISE_TIME;
        this.effects.push({ type: 'ring', x: t.x, y: t.y, r: 4, max: 26, t: 0, life: 0.5, color: '#9dff9a' });
        return;
      }
    }

    removeBuilding(b) {
      const i = this.buildings.indexOf(b);
      if (i >= 0) this.buildings.splice(i, 1);
      if (!b.sold) {
        this.effects.push({ type: 'boom', x: b.x, y: b.y, t: 0, life: 0.7, r: b.size * 0.9, fire: true });
        for (let i = 0; i < 10; i++) this.effects.push({ type: 'debris', x: b.x, y: b.y, vx: rand(-90, 90), vy: rand(-160, -40), t: 0, life: rand(0.6, 1.1) });
        this.sfx('collapse', b.x);
      }
      this.checkWin();
    }

    checkWin() {
      if (this.over || this.phase !== 'battle') return;
      const sc = this.scn;
      if (sc) {
        if (sc.lose && sc.lose.keep && !this.keep(0)) { this.endScn(1, 'keep'); return; }
        if (sc.win && sc.win.raze && !this.buildings.some((b) => b.side === 1 && b.type === sc.win.raze)) { this.endScn(0, 'razed'); return; }
      }
      for (const s of [0, 1]) {
        if (sc && sc.noBase === s) continue;
        const alive = this.buildings.some((b) => b.side === s && b.state !== 'planned');
        if (!alive) {
          this.over = { winner: 1 - s, time: this.time };
          this.events.push({ type: 'over', winner: 1 - s });
          return;
        }
      }
    }
  }

  WM.Game = Game;
})();
