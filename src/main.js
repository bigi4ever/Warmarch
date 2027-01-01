// Warmarch — input, camera, HUD, minimap, sound and the game loop.
(function () {
  // Self-heal: a phone can mix files from two versions (a cached old page with new scripts).
  // If the page is missing parts this script needs, clear the cached files and reload once.
  const NEED = ['cv', 'minimap', 'startBtn', 'fac', 'diff', 'musicBtn', 'musicBtn2', 'menuBtn', 'exitBtn', 'byeScreen', 'byeBack'];
  if (NEED.some((id) => !document.getElementById(id))) {
    let tried = false;
    try { tried = sessionStorage.getItem('wm-heal') === '1'; sessionStorage.setItem('wm-heal', '1'); } catch (e) { /* ignore */ }
    if (!tried) {
      const clear = window.caches ? caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))) : Promise.resolve();
      clear.catch(() => {}).then(() => location.reload());
    }
    return;
  }
  try { sessionStorage.removeItem('wm-heal'); } catch (e) { /* ignore */ }
  // a missing element never stops the game: it gets a harmless stand-in
  const STUB = { addEventListener() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {}, children: [], querySelector: () => null, querySelectorAll: () => [] };
  const $ = (id) => document.getElementById(id) || STUB;
  const cv = $('cv'), ctx = cv.getContext('2d');
  const mm = $('minimap'), mctx = mm.getContext('2d');
  const view = { scale: 1, ox: 0, oy: 0, camX: 0, camY: 0, vw: 1600, vh: 900, dpr: 1 };
  WM.view = view;
  const ui = { placing: null, hover: null, selected: null, spell: null };
  let game = null, ai = null, difficulty = 'normal';
  // [net] online battle (set by online.js through WM.startGame), and the side this client plays
  let online = null;
  const me = () => (game ? game.me : 0);
  const BASE_COLORS = WM.SIDE_COLORS.slice();
  // you are always blue: playing the right side swaps the side colours
  function useColors(side) {
    const want = side === 1 ? [BASE_COLORS[1], BASE_COLORS[0]] : BASE_COLORS;
    document.body.classList.toggle('wm-right', side === 1); // panels move away from your territory
    if (WM.SIDE_COLORS[0] === want[0]) return;
    WM.SIDE_COLORS[0] = want[0]; WM.SIDE_COLORS[1] = want[1];
    if (WM.resetTerrain) WM.resetTerrain();
  }
  // every player action is a command: applied now offline, sent through the lockstep online
  // online a command takes effect ~0.2 s later; until then the same upgrade, research or sale
  // is not sent again (a double tap would otherwise upgrade twice)
  const pending = new Map();
  const pendKey = (cmd) => (cmd.t === 'up' || cmd.t === 'sell' || cmd.t === 'res' ? cmd.t + ':' + (cmd.id || cmd.k) : null);
  function act(cmd) {
    if (replay || restoring) return; // watching a replay, or a saved battle is still being replayed
    if (online) {
      const k = pendKey(cmd), now = performance.now();
      if (k) { if (now - (pending.get(k) || -1e9) < 1500) return; pending.set(k, now); }
      online.local(cmd); return;
    }
    if (rec) rec.cmds.push([rec.steps, cmd]);
    afterCommand(cmd, game.command(game.me, cmd));
  }
  // feedback once a command of yours has been applied (online: ~0.2 s later, on both screens)
  function afterCommand(cmd, r) {
    const pk = pendKey(cmd); if (pk) pending.delete(pk);
    if (!game) return;
    if (cmd.t === 'keep') { if (r) toast(game.scn && game.phase !== 'setup' ? WM.t('prepare') : game.keep(1 - me()) ? WM.t('tBoth') : WM.t('tKeepWait')); }
    else if (cmd.t === 'build') { if (!r) { WM.Sound.play('error'); toast(WM.t('tNoGold'), true); } }
    else if (cmd.t === 'res') { if (r) { WM.Sound.play('build'); toast(WM.t('tUpgraded', { name: WM.upName(cmd.k) })); } }
    else if (cmd.t === 'up') { const b = game.buildings.find((x) => x.id === cmd.id); if (r && b) { WM.Sound.play('build'); toast(WM.t('tLevel', { name: WM.bName(b.type), n: b.level })); } }
    else if (cmd.t === 'sell') { if (r !== false) { WM.Sound.play('coin'); toast(WM.t('tGold', { n: r })); if (ui.selected && ui.selected.id === cmd.id) ui.selected = null; } }
    else if (cmd.t === 'spell') { if (r) buzz(cmd.k === 'bolt' ? [20, 30, 60] : 30); else { WM.Sound.play('error'); toast(WM.t(cmd.k === 'heal' ? 'spNoHurt' : 'spNoFoe'), true); } }
    refreshPanel(true);
  }
  WM.afterCommand = afterCommand;
  WM.playerFaction = 'kingdom';
  try { const f = localStorage.getItem('wm-fac'); if (f && WM.FACTIONS[f]) WM.playerFaction = f; } catch (e) { /* storage unavailable */ }
  try { const d = localStorage.getItem('wm-diff'); if (d && WM.DIFFICULTY[d]) difficulty = d; } catch (e) { /* storage unavailable */ }
  let paused = false, speed = 1, running = false;
  const SPEEDS = [1, 2, 3];
  const keys = {};

  // ---- sizing & camera ----------------------------------------------------
  function resize() {
    const r = $('stage').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    view.dpr = dpr;
    // short screens (phones held sideways) zoom in and let the map scroll up and down too
    const visH = r.height < 420 ? 600 : WM.H;
    const firstFit = view.vh === 900 && visH < WM.H;
    view.base = Math.min(cv.height / visH, cv.width / 640);
    applyScale();
    if (firstFit) view.camY = (WM.H - view.vh) / 2;
    const mr = mm.getBoundingClientRect();
    mm.width = Math.round(mr.width * dpr); mm.height = Math.round(mr.height * dpr);
    clampCam();
  }
  // pinch (or ctrl + wheel) zoom: from the normal view up to a moderate close-up
  // phones may zoom in further: their screens are small, and soldiers are easier to see up close
  const MAX_ZOOM = matchMedia('(pointer: coarse)').matches ? 3 : 1.7, MIN_ZOOM_3D = 0.6;
  view.zoom = 1;
  function applyScale() {
    view.scale = view.base * view.zoom;
    view.vh = cv.height / view.scale;
    view.oy = view.vh >= WM.H ? (cv.height - WM.H * view.scale) / 2 : 0;
    view.vw = cv.width / view.scale;
    view.ox = view.vw > WM.W ? (cv.width - WM.W * view.scale) / 2 : 0;
  }
  // set the zoom keeping world point (wx, wy) under canvas pixel (px, py)
  function zoomTo(z, wx, wy, px, py) {
    if (is3d()) {
      // 3D: zoom towards (or away from) the ground under the pointer, and further out than in 2D
      const a = WM.R3.zoomAnchor(px, py, cv.width, cv.height);
      view.zoom = Math.max(MIN_ZOOM_3D, Math.min(MAX_ZOOM, z));
      applyScale();
      WM.R3.zoomKeep(view, a, px, py, cv.width, cv.height);
      return;
    }
    view.zoom = Math.max(1, Math.min(MAX_ZOOM, z));
    applyScale();
    view.camX = wx - (px - view.ox) / view.scale;
    view.camY = wy - (py - view.oy) / view.scale;
    clampCam();
  }
  function canvasPx(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * view.dpr, y: (e.clientY - r.top) * view.dpr };
  }
  // in 3D the camera roams freely over the country; the 3D view keeps it inside the world
  const SIDE_ROOM_3D = 1e5;
  function clampCam() {
    view.camX = Math.max(0, Math.min(WM.W - Math.min(view.vw, WM.W), view.camX));
    const room = is3d() ? SIDE_ROOM_3D : 0;
    view.camY = Math.max(-room, Math.min(Math.max(0, WM.H - view.vh) + room, view.camY));
  }
  function centerOn(x) { view.camX = x - view.vw / 2; clampCam(); }
  new ResizeObserver(resize).observe($('stage'));

  const is3d = () => !!(WM.R3 && WM.R3.active());
  // h: in 3D, the height in metres of the plane the pointer ray is cut at (0 = the ground)
  function toWorld(e, h) {
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) * view.dpr, py = (e.clientY - r.top) * view.dpr;
    if (is3d()) { const w = WM.R3.toWorld(px, py, cv.width, cv.height, h || 0); if (w) return w; }
    return { x: (px - view.ox) / view.scale + view.camX, y: (py - view.oy) / view.scale + view.camY };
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
  // the buildings in the menu: all of them, or only those a campaign mission allows
  const order = () => (game && !game.over ? WM.BUILD_ORDER.filter((k) => game.canUse(game.me, k)) : WM.BUILD_ORDER);
  function buildCards() {
    // one people for both the art and the names: your side in a running battle, else your pick
    const fac = game && !game.over ? game.sides[me()].faction : WM.playerFaction;
    $('cards').innerHTML = order().map((k, i) => {
      const d = WM.BUILDINGS[k];
      return `<button class="bcard" data-k="${k}" title="${WM.bName(k, fac)}: ${WM.bDesc(k, fac)}"><span class="hk">${WM.HOTKEYS[i]}</span><canvas width="120" height="120"></canvas><span class="nm">${WM.bName(k, fac)}</span><span class="cs">${d.cost}</span></button>`;
    }).join('');
    for (const btn of $('cards').querySelectorAll('.bcard')) {
      const c = btn.querySelector('canvas').getContext('2d');
      c.scale(1.45, 1.45);
      WM.drawBuildingSprite(c, btn.dataset.k, me(), 41, 54, 0.82, null, fac);
      btn.addEventListener('click', () => { if (lpFired) { lpFired = false; return; } WM.Sound.play('click'); choose(btn.dataset.k); });
      btn.addEventListener('pointerdown', (e) => armLongPress(e, () => showInfo({ key: btn.dataset.k, side: me() }, e)));
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancelLongPress);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  // ---- long press: a card about a soldier or a building -----------------------------------
  // what it is, its numbers, what it beats and what beats it
  let lpTimer = 0, lpFired = false;
  function armLongPress(e, fire) {
    cancelLongPress(); lpFired = false;
    if (e.button === 2) return;
    lpTimer = setTimeout(() => { lpTimer = 0; lpFired = true; fire(); }, 480);
  }
  function cancelLongPress() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = 0; } }
  const ROLE_KEY = {}; for (const [k, r] of Object.entries(WM.ROLES)) ROLE_KEY[r] = k;
  function infoHtml(sub) {
    const g = game, side = sub.side != null ? sub.side : me(), fac = g ? g.sides[side].faction : WM.playerFaction;
    const b = sub.b, key = b ? b.type : sub.key, def = key && WM.BUILDINGS[key];
    const ut = sub.u ? sub.u.type : def && def.unit ? WM.unitFor(fac, key) : null;
    const lvl = sub.u ? sub.u.level : b ? b.level || 1 : 1, m = WM.TIER_MULT[lvl - 1] || 1;
    const stat = (i, v) => `<span>${i} <b>${v}</b></span>`;
    let h = '';
    if (sub.spell) {
      const S = WM.SPELLS[sub.spell];
      return `<h4>${WM.t('sp_' + sub.spell)}</h4>${S.dmg ? `<div class="ic-stats">${stat('⚔️', S.dmg)}</div>` : ''}<div class="ic-note">${spDesc(sub.spell)}<br>${WM.t('spRecharge', { s: S.cd })}</div>`;
    }
    if (ut) {
      const u = WM.UNITS[ut], role = u.role;
      const hp = sub.u ? `${Math.ceil(sub.u.hp)}/${Math.round(sub.u.maxHp)}` : Math.round(u.hp * m);
      h += `<h4>${WM.uName(ut, lvl)}${lvl > 1 ? ' ' + '★'.repeat(lvl - 1) : ''}</h4>`;
      h += `<div class="ic-sub">${WM.fName(fac)} · ${WM.t('role_' + role)}${b ? ' · ' + WM.bName(key, fac) : ''}</div>`;
      h += `<div class="ic-stats">${stat('❤️', hp)}${stat('⚔️', Math.round(u.dmg * m))}${stat('🎯', u.range)}${stat('👟', u.speed)}${stat('🛡️', u.armor)}</div>`;
      const good = Object.entries(u.vs || {}).map(([r, x]) => `\u2068${WM.t('role_' + r)} ×${x}\u2069`);
      if (u.vsBuilding) good.push(`\u2068${WM.t('icBuildings')} ×${u.vsBuilding}\u2069`);
      const bad = Object.entries(WM.COUNTERS).filter(([, c]) => c[role]).map(([r, c]) => `\u2068${WM.t('role_' + r)} ×${c[role]}\u2069`);
      if (good.length) h += `<div class="ic-good">💪 ${WM.t('strongVs')}: ${good.join(', ')}</div>`;
      if (bad.length) h += `<div class="ic-bad">⚠️ ${WM.t('weakVs')}: ${bad.join(', ')}</div>`;
      if (u.flying) h += `<div class="ic-good">🪽 ${WM.t('onlyShots')}</div>`; else if (!u.air) h += `<div class="ic-bad">🪽 ${WM.t('noAir')}</div>`;
      if (ROLE_KEY[role]) h += `<div class="ic-note">${WM.bDesc(ROLE_KEY[role], fac)}</div>`;
    } else if (key === 'keep') {
      h += `<h4>${side === me() ? WM.t('yourKeep') : WM.t('enemyKeep')}</h4><div class="ic-stats">${stat('❤️', Math.ceil(b.hp) + '/' + b.maxHp)}</div><div class="ic-note">${WM.t('keepHelp')}</div>`;
    } else if (def) {
      h += `<h4>${WM.bName(key, fac)}${lvl > 1 ? ' ' + '★'.repeat(lvl - 1) : ''}</h4>`;
      const st = [];
      if (b) st.push(stat('❤️', Math.ceil(b.hp) + '/' + b.maxHp)); else st.push(stat('🪙', def.cost));
      if (def.defense) st.push(stat('⚔️', Math.round(def.defense.dmg * m)), stat('🎯', def.defense.range));
      if (def.income) st.push(stat('🪙', '+' + def.income[lvl - 1]));
      h += `<div class="ic-stats">${st.join('')}</div><div class="ic-note">${WM.bDesc(key, fac)}</div>`;
    }
    return h;
  }
  function showInfo(sub, e) {
    const h = infoHtml(sub); if (!h) return;
    const card = $('infoCard'), st = $('stage').getBoundingClientRect();
    card.innerHTML = h; card.classList.remove('hidden'); buzz(15);
    const w = card.offsetWidth, ht = card.offsetHeight;
    let x = e.clientX - st.left - w / 2, y = e.clientY - st.top - ht - 24;
    if (y < 6) y = Math.min(st.height - ht - 6, e.clientY - st.top + 24);
    x = Math.max(6, Math.min(st.width - w - 6, x)); y = Math.max(6, y);
    card.style.left = x + 'px'; card.style.top = y + 'px';
    clearTimeout(showInfo.t); showInfo.t = setTimeout(hideInfo, 7000);
  }
  function hideInfo() { $('infoCard').classList.add('hidden'); }
  // any next touch closes it
  window.addEventListener('pointerdown', () => { if (!lpTimer) hideInfo(); }, true);
  // the soldier or building under a long press on the map
  function infoAt(p) {
    const g = game, mine = me();
    let best = null, bd = 34;
    for (const u of g.units) {
      if (u.hp <= 0 || (u.side !== mine && !ui.noFog && !g.isVisible(u.x, u.y))) continue;
      const d = Math.min(Math.hypot(u.x - p.x, u.y - p.y), p.hi ? Math.hypot(u.x - p.hi.x, u.y - p.hi.y) : 1e9);
      if (d < bd) { bd = d; best = u; }
    }
    if (best) return { u: best, side: best.side };
    const b = pick(p) || (p.hi && pick(p.hi));
    return b ? { b, side: b.side } : null;
  }

  function choose(k) {
    if (!game || game.over || game.phase === 'setup' || !game.canUse(me(), k)) return;
    ui.placing = ui.placing === k ? null : k;
    ui.selected = null; ui.spell = null;
    if (ui.placing) {
      if (me() === 0) { if (view.camX > WM.ZONE_X[0] + 200) centerOn(WM.ZONE_X[0] + 300); }
      else { const zr = WM.ZONE_X[1] + WM.COLS * WM.CELL; if (view.camX + view.vw < zr - 200) centerOn(zr - 300); }
      toast(WM.t('tPlace', { name: WM.bName(k, game.sides[me()].faction) }));
    }
    refreshPanel(true);
  }

  // ---- spells ---------------------------------------------------------------------
  // three round buttons in the corner of the battlefield. Tap one, then tap the map; or drag it
  // straight onto the map and let go. The circle shows who it will reach.
  WM.SPELL_ICON = {
    bolt: '<svg viewBox="0 0 48 48"><path d="M28 3 10 27h11l-4 18 21-27H26z" fill="#ffe14a" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    heal: '<svg viewBox="0 0 48 48"><path d="M24 43C8 31 4 23 4 16 4 9 9 5 14.500 5 19 5 22.500 7.500 24 11 25.500 7.500 29 5 33.500 5 39 5 44 9 44 16c0 7-4 15-20 27z" fill="#4fe08a" stroke="#0e5a30" stroke-width="2.5" stroke-linejoin="round"/><path d="M20.500 14h7v6.500H34v7h-6.500V34h-7v-6.500H14v-7h6.500z" fill="#fff"/></svg>',
    freeze: '<svg viewBox="0 0 48 48"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1b5a8a" stroke-width="8"><path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19"/></g><g stroke="#d6f4ff" stroke-width="4"><path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M18.500 8.500 24 14l5.500-5.500M18.500 39.500 24 34l5.500 5.500M8 22l7.500-3L14 11M40 26l-7.500 3 1.500 8M40 22l-7.500-3L34 11M8 26l7.500 3-1.500 8"/></g></g></svg>',
  };
  const spBox = $('spells');
  const spDesc = (k) => WM.t('spd_' + k, { s: WM.SPELLS[k].time, h: Math.round(100 * WM.SPELLS[k].heal) });
  function buildSpells() {
    spBox.innerHTML = WM.SPELL_ORDER.map((k, i) => `<button class="spell sp-${k}" data-s="${k}" title="${WM.t('sp_' + k)}: ${spDesc(k)}">${WM.SPELL_ICON[k]}<i class="sp-cd"></i><b class="sp-n"></b><span class="hk">${WM.SPELL_KEYS[i].toUpperCase()}</span></button>`).join('');
    for (const btn of spBox.children) {
      const k = btn.dataset.s;
      let from = null; // the finger that is holding this button
      btn.addEventListener('pointerdown', (e) => {
        if (!game || paused || game.over || e.button === 2) return;
        from = { id: e.pointerId, was: ui.spell === k, out: false, at: e.timeStamp };
        btn.setPointerCapture(e.pointerId);
        armLongPress(e, () => showInfo({ spell: k }, e));
        if (game.spells[k] > 0) return;
        armSpell(k);
      });
      btn.addEventListener('pointermove', (e) => {
        if (!from || from.id !== e.pointerId || ui.spell !== k) return;
        const r = btn.getBoundingClientRect(), m = 14;
        from.out = e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m;
        if (from.out) { cancelLongPress(); if (lpFired) { lpFired = false; hideInfo(); } ui.hover = toWorld(e); } else ui.hover = null;
      });
      btn.addEventListener('pointerup', (e) => {
        if (!from || from.id !== e.pointerId) return;
        const f = from; from = null; cancelLongPress();
        // on a slow phone the long-press timer can beat a quick tap to it: go by the finger's own times
        if (lpFired) { lpFired = false; if (e.timeStamp - f.at > 450) { armSpell(null); return; } hideInfo(); }
        if (f.out) { if (ui.spell === k && document.elementFromPoint(e.clientX, e.clientY) === cv) castAt(toWorld(e)); else armSpell(null); return; }
        if (game && game.spells && game.spells[k] > 0) { WM.Sound.play('error'); toast(WM.t('spWait', { name: WM.t('sp_' + k), s: Math.ceil(game.spells[k]) }), true); return; }
        if (f.was) armSpell(null); else toast(WM.t('spAim', { name: WM.t('sp_' + k) })); // a second tap puts it away
      });
      btn.addEventListener('pointercancel', () => { from = null; cancelLongPress(); armSpell(null); });
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }
  function armSpell(k) {
    if (ui.spell === k) return;
    ui.spell = k; ui.hover = null;
    if (k) { ui.placing = null; ui.selected = null; WM.Sound.play('click'); if (game) refreshPanel(true); }
    syncSpells();
  }
  function castAt(p) {
    const k = ui.spell;
    if (!k || !game || !game.spells) return;
    if (!game.isVisible(p.x, p.y)) { WM.Sound.play('error'); toast(WM.t('spFog'), true); return; }
    act({ t: 'spell', k, x: Math.round(p.x), y: Math.round(p.y) });
    if (game.spells[k] > 0) armSpell(null); // it stays in hand when it found nobody
  }
  function spellKey(k) { if (!game || !game.spells || game.phase !== 'battle') return; if (game.spells[k] > 0) toast(WM.t('spWait', { name: WM.t('sp_' + k), s: Math.ceil(game.spells[k]) }), true); else armSpell(ui.spell === k ? null : k); }
  function syncSpells() {
    const g = game, on = !!(g && g.spells && g.phase === 'battle' && !g.over && !replay && running);
    spBox.classList.toggle('hidden', !on);
    if (!on) { ui.spell = null; return; }
    for (const btn of spBox.children) {
      const k = btn.dataset.s, left = g.spells[k], n = left > 0 ? String(Math.ceil(left)) : '';
      btn.classList.toggle('ready', !left); btn.classList.toggle('on', ui.spell === k);
      btn.style.setProperty('--cd', (100 * left / WM.SPELLS[k].cd).toFixed(1) + '%');
      const b = btn.querySelector('.sp-n'); if (b.textContent !== n) b.textContent = n;
    }
  }

  // ---- panels -------------------------------------------------------------------
  let panelKey = '';
  function refreshPanel(force) {
    const g = game, s = g.sides[me()];
    if (ui.placing === 'keep' && g.phase !== 'setup') ui.placing = null;
    if (ui.selected && !g.buildings.includes(ui.selected)) ui.selected = null;
    const sel = ui.selected;
    let html;
    if (g.phase === 'setup') {
      html = g.keep(me())
        ? `<h3>${WM.t('keepPlaced')}</h3><p>${g.keep(1 - me()) ? WM.t('enemyPlaced') : WM.t('enemyWaiting')}</p>`
        : `<h3>${WM.t('placeKeep')}</h3><p>${WM.t('placeKeepHelp')}</p>`;
    } else if (sel && sel.type === 'keep') {
      html = `<h3>${sel.side === me() ? WM.t('yourKeep') : WM.t('enemyKeep')}</h3><div class="kv"><span>${WM.t('health')}</span>${Math.ceil(sel.hp)} / ${sel.maxHp}</div><p>${WM.t('keepHelp')}</p>`;
    } else if (sel) {
      const def = WM.BUILDINGS[sel.type];
      const mine = sel.side === me(), fac = g.sides[sel.side].faction;
      const lines = [`<div class="kv"><span>${WM.t('health')}</span>${Math.ceil(sel.hp)} / ${sel.maxHp}</div>`];
      if (def.unit) {
        const ut = WM.unitFor(fac, sel.type), u = WM.UNITS[ut], m = WM.TIER_MULT[sel.level - 1];
        lines.push(`<div class="kv"><span>${WM.t('sends')}</span>${WM.countFor(fac, sel.type)} × ${WM.uName(ut, sel.level)}</div>`);
        lines.push(`<div class="kv"><span>${WM.t('unitHpDmg')}</span>${Math.round(u.hp * m)} / ${Math.round(u.dmg * m)}</div>`);
        const cv = WM.counterText(sel.type);
        if (cv) lines.push(`<div class="kv"><span>${WM.t('strongVs')}</span>${cv}</div>`);
      } else if (def.income) lines.push(`<div class="kv"><span>${WM.t('income')}</span>${WM.t('perCycle', { n: def.income[sel.level - 1], s: def.every })}</div>`);
      if (def.every) lines.push(`<div class="kv"><span>${WM.t('nextIn')}</span>${sel.state === 'active' ? WM.t('secOf', { n: Math.ceil(sel.prod), s: def.every }) : WM.t('secOf', { n: '–', s: def.every })}</div>`);
      else if (def.defense) lines.push(`<div class="kv"><span>${WM.t('damage')}</span>${Math.round(def.defense.dmg * WM.TIER_MULT[sel.level - 1])}</div>`);
      const status = sel.state === 'planned' ? WM.t('waitBuilder') : sel.state === 'constructing' ? WM.t('building') : WM.t('level', { n: sel.level });
      html = `<h3>${WM.bName(sel.type, fac)}</h3><p class="st">${mine ? '' : WM.t('enemyDot')}${status}</p>${lines.join('')}`;
    } else if (ui.placing && WM.BUILDINGS[ui.placing]) {
      const def = WM.BUILDINGS[ui.placing];
      let extra = '';
      if (def.unit) { const u = WM.UNITS[WM.unitFor(s.faction, ui.placing)]; extra = `<div class="kv"><span>${WM.t('unitHpDmgRange')}</span>${u.hp} / ${u.dmg} / ${u.range}</div>`; }
      const cv = WM.counterText(ui.placing);
      if (cv) extra += `<div class="kv"><span>${WM.t('strongVs')}</span>${cv}</div>`;
      if (def.every) extra += `<div class="kv"><span>${WM.t('timer')}</span>${WM.t('everySec', { s: def.every })}</div>`;
      html = `<h3>${WM.bName(ui.placing, s.faction)} · ${def.cost}</h3><p>${WM.bDesc(ui.placing, s.faction)}</p>${extra}<p>${WM.t('cancelHint')}</p>`;
    } else {
      html = `<h3>${WM.t('orders')}</h3><p>${WM.t('ordersHelp')}</p>`;
    }
    if (force || html !== panelKey) { $('panel').innerHTML = html; panelKey = html; }
    $('panel').classList.toggle('idle', !sel && !ui.placing && g.phase !== 'setup');
  }

  function doUpgrade() {
    const b = ui.selected;
    if (b && b.side === me() && game.upgradeCost(b) != null) act({ t: 'up', id: b.id });
  }
  function doSell() {
    const b = ui.selected;
    if (!b || b.side !== me() || b.type === 'keep') return;
    act({ t: 'sell', id: b.id });
  }

  // ---- action buttons floating above the selected building ---------------------------
  // upgrade (green arrow) and sell (coin) over your buildings; weapons and armour over your keep
  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="M12 3 3 12.5h5.5V21h7v-8.5H21z"/></svg>',
    coin: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="8" ry="4.2" class="c2"/><ellipse cx="12" cy="11.5" rx="8" ry="4.2" class="c2"/><ellipse cx="12" cy="10.5" rx="8" ry="4.2" class="c1"/><text x="12" y="13.6" text-anchor="middle">$</text></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M5 7.5 7.5 5 12 9.5 16.5 5 19 7.5 14.5 12 19 16.5 16.5 19 12 14.5 7.5 19 5 16.5 9.5 12z"/></svg>',
    weapons: '<svg viewBox="0 0 24 24"><path d="M19.5 3 21 4.5l-9.6 9.6 1.4 1.4-1.4 1.4-1.6-1.6-3 3 .9.9-1.4 1.4-3.3-3.3 1.4-1.4.9.9 3-3-1.6-1.6 1.4-1.4 1.4 1.4z"/></svg>',
    armor: '<svg viewBox="0 0 24 24"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/></svg>',
  };
  const bub = $('bubbles');
  let bubKey = '', bubFor = null;
  function bubbleHtml(b) {
    const g = game, s = g.sides[me()];
    const btn = (act, icon, label, on, cls) => `<button class="bub ${cls || ''}" data-b="${act}" ${on ? '' : 'disabled'}><i>${ICON[icon]}</i><span>${label}</span></button>`;
    if (b.type === 'keep') {
      return Object.keys(WM.UPGRADES).map((k) => {
        const c = g.upgradeCostGlobal(me(), k), lv = s.upgrades[k];
        return btn('r:' + k, k, c == null ? `${WM.upName(k)} ✓` : `${WM.upName(k)} ${lv + 1}/3 · ${c}`, c != null && s.gold >= c, 'smith');
      }).join('');
    }
    let h = '';
    const uc = g.upgradeCost(b);
    if (uc != null) h += btn('up', 'up', String(uc), s.gold >= uc, 'upg');
    else if (b.state === 'active') h += btn('up', 'up', WM.t('maxShort'), false, 'upg max');
    const refund = b.state === 'planned' ? b.invested : Math.floor(b.invested * WM.SELL_RATE);
    h += b.state === 'planned' ? btn('sell', 'x', '+' + refund, true, 'sell') : btn('sell', 'coin', '+' + refund, true, 'sell');
    return h;
  }
  function updateBubbles(drawn3d) {
    const g = game, b = ui.selected;
    const show = g && running && !paused && !replay && !g.over && g.phase !== 'setup' && b && b.side === me() && g.buildings.includes(b);
    if (!show) { if (bubKey) { bub.innerHTML = ''; bubKey = ''; bubFor = null; } bub.classList.remove('on'); return; }
    const html = bubbleHtml(b);
    if (html !== bubKey || bubFor !== b) { bub.innerHTML = html; bubKey = html; bubFor = b; }
    const W = cv.clientWidth, H = cv.clientHeight, bw = bub.offsetWidth, bh = bub.offsetHeight;
    // once the building has left the screen altogether, it is let go
    let cx, cy;
    if (drawn3d) { const c = WM.R3.project(b.x, b.y, 0); if (c) { cx = c.x / view.dpr; cy = c.y / view.dpr; } }
    else { cx = ((b.x - view.camX) * view.scale + view.ox) / view.dpr; cy = ((b.y - view.camY) * view.scale + view.oy) / view.dpr; }
    const m = 30;
    if (cx == null || cx < -m || cx > W + m || cy < -m || cy > H + m) { ui.selected = null; refreshPanel(true); bub.classList.remove('on'); return; }
    // the buttons hang above the roof and move with the building; at the edge of the screen they stop, so they can always be tapped
    const top = b.type === 'keep' ? 9.5 : 3.4;
    let ax = cx, ay;
    if (drawn3d) { const p = WM.R3.project(b.x, b.y, top); if (!p) return; ax = p.x / view.dpr; ay = p.y / view.dpr; }
    else ay = ((b.y - b.size / 2 - 18 - view.camY) * view.scale + view.oy) / view.dpr;
    const y = Math.max(bh + 4, Math.min(H - 4, ay - 6));
    const x = Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, ax));
    bub.style.transform = `translate(${Math.round(x - bw / 2)}px, ${Math.round(y - bh)}px)`;
    bub.classList.add('on');
  }
  bub.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const t = e.target.closest('[data-b]');
    if (!t || t.disabled) return;
    const a = t.dataset.b;
    if (a.startsWith('r:')) act({ t: 'res', k: a.slice(2) });
    else if (a === 'up') doUpgrade(); else doSell();
    WM.Sound.play('click');
  });

  // ---- canvas input: tap to act, drag to pan --------------------------------------
  function pick(p) {
    let best = null;
    for (const b of game.buildings) {
      if (b.side !== me() && !b.seen) continue;
      const h = b.size / 2 + 4;
      if (Math.abs(p.x - b.x) < h && Math.abs(p.y - b.y) < h + (b.type === 'keep' ? 20 : 10)) best = b;
    }
    return best;
  }

  function tapAt(p, shift) {
    if (game.phase === 'setup') {
      if (game.keep(me()) || ui.placing !== 'keep') return;
      const c = WM.keepCell(p, me());
      if (!c) { WM.Sound.play('error'); toast(WM.t('tKeepOutside'), true); return; }
      ui.placing = null;
      act({ t: 'keep', c: c.col, r: c.row });
      refreshPanel(true);
      return;
    }
    if (ui.spell) { castAt(p); return; }
    if (game.phase !== 'battle' && ui.placing) return;
    if (ui.placing) {
      const cell = WM.cellAt(me(), p.x, p.y);
      if (!cell) { WM.Sound.play('error'); toast(WM.t('tOutside'), true); return; }
      if (game.buildingAtCell(me(), cell.col, cell.row)) { WM.Sound.play('error'); toast(WM.t('tTaken'), true); return; }
      if (game.sides[me()].gold < WM.BUILDINGS[ui.placing].cost) { WM.Sound.play('error'); toast(WM.t('tNoGold'), true); return; }
      act({ t: 'build', k: ui.placing, c: cell.col, r: cell.row });
      WM.Sound.play('place');
      if (!shift) ui.placing = null;
      refreshPanel(true);
      return;
    }
    // in 3D a tap on a roof lands behind the building on the ground: also try higher up
    const b = (p.hi && pick(p.hi)) || pick(p);
    if (b) { ui.selected = b; WM.Sound.play('click'); refreshPanel(true); return; }
    ui.selected = null;
    if (WM.cellAt(me(), p.x, p.y)) act({ t: 'move', x: Math.round(p.x), y: Math.round(p.y) });
    refreshPanel(true);
  }

  const drag = { id: null, sx: 0, sy: 0, cam: 0, camY: 0, moved: false };
  const touches = new Map();
  let pinch = null;
  function pinchInfo() {
    const [a, b] = [...touches.values()];
    const mid = { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 };
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid };
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!game || paused || restoring) return;
    if (e.button === 2) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      // second finger: switch from dragging to pinch zoom
      const { d, mid } = pinchInfo();
      pinch = { d0: d, z0: view.zoom, w: toWorld(mid) };
      drag.id = null; drag.moved = true; cancelLongPress();
      cv.setPointerCapture(e.pointerId);
      return;
    }
    if (touches.size > 2) return;
    drag.id = e.pointerId; drag.sx = e.clientX; drag.sy = e.clientY; drag.cam = view.camX; drag.camY = view.camY; drag.moved = false;
    drag.free = is3d() ? WM.R3.grab(view) : null; drag.px = canvasPx(e);
    cv.setPointerCapture(e.pointerId);
    if (!ui.placing && !ui.spell) armLongPress(e, () => { const p = toWorld(e); if (is3d()) p.hi = toWorld(e, 1.0); const sub = infoAt(p); if (sub) showInfo(sub, e); else lpFired = false; });
  });
  cv.addEventListener('pointermove', (e) => {
    if (!game) return;
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) {
      const { d, mid } = pinchInfo(), m = canvasPx(mid);
      zoomTo(pinch.z0 * d / pinch.d0, pinch.w.x, pinch.w.y, m.x, m.y);
      return;
    }
    ui.hover = toWorld(e);
    if (drag.id === e.pointerId) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        drag.moved = true; cancelLongPress(); // the selected building stays selected: its buttons ride along with it
        if (replay) replay.hold = 4; // a replay's camera lets the player look around for a while
      }
      if (drag.moved) {
        if (drag.free && is3d()) { const m = canvasPx(e); WM.R3.dragTo(view, drag.free, drag.px.x, drag.px.y, m.x, m.y, cv.width, cv.height); }
        else {
          view.camX = drag.cam - (dx * view.dpr) / view.scale;
          view.camY = drag.camY - (dy * view.dpr) / view.scale;
          clampCam();
        }
        cv.classList.add('grabbing');
      }
    }
  });
  function endTouch(e) {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
  }
  cv.addEventListener('pointerup', (e) => {
    endTouch(e);
    if (drag.id !== e.pointerId) return;
    drag.id = null; cv.classList.remove('grabbing');
    cancelLongPress();
    if (lpFired) { lpFired = false; return; } // the long press showed its card: no tap
    if (!drag.moved && game && !game.over && !paused) { const p = toWorld(e); if (is3d()) p.hi = toWorld(e, 1.0); tapAt(p, e.shiftKey); }
  });
  cv.addEventListener('pointercancel', (e) => { endTouch(e); drag.id = null; cv.classList.remove('grabbing'); cancelLongPress(); });
  cv.addEventListener('pointerleave', () => { if (drag.id == null) ui.hover = null; });
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.placing = null; armSpell(null); if (game) refreshPanel(true); });
  cv.addEventListener('wheel', (e) => {
    if (!game) return;
    e.preventDefault();
    // the mouse wheel zooms; a sideways trackpad swipe still moves along the road
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { if (is3d()) WM.R3.nudge(view, e.deltaX * 1.5); else { view.camX += e.deltaX * 1.5; clampCam(); } return; }
    const w = toWorld(e), m = canvasPx(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomTo(view.zoom * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), w.x, w.y, m.x, m.y);
  }, { passive: false });

  // minimap: click or drag to jump
  let mmDrag = false;
  const mmJump = (e) => { const r = mm.getBoundingClientRect(); centerOn(((e.clientX - r.left) / r.width) * WM.W); };
  mm.addEventListener('pointerdown', (e) => { if (!game) return; mmDrag = true; mm.setPointerCapture(e.pointerId); mmJump(e); });
  mm.addEventListener('pointermove', (e) => { if (mmDrag) mmJump(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) mm.addEventListener(ev, () => { mmDrag = false; });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!game || !running) return;
    if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); return; }
    if (paused || game.over) return;
    const i = WM.HOTKEYS.indexOf(e.key);
    if (i >= 0 && i < order().length) choose(order()[i]);
    else if (WM.SPELL_KEYS.includes(e.key.toLowerCase())) spellKey(WM.SPELL_ORDER[WM.SPELL_KEYS.indexOf(e.key.toLowerCase())]);
    else if (e.key === 'Escape') { armSpell(null); ui.placing = null; ui.selected = null; refreshPanel(true); }
    else if (e.key === 'u' || e.key === 'U') doUpgrade();
    else if (e.key === 'x' || e.key === 'X' || e.key === 'Delete') doSell();
    else if (e.key === 'h' || e.key === 'H') goBase();
    else if (e.key === 'f' || e.key === 'F') goFront();
    else if (e.key === 's' || e.key === 'S') setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  function goBase() {
    const m = me(), k = game && game.keep(m), d = m === 0 ? 1 : -1;
    centerOn(k ? k.x + 150 * d : m === 0 ? WM.ZONE_X[0] + 260 : WM.ZONE_X[1] + WM.COLS * WM.CELL - 260);
  }
  function goFront() {
    if (!game) return;
    const m = me();
    let fx = null;
    for (const u of game.units) if (u.side === m && (fx == null || (m === 0 ? u.x > fx : u.x < fx))) fx = u.x;
    if (fx == null) goBase(); else centerOn(fx);
  }

  // ---- controls -------------------------------------------------------------------
  function setPaused(v) { paused = v; if (!v) resetConfirm(); $('pauseScreen').classList.toggle('hidden', !v); $('pauseBtn').textContent = v ? WM.t('resume') : WM.t('pause'); }
  $('pauseBtn').addEventListener('click', () => running && !game.over && setPaused(!paused)); // online: opens the menu, the battle goes on
  $('resumeBtn').addEventListener('click', () => setPaused(false));
  // leaving a battle: the first tap asks "sure?", a second tap within 3 s confirms
  let confirmT = 0;
  function confirmTap(btn, key, act) {
    if (btn.classList.contains('confirm')) { clearTimeout(confirmT); resetConfirm(); act(); return; }
    resetConfirm();
    btn.classList.add('confirm'); btn.textContent = WM.t('sure');
    confirmT = setTimeout(resetConfirm, 3000);
  }
  function resetConfirm() {
    for (const [id, key] of [['menuBtn', 'menu'], ['exitBtn', 'exitGame']]) { $(id).classList.remove('confirm'); $(id).textContent = WM.t(key); }
  }
  function toMenu() {
    saveGame(); // a battle against the computer can be continued from the start screen
    if (online) { online.leave(); online = null; } // [net] leaving an online battle forfeits it
    running = false; setPaused(false);
    if (replay) { replay = null; $('app').classList.remove('replay'); }
    finale = null; setSpeed(1); ownLook(); daily = null; mission = null; WM.mission = null;
    game = null; ai = null; WM.game = null; WM.ai = null;
    if (WM.Music.setHeat) WM.Music.setHeat(0);
    ui.placing = null; ui.selected = null;
    view.camX = 0; clampCam();
    $('endScreen').classList.add('hidden'); $('byeScreen').classList.add('hidden');
    $('startScreen').classList.remove('hidden');
    useColors(0);
    buildCards();
  }
  WM.toMenu = toMenu;
  $('menuBtn').addEventListener('click', () => { WM.Sound.play('click'); confirmTap($('menuBtn'), 'menu', toMenu); });
  $('exitBtn').addEventListener('click', () => confirmTap($('exitBtn'), 'exitGame', () => {
    toMenu();
    window.close(); // works where the browser allows it (e.g. a window the app opened)
    // browsers usually refuse to close a tab or installed app from a script: say goodbye instead
    setTimeout(() => { if (!window.closed) { $('startScreen').classList.add('hidden'); $('byeScreen').classList.remove('hidden'); } }, 300);
  }));
  $('byeBack').addEventListener('click', () => { $('byeScreen').classList.add('hidden'); $('startScreen').classList.remove('hidden'); });
  // one tap flips between normal and double speed; the S key also reaches triple. A badge on the
  // battlefield says the game is running fast, so it is never forgotten
  function setSpeed(v) {
    speed = online ? 1 : v;
    $('speedBtn').textContent = speed + '×';
    $('speedBtn').classList.toggle('on', speed > 1);
    const sb = $('speedBadge'); sb.textContent = '⏩ ×' + speed; sb.classList.toggle('hidden', speed === 1);
  }
  $('speedBtn').addEventListener('click', () => setSpeed(speed === 1 ? 2 : 1));
  $('speedBadge').addEventListener('click', () => setSpeed(1));
  $('baseBtn').addEventListener('click', goBase);
  $('frontBtn').addEventListener('click', goFront);
  function syncMute() { $('muteBtn').textContent = WM.Sound.muted ? WM.t('soundOff') : WM.t('soundOn'); $('muteBtn').classList.toggle('on', !WM.Sound.muted); }
  $('muteBtn').addEventListener('click', () => { WM.Sound.init(); WM.Sound.setMuted(!WM.Sound.muted); syncMute(); });
  syncMute();
  // music: each tap moves to the next track (1-4, then off)
  function musicName(i) {
    return i === WM.Music.PEOPLE ? WM.t('m_people') + ': ' + WM.t(WM.Music.themeKey()) : WM.t(WM.Music.key(i));
  }
  // 2D / 3D view
  let last3d = null;
  function syncView() {
    const on = !!(WM.R3 && WM.R3.on && !WM.R3.failed);
    $('viewBtn').textContent = on ? '3D' : '2D';
    $('viewBtn').title = on ? WM.t('view3d') : WM.t('view2d');
    $('viewBtn').classList.toggle('on', on);
    if (WM.R3 && WM.R3.failed) $('viewBtn').style.display = 'none';
    // map themes are part of the 3D view
    $('mapBtn2').style.display = on ? '' : 'none';
    if (WM.R3) { $('mapBtn2').textContent = '🌲 ' + WM.t('map_' + WM.R3.theme); $('mapBtn2').title = WM.t('map'); }
    $('gfxBtn2').style.display = on ? '' : 'none';
    // the detailed look: on or off; it plays no part on the low level
    const det = on && !!WM.Detail && WM.R3.gfx !== 'low';
    for (const id of ['lookBtn2', 'lookBtn']) { $(id).style.display = det ? '' : 'none'; if (det) $(id).textContent = '🏰 ' + WM.t(WM.Detail.mode ? 'look_new' : 'look_old'); }
    if (WM.R3) { $('gfxBtn2').textContent = '✨ ' + WM.t('gfx_' + WM.R3.gfx); $('gfxBtn2').title = WM.t('gfx'); }
  }
  $('mapBtn2').addEventListener('click', () => {
    if (!WM.R3) return;
    WM.Sound.play('click');
    const list = WM.R3.THEMES, i = list.indexOf(WM.R3.theme);
    WM.R3.setTheme(list[(i + 1) % list.length]);
    syncView();
  });
  $('gfxBtn2').addEventListener('click', () => {
    if (!WM.R3) return;
    WM.Sound.play('click');
    const list = WM.R3.GFX, i = list.indexOf(WM.R3.gfx);
    WM.R3.setGfx(list[(i + 1) % list.length]);
    syncView();
  });
  for (const id of ['lookBtn2', 'lookBtn']) $(id).addEventListener('click', () => { WM.Sound.play('click'); WM.R3.setDetail(!WM.Detail.mode); syncView(); });
  if (WM.R3) WM.R3.onDetail = () => syncView();
  $('viewBtn').addEventListener('click', () => { WM.Sound.play('click'); if (WM.R3) WM.R3.setOn(!WM.R3.on); syncView(); });
  function syncMusic() {
    const i = WM.Music.track, name = musicName(i);
    $('musicBtn').textContent = i === WM.Music.PEOPLE ? '♪ ★' : i ? '♪ ' + i : '♪ ✕';
    $('musicBtn').title = WM.t('music') + ': ' + name;
    $('musicBtn').classList.toggle('on', i > 0);
    $('musicBtn2').textContent = '♪ ' + (i === WM.Music.PEOPLE ? WM.t(WM.Music.themeKey()) : name);
    $('musicBtn2').title = WM.t('music');
  }
  for (const id of ['musicBtn', 'musicBtn2']) $(id).addEventListener('click', () => {
    const i = WM.Music.next(); syncMusic();
    if (id === 'musicBtn') toast(WM.t('tMusic', { name: musicName(i) }));
  });
  syncMusic();
  WM.Music.onChange = syncMusic; // the label follows when the next track starts
  $('diff').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    difficulty = b.dataset.d;
    try { localStorage.setItem('wm-diff', difficulty); } catch (e) { /* ignore */ }
    for (const x of $('diff').children) x.classList.toggle('on', x === b);
  });
  for (const x of $('diff').children) x.classList.toggle('on', x.dataset.d === difficulty);
  // choosing your people
  function syncFaction() {
    for (const x of $('fac').children) x.classList.toggle('on', x.dataset.f === WM.playerFaction);
    $('facHint').textContent = WM.t('facHint_' + WM.playerFaction);
    WM.Music.setFaction(WM.playerFaction); syncMusic();
  }
  $('fac').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    WM.playerFaction = b.dataset.f;
    try { localStorage.setItem('wm-fac', WM.playerFaction); } catch (er) { /* ignore */ }
    newPreview(); // the battle behind the start screen is fought by your people
    syncFaction(); buildCards();
  });
  // a saved battle is not overwritten by surprise: the first tap says so, a second one goes ahead
  function overSave(btn, go) {
    if (!loadSave() || btn.dataset.sure) { delete btn.dataset.sure; clearTimeout(btn._sureT); if (btn.dataset.t) btn.textContent = WM.t(btn.dataset.t); go(); return; }
    btn.dataset.sure = '1'; btn.textContent = WM.t('overSave');
    btn._sureT = setTimeout(() => { delete btn.dataset.sure; if (btn.dataset.t) btn.textContent = WM.t(btn.dataset.t); }, 3500);
  }
  $('startBtn').addEventListener('click', () => overSave($('startBtn'), () => start()));
  $('rematchBtn').addEventListener('click', () => {
    // the same two peoples again, the same difficulty
    if (!game || online) return;
    if (mission) { WM.Sound.play('click'); leaveEnd(); WM.Campaign.after(); return; } // on with the story, or the mission again
    if (daily) { WM.Sound.play('click'); startDaily(); return; } // the daily battle again, the same as before
    const f = [game.sides[game.me].faction, game.sides[1 - game.me].faction];
    WM.Sound.play('click'); start({ factions: f });
  });
  function leaveEnd() { ownLook(); setSpeed(1); $('endScreen').classList.add('hidden'); $('startScreen').classList.remove('hidden'); }
  $('againBtn').addEventListener('click', () => { if (online) { online.leave(); online = null; } leaveEnd(); if (mission) WM.Campaign.open(); });
  let mission = null; // the campaign mission being played (src/missions.js)

  // opts (online.js): { factions, seed, me, online: { step(dt), local(cmd), leave() } }
  function start(opts) {
    opts = opts || {};
    // a mission brings its own peoples, difficulty and rules, also when it is continued or replayed
    const mis = opts.mission && WM.missionById ? WM.missionById(opts.mission) : null;
    if (mis) opts = Object.assign({}, opts, WM.missionGame(mis));
    WM.Sound.init();
    // the enemy is a random people
    const foe = WM.FACTION_ORDER[Math.floor(Math.random() * WM.FACTION_ORDER.length)];
    online = opts.online || null;
    if (WM.R3) { WM.R3.dz = 1; WM.R3.timeScale = 1; } // the start screen's close-up camera, the finale's slow motion
    finale = null;
    game = new WM.Game({ difficulty: opts.difficulty || difficulty, factions: opts.factions || [WM.playerFaction, foe], seed: opts.seed, me: opts.me || 0, pvp: !!online,
      spells: opts.spells != null ? !!opts.spells : !online && !opts.daily && !mis, scn: opts.scn }); // everyone fights the daily battle and online on equal terms
    mission = mis; WM.mission = mis;
    daily = opts.daily || null;
    if (!daily && !opts.replay) ownLook();
    if (WM.R3 && !daily && !opts.replay && !opts.resume) WM.R3.pickWeather();
    if (mis && WM.R3) { WM.R3.setTheme(mis.theme, false); WM.R3.weather = mis.wx; }
    replay = opts.replay ? { cmds: opts.replay.cmds, ci: 0, step: 0, hold: 0, camW: NaN } : null;
    rec = online || replay ? null : { steps: 0, cmds: [] }; // the player's commands, so the battle can be replayed later
    // an older saved battle is kept until this one is saved over it (or this one ends)
    ai = online ? null : mis && mis.noAI ? { update() {} } : new WM.AI(game, 1);
    useColors(game.me);
    setSpeed(replay ? 4 : 1);
    ui.placing = null; ui.selected = null; ui.spell = null; ui.noFog = !!replay;
    $('app').classList.toggle('replay', !!replay);
    WM.game = game; WM.ai = ai; WM.ui = ui; WM.view = view;
    running = true;
    setPaused(false);
    view.camX = game.me === 1 ? WM.W : 0; clampCam();
    ui.placing = replay || game.keep(game.me) ? null : 'keep';
    $('startScreen').classList.add('hidden');
    $('endScreen').classList.add('hidden');
    buildCards();
    refreshPanel(true);
    $('app').classList.toggle('mission', !!mis);
    if (opts.resume || replay) return;
    if (game.keep(game.me)) goBase(); else toast(WM.t('tStart'));
    if (!mis || mis.tutorial) tutStart(game); // the first mission doubles as the tutorial
  }
  WM.startGame = start; WM._act = (cmd) => act(cmd); // tests

  // ---- continuing a battle against the computer --------------------------------------------
  // The simulation replays exactly from its seed, so a save is just the seed and the player's
  // commands with the step each came at. Resuming replays them all, quickly, in the background.
  const SAVE_KEY = 'wm-save';
  let rec = null, saveT = 5, restoring = false;
  const codeVer = () => { const v = document.querySelector('#startScreen .ver'); return v ? v.textContent : ''; };
  function saveGame() {
    if (!game || online || !rec || game.over || restoring || game.phase === 'setup') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: codeVer(), seed: game.seed, diff: game.difficulty, fac: game.factions,
        steps: rec.steps, cmds: rec.cmds, sum: WM.checksum(game), t: Math.floor(game.time), daily, mis: mission ? mission.id : undefined, spells: !!game.spells, wx: WM.R3 ? WM.R3.weather : 'clear' }));
    } catch (e) { /* storage full or unavailable */ }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      // a save from another version of the game would replay differently
      if (s && s.v === codeVer() && Array.isArray(s.cmds) && s.steps > 0 && Array.isArray(s.fac) && (!s.mis || WM.missionById(s.mis))) return s;
    } catch (e) { /* a broken save is just ignored */ }
    return null;
  }
  const contBtn = document.createElement('button');
  contBtn.className = 'st-continue'; contBtn.id = 'continueBtn'; contBtn.hidden = true;
  function syncContinue() {
    const s = loadSave();
    const row = $('startBtn').parentElement;
    if (contBtn.parentElement !== row) row.insertBefore(contBtn, $('startBtn'));
    contBtn.hidden = !s;
    if (s) contBtn.textContent = WM.t('continueBattle', { t: Math.floor(s.t / 60) + ':' + String(s.t % 60).padStart(2, '0') });
  }
  new MutationObserver(() => { if (!$('startScreen').classList.contains('hidden')) syncContinue(); }).observe($('startScreen'), { attributes: true, attributeFilter: ['class'] });
  setTimeout(syncContinue, 0); // after online.js has set up the start buttons' row
  contBtn.addEventListener('click', () => {
    const s = loadSave(); if (!s || restoring) return;
    WM.Sound.play('click');
    restoring = true;
    start({ factions: s.fac, seed: s.seed, difficulty: s.diff, resume: true, mission: s.mis, spells: s.spells, daily: s.daily && s.daily === today() ? s.daily : null });
    if (daily) dailyLook(dailyInfo(daily)); else if (WM.R3 && s.wx && WM.R3.WEATHER.includes(s.wx)) WM.R3.weather = s.wx;
    running = false; ui.placing = null;
    const g = game, a = ai, cmds = s.cmds;
    let i = 0, ci = 0;
    toast(WM.t('restoring', { p: 0 }));
    (function chunk() {
      if (game !== g) { restoring = false; return; } // left meanwhile
      const end = Math.min(s.steps, i + 1500);
      for (; i < end; i++) {
        while (ci < cmds.length && cmds[ci][0] === i) { rec.cmds.push([i, cmds[ci][1]]); g.command(g.me, cmds[ci][1]); ci++; }
        g.update(STEP); a.update(STEP); rec.steps++;
        g.events.length = 0; g.sounds.length = 0;
        if (g.over) break;
      }
      if (i < s.steps && !g.over) { toast(WM.t('restoring', { p: Math.round(100 * i / s.steps) })); setTimeout(chunk, 0); return; }
      while (ci < cmds.length) { rec.cmds.push([rec.steps, cmds[ci][1]]); g.command(g.me, cmds[ci][1]); ci++; } // commands given after the last step
      restoring = false;
      g.effects.length = 0; g.floaters.length = 0;
      const ok = WM.checksum(g) === s.sum;
      if (!ok) console.warn('restored battle differs from the saved one');
      running = true; acc = 0;
      const k = g.keep(g.me); if (k) centerOn(k.x);
      buildCards(); refreshPanel(true);
      setPaused(true); // a moment to look around before the battle goes on
      toast(ok ? WM.t('restored') : WM.t('restoredDiff'), !ok);
    })();
  });
  for (const ev of ['visibilitychange', 'pagehide']) document.addEventListener(ev, () => { if (ev === 'pagehide' || document.hidden) saveGame(); });

  // ---- daily challenge -------------------------------------------------------------------------
  // Everyone gets the same battle each day (UTC): the same peoples, difficulty, map, weather and
  // seed, so the same enemy moves. Win times go to a shared table on the server (or stay on this
  // device when it cannot be reached).
  WM.player = function () {
    let pid = '', name = '';
    try {
      pid = localStorage.getItem('wm-pid') || '';
      if (!/^[A-Za-z0-9-]{8,64}$/.test(pid)) { pid = ''; for (let i = 0; i < 16; i++) pid += Math.floor(Math.random() * 36).toString(36); localStorage.setItem('wm-pid', pid); }
      name = localStorage.getItem('wm-name') || '';
    } catch (e) { /* storage unavailable */ }
    return { pid, name };
  };
  const today = () => new Date().toISOString().slice(0, 10);
  const fmtT = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function dailyInfo(d) {
    let h = 2166136261;
    for (const ch of 'warmarch-daily-' + d) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    h >>>= 0;
    const F = WM.FACTION_ORDER, mine = F[h % F.length], foe = F[(F.indexOf(mine) + 1 + ((h >>> 5) & 1)) % F.length];
    const th = WM.R3 && WM.R3.THEMES ? WM.R3.THEMES[(h >>> 9) % WM.R3.THEMES.length] : null;
    const wx = ['clear', 'clear', 'rain', 'fog', 'snow'][(h >>> 13) % 5];
    return { d, seed: h, fac: [mine, foe], diff: (h >>> 17) % 3 ? 'hard' : 'normal', theme: th, wx };
  }
  let daily = null; // the date of the daily battle being played
  const dailyLocal = () => { try { return JSON.parse(localStorage.getItem('wm-daily') || '{}'); } catch (e) { return {}; } };
  async function dailyFetch(d, post) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    try {
      const r = await fetch(WM.SERVER + '/daily' + (post ? '' : '?d=' + d), post ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(post), signal: ctl.signal } : { signal: ctl.signal });
      if (!r.ok) return null;
      const j = await r.json();
      return j && Array.isArray(j.top) ? j : null;
    } catch (e) { return null; } finally { clearTimeout(to); }
  }
  function boardHtml(top, pid) {
    if (!top || !top.length) return `<p class="dp-empty">${WM.t('dailyNone')}</p>`;
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    return '<ol>' + top.slice(0, 10).map((e, i) => `<li class="${e.pid === pid ? 'me' : ''}"><i>${i + 1}</i><span>${esc(e.name || '?')}</span><b>${fmtT(e.time)}</b></li>`).join('') + '</ol>';
  }
  async function openDaily() {
    WM.Sound.play('click');
    const info = dailyInfo(today()), me_ = WM.player(), loc = dailyLocal();
    const best = loc.d === info.d && loc.best ? loc.best : 0;
    $('dailyMatch').innerHTML = `<b>${WM.fName(info.fac[0])}</b> ⚔️ <b>${WM.fName(info.fac[1])}</b> · ${WM.t(info.diff)}` +
      `<br><small>${WM.t('dailyBest')}: ${best ? fmtT(best) : '–'}</small>`;
    $('dailyName').placeholder = WM.t('yourName');
    $('dailyName').value = me_.name;
    $('dailyBoard').innerHTML = `<p class="dp-empty">…</p>`;
    $('dailyPanel').classList.remove('hidden');
    const r = await dailyFetch(info.d);
    if ($('dailyPanel').classList.contains('hidden')) return;
    const top = r ? r.top : best ? [{ name: me_.name || WM.t('you'), time: best, pid: me_.pid }] : [];
    $('dailyBoard').innerHTML = (r ? '' : `<p class="dp-off">${WM.t('dailyOffline')}</p>`) + boardHtml(top, me_.pid);
  }
  function startDaily() {
    const info = dailyInfo(today());
    start({ factions: info.fac, seed: info.seed, difficulty: info.diff, daily: info.d });
    dailyLook(info);
    toast(WM.t('dailyStart'));
  }
  // the day's map and weather, for this battle only
  function dailyLook(info) { if (WM.R3) { if (info.theme) WM.R3.setTheme(info.theme, false); WM.R3.weather = info.wx; } }
  // back to the player's own map and clear skies (the menu, or any battle that is not the daily one)
  function ownLook() { if (WM.R3) { WM.R3.setTheme(WM.R3.ownTheme, false); WM.R3.weather = 'clear'; } }
  $('dailyClose').addEventListener('click', () => $('dailyPanel').classList.add('hidden'));
  $('dailyGo').addEventListener('click', () => overSave($('dailyGo'), () => {
    const n = $('dailyName').value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16);
    try { if (n) localStorage.setItem('wm-name', n); } catch (e) { /* ignore */ }
    WM.Sound.play('click');
    $('dailyPanel').classList.add('hidden');
    startDaily();
  }));
  const dailyBtn = document.createElement('button');
  dailyBtn.className = 'st-daily-btn'; dailyBtn.id = 'dailyBtn'; dailyBtn.dataset.t = 'dailyBtn';
  dailyBtn.addEventListener('click', openDaily);
  // in its own row under the start buttons, just above the line of keys (that line is in the page
  // itself, so this does not depend on when online.js builds its row)
  {
    const pair = document.createElement('div');
    pair.className = 'st-pair';
    document.querySelector('#startScreen .keys').insertAdjacentElement('beforebegin', pair);
    pair.appendChild(dailyBtn); dailyBtn.textContent = WM.t('dailyBtn');
    WM.startRow = pair; WM.overSave = overSave; // the campaign's button joins this row (src/campaign.js)
  }
  // a daily battle won: keep the best time here and send it to the shared table
  async function dailyResult(g) {
    const d = daily, t = Math.round(g.time * 10) / 10, loc = dailyLocal(), dailySteps = rec ? rec.steps : 0;
    const best = loc.d === d && loc.best && loc.best <= t ? loc.best : t;
    try { localStorage.setItem('wm-daily', JSON.stringify({ d, best })); } catch (e) { /* ignore */ }
    const p = WM.player();
    $('endSub').textContent = WM.t('dailyWon', { t: fmtT(t), b: fmtT(best) });
    const r = await dailyFetch(d, { d, pid: p.pid, name: p.name || WM.t('you'), time: t, steps: dailySteps, sum: WM.checksum(g) });
    if (r && r.rank && game === g) $('endSub').textContent += ' · ' + WM.t('dailyRank', { n: r.rank });
  }

  // ---- HUD ----------------------------------------------------------------------------
  function hud() {
    const g = game, m = g.me, s = g.sides[m];
    $('gold').textContent = Math.floor(s.gold);
    $('income').textContent = '+' + g.income(m);
    if (g.phase === 'battle') {
      const k = g.keep(m);
      $('waveLbl').textContent = WM.t('incomeIn');
      const ok = k && k.every;
      $('waveTime').textContent = ok ? WM.t('sec', { n: Math.ceil(k.prod) }) : '';
      $('waveBar').style.width = ok ? (100 * (1 - k.prod / k.every)) + '%' : '0%';
    } else {
      $('waveLbl').textContent = g.phase === 'setup' ? WM.t('placingKeeps') : WM.t('battleIn');
      $('waveTime').textContent = g.phase === 'setup' ? (g.keep(0) ? 1 : 0) + (g.keep(1) ? 1 : 0) + '/2' : WM.t('sec', { n: Math.ceil(g.countdown) });
      $('waveBar').style.width = g.phase === 'setup' ? '0%' : (100 * (1 - g.countdown / WM.SETUP_COUNTDOWN)) + '%';
    }
    for (const i of [0, 1]) {
      const k = g.keep(i === 0 ? m : 1 - m); // bar 0 is always you
      if (i === 1) $('hp1').parentElement.parentElement.style.visibility = g.scn && g.scn.noBase === 1 - m ? 'hidden' : '';
      $('hp' + i).style.width = (k ? (100 * k.hp) / k.maxHp : 0) + '%';
    }
    for (const btn of $('cards').children) {
      btn.disabled = g.phase === 'setup' || (s.gold < WM.BUILDINGS[btn.dataset.k].cost && ui.placing !== btn.dataset.k);
      btn.classList.toggle('on', ui.placing === btn.dataset.k);
    }
    refreshPanel(false);
    if (mission) WM.Campaign.goal(g, mission);
    syncSpells();
  }

  let fogCv = null, fogImg = null, fogAt = 0;
  function drawMinimap() {
    const W = mm.width, H = mm.height, sx = W / WM.W, sy = H / WM.H;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.fillStyle = '#3f6a30'; mctx.fillRect(0, 0, W, H);
    mctx.fillStyle = '#a88a5c'; mctx.fillRect(WM.ROAD[0] * sx, WM.LANE_TOP * sy, (WM.ROAD[1] - WM.ROAD[0]) * sx, (WM.LANE_BOTTOM - WM.LANE_TOP) * sy);
    for (const s of [0, 1]) { mctx.fillStyle = '#8a8476'; mctx.fillRect(WM.ZONE_X[s] * sx, WM.ZONE_TOP * sy, WM.COLS * WM.CELL * sx, WM.ROWS * WM.CELL * sy); }
    const g = game;
    if (g) {
      for (const b of g.buildings) {
        if (b.side !== g.me && !b.seen) continue;
        mctx.fillStyle = WM.SIDE_COLORS[b.side].main;
        const sz = b.type === 'keep' ? 6 : 3;
        mctx.fillRect(b.x * sx - sz * view.dpr / 2, b.y * sy - sz * view.dpr / 2, sz * view.dpr, sz * view.dpr);
      }
      for (const u of g.units) {
        if (u.side !== g.me && !g.isVisible(u.x, u.y)) continue;
        mctx.fillStyle = u.side === g.me ? '#9cc2ff' : '#ff8a7a';
        mctx.fillRect(u.x * sx - view.dpr, u.y * sy - view.dpr, 2 * view.dpr, 2 * view.dpr);
      }
      // fog: one pixel per fog cell in a small canvas, refreshed a few times a second, drawn stretched
      const f = g.fog, now = performance.now();
      if (!fogCv || fogCv.width !== f.cols || fogCv.height !== f.rows) { fogCv = document.createElement('canvas'); fogCv.width = f.cols; fogCv.height = f.rows; fogImg = null; fogAt = 0; }
      if (now - fogAt > 150) {
        fogAt = now;
        const fx = fogCv.getContext('2d');
        if (!fogImg) fogImg = fx.createImageData(f.cols, f.rows);
        const d = fogImg.data;
        for (let i = 0; i < f.cols * f.rows; i++) {
          d[i * 4] = 14; d[i * 4 + 1] = 16; d[i * 4 + 2] = 24;
          d[i * 4 + 3] = f.visible[i] ? 0 : f.explored[i] ? 115 : 224;
        }
        fx.putImageData(fogImg, 0, 0);
      }
      mctx.imageSmoothingEnabled = false;
      mctx.drawImage(fogCv, 0, 0, W, H);
    }
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5 * view.dpr;
    mctx.strokeRect(view.camX * sx, 1, Math.min(view.vw, WM.W) * sx, H - 2);
  }

  function handleEvents() {
    for (const ev of game.events) {
      if (ev.type === 'battle') toast(WM.t('tBattle') + ' · ' + WM.t('enemyIs', { name: WM.fName(game.sides[1 - game.me].faction) }));
      if (ev.type === 'wave' && ev.side !== game.me && !replay) toast(WM.t('campWave'), true);
      if (ev.type === 'alert') {
        const visible = ev.x > view.camX && ev.x < view.camX + view.vw;
        if (!visible) { toast(WM.t('tAttack'), true); WM.Sound.play('alarm'); }
      }
    }
    game.events.length = 0;
    for (const s of game.sounds) { WM.Sound.play(s.name, sfxVolume(s.x)); if (s.name === 'build') buzz(25); }
    // your keep under attack: a short buzz, at most every 1.5 s
    const kp = game.keep(game.me);
    if (kp && kp.hp < (keepHp.get(game) || kp.hp) && performance.now() - keepHp.at > 1500) { buzz(40); keepHp.at = performance.now(); }
    if (kp) keepHp.set(game, kp.hp);
    game.sounds.length = 0;
    // a howl when wolf riders ride out, hooves when knights do
    // unit ids only grow, so the newest id heard so far is all there is to remember
    if (seenGame !== game) { seenGame = game; seenId = 0; for (const u of game.units) seenId = Math.max(seenId, u.id); }
    let top = seenId;
    for (const u of game.units) {
      if (u.id <= seenId) continue;
      top = Math.max(top, u.id);
      const n = u.type === 'wolfrider' ? 'wolf' : u.type === 'knight' || u.type === 'deathrider' ? 'horse' : null;
      if (n) WM.Sound.play(n, sfxVolume(u.x) * (u.side === game.me ? 1 : 0.7));
    }
    seenId = top;
  }

  // end screen: the three soldier kinds that slew the most, and both sides' gold earned over time
  function endExtras(g) {
    const s = g.sides[g.me], kb = s.stats.killsBy || {};
    const top = Object.entries(kb).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const el = $('endTop');
    el.innerHTML = top.length ? top.map(([t, n]) => `<div class="tu"><canvas width="84" height="84" data-u="${t}"></canvas><b>${n}</b><span>${WM.uName(t, 1)}</span></div>`).join('') : `<p class="none">${WM.t('noKills')}</p>`;
    for (const c of el.querySelectorAll('canvas')) {
      const x = c.getContext('2d'), t = c.dataset.u, d = WM.UNITS[t];
      const r = d.radius || 12, fly = d.flying;
      x.save(); x.translate(42, fly ? 96 : 74); const k = 70 / (r * (fly ? 5.2 : 3.6)); x.scale(k, k);
      try { WM.drawUnit(x, { type: t, side: g.me, radius: r, x: 0, y: 0, face: 1, anim: 0, id: 1, level: 1, moving: false, attackAnim: 0, hitFlash: 0, hp: 1, maxHp: 1 }); } catch (e) { /* a sprite that needs more state is just left out */ }
      x.restore();
    }
    const cv = $('endChart'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
    x.clearRect(0, 0, W, H);
    const a = s.stats.hist.concat(s.stats.earned), b = g.sides[1 - g.me].stats.hist.concat(g.sides[1 - g.me].stats.earned);
    const n = Math.max(a.length, b.length), top2 = Math.max(10, ...a, ...b), pad = 8;
    x.strokeStyle = 'rgba(43,22,80,0.14)'; x.lineWidth = 2;
    for (let i = 1; i < 4; i++) { const y = pad + (H - 2 * pad) * i / 4; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    const line = (arr, c, fill) => {
      if (arr.length < 2) return;
      const px = (i) => pad + (W - 2 * pad) * i / (n - 1), py = (v) => H - pad - (H - 2 * pad) * v / top2;
      x.beginPath(); arr.forEach((v, i) => (i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v))));
      if (fill) { x.save(); x.lineTo(px(arr.length - 1), H - pad); x.lineTo(px(0), H - pad); x.closePath(); x.fillStyle = fill; x.fill(); x.restore(); x.beginPath(); arr.forEach((v, i) => (i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v)))); }
      x.strokeStyle = c; x.lineWidth = 5; x.lineJoin = 'round'; x.stroke();
    };
    const mc = WM.SIDE_COLORS[g.me].main, fc = WM.SIDE_COLORS[1 - g.me].main;
    line(b, fc, null); line(a, mc, 'rgba(255,215,106,0.25)');
    const lg = $('endChart').parentNode.querySelector('.legend');
    lg.querySelector('.me').style.background = mc; lg.querySelector('.foe').style.background = fc;
  }

  // ---- first-battle tutorial: five short steps, each moves on when the player has done it --------
  const TUT_KEY = 'wm_tut_done';
  let tut = null; // { step, t, game }
  const TUT = [
    (g) => !!g.keep(g.me),
    (g) => g.buildings.some((b) => b.side === g.me && b.type !== 'keep'),
    (g, t) => t > 9,
    (g, t) => t > 16 || (ui.selected && ui.selected.type !== 'keep' && ui.selected.side === g.me),
    (g, t) => t > 16 || (ui.selected && ui.selected.type === 'keep' && ui.selected.side === g.me),
  ];
  function tutStart(g) {
    let done = false;
    try { done = localStorage.getItem(TUT_KEY) === '1'; } catch (e) { /* private mode */ }
    tut = done || online ? null : { step: 0, t: 0, game: g };
    tutShow();
  }
  function tutEnd(skipped) {
    try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* private mode */ }
    tut = null; tutShow();
    if (!skipped) toast(WM.t('tutDone'));
  }
  function tutShow() {
    const el = $('coach');
    const first = $('cards').querySelector('.bcard');
    const glow = !!(tut && tut.game === game && game && tut.step === 1 && !ui.placing);
    for (const c of document.querySelectorAll('.bcard')) { const on = glow && c === first; if (c.classList.contains('tut-glow') !== on) c.classList.toggle('tut-glow', on); }
    if (!tut || tut.game !== game || !game || game.over) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('coachN').textContent = (tut.step + 1) + '/' + TUT.length;
    $('coachT').textContent = WM.t('tut' + (tut.step + 1));
  }
  function tutTick(dt) {
    if (!tut) return;
    if (tut.game !== game || !game || game.over) { tut = null; tutShow(); return; }
    if (tut.step >= 2 && !paused) tut.t += dt;
    if (TUT[tut.step](game, tut.t)) {
      tut.step++; tut.t = 0;
      if (tut.step >= TUT.length) { tutEnd(false); return; }
      WM.Sound.play('click');
    }
    tutShow();
  }
  $('coachSkip').addEventListener('click', () => { WM.Sound.play('click'); tutEnd(true); });
  WM.resetTutorial = () => { try { localStorage.removeItem(TUT_KEY); } catch (e) { /* private mode */ } };

  let seenId = 0;
  const keepHp = new WeakMap(); keepHp.at = 0;
  let seenGame = null;
  function finish() {
    const g = game, s = g.sides[g.me], won = g.over.winner === g.me;
    if (!online && !replay) { const sv = loadSave(); if (sv && sv.seed === g.seed) clearSave(); } // this battle cannot be continued; another saved one stays
    running = false;
    // kept so the end screen can play the battle again
    if (!online && rec && !replay) lastBattle = { seed: g.seed, diff: g.difficulty, fac: g.factions.slice(), me: g.me, cmds: rec.cmds.slice(), daily, mission: mission ? mission.id : null, spells: !!g.spells, wx: WM.R3 ? WM.R3.weather : 'clear' };
    $('replayBtn').style.display = !online && lastBattle ? '' : 'none';
    WM.Sound.play(won ? 'victory' : 'defeat');
    if (WM.Music.duck) WM.Music.duck(won ? 7 : 12);
    $('endTitle').textContent = won ? WM.t('victory') : WM.t('defeat');
    $('endScreen').classList.toggle('won', won); $('endScreen').classList.toggle('lost', !won);
    const m = Math.floor(g.time / 60), sec = String(Math.floor(g.time % 60)).padStart(2, '0');
    $('endSub').textContent = WM.t(won ? 'won' : 'lost', { t: m + ':' + sec });
    if (g.over.forfeit === 1 - g.me) $('endSub').textContent = WM.t('oppLeft'); // [net] the other player left
    const st = [[s.stats.kills, WM.t('sKills')], [s.stats.lost, WM.t('sLost')], [s.stats.built, WM.t('sBuilt')], [s.stats.earned, WM.t('sGold')], [m + ':' + sec, WM.t('sTime')]];
    $('endStats').innerHTML = st.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
    endExtras(g);
    $('endScreen').classList.toggle('mission', !!mission);
    $('rematchBtn').textContent = WM.t('rematch'); $('againBtn').textContent = WM.t('menu');
    if (mission) WM.Campaign.end(g, mission, !!replay);
    $('rematchBtn').style.display = online ? 'none' : '';
    // the last building falls in slow motion, the ground shakes, the camera glides to it
    finale = { t: 0 };
    if (is3d()) { WM.R3.timeScale = 0.25; WM.R3.bigShake(1.6); }
    else { const k = g.keep(g.me) || g.keep(1 - g.me); if (k) centerOn(k.x); }
    buzz(won ? [60, 50, 60, 50, 180] : [260, 90, 260]);
    setTimeout(() => $('endScreen').classList.remove('hidden'), 2400);
    if (daily && !replay && !online && won) dailyResult(g);
    if (replay) { replay = null; $('app').classList.remove('replay'); setSpeed(1); } // a replay that ran to its end
  }
  let finale = null;
  function tickFinale(dt) {
    if (!finale) return;
    finale.t += dt;
    const R = WM.R3, f = R && R.lastFall;
    if (R) R.timeScale = Math.min(1, 0.25 + finale.t * 0.35);
    if (f && is3d() && finale.t < 2 && !(game && game.over && (game.over.why === 'held' || game.over.why === 'time'))) {
      const k = Math.min(1, dt * 2.5);
      view.camX += (R.camXFor(f.x, view) - view.camX) * k;
      view.camY += (f.y - 40 - Math.min(view.vh, WM.H) / 2 - view.camY) * k;
      clampCam();
    }
    if (finale.t > 2.6) { finale = null; if (R) R.timeScale = 1; }
  }
  // a short buzz on phones (quiet when the sound is off)
  function buzz(p) { if (replay) return; try { if (navigator.vibrate && !(WM.Sound && WM.Sound.muted)) navigator.vibrate(p); } catch (e) { /* not supported */ } }

  // ---- replay: the battle just played, again from the start, fast and with the whole map seen -----
  let lastBattle = null, replay = null;
  function startReplay() {
    if (!lastBattle || online) return;
    WM.Sound.play('click');
    const b = lastBattle;
    start({ factions: b.fac, seed: b.seed, difficulty: b.diff, me: b.me, replay: b, daily: b.daily, mission: b.mission, spells: b.spells });
    if (WM.R3 && b.wx) WM.R3.weather = b.wx; // the same sky as the battle itself
    toast(WM.t('replayOn'));
  }
  function endReplay() {
    if (!replay) return;
    replay = null; running = false; finale = null; if (WM.R3) WM.R3.timeScale = 1;
    $('app').classList.remove('replay'); setSpeed(1);
    $('endScreen').classList.remove('hidden');
  }
  $('replayBtn').addEventListener('click', startReplay);
  $('replaySkip').addEventListener('click', endReplay);
  $('replaySpeed').addEventListener('click', () => { setSpeed(speed >= 4 ? 1 : speed * 2); });
  // the camera follows the fighting, unless the player has just moved it
  function tickReplay(dt) {
    $('replaySpeed').textContent = speed + '×';
    if (replay.hold > 0) { replay.hold -= dt; replay.camW = NaN; return; }
    if (finale) return;
    let sx = 0, n = 0, fx = 0, fn = 0;
    for (const u of game.units) { sx += u.x; n++; if (u.target && !u.moving) { fx += u.x; fn++; } }
    if (fn >= 3) { sx = fx; n = fn; }
    if (!n) return;
    const want = sx / n;
    const cur = isNaN(replay.camW) ? want : replay.camW + (want - replay.camW) * Math.min(1, dt * 0.8);
    replay.camW = cur;
    if (is3d()) view.camX = WM.R3.camXFor(cur, view); else centerOn(cur);
    clampCam();
  }

  // battle heat for the music: how many soldiers are fighting, and how close the enemy is to you
  function musicHeat() {
    if (!WM.Music.setHeat) return;
    const g = game;
    if (!g || g.over || g.phase !== 'battle' || paused) { WM.Music.setHeat(0); return; }
    let fighting = 0, threat = 0;
    const zx = WM.ZONE_X[g.me], z0 = zx - 400, z1 = zx + WM.COLS * WM.CELL + 400;
    for (const u of g.units) {
      if (u.target && !u.moving) fighting++;
      if (u.side !== g.me && u.x > z0 && u.x < z1) threat++;
    }
    const k = g.keep(g.me), hurt = k ? 1 - k.hp / k.maxHp : 0;
    WM.Music.setHeat(Math.min(1, fighting / 22 + threat / 8 + hurt * 0.6));
  }

  // ---- loop -------------------------------------------------------------------------------
  let last = performance.now(), acc = 0, hudT = 0;
  const STEP = 1 / 60;
  // the next frame is booked first, so one error never stops the game for good
  let frameErrs = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    try { frameStep(now); frameErrs = 0; } catch (e) {
      console.error(e);
      if (++frameErrs === 3) toast(WM.t('glitch'), true);
    }
  }
  function frameStep(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const pan = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (pan && game) { if (is3d()) WM.R3.nudge(view, pan * WM.PAN_SPEED * dt); else { view.camX += pan * WM.PAN_SPEED * dt; clampCam(); } }
    if (game) {
      if (running && online) {
        // [net] online: the lockstep decides when the simulation may move on; pausing only opens the menu
        online.step(dt);
        if (game.over) finish();
        handleEvents();
      } else if (running && !paused) {
        acc += dt * speed;
        while (acc >= STEP) {
          if (replay) { // the player's commands, each at the step it came at
            const c = replay.cmds;
            while (replay.ci < c.length && c[replay.ci][0] <= replay.step) game.command(game.me, c[replay.ci++][1]);
            replay.step++;
          }
          game.update(STEP);
          ai.update(STEP);
          if (rec) rec.steps++;
          acc -= STEP;
          if (game.over && running) finish();
        }
        handleEvents();
      } else if (!running) game.updateFx(dt);
      hudT -= dt;
      if (hudT <= 0) { hud(); hudT = 0.1; musicHeat(); tutTick(0.1); if ((saveT -= 0.1) <= 0) { saveT = 5; saveGame(); } }
    }
    // the start screen always shows the battle behind it, also on the way back from a game
    if (!onlineScr) onlineScr = document.getElementById('onlineScreen');
    const onStart = !startScr.classList.contains('hidden') || !!(onlineScr && !onlineScr.classList.contains('hidden') && !(game && running));
    if (onStart) tickPreview(dt);
    tickFinale(dt);
    if (replay && game && running) tickReplay(dt);
    const scene = onStart || !game ? preview : game, sui = scene === game ? ui : { noFog: true };
    let drawn3d = false;
    if (WM.R3 && WM.R3.on && !WM.R3.failed) { drawn3d = WM.R3.render(ctx, scene, view, sui); WM.R3.show(drawn3d); }
    else if (WM.R3) WM.R3.show(false);
    if (!drawn3d) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1d140d'; ctx.fillRect(0, 0, cv.width, cv.height);
      WM.render(ctx, scene, view, sui);
    }
    if (drawn3d !== last3d) {
      last3d = drawn3d; syncView();
      if (!drawn3d && view.zoom < 1) { const c = view.camX + Math.min(view.vw, WM.W) / 2; view.zoom = 1; applyScale(); centerOn(c); }
    }
    updateBubbles(drawn3d);
    drawMinimap();
  }

  // a battle that never ends behind the start screen: two computer generals fight it out
  // while the camera drifts slowly along the front
  const startScr = $('startScreen');
  let onlineScr = null; // made by online.js, after this file
  let preview = null, pvAI = null, pvAcc = 0, pvCam = NaN, pvT = 0;
  // the next battle warms up a few hundred steps a frame while the current one stays on screen
  const WARM = 60 * 30, WARM_PER_FRAME = 200;
  let pvNext = null;
  function makePreview() {
    const foes = WM.FACTION_ORDER.filter((f) => f !== WM.playerFaction);
    const g = new WM.Game({ difficulty: 'normal' });
    g.sides[0].faction = WM.playerFaction; g.sides[1].faction = foes[Math.floor(Math.random() * foes.length)];
    g.placeKeep(0, 0, 5); g.placeKeep(1, WM.COLS - 2, 5);
    // rich generals, so the armies are already on the field when it is shown
    for (const sd of g.sides) sd.gold += 900;
    return { g, ai: [new WM.AI(g, 0), new WM.AI(g, 1)], left: WARM };
  }
  function warm(n, steps) {
    const k = Math.min(steps, n.left);
    for (let i = 0; i < k; i++) pvStep(n, 1 / 30);
    n.left -= k;
    return n.left <= 0;
  }
  function showPreview(n) { preview = n.g; pvAI = n.ai; pvCam = NaN; WM.preview = preview; }
  // now: warm it all at once (only when nothing is on screen yet)
  function newPreview(now) {
    pvNext = makePreview();
    if (now || !preview) { warm(pvNext, WARM); showPreview(pvNext); pvNext = null; }
  }
  function pvStep(n, dt) {
    n.g.update(dt); n.ai[0].update(dt); n.ai[1].update(dt);
    n.g.sounds.length = 0; n.g.events.length = 0;
  }
  function tickPreview(dt) {
    if (pvNext && warm(pvNext, WARM_PER_FRAME)) { showPreview(pvNext); pvNext = null; }
    if (!pvNext && (preview.over || preview.time > 300)) newPreview();
    pvAcc += dt;
    while (pvAcc >= 1 / 30) { pvStep({ g: preview, ai: pvAI }, 1 / 30); pvAcc -= 1 / 30; }
    // follow the middle of the fighting, swaying a little
    let sx = 0, n = 0, fx = 0, fn = 0;
    for (const u of preview.units) { sx += u.x; n++; if (u.target && !u.moving) { fx += u.x; fn++; } }
    if (fn >= 3) { sx = fx; n = fn; } // where the armies have met
    pvT += dt;
    const want = (n ? sx / n : WM.W / 2) + Math.sin(pvT * 0.11) * WM.W * 0.05;
    const cx = isNaN(pvCam) ? want : pvCam + (want - pvCam) * Math.min(1, dt * 0.35);
    pvCam = cx;
    // the zoom a finished game was left at does not carry over; short phone screens look from further back
    if (view.zoom !== 1) { view.zoom = 1; applyScale(); }
    if (is3d()) { WM.R3.dz = cv.clientHeight < 420 ? 0.9 : 0.6; view.camX = WM.R3.camXFor(cx, view); } else centerOn(cx);
    clampCam();
  }
  newPreview();

  // language switching
  buildSpells();
  WM.onLang = function () {
    buildCards(); buildSpells(); syncFaction();
    syncMute(); syncMusic(); syncView();
    $('pauseBtn').textContent = paused ? WM.t('resume') : WM.t('pause');
    if (game) { refreshPanel(true); hud(); }
  };
  for (const id of ['langBtn', 'langBtn2']) $(id).addEventListener('click', () => { WM.Sound.play('click'); WM.setLang(WM.lang() === 'he' ? 'en' : 'he'); });

  $('rotateOk').addEventListener('click', () => $('rotateHint').classList.add('off'));
  WM.applyLang();
  WM.ready = true;
  try { sessionStorage.removeItem('wm-watchdog'); } catch (e) { /* ignore */ }
  resize();
  requestAnimationFrame(frame);
})();
