// Warmarch — computer opponent. Uses exactly the same commands as the player.
(function () {
  const OPENING = ['barracks', 'range', 'market', 'barracks'];
  const ARMY = { barracks: 3, range: 3, pikeyard: 2, warlodge: 2, stable: 2, magetower: 2, temple: 1, aerie: 1.2, workshop: 1.4 };

  class AI {
    constructor(game, side) {
      this.g = game;
      this.side = side;
      this.timer = 1;
      this.goal = null;
      this.openingStep = 0;
      this.think = WM.DIFFICULTY[game.difficulty] ? WM.DIFFICULTY[game.difficulty].think : 1.4;
    }

    mine() { return this.g.buildings.filter((b) => b.side === this.side && b.type !== 'keep'); }
    count(type) { return this.mine().filter((b) => b.type === type).length; }

    // front = column facing the battlefield; economy goes to the back by the keep. Rows from the middle outward.
    freeCell(front) {
      const cols = [...Array(WM.COLS).keys()];
      if (this.side === 0) cols.reverse(); // left side: column 3 faces the battlefield
      if (!front) cols.reverse();
      const rows = [];
      const mid = (WM.ROWS - 1) / 2;
      for (let r = 0; r < WM.ROWS; r++) rows.push(r);
      rows.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      for (const c of cols) for (const r of rows) if (!this.g.buildingAtCell(this.side, c, r)) return { col: c, row: r };
      return null;
    }

    threatened() {
      const front = this.side === 0 ? WM.ZONE_X[0] + WM.COLS * WM.CELL : WM.ZONE_X[1];
      let n = 0;
      for (const u of this.g.units) if (u.side !== this.side && Math.abs(u.x - front) < 260) n++;
      return n >= 6;
    }

    pickGoal() {
      const g = this.g;
      const army = this.mine().filter((b) => WM.BUILDINGS[b.type].unit);
      if (this.openingStep < OPENING.length) return { kind: 'build', type: OPENING[this.openingStep++] };
      if (this.threatened() && this.count('tower') < 4 && Math.random() < 0.6) return { kind: 'build', type: 'tower', front: true };
      if (this.count('market') < Math.min(3, 1 + Math.floor(g.wave / 5)) && Math.random() < 0.5) return { kind: 'build', type: 'market' };
      const roll = Math.random();
      if (g.wave >= 5 && roll < 0.15) {
        const s = g.sides[this.side].upgrades;
        const key = s.weapons <= s.armor ? 'weapons' : 'armor';
        if (g.upgradeCostGlobal(this.side, key) != null) return { kind: 'research', key };
      }
      const upgradable = this.mine().filter((b) => b.state === 'active' && g.upgradeCost(b) != null);
      const upChance = Math.min(0.55, army.length * 0.06);
      if (upgradable.length && roll < 0.15 + upChance) {
        upgradable.sort((a, b) => a.level - b.level || WM.BUILDINGS[b.type].cost - WM.BUILDINGS[a.type].cost);
        return { kind: 'upgrade', b: upgradable[0] };
      }
      // weighted pick of an army building
      // counter enemy riders with spearmen
      const riders = g.buildings.filter((b) => b.side !== this.side && (b.type === 'stable' || b.type === 'aerie')).length;
      const weights = Object.assign({}, ARMY, { pikeyard: ARMY.pikeyard + riders * 1.5 });
      const opts = Object.entries(weights).filter(([t]) => !(t === 'workshop' && g.wave < 4) && !(t === 'aerie' && g.wave < 6) && !(t === 'temple' && army.length < 3));
      const total = opts.reduce((s, [, w]) => s + w, 0);
      let r = Math.random() * total;
      for (const [t, w] of opts) { r -= w; if (r <= 0) return { kind: 'build', type: t }; }
      return { kind: 'build', type: 'barracks' };
    }

    goalCost(goal) {
      const g = this.g;
      if (goal.kind === 'build') return WM.BUILDINGS[goal.type].cost;
      if (goal.kind === 'upgrade') return g.upgradeCost(goal.b);
      if (goal.kind === 'research') return g.upgradeCostGlobal(this.side, goal.key);
      return null;
    }

    update(dt) {
      const g = this.g;
      if (g.over) return;
      this.timer -= dt;
      if (this.timer > 0) return;
      this.timer = this.think * (0.7 + Math.random() * 0.6);
      // emergency: keep under heavy attack → tower now if affordable
      if (this.threatened() && this.count('tower') < 2 && g.sides[this.side].gold >= WM.BUILDINGS.tower.cost) {
        const c = this.freeCell(true);
        if (c) { g.orderBuild(this.side, 'tower', c.col, c.row); return; }
      }
      if (!this.goal) this.goal = this.pickGoal();
      const cost = this.goalCost(this.goal);
      if (cost == null || (this.goal.b && !g.buildings.includes(this.goal.b))) { this.goal = null; return; }
      if (g.sides[this.side].gold < cost) return; // save up
      const goal = this.goal;
      this.goal = null;
      if (goal.kind === 'build') {
        const c = this.freeCell(goal.type !== 'market');
        if (!c) {
          const up = this.mine().find((b) => b.state === 'active' && g.upgradeCost(b) != null);
          if (up) this.goal = { kind: 'upgrade', b: up };
          return;
        }
        g.orderBuild(this.side, goal.type, c.col, c.row);
      } else if (goal.kind === 'upgrade') g.upgradeBuilding(this.side, goal.b);
      else if (goal.kind === 'research') g.research(this.side, goal.key);
    }
  }

  WM.AI = AI;
})();
