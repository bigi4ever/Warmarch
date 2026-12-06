// Warmarch — canvas renderer. Everything is drawn with paths; no image assets.
(function () {
  const TAU = Math.PI * 2;
  let bg = null;

  function makeBackground() {
    const c = document.createElement('canvas');
    c.width = WM.W; c.height = WM.H;
    const x = c.getContext('2d');
    // meadow
    const g = x.createLinearGradient(0, 0, 0, WM.H);
    g.addColorStop(0, '#4f7a3a'); g.addColorStop(1, '#3d6530');
    x.fillStyle = g; x.fillRect(0, 0, WM.W, WM.H);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,200,0.05)' : 'rgba(0,30,0,0.08)';
      const px = rnd() * WM.W, py = rnd() * WM.H;
      x.fillRect(px, py, 2 + rnd() * 3, 1 + rnd() * 2);
    }
    // battlefield road
    x.fillStyle = '#a88a5c';
    x.beginPath();
    x.moveTo(300, WM.LANE_TOP - 10);
    for (let px = 300; px <= 1300; px += 50) x.lineTo(px, WM.LANE_TOP - 10 + Math.sin(px / 90) * 8);
    x.lineTo(1300, WM.LANE_BOTTOM + 10);
    for (let px = 1300; px >= 300; px -= 50) x.lineTo(px, WM.LANE_BOTTOM + 10 + Math.sin(px / 70) * 8);
    x.closePath(); x.fill();
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(80,55,25,0.18)' : 'rgba(255,240,200,0.12)';
      x.beginPath(); x.arc(320 + rnd() * 960, WM.LANE_TOP + rnd() * (WM.LANE_BOTTOM - WM.LANE_TOP), 1 + rnd() * 2.5, 0, TAU); x.fill();
    }
    // centre line marker
    x.strokeStyle = 'rgba(70,45,20,0.25)'; x.setLineDash([10, 14]); x.lineWidth = 3;
    x.beginPath(); x.moveTo(800, WM.LANE_TOP); x.lineTo(800, WM.LANE_BOTTOM); x.stroke(); x.setLineDash([]);
    // build zones: paved courtyards
    for (const s of [0, 1]) {
      const zx = WM.ZONE_X[s], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(zx - 6, WM.ZONE_TOP - 6 + 4, zw + 12, zh + 12);
      x.fillStyle = '#8f8a7e'; x.fillRect(zx - 6, WM.ZONE_TOP - 6, zw + 12, zh + 12);
      for (let c = 0; c < WM.COLS; c++) for (let r = 0; r < WM.ROWS; r++) {
        const px = zx + c * WM.CELL, py = WM.ZONE_TOP + r * WM.CELL;
        x.fillStyle = (c + r) % 2 ? '#b3ad9f' : '#aaa496';
        x.fillRect(px + 1, py + 1, WM.CELL - 2, WM.CELL - 2);
        x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(px + 1, py + 1, WM.CELL - 2, 3);
      }
      x.strokeStyle = WM.SIDE_COLORS[s].dark; x.lineWidth = 4;
      x.strokeRect(zx - 6, WM.ZONE_TOP - 6, zw + 12, zh + 12);
    }
    // trees along the top and bottom
    for (let i = 0; i < 70; i++) {
      const px = 300 + rnd() * 1000, py = rnd() < 0.5 ? 20 + rnd() * 60 : WM.H - 80 + rnd() * 60;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px + 4, py + 10, 16, 7, 0, 0, TAU); x.fill();
      x.fillStyle = '#2e5226'; x.beginPath(); x.arc(px, py, 15 + rnd() * 6, 0, TAU); x.fill();
      x.fillStyle = '#3f6b31'; x.beginPath(); x.arc(px - 4, py - 4, 9 + rnd() * 4, 0, TAU); x.fill();
    }
    return c;
  }

  function hpBar(x, cx, cy, w, ratio, side) {
    x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(cx - w / 2 - 1, cy - 1, w + 2, 5);
    x.fillStyle = ratio > 0.5 ? '#5fd35f' : ratio > 0.25 ? '#e8c33a' : '#e2493b';
    x.fillRect(cx - w / 2, cy, w * ratio, 3);
  }

  // ---- building icons ---------------------------------------------------
  function icon(x, type, s, color) {
    x.save(); x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 2.4; x.lineCap = 'round';
    x.beginPath();
    switch (type) {
      case 'barracks': x.moveTo(-s, -s); x.lineTo(s, s); x.moveTo(s, -s); x.lineTo(-s, s); x.stroke(); break;
      case 'range': x.arc(0, 0, s, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, s * 0.4, 0, TAU); x.fill(); break;
      case 'stable': x.arc(0, 0, s, Math.PI * 0.15, Math.PI * 0.85, true); x.stroke(); break;
      case 'magetower':
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU * 2) / 5; i ? x.lineTo(Math.cos(a) * s, Math.sin(a) * s) : x.moveTo(Math.cos(a) * s, Math.sin(a) * s); }
        x.closePath(); x.fill(); break;
      case 'temple': x.moveTo(0, -s); x.lineTo(0, s); x.moveTo(-s * 0.7, -s * 0.25); x.lineTo(s * 0.7, -s * 0.25); x.stroke(); break;
      case 'workshop': x.arc(0, 0, s * 0.6, 0, TAU); x.stroke(); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; x.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6); x.lineTo(Math.cos(a) * s, Math.sin(a) * s); } x.stroke(); break;
      case 'tower': x.moveTo(0, -s); x.lineTo(0, s * 0.6); x.moveTo(-s * 0.5, -s * 0.4); x.lineTo(0, -s); x.lineTo(s * 0.5, -s * 0.4); x.stroke(); break;
      case 'market': x.arc(0, 0, s * 0.85, 0, TAU); x.fill(); x.fillStyle = 'rgba(0,0,0,0.35)'; x.font = `bold ${s * 1.3}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$', 0, 1); break;
    }
    x.restore();
  }
  WM.drawIcon = icon;

  function drawBuilding(x, b, sel, t) {
    const col = WM.SIDE_COLORS[b.side];
    const h = b.size / 2;
    x.save(); x.translate(b.x, b.y);
    if (b.state === 'planned') {
      x.setLineDash([6, 5]); x.strokeStyle = col.light; x.lineWidth = 2; x.strokeRect(-h, -h, b.size, b.size); x.setLineDash([]);
      x.globalAlpha = 0.5; icon(x, b.type, 9, col.light); x.restore(); return;
    }
    if (b.type === 'keep') { drawKeep(x, b, col, t); x.restore(); drawHp(x, b); return; }
    // shadow
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-h + 5, -h + 7, b.size, b.size);
    const building = b.state === 'constructing';
    x.globalAlpha = building ? 0.45 + 0.55 * b.progress : 1;
    // walls
    x.fillStyle = b.hitFlash > 0 ? '#fff' : '#d8cdb4'; x.fillRect(-h, -h * 0.35, b.size, h * 1.35);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(-h, h * 0.6, b.size, h * 0.4);
    // roof
    x.fillStyle = col.main;
    x.beginPath(); x.moveTo(-h - 3, -h * 0.3); x.lineTo(0, -h - 6); x.lineTo(h + 3, -h * 0.3); x.closePath(); x.fill();
    x.fillStyle = col.dark; x.beginPath(); x.moveTo(0, -h - 6); x.lineTo(h + 3, -h * 0.3); x.lineTo(0, -h * 0.3); x.closePath(); x.fill();
    if (b.type === 'tower') {
      x.fillStyle = '#9b927f'; x.fillRect(-h * 0.45, -h - 10, h * 0.9, h * 0.9);
      x.fillStyle = col.main; for (let i = -1; i <= 1; i++) x.fillRect(i * h * 0.3 - 4, -h - 16, 8, 7);
    }
    // emblem
    x.fillStyle = col.dark; x.beginPath(); x.arc(0, h * 0.2, 11, 0, TAU); x.fill();
    icon(x, b.type, 6.5, '#fff');
    x.globalAlpha = 1;
    // level pips
    for (let i = 0; i < b.level; i++) { x.fillStyle = '#ffd76a'; x.beginPath(); x.arc(-h + 7 + i * 9, h - 6, 3.2, 0, TAU); x.fill(); }
    if (building) {
      x.strokeStyle = '#6b4a24'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(-h, h); x.lineTo(h, -h * 0.3); x.moveTo(-h, -h * 0.3); x.lineTo(h, h); x.stroke();
      x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(-h, h + 4, b.size, 5);
      x.fillStyle = '#ffd76a'; x.fillRect(-h, h + 4, b.size * b.progress, 5);
    }
    if (sel) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(-h - 5, -h - 9, b.size + 10, b.size + 14); }
    x.restore();
    if (!building) drawHp(x, b);
  }

  function drawHp(x, b) {
    if (b.hp < b.maxHp) hpBar(x, b.x, b.y - b.size / 2 - 16, b.size, Math.max(0, b.hp / b.maxHp));
  }

  function drawKeep(x, b, col, t) {
    const h = b.size / 2;
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(-h + 8, -h + 10, b.size, b.size);
    x.fillStyle = b.hitFlash > 0 ? '#fff' : '#c9bea5'; x.fillRect(-h, -h * 0.6, b.size, h * 1.6);
    x.fillStyle = '#b1a68d'; x.fillRect(-h, h * 0.55, b.size, h * 0.45);
    // corner towers
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      x.fillStyle = '#d9cfb8'; x.beginPath(); x.arc(sx * h, sy * h * 0.75, 16, 0, TAU); x.fill();
      x.fillStyle = col.main; x.beginPath(); x.moveTo(sx * h - 17, sy * h * 0.75 - 4); x.lineTo(sx * h, sy * h * 0.75 - 30); x.lineTo(sx * h + 17, sy * h * 0.75 - 4); x.closePath(); x.fill();
    }
    // gate
    x.fillStyle = '#4a3420'; x.beginPath(); x.moveTo(-14, h); x.lineTo(-14, h * 0.25); x.arc(0, h * 0.25, 14, Math.PI, 0); x.lineTo(14, h); x.closePath(); x.fill();
    // flag
    const wave = Math.sin(t * 4) * 4;
    x.strokeStyle = '#3a2a1a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -h * 0.6); x.lineTo(0, -h - 30); x.stroke();
    x.fillStyle = col.main; x.beginPath(); x.moveTo(0, -h - 30); x.quadraticCurveTo(14, -h - 32 + wave, 30, -h - 26 + wave); x.lineTo(0, -h - 14); x.closePath(); x.fill();
  }

  // ---- units ------------------------------------------------------------
  function drawUnit(x, u) {
    const col = WM.SIDE_COLORS[u.side];
    const r = u.radius;
    const bob = u.moving ? Math.sin(u.anim * 10) * 1.5 : 0;
    x.save(); x.translate(u.x, u.y);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(0, r * 0.8, r * 1.1, r * 0.45, 0, 0, TAU); x.fill();
    x.translate(0, bob);
    x.scale(u.face, 1);
    const body = u.hitFlash > 0 ? '#fff' : col.main;
    const lunge = u.attackAnim ? 4 : 0;
    switch (u.type) {
      case 'knight':
        x.fillStyle = '#7a5532'; x.beginPath(); x.ellipse(0, r * 0.25, r * 1.25, r * 0.6, 0, 0, TAU); x.fill();
        x.fillStyle = '#5c3e22'; x.beginPath(); x.ellipse(r * 1.05, -r * 0.1, r * 0.45, r * 0.3, -0.5, 0, TAU); x.fill();
        circle(x, -r * 0.1, -r * 0.45, r * 0.62, body, col.dark);
        x.strokeStyle = '#e8e8e8'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -r * 0.5); x.lineTo(r * 1.6 + lunge, -r * 0.9); x.stroke();
        break;
      case 'catapult':
        x.fillStyle = '#7a5532'; x.fillRect(-r, -r * 0.3, r * 2, r * 0.7);
        x.fillStyle = '#3a2a1a'; for (const wx of [-r * 0.65, r * 0.65]) { x.beginPath(); x.arc(wx, r * 0.45, r * 0.35, 0, TAU); x.fill(); }
        x.strokeStyle = '#5c3e22'; x.lineWidth = 3; x.beginPath(); x.moveTo(-r * 0.4, -r * 0.2);
        x.lineTo(u.attackAnim ? r * 0.6 : -r * 1.0, -r * 1.2); x.stroke();
        x.fillStyle = body; x.fillRect(-r * 0.9, -r * 0.55, r * 0.5, r * 0.3);
        break;
      default:
        circle(x, 0, 0, r, body, col.dark);
        if (u.type === 'footman') {
          x.fillStyle = col.light; x.fillRect(-r * 0.9, -r * 0.3, r * 0.55, r * 0.9);
          x.strokeStyle = '#eee'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(r * 0.3, 0); x.lineTo(r * 1.3 + lunge, -r * 0.6); x.stroke();
        } else if (u.type === 'archer') {
          x.strokeStyle = '#6b4a24'; x.lineWidth = 2; x.beginPath(); x.arc(r * 0.7, 0, r * 0.8, -1.2, 1.2); x.stroke();
          x.strokeStyle = '#ddd'; x.lineWidth = 1; x.beginPath(); x.moveTo(r * 0.7 + Math.cos(-1.2) * r * 0.8, Math.sin(-1.2) * r * 0.8); x.lineTo(r * 0.7 + Math.cos(1.2) * r * 0.8, Math.sin(1.2) * r * 0.8); x.stroke();
        } else if (u.type === 'mage') {
          x.fillStyle = col.dark; x.beginPath(); x.moveTo(-r * 0.8, -r * 0.4); x.lineTo(r * 0.1, -r * 2); x.lineTo(r * 0.8, -r * 0.4); x.closePath(); x.fill();
          x.fillStyle = '#ffb347'; x.beginPath(); x.arc(r * 1.1, -r * 0.2, 3, 0, TAU); x.fill();
        } else if (u.type === 'cleric') {
          x.fillStyle = '#f4efe1'; x.beginPath(); x.arc(0, 0, r * 0.65, 0, TAU); x.fill();
          x.strokeStyle = '#d9a72b'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(0, -r * 0.45); x.lineTo(0, r * 0.45); x.moveTo(-r * 0.3, -r * 0.1); x.lineTo(r * 0.3, -r * 0.1); x.stroke();
        }
    }
    x.restore();
    if (u.level > 1) {
      x.fillStyle = '#ffd76a';
      for (let i = 0; i < u.level - 1; i++) { x.beginPath(); x.arc(u.x - 3 + i * 6, u.y - r - 9, 2, 0, TAU); x.fill(); }
    }
    if (u.hp < u.maxHp) hpBar(x, u.x, u.y - r - 6, r * 2, Math.max(0, u.hp / u.maxHp));
  }

  function circle(x, cx, cy, r, fill, stroke) {
    x.fillStyle = fill; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.strokeStyle = stroke; x.lineWidth = 2; x.stroke();
  }

  function drawBuilder(x, bd, side, t) {
    const col = WM.SIDE_COLORS[side];
    x.save(); x.translate(bd.x, bd.y);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(0, 9, 10, 4, 0, 0, TAU); x.fill();
    circle(x, 0, 0, 9, '#e9c46a', col.dark);
    x.fillStyle = col.main; x.beginPath(); x.arc(0, -3, 9, Math.PI, 0); x.fill();
    const sw = bd.working ? Math.sin(t * 14) * 0.9 : 0.3;
    x.rotate(sw); x.strokeStyle = '#6b4a24'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(6, 0); x.lineTo(16, -8); x.stroke();
    x.fillStyle = '#888'; x.fillRect(13, -12, 7, 5);
    x.restore();
  }

  function drawProjectile(x, p) {
    x.save(); x.translate(p.x, p.y);
    if (p.type === 'arrow') {
      x.rotate(p.angle || 0); x.strokeStyle = '#3a2a1a'; x.lineWidth = 2; x.beginPath(); x.moveTo(-8, 0); x.lineTo(5, 0); x.stroke();
      x.fillStyle = '#ddd'; x.beginPath(); x.moveTo(7, 0); x.lineTo(3, -2.5); x.lineTo(3, 2.5); x.fill();
    } else if (p.type === 'fire') {
      x.fillStyle = 'rgba(255,120,30,0.35)'; x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill();
      x.fillStyle = '#ffcf4a'; x.beginPath(); x.arc(0, 0, 4.5, 0, TAU); x.fill();
    } else if (p.type === 'holy') {
      x.fillStyle = '#fff6c2'; x.beginPath(); x.arc(0, 0, 3.5, 0, TAU); x.fill();
    } else if (p.type === 'rock') {
      const total = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1;
      const done = 1 - Math.hypot(p.tx - p.x, p.ty - p.y) / total;
      const lift = Math.sin(Math.max(0, Math.min(1, done)) * Math.PI) * 50;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(0, 4, 5, 2, 0, 0, TAU); x.fill();
      x.fillStyle = '#6d6a63'; x.beginPath(); x.arc(0, -lift, 6, 0, TAU); x.fill();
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
      x.globalAlpha = 1 - k;
      x.fillStyle = e.fire ? 'rgba(255,140,40,0.55)' : 'rgba(200,190,170,0.6)';
      x.beginPath(); x.arc(e.x, e.y, e.r * (0.4 + 0.6 * k), 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,230,140,0.8)'; x.beginPath(); x.arc(e.x, e.y, e.r * 0.4 * (1 - k), 0, TAU); x.fill();
    } else if (e.type === 'spark') {
      x.globalAlpha = 1 - k; x.strokeStyle = e.color || '#fff';  x.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; x.beginPath(); x.moveTo(e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3); x.lineTo(e.x + Math.cos(a) * (5 + 8 * k), e.y + Math.sin(a) * (5 + 8 * k)); x.stroke(); }
    } else if (e.type === 'heal') {
      x.globalAlpha = 1 - k; x.strokeStyle = '#9dffa8'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(e.sx, e.sy); x.lineTo(e.x, e.y); x.stroke();
      x.beginPath(); x.arc(e.x, e.y, 6 + 10 * k, 0, TAU); x.stroke();
    } else if (e.type === 'die') {
      x.globalAlpha = 0.7 * (1 - k); x.fillStyle = WM.SIDE_COLORS[e.side].dark;
      x.beginPath(); x.ellipse(e.x, e.y + 4, 10 + 6 * k, 4 + 2 * k, 0, 0, TAU); x.fill();
    }
    x.restore();
  }

  WM.render = function (ctx, game, view, ui) {
    if (!bg) bg = makeBackground();
    const t = game.time;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    ctx.drawImage(bg, 0, 0);
    // placement ghost & grid highlight
    if (ui.placing && ui.hover) {
      const cell = WM.cellAt(0, ui.hover.x, ui.hover.y);
      if (cell) {
        const c = WM.cellCenter(0, cell.col, cell.row);
        const ok = game.canPlace(0, ui.placing, cell.col, cell.row);
        ctx.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,80,0.35)';
        ctx.fillRect(c.x - WM.CELL / 2 + 2, c.y - WM.CELL / 2 + 2, WM.CELL - 4, WM.CELL - 4);
        ctx.save(); ctx.translate(c.x, c.y); ctx.globalAlpha = 0.8; WM.drawIcon(ctx, ui.placing, 10, '#fff'); ctx.restore();
        const def = WM.BUILDINGS[ui.placing];
        if (def.defense) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(c.x, c.y, def.defense.range, 0, TAU); ctx.stroke(); }
      }
    }
    const sel = ui.selected;
    const ents = [...game.buildings].sort((a, b) => a.y - b.y);
    for (const b of ents) drawBuilding(ctx, b, b === sel, t);
    if (sel && sel.type === 'tower' && sel.state === 'active') {
      const r = WM.BUILDINGS.tower.defense.range + 15 * (sel.level - 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(sel.x, sel.y, r, 0, TAU); ctx.stroke();
    }
    for (const e of game.effects) if (e.type === 'die') drawEffect(ctx, e);
    const us = [...game.units].sort((a, b) => a.y - b.y);
    for (const u of us) drawUnit(ctx, u);
    // builder path
    const bd0 = game.sides[0].builder;
    const tgt = bd0.task ? { x: bd0.task.x, y: bd0.task.y + 22 } : bd0.tx != null ? { x: bd0.tx, y: bd0.ty } : null;
    if (tgt) { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bd0.x, bd0.y); ctx.lineTo(tgt.x, tgt.y); ctx.stroke(); ctx.setLineDash([]); }
    for (const s of [0, 1]) drawBuilder(ctx, game.sides[s].builder, s, t);
    for (const p of game.projectiles) drawProjectile(ctx, p);
    for (const e of game.effects) if (e.type !== 'die') drawEffect(ctx, e);
    ctx.font = 'bold 15px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  };
})();
