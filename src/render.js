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
    const R0 = WM.ROAD[0] - 20, R1 = WM.ROAD[1] + 20;
    x.moveTo(R0, WM.LANE_TOP - 10);
    for (let px = R0; px <= R1; px += 20) x.lineTo(px, WM.LANE_TOP - 10 + Math.sin(px / 90) * 8);
    x.lineTo(R1, WM.LANE_BOTTOM + 10);
    for (let px = R1; px >= R0; px -= 20) x.lineTo(px, WM.LANE_BOTTOM + 10 + Math.sin(px / 70) * 8);
    x.closePath(); x.fill();
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(80,55,25,0.18)' : 'rgba(255,240,200,0.12)';
      x.beginPath(); x.arc(WM.ROAD[0] + rnd() * (WM.ROAD[1] - WM.ROAD[0]), WM.LANE_TOP + rnd() * (WM.LANE_BOTTOM - WM.LANE_TOP), 1 + rnd() * 2.5, 0, TAU); x.fill();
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
    // castle grounds behind each courtyard
    for (const s of [0, 1]) {
      const kx = WM.KEEP_X[s];
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(kx, WM.KEEP_Y + 12, 78, 96, 0, 0, TAU); x.fill();
      x.fillStyle = '#9a8f78'; x.beginPath(); x.ellipse(kx, WM.KEEP_Y, 76, 92, 0, 0, TAU); x.fill();
      for (let i = 0; i < 160; i++) {
        const a = rnd() * TAU, rr = Math.sqrt(rnd());
        x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
        x.fillRect(kx + Math.cos(a) * rr * 70, WM.KEEP_Y + Math.sin(a) * rr * 86, 5, 3);
      }
    }
    // trees along the top and bottom
    for (let i = 0; i < 70; i++) {
      const px = WM.ROAD[0] + rnd() * (WM.ROAD[1] - WM.ROAD[0]), py = rnd() < 0.5 ? 20 + rnd() * 60 : WM.H - 80 + rnd() * 60;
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

  // ---- units: little soldiers drawn facing right, feet at y = 0 ----------
  const SKINS = ['#f1c9a0', '#e0ac69', '#c68642', '#8d5524'];
  const PANTS = '#4a3626', BOOT = '#2b1d12', STEEL = '#c4ccd4', STEEL_D = '#7d8791', WOOD = '#7a5230';

  function limb(x, x1, y1, x2, y2, w, c) {
    x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
  }
  function disc(x, cx, cy, r, c) { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }
  function rrect(x, px, py, w, h, r) {
    x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  }

  // o: { k, walk, atk (0..1), col, tier, skin, head, weapon, shield, legs, flash, robe }
  function drawHuman(x, o) {
    const k = o.k, w = o.walk, col = o.col;
    const body = o.flash ? '#fff' : o.robe || col.main;
    const gold = o.tier > 1 ? '#ffd76a' : col.light;
    const hipY = -9 * k;
    // legs
    if (o.legs !== false) {
      if (o.robeLong) {
        x.fillStyle = body; x.beginPath(); x.moveTo(-4 * k, hipY); x.lineTo(4 * k, hipY); x.lineTo(5 * k + w * 0.4 * k, -0.5 * k); x.lineTo(-5 * k - w * 0.4 * k, -0.5 * k); x.closePath(); x.fill();
        disc(x, -2 * k - w * 0.6 * k, -0.6 * k, 1.6 * k, BOOT); disc(x, 2 * k + w * 0.6 * k, -0.6 * k, 1.6 * k, BOOT);
      } else {
        limb(x, -1.4 * k, hipY, -1.4 * k - w * k, -1.2 * k, 2.8 * k, PANTS);
        limb(x, 1.4 * k, hipY, 1.4 * k + w * k, -1.2 * k, 2.8 * k, PANTS);
        x.fillStyle = BOOT;
        x.beginPath(); x.ellipse(-1 * k - w * k, -0.9 * k, 2 * k, 1.2 * k, 0, 0, TAU); x.fill();
        x.beginPath(); x.ellipse(1.8 * k + w * k, -0.9 * k, 2 * k, 1.2 * k, 0, 0, TAU); x.fill();
      }
    }
    // back arm
    limb(x, -1.5 * k, -17 * k, -3 * k - w * 0.6 * k, -11 * k, 2.4 * k, col.dark);
    // torso
    x.fillStyle = body; rrect(x, -4 * k, -19.5 * k, 8 * k, 11.5 * k, 2.6 * k); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1; x.stroke();
    if (o.armour) { x.fillStyle = STEEL; rrect(x, -3.4 * k, -19 * k, 6.8 * k, 6 * k, 2 * k); x.fill(); }
    x.fillStyle = '#5a3a1e'; x.fillRect(-4 * k, -11.5 * k, 8 * k, 1.5 * k);
    x.fillStyle = gold; x.fillRect(-0.6 * k, -11.5 * k, 1.6 * k, 1.5 * k);
    // head
    const hx = 0.4 * k, hy = -23.5 * k;
    disc(x, hx, hy, 3.9 * k, o.skin);
    x.fillStyle = '#1b120b'; x.fillRect(hx + 1.6 * k, hy - 0.9 * k, 1 * k, 1.2 * k);
    drawHead(x, o, hx, hy, k, gold);
    // shield on the forward side
    if (o.shield) {
      x.fillStyle = o.flash ? '#fff' : col.main;
      x.beginPath(); x.moveTo(2 * k, -18 * k); x.lineTo(7 * k, -18 * k); x.lineTo(7 * k, -12 * k); x.quadraticCurveTo(7 * k, -8 * k, 4.5 * k, -6.5 * k); x.quadraticCurveTo(2 * k, -8 * k, 2 * k, -12 * k); x.closePath(); x.fill();
      x.strokeStyle = gold; x.lineWidth = 1.2 * k; x.stroke();
      limb(x, 4.5 * k, -16.5 * k, 4.5 * k, -10 * k, 1 * k, gold);
    }
    drawWeapon(x, o, k, gold);
  }

  function drawHead(x, o, hx, hy, k, gold) {
    const col = o.col;
    switch (o.head) {
      case 'helmet':
        x.fillStyle = STEEL; x.beginPath(); x.arc(hx, hy - 0.4 * k, 4.3 * k, Math.PI, 0); x.fill();
        x.fillRect(hx - 4.3 * k, hy - 0.8 * k, 8.6 * k, 1.4 * k);
        x.fillStyle = STEEL_D; x.fillRect(hx + 2.2 * k, hy - 0.5 * k, 1 * k, 3 * k);
        if (o.tier > 1) { x.fillStyle = gold; x.beginPath(); x.ellipse(hx - 1 * k, hy - 5.2 * k, 3.5 * k, 1.4 * k, -0.3, 0, TAU); x.fill(); }
        break;
      case 'greathelm':
        x.fillStyle = STEEL; x.beginPath(); x.arc(hx, hy, 4.4 * k, 0, TAU); x.fill();
        x.fillStyle = '#222'; x.fillRect(hx + 0.5 * k, hy - 0.8 * k, 4 * k, 1.2 * k);
        x.fillStyle = col.main; x.beginPath(); x.moveTo(hx - 1 * k, hy - 4 * k); x.quadraticCurveTo(hx - 7 * k, hy - 8 * k, hx - 9 * k, hy - 2 * k); x.quadraticCurveTo(hx - 5 * k, hy - 4 * k, hx - 1 * k, hy - 2.5 * k); x.fill();
        break;
      case 'hood':
        x.fillStyle = col.dark; x.beginPath(); x.arc(hx - 0.6 * k, hy - 0.3 * k, 4.6 * k, 0, TAU); x.fill();
        x.beginPath(); x.moveTo(hx - 4 * k, hy - 1 * k); x.lineTo(hx - 7.5 * k, hy + 3 * k); x.lineTo(hx - 3 * k, hy + 3 * k); x.fill();
        disc(x, hx + 1.2 * k, hy + 0.3 * k, 2.8 * k, o.skin);
        x.fillStyle = '#1b120b'; x.fillRect(hx + 2 * k, hy - 0.4 * k, 1 * k, 1.1 * k);
        break;
      case 'wizard':
        x.fillStyle = col.dark;
        x.beginPath(); x.ellipse(hx, hy - 2.6 * k, 6.5 * k, 1.6 * k, 0, 0, TAU); x.fill();
        x.beginPath(); x.moveTo(hx - 3.6 * k, hy - 3 * k); x.quadraticCurveTo(hx - 1 * k, hy - 9 * k, hx - 4.5 * k, hy - 13 * k); x.lineTo(hx + 3.6 * k, hy - 3 * k); x.closePath(); x.fill();
        disc(x, hx - 0.3 * k, hy - 6 * k, 0.9 * k, gold);
        x.fillStyle = '#ddd'; x.beginPath(); x.moveTo(hx - 0.5 * k, hy + 2 * k); x.lineTo(hx + 3.5 * k, hy + 2 * k); x.lineTo(hx + 1.2 * k, hy + 7 * k); x.closePath(); x.fill();
        break;
      case 'mitre':
        x.fillStyle = '#f4efe1'; x.beginPath(); x.arc(hx - 0.4 * k, hy - 0.2 * k, 4.5 * k, Math.PI * 0.75, Math.PI * 2.25); x.fill();
        x.beginPath(); x.moveTo(hx - 3 * k, hy - 3 * k); x.lineTo(hx, hy - 9 * k); x.lineTo(hx + 3 * k, hy - 3 * k); x.closePath(); x.fill();
        limb(x, hx, hy - 7.5 * k, hx, hy - 3.5 * k, 0.9 * k, '#d9a72b');
        break;
      case 'straw':
        x.fillStyle = '#d9b456'; x.beginPath(); x.ellipse(hx, hy - 2.4 * k, 6.2 * k, 1.5 * k, 0, 0, TAU); x.fill();
        x.beginPath(); x.arc(hx, hy - 2.6 * k, 3.2 * k, Math.PI, 0); x.fill();
        x.fillStyle = o.col.main; x.fillRect(hx - 3.2 * k, hy - 3.4 * k, 6.4 * k, 0.9 * k);
        break;
    }
  }

  function drawWeapon(x, o, k, gold) {
    const a = o.atk, sx = 1.5 * k, sy = -17 * k; // shoulder
    switch (o.weapon) {
      case 'sword': {
        const th = 0.5 + a * 2.0; // arm angle from straight down, forward
        const hx = sx + Math.sin(th) * 6 * k, hy = sy + Math.cos(th) * 6 * k;
        limb(x, sx, sy, hx, hy, 2.4 * k, o.col.dark);
        const bl = th + 1.9 - a * 1.5;
        limb(x, hx, hy, hx + Math.sin(bl) * 11 * k, hy + Math.cos(bl) * 11 * k, 1.6 * k, STEEL);
        limb(x, hx - Math.cos(bl) * 2 * k, hy + Math.sin(bl) * 2 * k, hx + Math.cos(bl) * 2 * k, hy - Math.sin(bl) * 2 * k, 1.2 * k, gold);
        break;
      }
      case 'bow': {
        const bx = 7.5 * k, by = -16 * k, pull = a > 0 ? 0 : 2.5 * k;
        limb(x, sx, sy, bx, by, 2.2 * k, o.col.dark);
        x.strokeStyle = WOOD; x.lineWidth = 1.5 * k; x.beginPath(); x.arc(bx - 3 * k, by, 8 * k, -1.1, 1.1); x.stroke();
        const tx = bx - 3 * k + Math.cos(1.1) * 8 * k, ty = Math.sin(1.1) * 8 * k;
        x.strokeStyle = '#eee'; x.lineWidth = 0.7 * k; x.beginPath(); x.moveTo(tx, by - ty); x.lineTo(bx - 2 * k - pull, by); x.lineTo(tx, by + ty); x.stroke();
        if (!a) limb(x, bx - 2 * k - pull, by, bx + 5 * k, by, 0.8 * k, '#6b4a24');
        break;
      }
      case 'staff': case 'holy': {
        const hx = 5 * k + a * 2 * k, hy = -13 * k - a * 3 * k;
        limb(x, sx, sy, hx, hy, 2.2 * k, o.col.dark);
        limb(x, hx, hy - 10 * k, hx, hy + 12 * k, 1.4 * k, WOOD);
        if (o.weapon === 'staff') {
          disc(x, hx, hy - 11 * k, (2.6 + a * 1.5) * k, 'rgba(255,150,40,0.45)');
          disc(x, hx, hy - 11 * k, 1.5 * k, '#ffd36a');
        } else {
          limb(x, hx, hy - 14 * k, hx, hy - 8 * k, 1.2 * k, '#d9a72b');
          limb(x, hx - 2 * k, hy - 12 * k, hx + 2 * k, hy - 12 * k, 1.2 * k, '#d9a72b');
        }
        break;
      }
      case 'hammer': {
        const th = 0.6 + a * 1.8;
        const hx = sx + Math.sin(th) * 6 * k, hy = sy + Math.cos(th) * 6 * k;
        limb(x, sx, sy, hx, hy, 2.2 * k, o.col.dark);
        const bl = th + 2.2;
        const ex = hx + Math.sin(bl) * 6 * k, ey = hy + Math.cos(bl) * 6 * k;
        limb(x, hx, hy, ex, ey, 1.2 * k, WOOD);
        x.save(); x.translate(ex, ey); x.rotate(-bl); x.fillStyle = '#8a8f96'; x.fillRect(-2.2 * k, -1.2 * k, 4.4 * k, 2.4 * k); x.restore();
        break;
      }
      case 'lance': {
        const thrust = a * 5 * k;
        limb(x, sx, sy, 6 * k + thrust, -14 * k, 2.2 * k, o.col.dark);
        limb(x, -4 * k + thrust, -12 * k, 22 * k + thrust, -19 * k, 1.5 * k, WOOD);
        x.fillStyle = STEEL; x.beginPath(); x.moveTo(25 * k + thrust, -19.8 * k); x.lineTo(20 * k + thrust, -20 * k); x.lineTo(20.6 * k + thrust, -17.4 * k); x.closePath(); x.fill();
        x.fillStyle = o.col.main; x.beginPath(); x.moveTo(15 * k + thrust, -17 * k); x.lineTo(19 * k + thrust, -18.2 * k); x.lineTo(16 * k + thrust, -14.5 * k); x.closePath(); x.fill();
        break;
      }
    }
  }

  function drawHorse(x, k, w, col, flash) {
    const legs = [[-6.5, 1], [-4, -1], [4.5, -1], [7, 1]];
    for (const [lx, ph] of legs) {
      const sw = w * ph * 1.4;
      limb(x, lx * k, -9 * k, lx * k + sw * k, -1 * k, 2.4 * k, '#5c3e22');
      disc(x, lx * k + sw * k, -0.8 * k, 1.3 * k, '#2b1d12');
    }
    x.fillStyle = flash ? '#fff' : '#8a5f37';
    x.beginPath(); x.ellipse(0, -12 * k, 10 * k, 4.8 * k, 0, 0, TAU); x.fill();
    // neck and head
    x.beginPath(); x.moveTo(6 * k, -15 * k); x.lineTo(10.5 * k, -23 * k); x.lineTo(13.5 * k, -21 * k); x.lineTo(9.5 * k, -11 * k); x.closePath(); x.fill();
    x.beginPath(); x.ellipse(13.5 * k, -22 * k, 4 * k, 2.1 * k, 0.35, 0, TAU); x.fill();
    x.fillStyle = '#3d2814'; x.beginPath(); x.moveTo(9.5 * k, -23.5 * k); x.lineTo(6 * k, -15 * k); x.lineTo(7.5 * k, -15 * k); x.lineTo(11 * k, -23 * k); x.fill();
    limb(x, -9.5 * k, -13 * k, -13 * k, -6 * k + w * 0.5 * k, 2 * k, '#3d2814');
    // caparison
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-8 * k, -14 * k); x.lineTo(6 * k, -14 * k); x.lineTo(5 * k, -7 * k); x.lineTo(-7 * k, -7 * k); x.closePath(); x.fill();
    x.fillStyle = col.light; x.fillRect(-7 * k, -8.2 * k, 12 * k, 1.2 * k);
  }

  function drawCatapult(x, k, a, col, flash) {
    const arm = a > 0 ? -0.2 : -1.25; // angle of the throwing arm
    x.fillStyle = flash ? '#fff' : WOOD;
    x.fillRect(-11 * k, -7 * k, 22 * k, 3.5 * k);
    limb(x, -2 * k, -6 * k, 2 * k, -15 * k, 2 * k, '#5c3e22');
    limb(x, 6 * k, -6 * k, 2 * k, -15 * k, 2 * k, '#5c3e22');
    x.save(); x.translate(2 * k, -14 * k); x.rotate(arm);
    limb(x, 0, 0, -15 * k, 0, 2 * k, '#6b4a24');
    x.fillStyle = '#3a2a1a'; x.beginPath(); x.arc(-15 * k, -1.5 * k, 2.6 * k, 0, Math.PI); x.fill();
    if (!a) disc(x, -15 * k, -2.5 * k, 1.8 * k, '#6d6a63');
    x.restore();
    x.fillStyle = col.main; x.fillRect(-11 * k, -9 * k, 6 * k, 2.4 * k);
    for (const wx of [-7.5, 7.5]) {
      disc(x, wx * k, -2.6 * k, 3.4 * k, '#3a2a1a');
      disc(x, wx * k, -2.6 * k, 1.1 * k, '#8a6a44');
    }
  }

  const UNIT_SCALE = 1.3; // figures are drawn larger than their collision circle
  const LOOK = {
    footman: { head: 'helmet', weapon: 'sword', shield: true, armour: true },
    archer: { head: 'hood', weapon: 'bow' },
    mage: { head: 'wizard', weapon: 'staff', robeLong: true, robeDark: true },
    cleric: { head: 'mitre', weapon: 'holy', robeLong: true, robe: '#f1ead8' },
  };

  function drawUnit(x, u) {
    const col = WM.SIDE_COLORS[u.side];
    const r = u.radius;
    const walk = u.moving ? Math.sin(u.anim * 9) * 2.4 : 0;
    const atk = u.attackAnim ? u.attackAnim / 0.18 : 0;
    const flash = u.hitFlash > 0;
    const skin = SKINS[u.id % SKINS.length];
    x.save(); x.translate(u.x, u.y + r * 0.7);
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(0, 0, r * 1.3, r * 0.45, 0, 0, TAU); x.fill();
    x.scale(u.face * UNIT_SCALE, UNIT_SCALE);
    if (u.type === 'knight') {
      const k = r / 12;
      drawHorse(x, k, walk, col, flash);
      x.save(); x.translate(-1 * k, -5 * k);
      drawHuman(x, { k: k * 0.95, walk: 0, atk, col, tier: u.level, skin, head: 'greathelm', weapon: 'lance', legs: false, armour: true, flash });
      x.restore();
    } else if (u.type === 'catapult') {
      drawCatapult(x, r / 12, atk, col, flash);
    } else {
      const L = LOOK[u.type];
      const o = Object.assign({ k: r / 11, walk, atk, col, tier: u.level, skin, flash }, L);
      if (L.robeDark) o.robe = col.dark;
      if (u.type === 'cleric') o.robe = '#f1ead8';
      drawHuman(x, o);
      if (u.type === 'cleric') { x.fillStyle = col.main; x.fillRect(-1 * o.k, -19 * o.k, 2 * o.k, 10 * o.k); }
    }
    x.restore();
    const top = u.y + r * 0.7 - UNIT_SCALE * (u.type === 'catapult' ? r * 1.4 : u.type === 'knight' ? r * 2.5 : r * 2.75);
    if (u.level > 1) {
      x.fillStyle = '#ffd76a';
      for (let i = 0; i < u.level - 1; i++) { x.beginPath(); x.arc(u.x - 3 + i * 6, top - 8, 2, 0, TAU); x.fill(); }
    }
    if (u.hp < u.maxHp) hpBar(x, u.x, top - 4, Math.max(18, r * 1.8), Math.max(0, u.hp / u.maxHp));
  }

  function circle(x, cx, cy, r, fill, stroke) {
    x.fillStyle = fill; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.strokeStyle = stroke; x.lineWidth = 2; x.stroke();
  }

  function drawBuilder(x, bd, side, t) {
    const col = WM.SIDE_COLORS[side];
    const moving = bd.lx != null && (Math.abs(bd.lx - bd.x) + Math.abs(bd.ly - bd.y)) > 0.01;
    if (bd.lx != null && bd.x !== bd.lx) bd.face = bd.x > bd.lx ? 1 : -1;
    bd.lx = bd.x; bd.ly = bd.y;
    x.save(); x.translate(bd.x, bd.y + 8);
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(0, 0, 11, 4, 0, 0, TAU); x.fill();
    x.scale(bd.face || (side === 0 ? 1 : -1), 1);
    const swing = bd.working ? (Math.sin(t * 12) + 1) / 2 : 0;
    drawHuman(x, { k: 0.95, walk: moving ? Math.sin(t * 14) * 2.4 : 0, atk: swing, col, tier: 1, skin: SKINS[side], head: 'straw', weapon: 'hammer', robe: '#a0773f' });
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
