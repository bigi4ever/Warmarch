// Warmarch — soldier sprites drawn with canvas paths.
(function () {
  const TAU = Math.PI * 2;
  function hpBar(x, cx, cy, w, ratio) {
    x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(cx - w / 2 - 1, cy - 1, w + 2, 5);
    x.fillStyle = ratio > 0.5 ? '#5fd35f' : ratio > 0.25 ? '#e8c33a' : '#e2493b';
    x.fillRect(cx - w / 2, cy, w * ratio, 3);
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
        limb(x, -1.4 * k, hipY, -1.4 * k - w * k, -1.2 * k, (o.bones ? 1.6 : 2.8) * k, o.legCol || PANTS);
        limb(x, 1.4 * k, hipY, 1.4 * k + w * k, -1.2 * k, (o.bones ? 1.6 : 2.8) * k, o.legCol || PANTS);
        x.fillStyle = o.bootCol || BOOT;
        x.beginPath(); x.ellipse(-1 * k - w * k, -0.9 * k, 2 * k, 1.2 * k, 0, 0, TAU); x.fill();
        x.beginPath(); x.ellipse(1.8 * k + w * k, -0.9 * k, 2 * k, 1.2 * k, 0, 0, TAU); x.fill();
      }
    }
    // back arm
    limb(x, -1.5 * k, -17 * k, -3 * k - w * 0.6 * k, -11 * k, 2.4 * k, o.arm || col.dark);
    if (o.roundShield) {
      disc(x, -3.5 * k, -13 * k, 4.6 * k, o.flash ? '#fff' : col.main);
      x.strokeStyle = gold; x.lineWidth = 1 * k; x.beginPath(); x.arc(-3.5 * k, -13 * k, 4.6 * k, 0, TAU); x.stroke();
      disc(x, -3.5 * k, -13 * k, 1.2 * k, STEEL);
    }
    // torso
    if (o.bones) {
      // ribcage with a tattered team-coloured sash
      const bc = o.flash ? '#fff' : '#e8e2cc';
      limb(x, 0, -19.5 * k, 0, -9 * k, 1.4 * k, bc);
      for (let i = 0; i < 4; i++) { const yy = -18 * k + i * 2.3 * k; x.strokeStyle = bc; x.lineWidth = 1.1 * k; x.beginPath(); x.moveTo(-3.4 * k, yy + 0.8 * k); x.quadraticCurveTo(0, yy - 1 * k, 3.4 * k, yy + 0.8 * k); x.stroke(); }
      x.fillStyle = col.main; x.beginPath(); x.moveTo(-3 * k, -19.5 * k); x.lineTo(-0.5 * k, -19.5 * k); x.lineTo(3.5 * k, -9.5 * k); x.lineTo(1.5 * k, -8.5 * k); x.closePath(); x.fill();
    } else {
      x.fillStyle = body; rrect(x, -4 * k * (o.bulk || 1), -19.5 * k, 8 * k * (o.bulk || 1), 11.5 * k, 2.6 * k); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1; x.stroke();
    }
    if (o.fur) { x.fillStyle = '#5b4030'; rrect(x, -4.6 * k, -20.5 * k, 9.2 * k, 5 * k, 2.4 * k); x.fill(); x.fillStyle = col.main; x.fillRect(-4 * k, -14 * k, 8 * k, 2 * k); }
    if (o.armour) { x.fillStyle = o.armourCol || STEEL; rrect(x, -3.4 * k, -19 * k, 6.8 * k, 6 * k, 2 * k); x.fill(); }
    if (!o.bones) {
      x.fillStyle = '#5a3a1e'; x.fillRect(-4 * k, -11.5 * k, 8 * k, 1.5 * k);
      x.fillStyle = gold; x.fillRect(-0.6 * k, -11.5 * k, 1.6 * k, 1.5 * k);
    }
    // head
    const hx = 0.4 * k, hy = -23.5 * k;
    disc(x, hx, hy, 3.9 * k, o.skin);
    x.fillStyle = o.eyeCol || '#1b120b'; x.fillRect(hx + 1.6 * k, hy - 0.9 * k, 1 * k, 1.2 * k);
    drawHead(x, o, hx, hy, k, gold);
    if (o.tusks) {
      x.fillStyle = '#f4ecd6';
      x.beginPath(); x.moveTo(hx + 1.6 * k, hy + 2.2 * k); x.lineTo(hx + 2.4 * k, hy + 0.4 * k); x.lineTo(hx + 2.6 * k, hy + 2.3 * k); x.fill();
      x.beginPath(); x.moveTo(hx + 3 * k, hy + 2 * k); x.lineTo(hx + 3.8 * k, hy + 0.5 * k); x.lineTo(hx + 3.9 * k, hy + 2 * k); x.fill();
    }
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
      case 'kettle':
        x.fillStyle = STEEL_D; x.beginPath(); x.ellipse(hx, hy - 1.6 * k, 6.4 * k, 1.5 * k, 0, 0, TAU); x.fill();
        x.fillStyle = STEEL; x.beginPath(); x.arc(hx, hy - 1.8 * k, 3.8 * k, Math.PI, 0); x.fill();
        if (o.tier > 1) disc(x, hx, hy - 5.8 * k, 1.1 * k, gold);
        break;
      case 'horned':
        x.fillStyle = '#b5532a'; x.beginPath(); x.ellipse(hx + 1.2 * k, hy + 3 * k, 3.4 * k, 2.6 * k, 0.2, 0, TAU); x.fill();
        x.fillStyle = '#1b120b'; x.fillRect(hx + 1.6 * k, hy - 0.9 * k, 1 * k, 1.2 * k);
        x.fillStyle = STEEL_D; x.beginPath(); x.arc(hx, hy - 0.6 * k, 4.2 * k, Math.PI, 0); x.fill();
        x.fillStyle = '#efe6cf';
        for (const sgn of [-1, 1]) { x.beginPath(); x.moveTo(hx + sgn * 3 * k, hy - 2.5 * k); x.quadraticCurveTo(hx + sgn * 7 * k, hy - 4 * k, hx + sgn * 6 * k, hy - 9 * k); x.quadraticCurveTo(hx + sgn * 5 * k, hy - 5 * k, hx + sgn * 2 * k, hy - 4 * k); x.fill(); }
        break;
      case 'orchelm':
        x.fillStyle = '#5d5a55'; x.beginPath(); x.arc(hx - 0.3 * k, hy - 0.8 * k, 4.4 * k, Math.PI, 0); x.fill();
        x.fillRect(hx - 4.7 * k, hy - 1.2 * k, 9 * k, 1.5 * k);
        x.fillStyle = '#8a8680';
        for (const sx of [-2.6, 0, 2.6]) { x.beginPath(); x.moveTo(hx + (sx - 0.9) * k, hy - 4 * k); x.lineTo(hx + sx * k, hy - 7.5 * k); x.lineTo(hx + (sx + 0.9) * k, hy - 4 * k); x.fill(); }
        if (o.tier > 1) { x.fillStyle = gold; x.fillRect(hx - 4.7 * k, hy - 1.2 * k, 9 * k, 0.8 * k); }
        break;
      case 'mohawk':
        x.fillStyle = '#2a1a10';
        for (let i = 0; i < 5; i++) { const a = Math.PI * (1.05 + i * 0.2); x.beginPath(); x.moveTo(hx + Math.cos(a) * 3.4 * k, hy + Math.sin(a) * 3.4 * k); x.lineTo(hx + Math.cos(a) * 7 * k, hy + Math.sin(a) * 7 * k); x.lineTo(hx + Math.cos(a + 0.2) * 3.4 * k, hy + Math.sin(a + 0.2) * 3.4 * k); x.fill(); }
        if (o.tier > 1) disc(x, hx - 3.8 * k, hy + 0.6 * k, 0.9 * k, gold);
        break;
      case 'bandana':
        x.fillStyle = col.main; x.beginPath(); x.arc(hx, hy - 0.8 * k, 4.1 * k, Math.PI * 1.02, Math.PI * 1.98); x.fill();
        x.beginPath(); x.moveTo(hx - 3.6 * k, hy - 1.5 * k); x.lineTo(hx - 7 * k, hy + 0.5 * k); x.lineTo(hx - 6.5 * k, hy - 2.5 * k); x.fill();
        break;
      case 'feathers':
        x.fillStyle = '#5a3a24'; x.fillRect(hx - 4 * k, hy - 2.6 * k, 8 * k, 1.6 * k);
        for (const [dx, c] of [[-3, '#c8372d'], [-1, '#f4ecd6'], [1, '#d9a72b'], [3, '#f4ecd6']]) { x.fillStyle = c; x.beginPath(); x.ellipse(hx + dx * k, hy - 6 * k, 0.9 * k, 3.2 * k, dx * 0.08, 0, TAU); x.fill(); }
        break;
      case 'skull':
        x.fillStyle = '#1b1420'; x.fillRect(hx + 0.6 * k, hy - 1.4 * k, 2.2 * k, 1.8 * k); x.fillRect(hx - 1.6 * k, hy - 1.4 * k, 1.6 * k, 1.8 * k);
        x.fillStyle = '#d6cfb8'; x.fillRect(hx - 0.4 * k, hy + 2.4 * k, 3.6 * k, 1.6 * k);
        x.fillStyle = '#1b1420'; for (let i = 0; i < 3; i++) x.fillRect(hx + i * 1.1 * k, hy + 2.4 * k, 0.4 * k, 1.6 * k);
        if (o.tier > 1) { x.fillStyle = gold; x.beginPath(); x.moveTo(hx - 3 * k, hy - 3.4 * k); x.lineTo(hx - 2 * k, hy - 6 * k); x.lineTo(hx - 0.6 * k, hy - 3.8 * k); x.lineTo(hx + 0.6 * k, hy - 6.4 * k); x.lineTo(hx + 1.8 * k, hy - 3.8 * k); x.lineTo(hx + 3 * k, hy - 6 * k); x.lineTo(hx + 3.2 * k, hy - 3.2 * k); x.fill(); }
        break;
      case 'skullhelm':
        x.fillStyle = '#1b1420'; x.fillRect(hx + 0.6 * k, hy - 0.8 * k, 2.2 * k, 1.6 * k);
        x.fillStyle = '#4a4552'; x.beginPath(); x.arc(hx, hy - 0.6 * k, 4.4 * k, Math.PI, 0); x.fill();
        x.beginPath(); x.moveTo(hx - 1 * k, hy - 4.6 * k); x.lineTo(hx, hy - 8 * k); x.lineTo(hx + 1 * k, hy - 4.6 * k); x.fill();
        break;
      case 'ghoul':
        x.fillStyle = o.skin; x.beginPath(); x.moveTo(hx - 2.6 * k, hy - 2.6 * k); x.lineTo(hx - 5.4 * k, hy - 6 * k); x.lineTo(hx - 1 * k, hy - 3.6 * k); x.fill();
        x.fillStyle = '#d9ff6a'; x.fillRect(hx + 1.6 * k, hy - 0.9 * k, 1.1 * k, 1.1 * k);
        x.fillStyle = '#f4ecd6'; x.beginPath(); x.moveTo(hx + 1.5 * k, hy + 2 * k); x.lineTo(hx + 2 * k, hy + 3.4 * k); x.lineTo(hx + 2.6 * k, hy + 2 * k); x.lineTo(hx + 3.1 * k, hy + 3.4 * k); x.lineTo(hx + 3.6 * k, hy + 2 * k); x.fill();
        break;
      case 'hoodglow':
        x.fillStyle = o.robe || col.dark; x.beginPath(); x.arc(hx - 0.4 * k, hy - 0.4 * k, 4.9 * k, 0, TAU); x.fill();
        x.beginPath(); x.moveTo(hx - 1 * k, hy - 4.6 * k); x.quadraticCurveTo(hx - 4 * k, hy - 9 * k, hx - 7 * k, hy - 7 * k); x.lineTo(hx - 4 * k, hy - 2 * k); x.fill();
        disc(x, hx + 1.2 * k, hy + 0.3 * k, 3 * k, '#0e0a12');
        disc(x, hx + 2.2 * k, hy - 0.3 * k, 1.4 * k, 'rgba(125,255,138,0.35)');
        x.fillStyle = '#9dff9a'; x.fillRect(hx + 1.6 * k, hy - 0.8 * k, 1.1 * k, 1 * k); x.fillRect(hx + 3 * k, hy - 0.8 * k, 0.8 * k, 1 * k);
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
        limb(x, sx, sy, hx, hy, 2.4 * k, (o.arm || o.col.dark));
        const bl = th + 1.9 - a * 1.5;
        limb(x, hx, hy, hx + Math.sin(bl) * 11 * k, hy + Math.cos(bl) * 11 * k, 1.6 * k, STEEL);
        limb(x, hx - Math.cos(bl) * 2 * k, hy + Math.sin(bl) * 2 * k, hx + Math.cos(bl) * 2 * k, hy - Math.sin(bl) * 2 * k, 1.2 * k, gold);
        break;
      }
      case 'bow': {
        const bx = 7.5 * k, by = -16 * k, pull = a > 0 ? 0 : 2.5 * k;
        limb(x, sx, sy, bx, by, 2.2 * k, (o.arm || o.col.dark));
        x.strokeStyle = WOOD; x.lineWidth = 1.5 * k; x.beginPath(); x.arc(bx - 3 * k, by, 8 * k, -1.1, 1.1); x.stroke();
        const tx = bx - 3 * k + Math.cos(1.1) * 8 * k, ty = Math.sin(1.1) * 8 * k;
        x.strokeStyle = '#eee'; x.lineWidth = 0.7 * k; x.beginPath(); x.moveTo(tx, by - ty); x.lineTo(bx - 2 * k - pull, by); x.lineTo(tx, by + ty); x.stroke();
        if (!a) limb(x, bx - 2 * k - pull, by, bx + 5 * k, by, 0.8 * k, '#6b4a24');
        break;
      }
      case 'staff': case 'holy': {
        const hx = 5 * k + a * 2 * k, hy = -13 * k - a * 3 * k;
        limb(x, sx, sy, hx, hy, 2.2 * k, (o.arm || o.col.dark));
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
        limb(x, sx, sy, hx, hy, 2.2 * k, (o.arm || o.col.dark));
        const bl = th + 2.2;
        const ex = hx + Math.sin(bl) * 6 * k, ey = hy + Math.cos(bl) * 6 * k;
        limb(x, hx, hy, ex, ey, 1.2 * k, WOOD);
        x.save(); x.translate(ex, ey); x.rotate(-bl); x.fillStyle = '#8a8f96'; x.fillRect(-2.2 * k, -1.2 * k, 4.4 * k, 2.4 * k); x.restore();
        break;
      }
      case 'spear': {
        const thrust = a * 6 * k;
        limb(x, sx, sy, 5 * k + thrust, -13 * k, 2.3 * k, o.arm || o.col.dark);
        limb(x, -8 * k + thrust, -10 * k, 16 * k + thrust, -16 * k, 1.3 * k, WOOD);
        x.fillStyle = STEEL; x.beginPath(); x.moveTo(20 * k + thrust, -17 * k); x.lineTo(15 * k + thrust, -17.4 * k); x.lineTo(15.8 * k + thrust, -14.6 * k); x.closePath(); x.fill();
        break;
      }
      case 'axe': {
        const th = 0.3 + a * 2.6;
        const hx = sx + Math.sin(th) * 6 * k, hy = sy + Math.cos(th) * 6 * k;
        limb(x, sx, sy, hx, hy, 2.6 * k, o.arm || o.col.dark);
        const bl = th + 2.1 - a * 1.8;
        const ex = hx + Math.sin(bl) * 10 * k, ey = hy + Math.cos(bl) * 10 * k;
        limb(x, hx - Math.sin(bl) * 2 * k, hy - Math.cos(bl) * 2 * k, ex, ey, 1.4 * k, WOOD);
        x.save(); x.translate(ex, ey); x.rotate(-bl);
        x.fillStyle = STEEL; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(5 * k, -1 * k, 5 * k, -4.5 * k); x.lineTo(0, -2.5 * k); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(5 * k, 1 * k, 5 * k, 4.5 * k); x.lineTo(0, 2.5 * k); x.closePath(); x.fill();
        x.restore();
        break;
      }
      case 'drum': {
        const hx = sx + 4 * k, hy = sy + 4 * k - a * 4 * k;
        x.fillStyle = '#8a5f37'; x.beginPath(); x.ellipse(5 * k, -11 * k, 4.6 * k, 3.4 * k, 0, 0, TAU); x.fill();
        x.fillStyle = '#e9dcbc'; x.beginPath(); x.ellipse(5 * k, -13.4 * k, 4.6 * k, 1.4 * k, 0, 0, TAU); x.fill();
        x.strokeStyle = o.col.main; x.lineWidth = 0.9 * k; x.beginPath(); x.moveTo(1 * k, -12 * k); x.lineTo(5 * k, -8 * k); x.lineTo(9 * k, -12 * k); x.stroke();
        limb(x, sx, sy, hx, hy, 2.4 * k, o.arm || o.col.dark);
        limb(x, hx, hy, hx + 3 * k, hy - 3 * k + a * 4 * k, 1 * k, '#5c3e22');
        disc(x, hx + 3 * k, hy - 3 * k + a * 4 * k, 1 * k, '#efe6cf');
        break;
      }
      case 'claws': {
        const reach = a * 5 * k;
        limb(x, sx, sy, 6 * k + reach, -14 * k, 2.2 * k, o.arm || o.skin);
        for (let i = -1; i <= 1; i++) limb(x, 6 * k + reach, -14 * k, 9 * k + reach, -14 * k + i * 1.6 * k, 0.7 * k, '#f4ecd6');
        break;
      }
      case 'plaguestaff': case 'skullstaff': {
        const hx = 5 * k + a * 2 * k, hy = -13 * k - a * 3 * k;
        limb(x, sx, sy, hx, hy, 2.2 * k, o.arm || o.col.dark);
        limb(x, hx, hy - 10 * k, hx, hy + 12 * k, 1.4 * k, '#3b3340');
        if (o.weapon === 'skullstaff') { disc(x, hx, hy - 12 * k, 2.4 * k, '#e8e2cc'); x.fillStyle = '#7dff8a'; x.fillRect(hx + 0.2 * k, hy - 12.6 * k, 0.9 * k, 0.9 * k); x.fillRect(hx - 1.2 * k, hy - 12.6 * k, 0.9 * k, 0.9 * k); }
        disc(x, hx, hy - 12 * k, (3 + a * 1.6) * k, 'rgba(125,255,138,0.35)');
        if (o.weapon === 'plaguestaff') disc(x, hx, hy - 12 * k, 1.6 * k, '#b6ff8a');
        break;
      }
      case 'lance': {
        const thrust = a * 5 * k;
        limb(x, sx, sy, 6 * k + thrust, -14 * k, 2.2 * k, (o.arm || o.col.dark));
        limb(x, -4 * k + thrust, -12 * k, 22 * k + thrust, -19 * k, 1.5 * k, WOOD);
        x.fillStyle = STEEL; x.beginPath(); x.moveTo(25 * k + thrust, -19.8 * k); x.lineTo(20 * k + thrust, -20 * k); x.lineTo(20.6 * k + thrust, -17.4 * k); x.closePath(); x.fill();
        x.fillStyle = o.col.main; x.beginPath(); x.moveTo(15 * k + thrust, -17 * k); x.lineTo(19 * k + thrust, -18.2 * k); x.lineTo(16 * k + thrust, -14.5 * k); x.closePath(); x.fill();
        break;
      }
    }
  }

  const HORSE = { body: '#8a5f37', leg: '#5c3e22', hoof: '#2b1d12', mane: '#3d2814' };
  const DREAD = { body: '#2e2a33', leg: '#e8e2cc', hoof: '#cfc8b0', mane: '#7dff8a', bones: true };
  function drawHorse(x, k, w, col, flash, P) {
    P = P || HORSE;
    const legs = [[-6.5, 1], [-4, -1], [4.5, -1], [7, 1]];
    for (const [lx, ph] of legs) {
      const sw = w * ph * 1.4;
      limb(x, lx * k, -9 * k, lx * k + sw * k, -1 * k, (P.bones ? 1.5 : 2.4) * k, P.leg);
      disc(x, lx * k + sw * k, -0.8 * k, 1.3 * k, P.hoof);
    }
    x.fillStyle = flash ? '#fff' : P.body;
    x.beginPath(); x.ellipse(0, -12 * k, 10 * k, 4.8 * k, 0, 0, TAU); x.fill();
    // neck and head
    x.beginPath(); x.moveTo(6 * k, -15 * k); x.lineTo(10.5 * k, -23 * k); x.lineTo(13.5 * k, -21 * k); x.lineTo(9.5 * k, -11 * k); x.closePath(); x.fill();
    x.beginPath(); x.ellipse(13.5 * k, -22 * k, 4 * k, 2.1 * k, 0.35, 0, TAU); x.fill();
    x.fillStyle = P.mane; x.beginPath(); x.moveTo(9.5 * k, -23.5 * k); x.lineTo(6 * k, -15 * k); x.lineTo(7.5 * k, -15 * k); x.lineTo(11 * k, -23 * k); x.fill();
    limb(x, -9.5 * k, -13 * k, -13 * k, -6 * k + w * 0.5 * k, 2 * k, P.mane);
    if (P.bones) {
      // skeletal steed: ribs and a skull face with glowing eyes
      x.strokeStyle = '#e8e2cc'; x.lineWidth = 0.9 * k;
      for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 2 * k, -16 * k); x.lineTo(i * 2 * k + 0.5 * k, -8.5 * k); x.stroke(); }
      x.fillStyle = '#e8e2cc'; x.beginPath(); x.ellipse(13.5 * k, -22 * k, 3.6 * k, 1.8 * k, 0.35, 0, TAU); x.fill();
      disc(x, 13.6 * k, -22.8 * k, 0.8 * k, '#7dff8a');
    }
    // caparison
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-8 * k, -14 * k); x.lineTo(6 * k, -14 * k); x.lineTo(5 * k, -7 * k); x.lineTo(-7 * k, -7 * k); x.closePath(); x.fill();
    x.fillStyle = col.light; x.fillRect(-7 * k, -8.2 * k, 12 * k, 1.2 * k);
  }

  // wolf mount for orc riders
  function drawWolf(x, k, w, col, flash) {
    const legs = [[-6, 1], [-3.5, -1], [4, -1], [6.5, 1]];
    for (const [lx, ph] of legs) {
      const sw = w * ph * 1.6;
      limb(x, lx * k, -8 * k, lx * k + sw * k, -1 * k, 2.2 * k, '#4f4a46');
      disc(x, lx * k + sw * k, -0.8 * k, 1.2 * k, '#2a2624');
    }
    x.fillStyle = flash ? '#fff' : '#6f6a64';
    x.beginPath(); x.ellipse(0, -11 * k, 9.5 * k, 4.4 * k, 0, 0, TAU); x.fill();
    x.fillStyle = flash ? '#fff' : '#8a847c'; x.beginPath(); x.ellipse(6 * k, -13 * k, 4.6 * k, 4.6 * k, 0, 0, TAU); x.fill();
    // head and snout
    x.fillStyle = flash ? '#fff' : '#76706a'; x.beginPath(); x.ellipse(11 * k, -16 * k, 3.6 * k, 3 * k, 0, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(12 * k, -17.5 * k); x.lineTo(18 * k + Math.abs(w) * 0.2 * k, -15.5 * k); x.lineTo(12.5 * k, -13.6 * k); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(9 * k, -18 * k); x.lineTo(9.6 * k, -22.5 * k); x.lineTo(11.6 * k, -18.6 * k); x.fill();
    disc(x, 17.6 * k, -15.6 * k, 0.9 * k, '#1b120b');
    x.fillStyle = '#ffd36a'; x.fillRect(12.6 * k, -17.2 * k, 1 * k, 0.9 * k);
    // bushy tail
    x.fillStyle = flash ? '#fff' : '#5d5852'; x.beginPath(); x.moveTo(-8.5 * k, -12.5 * k); x.quadraticCurveTo(-16 * k, -14 * k + w * 0.6 * k, -16 * k, -7 * k); x.quadraticCurveTo(-12 * k, -9 * k, -8 * k, -9.5 * k); x.fill();
    // saddle cloth
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-6 * k, -14.5 * k); x.lineTo(4 * k, -14.5 * k); x.lineTo(3 * k, -8 * k); x.lineTo(-5 * k, -8 * k); x.closePath(); x.fill();
  }

  const GRYPHON = { far: '#c9b48a', body: '#c08a45', leg: '#a8743a', tail: '#8a5a2a', front: '#f2ede0', near: '#e6dcc4', beak: '#e8a417', rider: null };
  const VULTURE = { far: '#3e3028', body: '#4f3b2c', leg: '#3a2a20', tail: '#2e2219', front: '#2f2620', head: '#d79a8a', near: '#5a4636', beak: '#c9b28a', rider: 'orc' };
  function drawGryphon(x, k, t, col, flash, atk, P) {
    P = P || GRYPHON;
    const flap = Math.sin(t * 9);
    // far wing
    x.fillStyle = P.far;
    x.beginPath(); x.moveTo(-2 * k, -14 * k); x.quadraticCurveTo(-8 * k, -26 * k - flap * 8 * k, -18 * k, -24 * k - flap * 10 * k); x.quadraticCurveTo(-10 * k, -18 * k, -4 * k, -11 * k); x.fill();
    // lion body
    x.fillStyle = flash ? '#fff' : P.body;
    x.beginPath(); x.ellipse(-2 * k, -11 * k, 10 * k, 4.6 * k, 0, 0, TAU); x.fill();
    limb(x, -9 * k, -9 * k, -11 * k, -3 * k + flap * k, 2.4 * k, P.leg);
    limb(x, -5 * k, -8 * k, -6 * k, -2.5 * k - flap * k, 2.4 * k, P.leg);
    limb(x, -12 * k, -11 * k, -17 * k, -8 * k + flap * 2 * k, 1.3 * k, P.tail);
    // bird front
    x.fillStyle = flash ? '#fff' : P.front;
    x.beginPath(); x.ellipse(6 * k, -14 * k, 5 * k, 4.2 * k, -0.3, 0, TAU); x.fill();
    if (P.head) { x.fillStyle = '#e9dcc4'; x.beginPath(); x.ellipse(8 * k, -17 * k, 3 * k, 1.6 * k, -0.6, 0, TAU); x.fill(); x.fillStyle = flash ? '#fff' : P.head; }
    x.beginPath(); x.arc(10 * k, -19 * k, 3.4 * k, 0, TAU); x.fill();
    x.fillStyle = P.beak; x.beginPath(); x.moveTo(12.5 * k, -20 * k); x.lineTo(16.5 * k + atk * 2 * k, -18.5 * k); x.lineTo(12.5 * k, -17.5 * k); x.closePath(); x.fill();
    x.fillStyle = '#1b120b'; x.fillRect(10.6 * k, -20.4 * k, 1.1 * k, 1.1 * k);
    limb(x, 7 * k, -11 * k, 9 * k + atk * 4 * k, -4 * k, 1.6 * k, P.beak);
    // saddle cloth
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-7 * k, -15 * k); x.lineTo(3 * k, -15 * k); x.lineTo(2 * k, -9 * k); x.lineTo(-6 * k, -9 * k); x.closePath(); x.fill();
    // rider
    x.save(); x.translate(-2 * k, -6 * k);
    if (P.rider === 'orc') drawHuman(x, { k: k * 0.8, walk: 0, atk, col, tier: 1, skin: '#6f9a4e', head: 'mohawk', weapon: 'axe', legs: false, tusks: true, flash });
    else drawHuman(x, { k: k * 0.8, walk: 0, atk, col, tier: 1, skin: '#e0ac69', head: 'helmet', weapon: 'spear', legs: false, armour: true, flash });
    x.restore();
    // near wing
    x.fillStyle = P.near;
    x.beginPath(); x.moveTo(0, -14 * k); x.quadraticCurveTo(-4 * k, -28 * k - flap * 10 * k, -14 * k, -30 * k - flap * 12 * k); x.quadraticCurveTo(-8 * k, -20 * k, -3 * k, -10 * k); x.fill();
    x.strokeStyle = 'rgba(120,90,50,0.5)'; x.lineWidth = 0.8 * k;
    for (let i = 1; i <= 3; i++) { x.beginPath(); x.moveTo(-2 * k, -12 * k); x.lineTo(-4 * k * i, -18 * k - i * 3 * k - flap * 3 * i * k); x.stroke(); }
  }

  // undead flyer: a hooded, legless spirit trailing wisps
  function drawWraith(x, k, t, col, flash, atk) {
    const sway = Math.sin(t * 3) * 1.5 * k;
    x.globalAlpha *= 0.88;
    const g = x.createLinearGradient(0, -30 * k, 0, 4 * k);
    g.addColorStop(0, flash ? '#fff' : '#d8e4ea'); g.addColorStop(0.6, flash ? '#fff' : '#9fb4c0'); g.addColorStop(1, 'rgba(120,150,170,0)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(-6 * k, -22 * k);
    x.quadraticCurveTo(-9 * k, -8 * k, -12 * k + sway, 2 * k); x.lineTo(-6 * k + sway, -2 * k); x.lineTo(-2 * k + sway, 3 * k); x.lineTo(1 * k + sway, -2 * k); x.lineTo(5 * k + sway, 2 * k);
    x.quadraticCurveTo(7 * k, -10 * k, 6 * k, -22 * k); x.closePath(); x.fill();
    x.fillStyle = col.main; x.fillRect(-5.5 * k, -16 * k, 11 * k, 2 * k);
    // arms reaching forward
    limb(x, 2 * k, -18 * k, 10 * k + atk * 4 * k, -14 * k, 2 * k, '#b8c8d2');
    // hood and glowing face
    x.fillStyle = flash ? '#fff' : '#c4d2da'; x.beginPath(); x.arc(0.5 * k, -24 * k, 5.4 * k, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(-3 * k, -28 * k); x.quadraticCurveTo(-8 * k, -30 * k, -11 * k, -24 * k); x.lineTo(-4 * k, -22 * k); x.fill();
    disc(x, 2 * k, -23.5 * k, 3.4 * k, '#0e0a14');
    x.fillStyle = '#9dfcff'; x.fillRect(2.2 * k, -24.6 * k, 1.2 * k, 1.2 * k); x.fillRect(4 * k, -24.6 * k, 0.9 * k, 1.2 * k);
    x.globalAlpha /= 0.88;
  }

  const CATA = { wood: WOOD, frame: '#5c3e22', arm: '#6b4a24', ammo: '#6d6a63', wheel: '#3a2a1a', hub: '#8a6a44' };
  const CATA_ORC = { wood: '#5e3d1f', frame: '#40260f', arm: '#4a3020', ammo: '#8a7e6a', wheel: '#2e1d10', hub: '#efe6cf', big: true };
  const CATA_UNDEAD = { wood: '#3b3340', frame: '#2a2430', arm: '#4f4656', ammo: '#7f9a6a', wheel: '#1e1a22', hub: '#e8e2cc' };
  function drawCatapult(x, k, a, col, flash, P) {
    P = P || CATA;
    const arm = a > 0 ? -0.2 : -1.25; // angle of the throwing arm
    x.fillStyle = flash ? '#fff' : P.wood;
    x.fillRect(-11 * k, -7 * k, 22 * k, 3.5 * k);
    limb(x, -2 * k, -6 * k, 2 * k, -15 * k, 2 * k, P.frame);
    limb(x, 6 * k, -6 * k, 2 * k, -15 * k, 2 * k, P.frame);
    x.save(); x.translate(2 * k, -14 * k); x.rotate(arm);
    limb(x, 0, 0, -15 * k, 0, 2 * k, P.arm);
    x.fillStyle = '#2a1e14'; x.beginPath(); x.arc(-15 * k, -1.5 * k, 2.6 * k, 0, Math.PI); x.fill();
    if (!a) disc(x, -15 * k, -2.5 * k, (P.big ? 2.6 : 1.8) * k, P.ammo);
    x.restore();
    x.fillStyle = col.main; x.fillRect(-11 * k, -9 * k, 6 * k, 2.4 * k);
    if (P === CATA_ORC) for (const sx of [-12, 12]) { x.fillStyle = '#efe6cf'; x.beginPath(); x.moveTo(sx * k, -6 * k); x.lineTo(sx * k + Math.sign(sx) * 4 * k, -10 * k); x.lineTo(sx * k, -4 * k); x.fill(); }
    if (P === CATA_UNDEAD) { disc(x, 9 * k, -9 * k, 1.8 * k, '#e8e2cc'); x.fillStyle = '#7dff8a'; x.fillRect(9.4 * k, -9.6 * k, 0.7 * k, 0.7 * k); }
    for (const wx of [-7.5, 7.5]) {
      disc(x, wx * k, -2.6 * k, 3.4 * k, P.wheel);
      disc(x, wx * k, -2.6 * k, 1.1 * k, P.hub);
    }
  }

  const UNIT_SCALE = 1.3; // figures are drawn larger than their collision circle
  const ORC_SKINS = ['#6f9a4e', '#5f8a44', '#7da35a', '#82995a'];
  const BONE = '#e8e2cc';
  const LOOK = {
    spearman: { head: 'kettle', weapon: 'spear', armour: true, roundShield: true },
    berserker: { head: 'horned', weapon: 'axe', fur: true },
    footman: { head: 'helmet', weapon: 'sword', shield: true, armour: true },
    archer: { head: 'hood', weapon: 'bow' },
    mage: { head: 'wizard', weapon: 'staff', robeLong: true, robeDark: true },
    cleric: { head: 'mitre', weapon: 'holy', robeLong: true, robe: '#f1ead8' },
    // orcs
    grunt: { orc: true, head: 'orchelm', weapon: 'axe', roundShield: true, armour: true, armourCol: '#6b4a30', tusks: true, bulk: 1.12 },
    axethrower: { orc: true, head: 'bandana', weapon: 'axe', tusks: true },
    trapper: { orc: true, head: 'mohawk', weapon: 'spear', fur: true, tusks: true },
    bloodrager: { orc: true, head: 'mohawk', weapon: 'axe', tusks: true, bare: true, bulk: 1.15 },
    shaman: { orc: true, head: 'feathers', weapon: 'staff', robeLong: true, robeDark: true, tusks: true },
    drummer: { orc: true, head: 'mohawk', weapon: 'drum', fur: true, tusks: true },
    // undead
    skeleton: { skin: BONE, head: 'skull', weapon: 'sword', shield: true, bones: true, legCol: BONE, bootCol: '#cfc8b0', arm: BONE },
    bonearcher: { skin: BONE, head: 'skull', weapon: 'bow', bones: true, legCol: BONE, bootCol: '#cfc8b0', arm: BONE },
    bonepike: { skin: BONE, head: 'skullhelm', weapon: 'spear', roundShield: true, bones: true, legCol: BONE, bootCol: '#cfc8b0', arm: BONE },
    ghoul: { skin: '#8e9a86', head: 'ghoul', weapon: 'claws', robe: '#5a5048', legCol: '#6f7a68', bootCol: '#4a5244', eyeCol: '#d9ff6a' },
    hexer: { head: 'hoodglow', weapon: 'plaguestaff', robeLong: true, robeDark: true, skin: '#9aa59a' },
    necro: { head: 'hoodglow', weapon: 'skullstaff', robeLong: true, robe: '#2a2430', skin: '#9aa59a' },
  };

  function drawUnit(x, u) {
    const col = WM.SIDE_COLORS[u.side];
    const r = u.radius;
    const walk = u.moving ? Math.sin(u.anim * 9) * 2.4 : 0;
    const atk = u.attackAnim ? u.attackAnim / 0.18 : 0;
    const flash = u.hitFlash > 0;
    const skin = SKINS[u.id % SKINS.length];
    const T = u.type;
    x.save(); x.translate(u.x, u.y + r * 0.7);
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(0, 0, r * 1.3, r * 0.45, 0, 0, TAU); x.fill();
    x.scale(u.face * UNIT_SCALE, UNIT_SCALE);
    let kind = 'foot';
    if (T === 'knight' || T === 'deathrider') {
      kind = 'mount';
      const k = r / 12;
      drawHorse(x, k, walk, col, flash, T === 'deathrider' ? DREAD : HORSE);
      x.save(); x.translate(-1 * k, -5 * k);
      if (T === 'knight') drawHuman(x, { k: k * 0.95, walk: 0, atk, col, tier: u.level, skin, head: 'greathelm', weapon: 'lance', legs: false, armour: true, flash });
      else drawHuman(x, { k: k * 0.95, walk: 0, atk, col, tier: u.level, skin: BONE, head: 'skullhelm', weapon: 'sword', legs: false, bones: true, arm: BONE, flash });
      x.restore();
    } else if (T === 'wolfrider') {
      kind = 'mount';
      const k = r / 12;
      drawWolf(x, k, walk, col, flash);
      x.save(); x.translate(-1.5 * k, -5 * k);
      drawHuman(x, { k: k * 0.92, walk: 0, atk, col, tier: u.level, skin: ORC_SKINS[u.id % 4], head: 'mohawk', weapon: 'axe', legs: false, tusks: true, fur: true, flash });
      x.restore();
    } else if (T === 'gryphon' || T === 'vulture') {
      kind = 'fly';
      const lift = 30 + Math.sin(u.anim * 3) * 4;
      x.translate(0, -lift / UNIT_SCALE);
      drawGryphon(x, r / 13, u.anim, col, flash, atk, T === 'vulture' ? VULTURE : GRYPHON);
    } else if (T === 'wraith') {
      kind = 'fly';
      const lift = 26 + Math.sin(u.anim * 2.4) * 5;
      x.translate(0, -lift / UNIT_SCALE);
      drawWraith(x, r / 12, u.anim, col, flash, atk);
    } else if (T === 'catapult' || T === 'boulder' || T === 'bonecart') {
      kind = 'siege';
      drawCatapult(x, r / 12, atk, col, flash, T === 'boulder' ? CATA_ORC : T === 'bonecart' ? CATA_UNDEAD : CATA);
    } else {
      const L = LOOK[T] || LOOK.footman;
      const o = Object.assign({ k: r / 11, walk, atk, col, tier: u.level, skin, flash }, L);
      if (L.orc) o.skin = ORC_SKINS[u.id % ORC_SKINS.length];
      if (L.robeDark) o.robe = col.dark;
      if (T === 'berserker') { o.robe = '#7a5634'; o.arm = skin; }
      if (L.bare) { o.robe = '#5a3a24'; o.arm = o.skin; }
      if (T === 'ghoul') o.arm = o.skin;
      drawHuman(x, o);
      if (T === 'cleric') { x.fillStyle = col.main; x.fillRect(-1 * o.k, -19 * o.k, 2 * o.k, 10 * o.k); }
    }
    x.restore();
    // plague: sickly green bubbles over the unit
    if (u.plague > 0) {
      x.fillStyle = 'rgba(140,255,120,0.6)';
      for (let i = 0; i < 3; i++) { const p = (u.anim * 0.8 + i / 3) % 1; x.beginPath(); x.arc(u.x - 6 + i * 6, u.y - r * 1.6 - p * 14, 1.6 + p, 0, TAU); x.fill(); }
    }
    const top = u.y + r * 0.7 - UNIT_SCALE * (kind === 'siege' ? r * 1.4 : kind === 'mount' ? r * 2.5 : kind === 'fly' ? r * 4.2 : r * 2.75);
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
    const scene = WM.game || WM.preview; // before the first battle the start-screen preview is drawn
    const fac = scene ? scene.sides[side].faction : side === 0 ? WM.playerFaction : 'kingdom';
    const base = { k: 0.95, walk: moving ? Math.sin(t * 14) * 2.4 : 0, atk: swing, col, tier: 1, skin: SKINS[side], head: 'straw', weapon: 'hammer', robe: '#a0773f' };
    if (fac === 'orcs') Object.assign(base, { skin: ORC_SKINS[0], head: 'bandana', tusks: true, robe: '#6b4a30' });
    else if (fac === 'undead') Object.assign(base, { skin: '#9aa59a', head: 'hoodglow', robe: '#3b3340', robeLong: true });
    drawHuman(x, base);
    x.restore();
  }

  WM.hpBar = hpBar;
  WM.drawUnit = drawUnit;
  WM.drawBuilder = drawBuilder;
  WM.drawHuman = drawHuman;
})();
