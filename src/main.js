// Warmarch — input, camera, HUD, minimap, sound and the game loop.
(function () {
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const mm = $('minimap'), mctx = mm.getContext('2d');
  const view = { scale: 1, ox: 0, oy: 0, camX: 0, vw: 1600, dpr: 1 };
  const ui = { placing: null, hover: null, selected: null };
  let game = null, ai = null, difficulty = 'normal';
  let paused = false, speed = 1, running = false;
  const SPEEDS = [1, 2, 3];
  const keys = {};

  // ---- sizing & camera ----------------------------------------------------
  function resize() {
    const r = $('stage').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    view.dpr = dpr;
    view.scale = Math.min(cv.height / WM.H, cv.width / 640);
    view.oy = Math.max(0, (cv.height - WM.H * view.scale) / 2);
    view.vw = cv.width / view.scale;
    view.ox = view.vw > WM.W ? (cv.width - WM.W * view.scale) / 2 : 0;
    const mr = mm.getBoundingClientRect();
    mm.width = Math.round(mr.width * dpr); mm.height = Math.round(mr.height * dpr);
    clampCam();
  }
  function clampCam() { view.camX = Math.max(0, Math.min(WM.W - Math.min(view.vw, WM.W), view.camX)); }
  function centerOn(x) { view.camX = x - view.vw / 2; clampCam(); }
  new ResizeObserver(resize).observe($('stage'));

  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) * view.dpr, py = (e.clientY - r.top) * view.dpr;
    return { x: (px - view.ox) / view.scale + view.camX, y: (py - view.oy) / view.scale };
  }

  // sound with distance falloff from the camera
  function sfxVolume(x) {
    if (x == null) return 1;
    const c = view.camX + view.vw / 2, d = Math.abs(x - c) - view.vw / 2;
    return d <= 0 ? 1 : Math.max(0, 1 - d / 900);
  }

  // ---- toast ----------------------------------------------------------------
  let toastT = 0;
  function toast(msg, warn) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show'); t.classList.toggle('warn', !!warn);
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---- build cards ------------------------------------------------------------
  function buildCards() {
    $('cards').innerHTML = WM.BUILD_ORDER.map((k, i) => {
      const d = WM.BUILDINGS[k];
      return `<button class="bcard" data-k="${k}" title="${d.name}: ${d.desc}"><span class="hk">${WM.HOTKEYS[i]}</span><canvas width="120" height="120"></canvas><span class="nm">${d.name}</span><span class="cs">${d.cost}</span></button>`;
    }).join('');
    for (const btn of $('cards').querySelectorAll('.bcard')) {
      const c = btn.querySelector('canvas').getContext('2d');
      c.scale(1.45, 1.45);
      WM.drawBuildingSprite(c, btn.dataset.k, 0, 41, 54, 0.82);
      btn.addEventListener('click', () => { WM.Sound.play('click'); choose(btn.dataset.k); });
    }
  }

  function choose(k) {
    if (!game || game.over || game.phase === 'setup') return;
    ui.placing = ui.placing === k ? null : k;
    ui.selected = null;
    if (ui.placing) {
      if (view.camX > WM.ZONE_X[0] + 200) centerOn(WM.ZONE_X[0] + 300);
      toast('Click a tile in your courtyard to place the ' + WM.BUILDINGS[k].name);
    }
    refreshPanel(true);
  }

  // ---- panels -------------------------------------------------------------------
  let panelKey = '';
  function refreshPanel(force) {
    const g = game, s = g.sides[0];
    if (ui.selected && !g.buildings.includes(ui.selected)) ui.selected = null;
    const sel = ui.selected;
    let html;
    if (g.phase === 'setup') {
      html = g.keep(0)
        ? `<h3>Keep placed</h3><p>${g.keep(1) ? 'The enemy has placed its keep.' : 'Waiting for the enemy to place its keep…'}</p>`
        : `<h3>Place your keep</h3><p>Tap anywhere in your blue territory. At the front it guards the buildings behind it; at the back your buildings shield it.</p>`;
    } else if (sel && sel.type === 'keep') {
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
      html = `<h3>Orders</h3><p>Choose a building, then tap a tile around your keep. Tap a building to upgrade or sell it. Drag the map, or use A / D, to look down the road.</p>`;
    }
    if (force || html !== panelKey) { $('panel').innerHTML = html; panelKey = html; }
  }

  let researchKey = '';
  function refreshResearch() {
    const s = game.sides[0];
    const rows = Object.entries(WM.UPGRADES).map(([k, u]) => {
      const c = game.upgradeCostGlobal(0, k);
      return `<button class="btn" data-r="${k}" title="${u.desc}" ${c == null || s.gold < c ? 'disabled' : ''}>${u.name} ${s.upgrades[k]}/3${c != null ? ' · ' + c : ''}</button>`;
    }).join('');
    const html = `<h3>Blacksmith</h3><div class="row">${rows}</div>`;
    if (html !== researchKey) { $('research').innerHTML = html; researchKey = html; }
  }

  // pointerdown (not click): the panel re-renders as health changes, which would swallow a click
  $('panel').addEventListener('pointerdown', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled || !ui.selected) return;
    if (a.dataset.act === 'up') doUpgrade(); else doSell();
  });
  $('research').addEventListener('pointerdown', (e) => {
    const r = e.target.closest('[data-r]');
    if (!r || r.disabled) return;
    if (game.research(0, r.dataset.r)) { WM.Sound.play('build'); toast(WM.UPGRADES[r.dataset.r].name + ' upgraded'); }
  });
  function doUpgrade() {
    const b = ui.selected;
    if (b && b.side === 0 && game.upgradeBuilding(0, b)) { WM.Sound.play('build'); toast(WM.BUILDINGS[b.type].name + ' is now level ' + b.level); refreshPanel(true); }
  }
  function doSell() {
    const b = ui.selected;
    if (!b || b.side !== 0) return;
    const r = game.sellBuilding(0, b);
    if (r !== false) { WM.Sound.play('coin'); toast('+' + r + ' gold'); ui.selected = null; refreshPanel(true); }
  }

  // ---- canvas input: tap to act, drag to pan --------------------------------------
  function pick(p) {
    let best = null;
    for (const b of game.buildings) {
      if (b.side === 1 && !b.seen) continue;
      const h = b.size / 2 + 4;
      if (Math.abs(p.x - b.x) < h && Math.abs(p.y - b.y) < h + (b.type === 'keep' ? 20 : 10)) best = b;
    }
    return best;
  }

  function tapAt(p, shift) {
    if (game.phase === 'setup') {
      if (game.keep(0)) return;
      const c = WM.keepCell(p);
      if (!c) { WM.Sound.play('error'); toast('Place your keep inside your blue territory', true); return; }
      game.placeKeep(0, c.col, c.row);
      ui.placing = null;
      toast(game.keep(1) ? 'Both keeps are placed' : 'Keep placed. Waiting for the enemy…');
      refreshPanel(true);
      return;
    }
    if (game.phase !== 'battle' && ui.placing) return;
    if (ui.placing) {
      const cell = WM.cellAt(0, p.x, p.y);
      if (!cell) { WM.Sound.play('error'); toast('Build inside your blue courtyard', true); return; }
      if (game.buildingAtCell(0, cell.col, cell.row)) { WM.Sound.play('error'); toast('That tile is taken', true); return; }
      if (game.sides[0].gold < WM.BUILDINGS[ui.placing].cost) { WM.Sound.play('error'); toast('Not enough gold', true); return; }
      game.orderBuild(0, ui.placing, cell.col, cell.row);
      WM.Sound.play('place');
      if (!shift) ui.placing = null;
      refreshPanel(true);
      return;
    }
    const b = pick(p);
    if (b) { ui.selected = b; WM.Sound.play('click'); refreshPanel(true); return; }
    ui.selected = null;
    if (WM.cellAt(0, p.x, p.y)) game.moveBuilder(0, p.x, p.y);
    refreshPanel(true);
  }

  const drag = { id: null, sx: 0, cam: 0, moved: false };
  cv.addEventListener('pointerdown', (e) => {
    if (!game || paused) return;
    if (e.button === 2) return;
    drag.id = e.pointerId; drag.sx = e.clientX; drag.cam = view.camX; drag.moved = false;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!game) return;
    ui.hover = toWorld(e);
    if (drag.id === e.pointerId) {
      const dx = e.clientX - drag.sx;
      if (Math.abs(dx) > 8) drag.moved = true;
      if (drag.moved) { view.camX = drag.cam - (dx * view.dpr) / view.scale; clampCam(); cv.classList.add('grabbing'); }
    }
  });
  cv.addEventListener('pointerup', (e) => {
    if (drag.id !== e.pointerId) return;
    drag.id = null; cv.classList.remove('grabbing');
    if (!drag.moved && game && !game.over && !paused) tapAt(toWorld(e), e.shiftKey);
  });
  cv.addEventListener('pointercancel', () => { drag.id = null; cv.classList.remove('grabbing'); });
  cv.addEventListener('pointerleave', () => { if (drag.id == null) ui.hover = null; });
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.placing = null; if (game) refreshPanel(true); });
  cv.addEventListener('wheel', (e) => {
    if (!game) return;
    e.preventDefault();
    view.camX += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 1.5;
    clampCam();
  }, { passive: false });

  // minimap: click or drag to jump
  let mmDrag = false;
  const mmJump = (e) => { const r = mm.getBoundingClientRect(); centerOn(((e.clientX - r.left) / r.width) * WM.W); };
  mm.addEventListener('pointerdown', (e) => { if (!game) return; mmDrag = true; mm.setPointerCapture(e.pointerId); mmJump(e); });
  mm.addEventListener('pointermove', (e) => { if (mmDrag) mmJump(e); });
  mm.addEventListener('pointerup', () => { mmDrag = false; });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!game || !running) return;
    if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); return; }
    if (paused || game.over) return;
    const i = WM.HOTKEYS.indexOf(e.key);
    if (i >= 0 && i < WM.BUILD_ORDER.length) choose(WM.BUILD_ORDER[i]);
    else if (e.key === 'Escape') { ui.placing = null; ui.selected = null; refreshPanel(true); }
    else if (e.key === 'u' || e.key === 'U') doUpgrade();
    else if (e.key === 'x' || e.key === 'X' || e.key === 'Delete') doSell();
    else if (e.key === 'h' || e.key === 'H') goBase();
    else if (e.key === 'f' || e.key === 'F') goFront();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  function goBase() { const k = game && game.keep(0); centerOn(k ? k.x + 150 : WM.ZONE_X[0] + 260); }
  function goFront() {
    if (!game) return;
    let fx = null;
    for (const u of game.units) if (u.side === 0 && (fx == null || u.x > fx)) fx = u.x;
    centerOn(fx == null ? WM.ZONE_X[0] + 260 : fx);
  }

  // ---- controls -------------------------------------------------------------------
  function setPaused(v) { paused = v; $('pauseScreen').classList.toggle('hidden', !v); $('pauseBtn').textContent = v ? 'Resume' : 'Pause'; }
  $('pauseBtn').addEventListener('click', () => running && !game.over && setPaused(!paused));
  $('resumeBtn').addEventListener('click', () => setPaused(false));
  $('speedBtn').addEventListener('click', () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('speedBtn').textContent = speed + '×'; });
  $('baseBtn').addEventListener('click', goBase);
  $('frontBtn').addEventListener('click', goFront);
  function syncMute() { $('muteBtn').textContent = WM.Sound.muted ? 'Sound off' : 'Sound on'; $('muteBtn').classList.toggle('on', !WM.Sound.muted); }
  $('muteBtn').addEventListener('click', () => { WM.Sound.init(); WM.Sound.setMuted(!WM.Sound.muted); syncMute(); });
  syncMute();
  $('diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    difficulty = b.dataset.d;
    for (const x of $('diff').children) x.classList.toggle('on', x === b);
  });
  $('startBtn').addEventListener('click', start);
  $('againBtn').addEventListener('click', () => { $('endScreen').classList.add('hidden'); $('startScreen').classList.remove('hidden'); });

  function start() {
    WM.Sound.init();
    game = new WM.Game({ difficulty });
    ai = new WM.AI(game, 1);
    ui.placing = null; ui.selected = null;
    WM.game = game; WM.ai = ai; WM.ui = ui; WM.view = view;
    running = true;
    setPaused(false);
    view.camX = 0; clampCam();
    ui.placing = 'keep';
    $('startScreen').classList.add('hidden');
    $('endScreen').classList.add('hidden');
    refreshPanel(true);
    toast('Place your keep anywhere in your territory');
  }

  // ---- HUD ----------------------------------------------------------------------------
  function hud() {
    const g = game, s = g.sides[0];
    $('gold').textContent = Math.floor(s.gold);
    $('income').textContent = '+' + g.income(0);
    if (g.phase === 'battle') {
      $('waveLbl').textContent = g.wave ? 'Wave ' + (g.wave + 1) + ' in' : 'First wave in';
      $('waveTime').textContent = Math.ceil(g.waveTimer) + 's';
      $('waveBar').style.width = (100 * (1 - g.waveTimer / (g.wave ? WM.WAVE_TIME : 8))) + '%';
    } else {
      $('waveLbl').textContent = g.phase === 'setup' ? 'Placing keeps' : 'Battle in';
      $('waveTime').textContent = g.phase === 'setup' ? (g.keep(0) ? 1 : 0) + (g.keep(1) ? 1 : 0) + '/2' : Math.ceil(g.countdown) + 's';
      $('waveBar').style.width = g.phase === 'setup' ? '0%' : (100 * (1 - g.countdown / WM.SETUP_COUNTDOWN)) + '%';
    }
    for (const i of [0, 1]) {
      const k = g.keep(i);
      $('hp' + i).style.width = (k ? (100 * k.hp) / k.maxHp : 0) + '%';
    }
    for (const btn of $('cards').children) {
      btn.disabled = g.phase === 'setup' || (s.gold < WM.BUILDINGS[btn.dataset.k].cost && ui.placing !== btn.dataset.k);
      btn.classList.toggle('on', ui.placing === btn.dataset.k);
    }
    refreshPanel(false);
    refreshResearch();
  }

  function drawMinimap() {
    const W = mm.width, H = mm.height, sx = W / WM.W, sy = H / WM.H;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.fillStyle = '#3f6a30'; mctx.fillRect(0, 0, W, H);
    mctx.fillStyle = '#a88a5c'; mctx.fillRect(WM.ROAD[0] * sx, WM.LANE_TOP * sy, (WM.ROAD[1] - WM.ROAD[0]) * sx, (WM.LANE_BOTTOM - WM.LANE_TOP) * sy);
    for (const s of [0, 1]) { mctx.fillStyle = '#8a8476'; mctx.fillRect(WM.ZONE_X[s] * sx, WM.ZONE_TOP * sy, WM.COLS * WM.CELL * sx, WM.ROWS * WM.CELL * sy); }
    const g = game;
    if (g) {
      for (const b of g.buildings) {
        if (b.side === 1 && !b.seen) continue;
        mctx.fillStyle = WM.SIDE_COLORS[b.side].main;
        const sz = b.type === 'keep' ? 6 : 3;
        mctx.fillRect(b.x * sx - sz * view.dpr / 2, b.y * sy - sz * view.dpr / 2, sz * view.dpr, sz * view.dpr);
      }
      for (const u of g.units) {
        if (u.side === 1 && !g.isVisible(u.x, u.y)) continue;
        mctx.fillStyle = u.side === 0 ? '#9cc2ff' : '#ff8a7a';
        mctx.fillRect(u.x * sx - view.dpr, u.y * sy - view.dpr, 2 * view.dpr, 2 * view.dpr);
      }
      // fog
      const f = g.fog, cw = W / f.cols, ch = H / f.rows;
      for (let r = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++) {
        const i = r * f.cols + c;
        if (f.visible[i]) continue;
        mctx.fillStyle = f.explored[i] ? 'rgba(14,16,24,0.45)' : 'rgba(14,16,24,0.88)';
        mctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
      }
    }
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5 * view.dpr;
    mctx.strokeRect(view.camX * sx, 1, Math.min(view.vw, WM.W) * sx, H - 2);
  }

  function handleEvents() {
    for (const ev of game.events) {
      if (ev.type === 'battle') toast('The battle begins! Build your army');
      if (ev.type === 'alert') {
        const visible = ev.x > view.camX && ev.x < view.camX + view.vw;
        if (!visible) { toast('Your base is under attack! Press H', true); WM.Sound.play('alarm'); }
      }
    }
    game.events.length = 0;
    for (const s of game.sounds) WM.Sound.play(s.name, sfxVolume(s.x));
    game.sounds.length = 0;
  }

  function finish() {
    const g = game, s = g.sides[0], won = g.over.winner === 0;
    running = false;
    WM.Sound.play(won ? 'victory' : 'defeat');
    $('endTitle').textContent = won ? 'Victory' : 'Defeat';
    const m = Math.floor(g.time / 60), sec = String(Math.floor(g.time % 60)).padStart(2, '0');
    $('endSub').textContent = won ? `The ${WM.SIDE_COLORS[1].name} host is broken after ${m}:${sec}.` : `Your last stronghold fell after ${m}:${sec}.`;
    const st = [[s.stats.kills, 'Enemies slain'], [s.stats.lost, 'Soldiers lost'], [s.stats.built, 'Buildings raised'], [s.stats.earned, 'Gold earned'], [g.wave, 'Waves']];
    $('endStats').innerHTML = st.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
    setTimeout(() => $('endScreen').classList.remove('hidden'), 1200);
  }

  // ---- loop -------------------------------------------------------------------------------
  let last = performance.now(), acc = 0, hudT = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const pan = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (pan && game) { view.camX += pan * WM.PAN_SPEED * dt; clampCam(); }
    if (game) {
      if (running && !paused) {
        acc += dt * speed;
        while (acc >= STEP) {
          game.update(STEP);
          ai.update(STEP);
          acc -= STEP;
          if (game.over && running) { finish(); const k = game.keep(0) || game.keep(1); if (k) centerOn(k.x); }
        }
        handleEvents();
      } else if (!running) game.updateFx(dt);
      hudT -= dt;
      if (hudT <= 0) { hud(); hudT = 0.1; }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d140d'; ctx.fillRect(0, 0, cv.width, cv.height);
    WM.render(ctx, game || preview, view, game ? ui : { noFog: true });
    drawMinimap();
    requestAnimationFrame(frame);
  }

  // a quiet battlefield behind the start screen
  const preview = new WM.Game({ difficulty: 'normal' });
  preview.placeKeep(0, 0, 5); preview.placeKeep(1, WM.COLS - 2, 5);
  WM.preview = preview;

  buildCards();
  resize();
  requestAnimationFrame(frame);
})();
