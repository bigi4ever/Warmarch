// Warmarch — input, HUD, game loop.
(function () {
  const $ = (id) => document.getElementById(id);
  const cv = $('cv');
  const ctx = cv.getContext('2d');
  const view = { scale: 1, ox: 0, oy: 0 };
  const ui = { placing: null, hover: null, selected: null };
  let game = null, ai = null, difficulty = 'normal';
  let paused = false, speed = 1, running = false;
  const SPEEDS = [1, 2, 3];

  // ---- sizing -----------------------------------------------------------
  function resize() {
    const r = $('stage').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    view.scale = Math.min(cv.width / WM.W, cv.height / WM.H);
    view.ox = (cv.width - WM.W * view.scale) / 2;
    view.oy = (cv.height - WM.H * view.scale) / 2;
    view.dpr = dpr;
  }
  new ResizeObserver(resize).observe($('stage'));

  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) * view.dpr, py = (e.clientY - r.top) * view.dpr;
    return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
  }

  // ---- toast ------------------------------------------------------------
  let toastT = 0;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600);
  }

  // ---- build cards --------------------------------------------------------
  function buildCards() {
    $('cards').innerHTML = WM.BUILD_ORDER.map((k, i) => {
      const d = WM.BUILDINGS[k];
      return `<button class="bcard" data-k="${k}" title="${d.name}: ${d.desc}"><span class="hk">${i + 1}</span><canvas width="68" height="68"></canvas><span class="nm">${d.name}</span><span class="cs">${d.cost}</span></button>`;
    }).join('');
    for (const btn of $('cards').querySelectorAll('.bcard')) {
      const c = btn.querySelector('canvas').getContext('2d');
      c.translate(34, 34);
      c.fillStyle = WM.SIDE_COLORS[0].main; c.beginPath(); c.arc(0, 0, 30, 0, Math.PI * 2); c.fill();
      WM.drawIcon(c, btn.dataset.k, 15, '#fff');
      btn.addEventListener('click', () => choose(btn.dataset.k));
    }
  }

  function choose(k) {
    if (!game || game.over) return;
    ui.placing = ui.placing === k ? null : k;
    ui.selected = null;
    if (ui.placing) toast('Click a tile in your courtyard to place the ' + WM.BUILDINGS[k].name);
    refreshPanel(true);
  }

  // ---- panels -------------------------------------------------------------
  let panelKey = '';
  function refreshPanel(force) {
    const g = game, s = g.sides[0], b = ui.selected;
    let html;
    if (b && !g.buildings.includes(b)) ui.selected = null;
    const sel = ui.selected;
    if (sel && sel.type === 'keep') {
      html = `<h3>${sel.side === 0 ? 'Your keep' : 'Enemy keep'}</h3><div class="kv"><span>Health</span>${Math.ceil(sel.hp)} / ${sel.maxHp}</div><p>Shoots arrows at attackers. If every building falls, the battle is lost.</p>`;
    } else if (sel) {
      const def = WM.BUILDINGS[sel.type];
      const mine = sel.side === 0;
      const lines = [`<div class="kv"><span>Health</span>${Math.ceil(sel.hp)} / ${sel.maxHp}</div>`];
      if (def.unit) {
        const u = WM.UNITS[def.unit], m = WM.TIER_MULT[sel.level - 1];
        lines.push(`<div class="kv"><span>Sends</span>${def.count} × ${u.names[sel.level - 1]}</div>`);
        lines.push(`<div class="kv"><span>Unit hp / dmg</span>${Math.round(u.hp * m)} / ${Math.round(u.dmg * m)}</div>`);
      } else if (def.income) lines.push(`<div class="kv"><span>Income</span>+${def.income[sel.level - 1]} per wave</div>`);
      else if (def.defense) lines.push(`<div class="kv"><span>Damage</span>${Math.round(def.defense.dmg * WM.TIER_MULT[sel.level - 1])}</div>`);
      const status = sel.state === 'planned' ? 'Waiting for builder' : sel.state === 'constructing' ? 'Under construction' : 'Level ' + sel.level;
      let row = '';
      if (mine) {
        const uc = g.upgradeCost(sel);
        const refund = sel.state === 'planned' ? sel.invested : Math.floor(sel.invested * WM.SELL_RATE);
        row = `<div class="row">${uc != null ? `<button class="btn" data-act="up" ${s.gold < uc ? 'disabled' : ''}>Upgrade · ${uc}</button>` : sel.state === 'active' ? '<button class="btn" disabled>Max level</button>' : ''}<button class="btn" data-act="sell">${sel.state === 'planned' ? 'Cancel' : 'Sell'} · +${refund}</button></div>`;
      }
      html = `<h3>${def.name}</h3><p>${mine ? '' : 'Enemy · '}${status}</p>${lines.join('')}${row}`;
    } else if (ui.placing) {
      const def = WM.BUILDINGS[ui.placing];
      let extra = '';
      if (def.unit) { const u = WM.UNITS[def.unit]; extra = `<div class="kv"><span>Unit hp / dmg / range</span>${u.hp} / ${u.dmg} / ${u.range}</div>`; }
      html = `<h3>${def.name} · ${def.cost}</h3><p>${def.desc}</p>${extra}<p>Right-click or Esc to cancel.</p>`;
    } else {
      html = `<h3>Orders</h3><p>Choose a building, then click a tile in your courtyard. Click a building to upgrade or sell it. Click empty courtyard to move your builder.</p>`;
    }
    // only rebuild when content changes
    if (force || html !== panelKey) { $('panel').innerHTML = html; panelKey = html; }
  }

  let researchKey = '';
  function refreshResearch() {
    const s = game.sides[0];
    const rows = Object.entries(WM.UPGRADES).map(([k, u]) => {
      const c = game.upgradeCostGlobal(0, k);
      const lvl = s.upgrades[k];
      return `<button class="btn" data-r="${k}" title="${u.desc}" ${c == null || s.gold < c ? 'disabled' : ''}>${u.name} ${lvl}/3${c != null ? ' · ' + c : ''}</button>`;
    }).join('');
    const html = `<h3>Blacksmith</h3><div class="row">${rows}</div>`;
    if (html !== researchKey) { $('research').innerHTML = html; researchKey = html; }
  }

  // pointerdown (not click): the panel re-renders as health changes, which would swallow a click
  $('panel').addEventListener('pointerdown', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled || !ui.selected) return;
    if (a.dataset.act === 'up') doUpgrade();
    else doSell();
  });
  $('research').addEventListener('pointerdown', (e) => {
    const r = e.target.closest('[data-r]');
    if (!r || r.disabled) return;
    if (r && game.research(0, r.dataset.r)) toast(WM.UPGRADES[r.dataset.r].name + ' upgraded');
  });

  function doUpgrade() {
    const b = ui.selected;
    if (b && b.side === 0 && game.upgradeBuilding(0, b)) { toast(WM.BUILDINGS[b.type].name + ' is now level ' + b.level); refreshPanel(true); }
  }
  function doSell() {
    const b = ui.selected;
    if (!b || b.side !== 0) return;
    const r = game.sellBuilding(0, b);
    if (r !== false) { toast('+' + r + ' gold'); ui.selected = null; refreshPanel(true); }
  }

  // ---- canvas input -------------------------------------------------------
  function pick(p) {
    let best = null;
    for (const b of game.buildings) {
      const h = b.size / 2 + 4;
      if (Math.abs(p.x - b.x) < h && Math.abs(p.y - b.y) < h) best = b;
    }
    return best;
  }

  cv.addEventListener('pointermove', (e) => { if (game) ui.hover = toWorld(e); });
  cv.addEventListener('pointerleave', () => { ui.hover = null; });
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.placing = null; refreshPanel(true); });
  cv.addEventListener('pointerdown', (e) => {
    if (!game || game.over || paused) return;
    if (e.button === 2) return;
    const p = toWorld(e);
    ui.hover = p;
    if (ui.placing) {
      const cell = WM.cellAt(0, p.x, p.y);
      if (!cell) { toast('Build inside your blue courtyard'); return; }
      if (game.buildingAtCell(0, cell.col, cell.row)) { toast('That tile is taken'); return; }
      if (game.sides[0].gold < WM.BUILDINGS[ui.placing].cost) { toast('Not enough gold'); return; }
      game.orderBuild(0, ui.placing, cell.col, cell.row);
      if (!e.shiftKey) ui.placing = null;
      refreshPanel(true);
      return;
    }
    const b = pick(p);
    if (b) { ui.selected = b; refreshPanel(true); return; }
    ui.selected = null;
    if (WM.cellAt(0, p.x, p.y)) game.moveBuilder(0, p.x, p.y);
    refreshPanel(true);
  });

  window.addEventListener('keydown', (e) => {
    if (!game || !running) return;
    if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); return; }
    if (paused || game.over) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= WM.BUILD_ORDER.length) choose(WM.BUILD_ORDER[n - 1]);
    else if (e.key === 'Escape') { ui.placing = null; ui.selected = null; refreshPanel(true); }
    else if (e.key === 'u' || e.key === 'U') doUpgrade();
    else if (e.key === 'x' || e.key === 'X' || e.key === 'Delete') doSell();
  });

  // ---- controls -----------------------------------------------------------
  function setPaused(v) { paused = v; $('pauseScreen').classList.toggle('hidden', !v); $('pauseBtn').textContent = v ? 'Resume' : 'Pause'; }
  $('pauseBtn').addEventListener('click', () => running && !game.over && setPaused(!paused));
  $('resumeBtn').addEventListener('click', () => setPaused(false));
  $('speedBtn').addEventListener('click', () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('speedBtn').textContent = speed + '×'; });
  $('diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    difficulty = b.dataset.d;
    for (const x of $('diff').children) x.classList.toggle('on', x === b);
  });
  $('startBtn').addEventListener('click', start);
  $('againBtn').addEventListener('click', () => { $('endScreen').classList.add('hidden'); $('startScreen').classList.remove('hidden'); });

  function start() {
    game = new WM.Game({ difficulty });
    ai = new WM.AI(game, 1);
    ui.placing = null; ui.selected = null;
    WM.game = game; WM.ai = ai;
    running = true;
    setPaused(false);
    $('startScreen').classList.add('hidden');
    $('endScreen').classList.add('hidden');
    refreshPanel(true);
    toast('Choose a Barracks (1) and place it in your courtyard');
  }

  // ---- HUD ----------------------------------------------------------------
  function hud() {
    const g = game, s = g.sides[0];
    $('gold').textContent = Math.floor(s.gold);
    $('income').textContent = '+' + g.income(0);
    $('waveLbl').textContent = g.wave ? 'Wave ' + (g.wave + 1) + ' in' : 'First wave in';
    $('waveTime').textContent = Math.ceil(g.waveTimer) + 's';
    const max = g.wave ? WM.WAVE_TIME : 8;
    $('waveBar').style.width = (100 * (1 - g.waveTimer / max)) + '%';
    for (const i of [0, 1]) {
      const k = g.keep(i);
      $('hp' + i).style.width = (k ? (100 * k.hp) / k.maxHp : 0) + '%';
    }
    for (const btn of $('cards').children) {
      btn.disabled = s.gold < WM.BUILDINGS[btn.dataset.k].cost && ui.placing !== btn.dataset.k;
      btn.classList.toggle('on', ui.placing === btn.dataset.k);
    }
    refreshPanel(false);
    refreshResearch();
  }

  function finish() {
    const g = game, s = g.sides[0], won = g.over.winner === 0;
    running = false;
    $('endTitle').textContent = won ? 'Victory' : 'Defeat';
    const m = Math.floor(g.time / 60), sec = String(Math.floor(g.time % 60)).padStart(2, '0');
    $('endSub').textContent = won ? `The ${WM.SIDE_COLORS[1].name} host is broken after ${m}:${sec}.` : `Your last stronghold fell after ${m}:${sec}.`;
    const st = [[s.stats.kills, 'Enemies slain'], [s.stats.lost, 'Soldiers lost'], [s.stats.built, 'Buildings raised'], [s.stats.earned, 'Gold earned'], [g.wave, 'Waves']];
    $('endStats').innerHTML = st.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
    setTimeout(() => $('endScreen').classList.remove('hidden'), 900);
  }

  // ---- loop ---------------------------------------------------------------
  let last = performance.now(), acc = 0, hudT = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game) {
      if (running && !paused) {
        acc += dt * speed;
        while (acc >= STEP) {
          game.update(STEP);
          ai.update(STEP);
          acc -= STEP;
          if (game.over && running) finish();
        }
      } else if (!running) game.updateFx(dt);
      hudT -= dt;
      if (hudT <= 0) { hud(); hudT = 0.1; }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d140d'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (game) WM.render(ctx, game, view, ui);
    else WM.render(ctx, preview, view, ui);
    requestAnimationFrame(frame);
  }

  // A calm preview battlefield behind the start screen.
  const preview = new WM.Game({ difficulty: 'normal' });
  WM.preview = preview;

  buildCards();
  resize();
  requestAnimationFrame(frame);
})();
