// Warmarch — computer opponent. Uses exactly the same commands as the player.
(function () {
  const OPENING = ['barracks', 'range', 'market', 'barracks'];
  // base liking for each building; cheap ones a little more, but every kind gets a fair share
  const ARMY_SMART = { barracks: 3, range: 2.8, pikeyard: 2.2, warlodge: 1.8, stable: 2, magetower: 1.8, temple: 1.2, aerie: 1.2, workshop: 1.2 };
  // defending under the keep's guns is strong, so smart AIs grow their economy early
  const SMART_OPENING = ['barracks', 'market', 'range', 'market', 'barracks', 'market'];
  const ARMY = { barracks: 3, range: 3, pikeyard: 2, warlodge: 2, stable: 2, magetower: 2, temple: 1, aerie: 1.2, workshop: 1.4 };

  class AI {
    constructor(game, side) {
      this.g = game;
      this.side = side;
      this.timer = 1;
      this.goal = null;
      this.openingStep = 0;
      this.level = WM.DIFFICULTY[game.difficulty] || WM.DIFFICULTY.normal;
      this.think = this.level.think;
      // [net] its own seeded stream, so AI matches replay exactly from the game seed
      this.rng = WM.RNG ? new WM.RNG(((game.seed || 1) ^ Math.imul(side + 1, 0x9e3779b1)) >>> 0) : { next: Math.random };
      // a personality for this battle: two favourite kinds of soldier it leans on, so no two armies look alike
      const kinds = Object.keys(ARMY);
      const a = kinds[Math.floor(this.rng.next() * kinds.length)];
      let b = kinds[Math.floor(this.rng.next() * kinds.length)];
      if (b === a) b = kinds[(kinds.indexOf(a) + 1) % kinds.length];
      this.fav = [a, b];
    }

    // [net] every action is a command; online the lockstep replaces this to send it instead
    issue(cmd) { return this.g.command(this.side, cmd); }

    mine() { return this.g.buildings.filter((b) => b.side === this.side && b.type !== 'keep'); }
    // a campaign mission may allow only some buildings (always true elsewhere)
    can(type) { return this.g.canUse(this.side, type); }
    count(type) { return this.mine().filter((b) => b.type === type).length; }

    // Build around the keep. front = towers, placed between the keep and the battlefield.
    freeCell(front) {
      const k = this.g.keep(this.side);
      const kx = k ? k.col + 0.5 : (WM.COLS - 1) / 2, ky = k ? k.row + 0.5 : (WM.ROWS - 1) / 2;
      const toRoad = this.side === 0 ? 1 : -1;
      let best = null, bestS = Infinity;
      for (let c = 0; c < WM.COLS; c++) for (let r = 0; r < WM.ROWS; r++) {
        if (this.g.buildingAtCell(this.side, c, r)) continue;
        let s = WM.hyp(c - kx, (r - ky) * 0.8) + this.rng.next() * 0.3;
        if (front) s -= (c - kx) * toRoad * 1.2;
        // smart AIs fill the back of the territory first, far from the road
        else if (this.level.smart) s = (this.side === 0 ? c : WM.COLS - 1 - c) * 2 + Math.abs(r - ky) * 0.35 + this.rng.next() * 0.2;
        if (s < bestS) { bestS = s; best = { col: c, row: r }; }
      }
      return best;
    }

    // Keep placement: back, middle or front of the territory, at a random height.
    placeKeep() {
      const style = this.rng.next();
      const depth = this.level.smart ? (style < 0.6 ? 0 : 2) : style < 0.4 ? 0 : style < 0.75 ? 2 : 4; // tiles from the back edge
      const col = this.side === 0 ? depth : WM.COLS - 2 - depth;
      const row = 2 + Math.floor(this.rng.next() * (WM.ROWS - 5));
      this.issue({ t: 'keep', c: col, r: row });
    }

    threatened() {
      const front = this.side === 0 ? WM.ZONE_X[0] + WM.COLS * WM.CELL : WM.ZONE_X[1];
      let n = 0;
      for (const u of this.g.units) if (u.side !== this.side && Math.abs(u.x - front) < 260) n++;
      return n >= (this.level.smart ? 4 : 6);
    }

    // army strength: unit buildings weighted by price and level
    power(side) {
      let p = 0;
      for (const b of this.g.buildings) {
        if (b.side !== side || !WM.BUILDINGS[b.type] || !WM.BUILDINGS[b.type].unit) continue;
        p += WM.BUILDINGS[b.type].cost * (1 + 0.7 * ((b.level || 1) - 1)) * (b.state === 'active' ? 1 : 0.8);
      }
      return p;
    }

    // what the enemy fields, by kind of soldier: its army, and the buildings that will make more
    enemyKinds() {
      const k = {};
      for (const u of this.g.units) if (u.side !== this.side) { const r = WM.UNITS[u.type].role; k[r] = (k[r] || 0) + 1; }
      for (const b of this.g.buildings) if (b.side !== this.side && WM.ROLES[b.type]) k[WM.ROLES[b.type]] = (k[WM.ROLES[b.type]] || 0) + 2;
      return k;
    }

    counterPick(cheap) {
      const g = this.g, kinds = this.enemyKinds();
      const w = Object.assign({}, this.level.smart ? ARMY_SMART : ARMY);
      for (const t of Object.keys(w)) if (!this.can(t)) delete w[t];
      // favour the soldiers that hit hardest what the enemy fields (WM.COUNTERS, the same for every people)
      for (const t of Object.keys(w)) {
        const vs = WM.COUNTERS[WM.ROLES[t]] || {};
        for (const r in vs) w[t] += (kinds[r] || 0) * (vs[r] - 1) * 0.3;
      }
      // hand weapons and siege cannot reach flyers: enough of the army has to shoot
      if (kinds.flyer) for (const t of ['range', 'magetower', 'aerie']) if (w[t]) w[t] += kinds.flyer * 0.35;
      // variety: each building of a kind it already has makes another of that kind less likely,
      // a kind it has none of yet is more likely, and its two favourites are liked twice as much
      for (const t of Object.keys(w)) {
        const have = this.count(t);
        w[t] *= (have ? 1 / (1 + 0.55 * have) : 1.6) * (this.fav.includes(t) ? 2 : 1);
      }
      // later on there is more gold: the big, costly soldiers become worth it
      const late = Math.min(1, Math.max(0, (g.wave - 8) / 8));
      for (const t of Object.keys(w)) w[t] *= 1 + late * Math.max(0, WM.BUILDINGS[t].cost - 150) / 120;
      const enemyTowers = g.buildings.filter((b) => b.side !== this.side && b.type === 'tower').length;
      if (w.workshop) w.workshop += enemyTowers * 0.8;
      const army = this.mine().filter((b) => WM.BUILDINGS[b.type].unit).length;
      const opts = Object.entries(w).filter(([t]) =>
        !(t === 'workshop' && g.wave < 4) && !(t === 'aerie' && g.wave < 6) && !(t === 'temple' && army < 3) &&
        !(cheap && WM.BUILDINGS[t].cost > 260));
      const total = opts.reduce((s, [, x]) => s + x, 0);
      let r = this.rng.next() * total;
      for (const [t, x] of opts) { r -= x; if (r <= 0) return t; }
      return this.can('barracks') ? 'barracks' : Object.keys(w)[0] || null;
    }

    pickGoal() {
      const g = this.g, side = g.sides[this.side];
      const smart = this.level.smart;
      const army = this.mine().filter((b) => WM.BUILDINGS[b.type].unit);
      const opening = smart ? SMART_OPENING : OPENING;
      while (this.openingStep < opening.length && !this.can(opening[this.openingStep])) this.openingStep++;
      if (this.openingStep < opening.length) return { kind: 'build', type: opening[this.openingStep++] };
      const towers = this.count('tower');
      if (this.can('tower') && this.threatened() && towers < (smart ? 5 : 4) && this.rng.next() < 0.6) return { kind: 'build', type: 'tower', front: true };

      if (smart) {
        const mine = this.power(this.side), theirs = this.power(1 - this.side);
        // behind on army: catch up with cheap counters first
        if (mine < theirs * (this.level.lead || 1)) return { kind: 'build', type: this.counterPick(true) };
        // a tower or two once the enemy army outgrows the defences
        if (this.can('tower') && towers < Math.min(3, Math.floor(theirs / 700)) && this.rng.next() < 0.35) return { kind: 'build', type: 'tower', front: true };
        // ahead: invest in the economy and global upgrades
        const markets = this.count('market');
        if (this.can('market') && markets < Math.min(5, 3 + Math.floor(g.wave / 4)) && this.rng.next() < 0.6) return { kind: 'build', type: 'market' };
        if (army.length >= 4) {
          const s = side.upgrades;
          const key = s.weapons <= s.armor ? 'weapons' : 'armor';
          const c = g.upgradeCostGlobal(this.side, key);
          if (c != null && this.rng.next() < 0.4) return { kind: 'research', key };
        }
        const upgradable = this.mine().filter((b) => b.state === 'active' && g.upgradeCost(b) != null && (WM.BUILDINGS[b.type].unit || b.type === 'market'));
        if (upgradable.length && army.length >= 5 && this.rng.next() < 0.45) {
          upgradable.sort((a, b) => a.level - b.level || (b.type === 'market') - (a.type === 'market') || WM.BUILDINGS[b.type].cost - WM.BUILDINGS[a.type].cost);
          return { kind: 'upgrade', b: upgradable[0] };
        }
        return { kind: 'build', type: this.counterPick(false) };
      }

      if (this.can('market') && this.count('market') < Math.min(3, 1 + Math.floor(g.wave / 5)) && this.rng.next() < 0.5) return { kind: 'build', type: 'market' };
      const roll = this.rng.next();
      if (g.wave >= 5 && roll < 0.15) {
        const s = side.upgrades;
        const key = s.weapons <= s.armor ? 'weapons' : 'armor';
        if (g.upgradeCostGlobal(this.side, key) != null) return { kind: 'research', key };
      }
      const upgradable = this.mine().filter((b) => b.state === 'active' && g.upgradeCost(b) != null);
      const upChance = Math.min(0.55, army.length * 0.06);
      if (upgradable.length && roll < 0.15 + upChance) {
        upgradable.sort((a, b) => a.level - b.level || WM.BUILDINGS[b.type].cost - WM.BUILDINGS[a.type].cost);
        return { kind: 'upgrade', b: upgradable[0] };
      }
      return { kind: 'build', type: this.counterPick(false) };
    }

    goalCost(goal) {
      const g = this.g;
      if (goal.kind === 'build') return goal.type ? WM.BUILDINGS[goal.type].cost : null;
      if (goal.kind === 'upgrade') return g.upgradeCost(goal.b);
      if (goal.kind === 'research') return g.upgradeCostGlobal(this.side, goal.key);
      return null;
    }

    update(dt) {
      const g = this.g;
      if (g.over) return;
      if (g.phase === 'setup') {
        if (this.keepDelay == null) this.keepDelay = 1.5 + this.rng.next() * 2.5;
        this.keepDelay -= dt;
        if (this.keepDelay <= 0 && !g.keep(this.side)) { this.placeKeep(); this.keepDelay = 1; } // online it lands a moment later
        return;
      }
      if (g.phase !== 'battle') return;
      this.timer -= dt;
      if (this.timer > 0) return;
      this.timer = this.think * (0.7 + this.rng.next() * 0.6);
      // emergency: keep under heavy attack → tower now if affordable
      if (this.can('tower') && this.threatened() && this.count('tower') < 2 && g.sides[this.side].gold >= WM.BUILDINGS.tower.cost) {
        const c = this.freeCell(true);
        if (c) { this.issue({ t: 'build', k: 'tower', c: c.col, r: c.row }); return; }
      }
      if (!this.goal) this.goal = this.pickGoal();
      const cost = this.goalCost(this.goal);
      if (cost == null || (this.goal.b && !g.buildings.includes(this.goal.b))) { this.goal = null; return; }
      if (g.sides[this.side].gold < cost) return; // save up
      const goal = this.goal;
      this.goal = null;
      if (goal.kind === 'build') {
        const c = this.freeCell(this.level.smart ? goal.type === 'tower' : goal.type !== 'market');
        if (!c) {
          const up = this.mine().find((b) => b.state === 'active' && g.upgradeCost(b) != null);
          if (up) this.goal = { kind: 'upgrade', b: up };
          return;
        }
        this.issue({ t: 'build', k: goal.type, c: c.col, r: c.row });
      } else if (goal.kind === 'upgrade') this.issue({ t: 'up', id: goal.b.id });
      else if (goal.kind === 'research') this.issue({ t: 'res', k: goal.key });
    }
  }

  WM.AI = AI;
})();
