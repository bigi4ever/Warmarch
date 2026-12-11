// Warmarch — world renderer: terrain, camera, entities, fog of war, effects.
(function () {
  const TAU = Math.PI * 2;
  const CHUNK = 800, BG_RES = 1.6;
  let chunks = null;

  // ---- terrain (drawn once, in chunks so no canvas gets too large) --------------
  function paintTerrain(x) {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = x.createLinearGradient(0, 0, 0, WM.H);
    g.addColorStop(0, '#4a7536'); g.addColorStop(0.5, '#56813d'); g.addColorStop(1, '#41692f');
    x.fillStyle = g; x.fillRect(0, 0, WM.W, WM.H);
    // soft meadow patches
    for (let i = 0; i < 260; i++) {
      const px = rnd() * WM.W, py = rnd() * WM.H, r = 40 + rnd() * 120;
      const rg = x.createRadialGradient(px, py, 0, px, py, r);
      const c = rnd() < 0.5 ? '120,160,70' : '40,80,30';
      rg.addColorStop(0, `rgba(${c},0.16)`); rg.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = rg; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 16000; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(200,230,140,0.10)' : 'rgba(10,40,10,0.12)';
      const px = rnd() * WM.W, py = rnd() * WM.H;
      x.fillRect(px, py, 1, 2 + rnd() * 3);
    }
    // road
    const R0 = WM.ROAD[0] - 30, R1 = WM.ROAD[1] + 30;
    const top = (px) => WM.LANE_TOP - 14 + Math.sin(px / 140) * 10 + Math.sin(px / 37) * 3;
    const bot = (px) => WM.LANE_BOTTOM + 14 + Math.sin(px / 120 + 2) * 10 + Math.sin(px / 41) * 3;
    x.beginPath(); x.moveTo(R0, top(R0));
    for (let px = R0; px <= R1; px += 10) x.lineTo(px, top(px));
    for (let px = R1; px >= R0; px -= 10) x.lineTo(px, bot(px));
    x.closePath();
    x.save(); x.clip();
    const rg = x.createLinearGradient(0, WM.LANE_TOP, 0, WM.LANE_BOTTOM);
    rg.addColorStop(0, '#9c7f52'); rg.addColorStop(0.5, '#b0925f'); rg.addColorStop(1, '#977a4d');
    x.fillStyle = rg; x.fillRect(R0, 0, R1 - R0, WM.H);
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(80,55,25,0.2)' : 'rgba(255,240,200,0.14)';
      x.beginPath(); x.arc(R0 + rnd() * (R1 - R0), WM.LANE_TOP - 10 + rnd() * (WM.LANE_BOTTOM - WM.LANE_TOP + 20), 0.8 + rnd() * 2.2, 0, TAU); x.fill();
    }
    // wheel ruts and trampled lines
    x.strokeStyle = 'rgba(70,48,22,0.18)'; x.lineWidth = 3;
    for (const ry of [260, 300, 600, 640]) { x.beginPath(); for (let px = R0; px <= R1; px += 20) x.lineTo(px, ry + Math.sin(px / 200 + ry) * 14); x.stroke(); }
    // scattered stones
    for (let i = 0; i < 380; i++) {
      const px = R0 + rnd() * (R1 - R0), py = WM.LANE_TOP + rnd() * (WM.LANE_BOTTOM - WM.LANE_TOP), r = 1.5 + rnd() * 3.5;
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(px + 1, py + 1.5, r, r * 0.6, 0, 0, TAU); x.fill();
      x.fillStyle = rnd() < 0.5 ? '#a49c8c' : '#8c8476'; x.beginPath(); x.ellipse(px, py, r, r * 0.7, 0, 0, TAU); x.fill();
    }
    x.restore();
    // grass tufts along the road edge
    for (let px = R0; px <= R1; px += 6) {
      for (const [yy, d] of [[top(px), -1], [bot(px), 1]]) {
        x.strokeStyle = rnd() < 0.5 ? '#3d6a2c' : '#5f8f43'; x.lineWidth = 1.2;
        x.beginPath(); x.moveTo(px, yy); x.lineTo(px + rnd() * 4 - 2, yy - d * (3 + rnd() * 6)); x.stroke();
      }
    }
    // milestones every 800 px
    for (let px = 800; px < WM.W - 400; px += 800) {
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px + 3, WM.LANE_TOP - 26, 8, 3, 0, 0, TAU); x.fill();
      x.fillStyle = '#b8b0a0'; x.fillRect(px - 5, WM.LANE_TOP - 46, 10, 20); x.beginPath(); x.arc(px, WM.LANE_TOP - 46, 5, Math.PI, 0); x.fill();
    }
    // build courtyards
    for (const s of [0, 1]) {
      const zx = WM.ZONE_X[s], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL;
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(zx - 8, WM.ZONE_TOP - 8 + 5, zw + 16, zh + 16);
      x.fillStyle = '#8a8476'; x.fillRect(zx - 8, WM.ZONE_TOP - 8, zw + 16, zh + 16);
      for (let c = 0; c < WM.COLS; c++) for (let r = 0; r < WM.ROWS; r++) {
        const px = zx + c * WM.CELL, py = WM.ZONE_TOP + r * WM.CELL;
        x.fillStyle = (c + r) % 2 ? '#b5ae9e' : '#aaa393'; x.fillRect(px + 1, py + 1, WM.CELL - 2, WM.CELL - 2);
        for (let k = 0; k < 6; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'; x.fillRect(px + rnd() * 50, py + rnd() * 50, 6 + rnd() * 8, 4 + rnd() * 5); }
        x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(px + 1, py + 1, WM.CELL - 2, 2);
        x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(px + 1, py + WM.CELL - 3, WM.CELL - 2, 2);
      }
      x.strokeStyle = WM.SIDE_COLORS[s].dark; x.lineWidth = 5; x.strokeRect(zx - 8, WM.ZONE_TOP - 8, zw + 16, zh + 16);
      x.strokeStyle = 'rgba(255,255,255,0.15)'; x.lineWidth = 1; x.strokeRect(zx - 5, WM.ZONE_TOP - 5, zw + 10, zh + 10);
    }
    // flowers, bushes, rocks, trees outside the road
    const offRoad = () => (rnd() < 0.5 ? 6 + rnd() * (WM.LANE_TOP - 50) : WM.LANE_BOTTOM + 40 + rnd() * (WM.H - WM.LANE_BOTTOM - 46));
    for (let i = 0; i < 900; i++) {
      const px = rnd() * WM.W, py = offRoad();
      x.fillStyle = ['#f4e36a', '#ffffff', '#e57aa0', '#9ec8ff'][Math.floor(rnd() * 4)];
      x.beginPath(); x.arc(px, py, 1.4, 0, TAU); x.fill();
    }
    const trees = [];
    for (let i = 0; i < 520; i++) {
      const px = WM.ROAD[0] - 60 + rnd() * (WM.ROAD[1] - WM.ROAD[0] + 120);
      const py = rnd() < 0.5 ? -10 + rnd() * 80 : WM.H - 70 + rnd() * 80;
      trees.push([px, py, 13 + rnd() * 9, rnd()]);
    }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [px, py, r, v] of trees) {
      x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(px + 6, py + r * 0.7, r * 1.1, r * 0.45, 0, 0, TAU); x.fill();
      x.fillStyle = '#4a3420'; x.fillRect(px - 2, py, 4, r * 0.7);
      const base = v < 0.3 ? ['#24461f', '#2f5a28', '#3f7134'] : v < 0.7 ? ['#2b5224', '#386630', '#4c8040'] : ['#3a4f1f', '#4d6a2a', '#66873a'];
      x.fillStyle = base[0]; x.beginPath(); x.arc(px, py - r * 0.3, r, 0, TAU); x.fill();
      x.fillStyle = base[1]; x.beginPath(); x.arc(px - r * 0.25, py - r * 0.5, r * 0.72, 0, TAU); x.fill();
      x.fillStyle = base[2]; x.beginPath(); x.arc(px - r * 0.38, py - r * 0.72, r * 0.38, 0, TAU); x.fill();
    }
    for (let i = 0; i < 90; i++) {
      const px = WM.ROAD[0] + rnd() * (WM.ROAD[1] - WM.ROAD[0]), py = rnd() < 0.5 ? WM.LANE_TOP - 34 - rnd() * 12 : WM.LANE_BOTTOM + 30 + rnd() * 12;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px + 3, py + 5, 11, 4, 0, 0, TAU); x.fill();
      x.fillStyle = '#3c6a2c'; x.beginPath(); x.arc(px - 5, py, 7, 0, TAU); x.arc(px + 4, py - 1, 8, 0, TAU); x.fill();
      x.fillStyle = '#5a8e41'; x.beginPath(); x.arc(px, py - 4, 5, 0, TAU); x.fill();
    }
  }

  function buildChunks() {
    chunks = [];
    for (let cx = 0; cx < WM.W; cx += CHUNK) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(CHUNK * BG_RES); c.height = Math.ceil(WM.H * BG_RES);
      const x = c.getContext('2d');
      x.scale(BG_RES, BG_RES); x.translate(-cx, 0);
      paintTerrain(x); // the same seeded painting, clipped to this chunk
      chunks.push({ x: cx, c });
    }
  }

  // ---- fog ------------------------------------------------------------------
  let fogCanvas = null, fogCtx = null, fogImg = null;
  function drawFog(ctx, game) {
    const f = game.fog;
    if (!fogCanvas) {
      fogCanvas = document.createElement('canvas'); fogCanvas.width = f.cols; fogCanvas.height = f.rows;
      fogCtx = fogCanvas.getContext('2d'); fogImg = fogCtx.createImageData(f.cols, f.rows);
    }
    const d = fogImg.data;
    for (let i = 0; i < f.cols * f.rows; i++) {
      const a = f.visible[i] ? 0 : f.explored[i] ? 120 : 236;
      d[i * 4] = 14; d[i * 4 + 1] = 16; d[i * 4 + 2] = 24; d[i * 4 + 3] = a;
    }
    fogCtx.putImageData(fogImg, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fogCanvas, 0, 0, WM.W, WM.H);
    ctx.restore();
  }

  // ---- projectiles & effects -------------------------------------------------
  function drawProjectile(x, p) {
    x.save(); x.translate(p.x, p.y);
    if (p.type === 'arrow') {
      x.rotate(p.angle || 0);
      x.strokeStyle = '#3a2a1a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-9, 0); x.lineTo(5, 0); x.stroke();
      x.fillStyle = '#e8e8e8'; x.beginPath(); x.moveTo(8, 0); x.lineTo(3.5, -2.4); x.lineTo(3.5, 2.4); x.fill();
      x.fillStyle = '#f4efe1'; x.fillRect(-10, -2, 3, 1.4); x.fillRect(-10, 0.6, 3, 1.4);
    } else if (p.type === 'fire') {
      x.rotate(p.angle || 0);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 12);
      g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(0.35, 'rgba(255,150,40,0.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(-4, 0, 16, 9, 0, 0, TAU); x.fill();
    } else if (p.type === 'holy') {
      x.fillStyle = 'rgba(255,250,200,0.4)'; x.beginPath(); x.arc(0, 0, 7, 0, TAU); x.fill();
      x.fillStyle = '#fffbe0'; x.beginPath(); x.arc(0, 0, 3, 0, TAU); x.fill();
    } else if (p.type === 'axe') {
      x.rotate((p.x + p.y) * 0.12);
      x.strokeStyle = '#6b4a24'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-6, 0); x.lineTo(6, 0); x.stroke();
      x.fillStyle = '#c4ccd4'; x.beginPath(); x.moveTo(4, 0); x.quadraticCurveTo(9, -1, 8, -5); x.lineTo(3, -2); x.closePath(); x.fill();
    } else if (p.type === 'plague') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 10);
      g.addColorStop(0, 'rgba(220,255,190,1)'); g.addColorStop(0.4, 'rgba(120,230,90,0.85)'); g.addColorStop(1, 'rgba(60,140,40,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 10, 0, TAU); x.fill();
    } else if (p.type === 'rock' || p.type === 'corpse') {
      const total = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1;
      const done = 1 - Math.hypot(p.tx - p.x, p.ty - p.y) / total;
      const lift = Math.sin(Math.max(0, Math.min(1, done)) * Math.PI) * 70;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(0, 4, 6, 2.4, 0, 0, TAU); x.fill();
      x.fillStyle = p.type === 'corpse' ? '#6f7f5e' : '#6d6a63'; x.beginPath(); x.arc(0, -lift, 6.5, 0, TAU); x.fill();
      x.fillStyle = p.type === 'corpse' ? '#b6ff8a' : '#8f8b82'; x.beginPath(); x.arc(-2, -lift - 2, 2.5, 0, TAU); x.fill();
    }
    x.restore();
  }

  function drawEffect(x, e) {
    const k = e.t / e.life;
    x.save();
    if (e.type === 'ring') {
      x.globalAlpha = 1 - k; x.strokeStyle = e.color; x.lineWidth = 3;
      x.beginPath(); x.arc(e.x, e.y, e.r + (e.max - e.r) * k, 0, TAU); x.stroke();
    } else if (e.type === 'boom') {
      const r = e.r * (0.5 + 0.7 * k);
      const g = x.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
      if (e.plague) { g.addColorStop(0, `rgba(200,255,170,${1 - k})`); g.addColorStop(0.45, `rgba(110,220,80,${0.75 * (1 - k)})`); g.addColorStop(1, 'rgba(40,90,30,0)'); }
      else if (e.fire) { g.addColorStop(0, `rgba(255,240,180,${1 - k})`); g.addColorStop(0.4, `rgba(255,130,30,${0.8 * (1 - k)})`); g.addColorStop(1, 'rgba(120,40,10,0)'); }
      else { g.addColorStop(0, `rgba(230,220,200,${0.9 * (1 - k)})`); g.addColorStop(1, 'rgba(120,110,90,0)'); }
      x.fillStyle = g; x.beginPath(); x.arc(e.x, e.y, r, 0, TAU); x.fill();
      x.fillStyle = `rgba(60,55,50,${0.35 * (1 - k)})`;
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + e.r; x.beginPath(); x.arc(e.x + Math.cos(a) * r * 0.7, e.y + Math.sin(a) * r * 0.4 - k * 20, r * 0.3, 0, TAU); x.fill(); }
    } else if (e.type === 'spark') {
      x.globalAlpha = 1 - k; x.strokeStyle = e.color || '#fff'; x.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; x.beginPath(); x.moveTo(e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3); x.lineTo(e.x + Math.cos(a) * (5 + 8 * k), e.y + Math.sin(a) * (5 + 8 * k)); x.stroke(); }
    } else if (e.type === 'heal') {
      x.globalAlpha = 1 - k; x.strokeStyle = '#9dffa8'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(e.sx, e.sy - 20); x.lineTo(e.x, e.y - 12); x.stroke();
      for (let i = 0; i < 3; i++) { const yy = e.y - 10 - k * 24 - i * 6; x.fillStyle = '#b8ffbf'; x.fillRect(e.x - 6 + i * 6 - 1, yy - 3, 2, 6); x.fillRect(e.x - 6 + i * 6 - 3, yy - 1, 6, 2); }
    } else if (e.type === 'die') {
      x.globalAlpha = 0.7 * (1 - k); x.fillStyle = WM.SIDE_COLORS[e.side].dark;
      x.beginPath(); x.ellipse(e.x, e.y + 8, 10 + 6 * k, 4 + 2 * k, 0, 0, TAU); x.fill();
    } else if (e.type === 'debris') {
      x.globalAlpha = 1 - k; x.fillStyle = '#8a7a62'; x.translate(e.x, e.y); x.rotate(e.t * 8); x.fillRect(-3, -2, 6, 4);
    }
    x.restore();
  }

  // ---- main render --------------------------------------------------------------
  WM.render = function (ctx, game, view, ui) {
    if (!chunks) buildChunks();
    const t = game.time;
    const L = view.camX, R = view.camX + view.vw;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox - view.camX * view.scale, view.oy - (view.camY || 0) * view.scale);
    for (const ch of chunks) if (ch.x + CHUNK >= L && ch.x <= R) ctx.drawImage(ch.c, ch.x, 0, CHUNK, WM.H);
    const inView = (px, m) => px > L - (m || 80) && px < R + (m || 80);
    const fogOn = !ui.noFog;
    const me = game.me || 0; // [net] the side this client plays
    const seeEnemy = (e) => !fogOn || e.side === me || game.isVisible(e.x, e.y);

    // keep placement ghost (setup phase)
    if (ui.placing === 'keep' && ui.hover) {
      const c = keepCell(ui.hover, me);
      if (c) {
        const ok = game.canPlaceKeep(me, c.col, c.row);
        const x0 = WM.ZONE_X[me] + c.col * WM.CELL, y0 = WM.ZONE_TOP + c.row * WM.CELL;
        ctx.fillStyle = ok ? 'rgba(120,255,140,0.3)' : 'rgba(255,80,80,0.3)';
        ctx.fillRect(x0 + 2, y0 + 2, WM.CELL * 2 - 4, WM.CELL * 2 - 4);
        ctx.globalAlpha = 0.65; WM.drawBuildingSprite(ctx, 'keep', me, x0 + WM.CELL, y0 + WM.CELL, 1, null, game.sides[me].faction); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(x0 + WM.CELL, y0 + WM.CELL, WM.KEEP.range, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if (game.phase === 'setup' && ui.placing === 'keep') {
      const zx = WM.ZONE_X[me], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL;
      ctx.strokeStyle = `rgba(255,215,106,${0.5 + 0.4 * Math.sin(performance.now() / 250)})`; ctx.lineWidth = 4;
      ctx.strokeRect(zx - 8, WM.ZONE_TOP - 8, zw + 16, zh + 16);
    }
    // placement ghost
    if (ui.placing && ui.placing !== 'keep' && ui.hover) {
      const cell = WM.cellAt(me, ui.hover.x, ui.hover.y);
      if (cell) {
        const c = WM.cellCenter(me, cell.col, cell.row);
        const ok = game.canPlace(me, ui.placing, cell.col, cell.row);
        ctx.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,80,0.35)';
        ctx.fillRect(c.x - WM.CELL / 2 + 2, c.y - WM.CELL / 2 + 2, WM.CELL - 4, WM.CELL - 4);
        ctx.globalAlpha = 0.6; WM.drawBuildingSprite(ctx, ui.placing, me, c.x, c.y, 1, null, game.sides[me].faction); ctx.globalAlpha = 1;
        const def = WM.BUILDINGS[ui.placing];
        if (def.defense) { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(c.x, c.y, def.defense.range, 0, TAU); ctx.stroke(); }
      }
    }
    for (const e of game.effects) if (e.type === 'die' && inView(e.x) && seeEnemy(e)) drawEffect(ctx, e);

    // depth-sorted scene: buildings, ground units, builders; flyers drawn after
    const sel = ui.selected;
    const scene = [];
    for (const b of game.buildings) {
      if (!inView(b.x, 120)) continue;
      if (fogOn && b.side !== me && !b.seen) continue;
      scene.push({ y: b.y + 20, b });
    }
    const flyers = [];
    for (const u of game.units) {
      if (!inView(u.x) || !seeEnemy(u)) continue;
      if (WM.UNITS[u.type].flying) flyers.push(u); else scene.push({ y: u.y, u });
    }
    for (const s of [0, 1]) {
      const bd = game.sides[s].builder;
      if (bd.hidden) continue;
      if (inView(bd.x) && (s === me || !fogOn || game.isVisible(bd.x, bd.y))) scene.push({ y: bd.y + 8, bd, s });
    }
    scene.sort((a, b) => a.y - b.y);
    for (const it of scene) {
      if (it.b) drawBuilding(ctx, it.b, it.b === sel, t);
      else if (it.u) WM.drawUnit(ctx, it.u);
      else WM.drawBuilder(ctx, it.bd, it.s, t);
    }
    flyers.sort((a, b) => a.y - b.y);
    for (const u of flyers) WM.drawUnit(ctx, u);

    if (sel && sel.type === 'tower' && sel.state === 'active') {
      const r = WM.BUILDINGS.tower.defense.range + 15 * (sel.level - 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sel.x, sel.y, r, 0, TAU); ctx.stroke();
    }
    // builder path
    const bd0 = game.sides[me].builder;
    const tgt = bd0.task ? { x: bd0.task.x, y: bd0.task.y + 22 } : bd0.tx != null ? { x: bd0.tx, y: bd0.ty } : null;
    if (tgt) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bd0.x, bd0.y); ctx.lineTo(tgt.x, tgt.y); ctx.stroke(); ctx.setLineDash([]); }

    for (const p of game.projectiles) if (inView(p.x) && (!fogOn || p.side === me || game.isVisible(p.x, p.y))) drawProjectile(ctx, p);
    for (const e of game.effects) if (e.type !== 'die' && inView(e.x) && (!fogOn || game.isVisible(e.x, e.y))) drawEffect(ctx, e);

    if (fogOn) drawFog(ctx, game);

    if (game.phase === 'countdown') {
      const n = Math.ceil(game.countdown);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const cx = ctx.canvas.width / 2, cy = ctx.canvas.height * 0.42, sz = Math.min(ctx.canvas.height * 0.22, 220);
      ctx.font = `900 ${sz}px Cinzel, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(n, cx + 4, cy + 6);
      ctx.fillStyle = '#ffd76a'; ctx.fillText(n, cx, cy);
      ctx.font = `700 ${sz * 0.22}px Cinzel, "Frank Ruhl Libre", serif`;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(WM.t('prepare'), cx + 2, cy + sz * 0.7 + 2);
      ctx.fillStyle = '#fff'; ctx.fillText(WM.t('prepare'), cx, cy + sz * 0.7);
      ctx.restore();
    }

    ctx.font = 'bold 16px "Alegreya Sans", "Assistant", sans-serif'; ctx.textAlign = 'center';
    for (const f of game.floaters) {
      if (!inView(f.x)) continue;
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  };

  // top-left tile of a 2×2 keep centred on the pointer
  function keepCell(p, side) {
    const col = Math.round((p.x - WM.ZONE_X[side || 0]) / WM.CELL - 1), row = Math.round((p.y - WM.ZONE_TOP) / WM.CELL - 1);
    if (col < -1 || col > WM.COLS - 1 || row < -1 || row > WM.ROWS - 1) return null;
    return { col: Math.max(0, Math.min(WM.COLS - 2, col)), row: Math.max(0, Math.min(WM.ROWS - 2, row)) };
  }
  WM.keepCell = keepCell;
  WM.resetTerrain = () => { chunks = null; }; // [net] redraw after the side colours swap

  function drawBuilding(x, b, sel, t) {
    const col = WM.SIDE_COLORS[b.side];
    if (b.state === 'planned') {
      x.save();
      x.setLineDash([6, 5]); x.strokeStyle = col.light; x.lineWidth = 2; x.strokeRect(b.x - 25, b.y - 25, 50, 50); x.setLineDash([]);
      x.globalAlpha = 0.35; WM.drawBuildingSprite(x, b.type, b.side, b.x, b.y, 1, null, b.fac);
      x.restore(); return;
    }
    const building = b.state === 'constructing';
    if (b.hitFlash > 0) x.filter = 'brightness(1.7)';
    WM.drawBuildingSprite(x, b.type, b.side, b.x, b.y, 1, building ? Math.max(0.08, b.progress) : null, b.fac);
    x.filter = 'none';
    if (!building) WM.drawBuildingAnim(x, b, t);
    if (b.every && b.state === 'active' && b.prod != null) {
      // production timer
      const w = b.type === 'keep' ? 70 : 40, y = b.type === 'keep' ? b.y + 58 : b.y + 37;
      x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(b.x - w / 2 - 1, y - 1, w + 2, 5);
      x.fillStyle = WM.BUILDINGS[b.type] && WM.BUILDINGS[b.type].unit ? WM.SIDE_COLORS[b.side].light : '#ffd76a';
      x.fillRect(b.x - w / 2, y, w * Math.max(0, Math.min(1, 1 - b.prod / b.every)), 3);
    }
    if (b.type !== 'keep') {
      for (let i = 0; i < b.level; i++) {
        x.fillStyle = '#2a1d14'; x.beginPath(); x.arc(b.x - 19 + i * 9, b.y + 30, 4, 0, TAU); x.fill();
        x.fillStyle = '#ffd76a'; x.beginPath(); x.arc(b.x - 19 + i * 9, b.y + 30, 2.8, 0, TAU); x.fill();
      }
    }
    if (building) {
      x.strokeStyle = '#7a5532'; x.lineWidth = 2;
      const top = b.y + 24 - 60 * b.progress;
      for (const sx of [-24, 24]) { x.beginPath(); x.moveTo(b.x + sx, b.y + 24); x.lineTo(b.x + sx, top - 6); x.stroke(); }
      x.beginPath(); x.moveTo(b.x - 26, top); x.lineTo(b.x + 26, top); x.moveTo(b.x - 24, b.y + 24); x.lineTo(b.x + 24, top); x.stroke();
      x.fillStyle = 'rgba(0,0,0,0.65)'; x.fillRect(b.x - 25, b.y + 34, 50, 6);
      x.fillStyle = '#ffd76a'; x.fillRect(b.x - 24, b.y + 35, 48 * b.progress, 4);
    }
    if (sel) {
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2;
      const h = b.size / 2 + 6;
      x.beginPath(); x.ellipse(b.x, b.y + h * 0.55, h * 1.15, h * 0.5, 0, 0, TAU); x.stroke();
    }
    if (!building && b.hp < b.maxHp) WM.hpBar(x, b.x, WM.buildingTop(b) - 8, b.type === 'keep' ? 100 : 48, Math.max(0, b.hp / b.maxHp));
  }
})();
