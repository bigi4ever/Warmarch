// Warmarch — building and castle art. Each design is drawn once per side into a cached sprite.
(function () {
  const TAU = Math.PI * 2;
  const RES = 2.5;                       // sprite pixels per world unit
  const BOX = { w: 84, h: 120, ox: 42, oy: 84 };   // regular building sprite box (origin = footprint centre)
  const KBOX = { w: 200, h: 240, ox: 100, oy: 150 }; // keep sprite box
  const cache = {};

  // ---- helpers ------------------------------------------------------------
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  function mix(a, b, t) {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  // Each people builds with its own materials; the team colour stays on roofs and banners.
  const THEMES = {
    kingdom: { stone: (c) => c, wood: (c) => c, log: ['#9b6b3c', '#5e3d1f', '#c49a64', '#b08350'], thatch: null, glow: null },
    orcs: { stone: (c) => mix(c, '#6e5843', 0.82), wood: (c) => mix(c, '#5b3a1e', 0.6), log: ['#7a5230', '#40260f', '#9a7a52', '#86643e'], thatch: '#6b5636', glow: '#ff9a3a' },
    undead: { stone: (c) => mix(c, '#4c4757', 0.85), wood: (c) => mix(c, '#3b3340', 0.8), log: ['#4f4656', '#28222e', '#6c6476', '#5c5466'], thatch: '#3d3846', glow: '#7dff8a' },
  };
  let TH = THEMES.kingdom;

  function shadow(x, cx, cy, rx, ry) {
    x.fillStyle = 'rgba(0,0,0,0.32)'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
  }
  function rect(x, px, py, w, h, c) { x.fillStyle = c; x.fillRect(px, py, w, h); }
  function disc(x, cx, cy, r, c) { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }
  function line(x, x1, y1, x2, y2, w, c) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); }
  function poly(x, pts, c) { x.fillStyle = c; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); }

  function stoneWall(x, px, py, w, h, base) {
    if (TH === THEMES.orcs && h < 40) { logWall(x, px, py, w, h); return; } // orcs build with logs
    base = TH.stone(base || '#d3c8ae');
    const g = x.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, shade(base, 0.12)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -0.18));
    x.fillStyle = g; x.fillRect(px, py, w, h);
    x.strokeStyle = 'rgba(70,55,35,0.28)'; x.lineWidth = 0.7;
    for (let r = 0, yy = py + 5; yy < py + h; yy += 5, r++) {
      x.beginPath(); x.moveTo(px, yy); x.lineTo(px + w, yy); x.stroke();
      for (let xx = px + (r % 2 ? 4 : 0); xx < px + w; xx += 8) { x.beginPath(); x.moveTo(xx, yy - 5); x.lineTo(xx, yy); x.stroke(); }
    }
    rect(x, px, py + h - 3, w, 3, 'rgba(0,0,0,0.18)');
    rect(x, px, py, w, 1.2, 'rgba(255,255,255,0.35)');
  }
  function woodWall(x, px, py, w, h, base) {
    base = TH.wood(base || '#a8763f');
    const g = x.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, shade(base, 0.1)); g.addColorStop(1, shade(base, -0.2));
    x.fillStyle = g; x.fillRect(px, py, w, h);
    x.strokeStyle = 'rgba(50,30,10,0.35)'; x.lineWidth = 0.8;
    for (let xx = px + 4; xx < px + w; xx += 4.5) { x.beginPath(); x.moveTo(xx, py); x.lineTo(xx, py + h); x.stroke(); }
    rect(x, px, py + h - 3, w, 3, 'rgba(0,0,0,0.2)');
  }
  function logWall(x, px, py, w, h) {
    for (let yy = py; yy < py + h; yy += 4.4) {
      const g = x.createLinearGradient(0, yy, 0, yy + 4.4);
      g.addColorStop(0, TH.log[0]); g.addColorStop(1, TH.log[1]);
      x.fillStyle = g; x.fillRect(px, yy, w, 4.4);
      disc(x, px, yy + 2.2, 2.2, TH.log[2]); disc(x, px + w, yy + 2.2, 2.2, TH.log[3]);
    }
  }
  function hipRoof(x, cx, y0, w, h, color, thatch) {
    if (thatch && TH.thatch) color = TH.thatch;
    if (TH === THEMES.orcs) return hideRoof(x, cx, y0, w, h, color);
    if (TH === THEMES.undead) return gothicRoof(x, cx, y0, w, h, color);
    const inset = w * 0.2;
    poly(x, [cx - w / 2, y0, cx + w / 2, y0, cx + w / 2 - inset, y0 - h, cx - w / 2 + inset, y0 - h], color);
    poly(x, [cx, y0, cx + w / 2, y0, cx + w / 2 - inset, y0 - h, cx, y0 - h], shade(color, -0.22));
    x.strokeStyle = thatch ? 'rgba(90,60,20,0.45)' : 'rgba(0,0,0,0.18)'; x.lineWidth = 0.8;
    for (let i = 1; i < 5; i++) {
      const yy = y0 - (h * i) / 5, k = (inset * i) / 5;
      x.beginPath(); x.moveTo(cx - w / 2 + k, yy); x.lineTo(cx + w / 2 - k, yy); x.stroke();
    }
    if (thatch) for (let xx = cx - w / 2 + 3; xx < cx + w / 2; xx += 3) line(x, xx, y0, xx + (cx - xx) * 0.15, y0 - 4, 0.6, 'rgba(90,60,20,0.4)');
    line(x, cx - w / 2 + inset, y0 - h, cx + w / 2 - inset, y0 - h, 1.6, shade(color, 0.3));
    rect(x, cx - w / 2, y0 - 1, w, 2, shade(color, -0.4));
  }
  // orcs: stitched hide stretched over poles, bone tusks at the ridge
  function hideRoof(x, cx, y0, w, h, color) {
    h *= 1.25;
    const hw = w / 2;
    x.fillStyle = color;
    x.beginPath(); x.moveTo(cx - hw - 2, y0 + 2);
    for (let i = 0; i <= 6; i++) x.lineTo(cx - hw + (w * i) / 6, y0 + (i % 2 ? 4 : 1));
    x.lineTo(cx + hw * 0.18, y0 - h); x.lineTo(cx - hw * 0.18, y0 - h); x.closePath(); x.fill();
    x.fillStyle = shade(color, -0.28);
    x.beginPath(); x.moveTo(cx, y0 + 2); x.lineTo(cx + hw + 2, y0 + 2); x.lineTo(cx + hw * 0.18, y0 - h); x.lineTo(cx, y0 - h); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(40,20,8,0.55)'; x.lineWidth = 0.8; x.setLineDash([1.6, 1.4]);
    for (const f of [0.33, 0.66]) { x.beginPath(); x.moveTo(cx - hw + w * f, y0 + 2); x.lineTo(cx - hw * 0.18 + hw * 0.36 * f, y0 - h); x.stroke(); }
    x.setLineDash([]);
    rect(x, cx - hw * 0.5, y0 - h * 0.55, 6, 5, shade(color, 0.18)); rect(x, cx + hw * 0.25, y0 - h * 0.3, 5, 4, shade(color, -0.4));
    line(x, cx - hw * 0.3, y0 - h - 7, cx + hw * 0.1, y0 - h + 3, 1.6, '#5e3d1f'); line(x, cx + hw * 0.3, y0 - h - 7, cx - hw * 0.1, y0 - h + 3, 1.6, '#5e3d1f');
    tusk(x, cx - hw * 0.2, y0 - h + 1, -1, 9); tusk(x, cx + hw * 0.2, y0 - h + 1, 1, 9);
  }
  // undead: steep slate roofs with iron spikes
  function gothicRoof(x, cx, y0, w, h, color) {
    h *= 1.7;
    const c = shade(color, -0.35), hw = w / 2 - 2;
    poly(x, [cx - hw, y0, cx + hw, y0, cx, y0 - h], c);
    poly(x, [cx, y0, cx + hw, y0, cx, y0 - h], shade(c, -0.3));
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 0.7;
    for (let i = 1; i < 5; i++) { const yy = y0 - (h * i) / 5, k = hw * (1 - i / 5); x.beginPath(); x.moveTo(cx - k, yy); x.lineTo(cx + k, yy); x.stroke(); }
    rect(x, cx - hw - 1, y0 - 1, w - 2, 2, '#1e1a22');
    line(x, cx, y0 - h, cx, y0 - h - 8, 1.2, '#2a2430'); poly(x, [cx - 2, y0 - h - 6, cx + 2, y0 - h - 6, cx, y0 - h - 11], '#2a2430');
    windowLit(x, cx, y0 - h * 0.35, 4, 6, '#7dff8a');
  }

  function coneRoof(x, cx, y0, r, h, color) {
    if (TH === THEMES.undead) { h *= 1.5; r *= 0.85; color = shade(color, -0.35); }
    const g = x.createLinearGradient(cx - r, 0, cx + r, 0);
    g.addColorStop(0, shade(color, 0.2)); g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.35));
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - r, y0); x.lineTo(cx, y0 - h); x.lineTo(cx + r, y0); x.quadraticCurveTo(cx, y0 + r * 0.25, cx - r, y0); x.fill();
  }
  function cylinder(x, cx, top, r, h, base) {
    base = TH.stone(base);
    const g = x.createLinearGradient(cx - r, 0, cx + r, 0);
    g.addColorStop(0, shade(base, 0.15)); g.addColorStop(0.45, base); g.addColorStop(1, shade(base, -0.3));
    x.fillStyle = g; x.fillRect(cx - r, top, r * 2, h);
    x.beginPath(); x.ellipse(cx, top + h, r, r * 0.25, 0, 0, Math.PI); x.fill();
    x.strokeStyle = 'rgba(60,50,40,0.25)'; x.lineWidth = 0.7;
    for (let yy = top + 5; yy < top + h; yy += 5) { x.beginPath(); x.moveTo(cx - r, yy); x.lineTo(cx + r, yy); x.stroke(); }
  }
  function crenels(x, px, py, w, base) {
    if (TH === THEMES.orcs) { for (let xx = px + 2; xx < px + w; xx += 5) stake(x, xx, py + 2, 9, '#7a5230'); return; }
    if (TH === THEMES.undead) { rect(x, px, py, w, 3, '#2a2430'); for (let xx = px + 2; xx < px + w; xx += 4.5) poly(x, [xx - 1.3, py, xx + 1.3, py, xx, py - 7], '#2a2430'); return; }
    rect(x, px, py, w, 4, shade(base, -0.08));
    for (let xx = px; xx < px + w - 2; xx += 6) { rect(x, xx, py - 4, 3.6, 4, shade(base, 0.05)); rect(x, xx + 2.6, py - 4, 1, 4, 'rgba(0,0,0,0.15)'); }
  }
  function archDoor(x, cx, by, w, h, c) {
    x.fillStyle = c || '#3b2716';
    x.beginPath(); x.moveTo(cx - w / 2, by); x.lineTo(cx - w / 2, by - h + w / 2); x.arc(cx, by - h + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, by); x.closePath(); x.fill();
    line(x, cx, by, cx, by - h + 2, 0.6, 'rgba(255,220,160,0.25)');
  }
  function windowLit(x, cx, cy, w, h, glow) {
    if (glow && TH.glow) glow = TH.glow;
    archDoor(x, cx, cy + h / 2, w, h, glow || '#2a1c10');
    if (glow) { x.fillStyle = 'rgba(255,230,150,0.25)'; x.beginPath(); x.arc(cx, cy, w * 1.4, 0, TAU); x.fill(); }
  }
  function flag(x, px, py, h, color, gold) {
    line(x, px, py, px, py - h, 1.4, '#4a3420');
    poly(x, [px, py - h, px + 13, py - h + 3, px, py - h + 8], color);
    disc(x, px, py - h - 1, 1.3, gold || '#ffd76a');
  }
  function shieldEmblem(x, cx, cy, s, col) {
    poly(x, [cx - s, cy - s, cx + s, cy - s, cx + s, cy + s * 0.2, cx, cy + s * 1.3, cx - s, cy + s * 0.2], col.main);
    x.strokeStyle = '#ffd76a'; x.lineWidth = 0.9; x.stroke();
  }

  // ---- designs (footprint centre at 0,0; footprint is 50×50) ----------------
  const DESIGNS = {
    barracks(x, col) {
      shadow(x, 4, 20, 30, 9);
      stoneWall(x, -24, -4, 48, 28);
      hipRoof(x, 0, -4, 56, 20, col.main);
      archDoor(x, 0, 24, 11, 16);
      for (const sx of [-15, 15]) { windowLit(x, sx, 8, 6, 8, '#3a2a1a'); rect(x, sx - 6, 4, 2, 9, col.dark); rect(x, sx + 4, 4, 2, 9, col.dark); }
      shieldEmblem(x, 0, -13, 5, col);
      line(x, -3.5, -16.5, 3.5, -9.5, 1.1, '#e8e8e8'); line(x, 3.5, -16.5, -3.5, -9.5, 1.1, '#e8e8e8');
      flag(x, 23, -4, 34, col.main);
    },
    range(x, col) {
      shadow(x, 2, 20, 30, 9);
      woodWall(x, -20, -6, 40, 22);
      rect(x, -15, 1, 30, 15, '#3b2a1c');
      for (let i = 0; i < 4; i++) { x.strokeStyle = '#8a5a2a'; x.lineWidth = 1; x.beginPath(); x.arc(-9 + i * 6, 8, 5, -1.2, 1.2); x.stroke(); }
      hipRoof(x, 0, -6, 48, 16, '#d6b25a', true);
      // target
      line(x, -16, 24, -20, 12, 1.4, '#6b4a24'); line(x, -10, 24, -6, 12, 1.4, '#6b4a24');
      for (const [r, c] of [[9, '#f4efe1'], [7, '#c8372d'], [5, '#f4efe1'], [3, '#c8372d'], [1.4, '#ffd76a']]) disc(x, -13, 12, r, c);
      line(x, -12, 11, -4, 7, 0.8, '#3a2a1a'); line(x, -15, 13, -8, 16, 0.8, '#3a2a1a');
      flag(x, 17, -18, 18, col.main);
    },
    pikeyard(x, col) {
      shadow(x, 2, 18, 30, 10);
      x.fillStyle = '#9a8058'; x.beginPath(); x.ellipse(0, 10, 25, 14, 0, 0, TAU); x.fill();
      poly(x, [0, -34, -20, -2, 20, -2], col.main);
      poly(x, [0, -34, 20, -2, 0, -2], col.dark);
      poly(x, [0, -18, -5, -2, 5, -2], '#2a1c10');
      line(x, 0, -34, 0, -40, 1.2, '#4a3420');
      line(x, -18, 6, 18, 6, 2, '#6b4a24');
      for (let sx = -15; sx <= 15; sx += 6) {
        line(x, sx, 18, sx, -16, 1.2, '#8a5a2a');
        poly(x, [sx, -21, sx - 1.8, -15, sx + 1.8, -15], '#c4ccd4');
      }
      for (let sx = -24; sx <= 24; sx += 4.6) {
        const g = x.createLinearGradient(sx, 0, sx + 4, 0); g.addColorStop(0, '#a0703c'); g.addColorStop(1, '#6b4a24');
        x.fillStyle = g; x.beginPath(); x.moveTo(sx, 25); x.lineTo(sx, 15); x.lineTo(sx + 2, 12); x.lineTo(sx + 4, 15); x.lineTo(sx + 4, 25); x.fill();
      }
    },
    warlodge(x, col) {
      shadow(x, 3, 20, 30, 9);
      logWall(x, -22, -2, 44, 26);
      hipRoof(x, 0, -2, 52, 18, '#6b5341', true);
      for (const s of [-1, 1]) {
        x.fillStyle = '#efe6cf'; x.beginPath(); x.moveTo(s * 6, -19); x.quadraticCurveTo(s * 18, -24, s * 14, -36); x.quadraticCurveTo(s * 13, -26, s * 4, -21); x.fill();
      }
      archDoor(x, 0, 24, 12, 15, '#2a1a0e');
      line(x, -9, -1, 9, 11, 1.4, '#6b4a24'); line(x, 9, -1, -9, 11, 1.4, '#6b4a24');
      poly(x, [-9, -1, -13, 1, -10, 4], '#c4ccd4'); poly(x, [9, -1, 13, 1, 10, 4], '#c4ccd4');
      rect(x, -20, 2, 7, 14, col.main); rect(x, -20, 14, 7, 2, '#ffd76a');
      rect(x, 13, 18, 8, 5, '#3a2a1a');
    },
    stable(x, col) {
      shadow(x, 3, 20, 30, 9);
      woodWall(x, -24, -2, 48, 26, '#9a5a34');
      hipRoof(x, 0, -2, 56, 18, col.main);
      rect(x, -9, 6, 18, 18, '#5c3a1e');
      x.strokeStyle = '#efe2c4'; x.lineWidth = 1.4; x.strokeRect(-9, 6, 18, 18);
      line(x, -9, 6, 9, 24, 1.4, '#efe2c4'); line(x, 9, 6, -9, 24, 1.4, '#efe2c4');
      rect(x, -21, 2, 8, 7, '#2a1c10');
      x.fillStyle = '#7a5532'; x.beginPath(); x.ellipse(-17, 6, 3.4, 2.2, 0.4, 0, TAU); x.fill();
      rect(x, 13, 15, 10, 8, '#d9b456'); line(x, 13, 18, 23, 18, 0.6, '#9a7a2a'); line(x, 13, 21, 23, 21, 0.6, '#9a7a2a');
    },
    magetower(x, col) {
      shadow(x, 3, 20, 22, 8);
      stoneWall(x, -19, 12, 38, 12, '#a49ab8');
      cylinder(x, 0, -36, 13, 50, '#a49ab8');
      coneRoof(x, 0, -36, 18, 36, col.main);
      for (let i = 0; i < 5; i++) disc(x, -6 + i * 3, -52 + (i % 2) * 6, 0.9, '#ffd76a');
      windowLit(x, 0, -20, 6, 9, '#6fe3ff');
      windowLit(x, 0, -2, 5, 7, '#b78cff');
      archDoor(x, 0, 24, 9, 12);
    },
    temple(x, col) {
      shadow(x, 3, 21, 30, 8);
      rect(x, -27, 20, 54, 4, '#cfc8b8'); rect(x, -25, 16, 50, 4, '#e3ddcf'); rect(x, -23, 13, 46, 3, '#efeadf');
      rect(x, -21, -12, 42, 25, '#6d6457');
      for (const sx of [-18, -6, 6, 18]) {
        const g = x.createLinearGradient(sx - 3, 0, sx + 3, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9c2b2');
        x.fillStyle = g; x.fillRect(sx - 3, -12, 6, 25);
        rect(x, sx - 4, -13, 8, 2, '#f4f0e6');
      }
      rect(x, -25, -18, 50, 6, '#ece6d8');
      poly(x, [-27, -18, 0, -36, 27, -18], '#f4f0e6');
      poly(x, [-19, -20, 0, -32, 19, -20], col.main);
      disc(x, 0, -24, 3.4, '#ffd76a');
      for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; line(x, Math.cos(a) * 4.5, -24 + Math.sin(a) * 4.5, Math.cos(a) * 6.5, -24 + Math.sin(a) * 6.5, 0.8, '#ffd76a'); }
    },
    aerie(x, col) {
      shadow(x, 3, 20, 26, 9);
      stoneWall(x, -17, 6, 34, 18);
      for (const sx of [-14, -5, 5, 14]) line(x, sx, 8, sx * 0.8, -28, 2.4, '#7a5230');
      line(x, -14, -6, 14, -18, 1.2, '#5c3e22'); line(x, 14, -6, -14, -18, 1.2, '#5c3e22');
      rect(x, -20, -32, 40, 5, '#8a5f37');
      x.fillStyle = '#7a5a34'; x.beginPath(); x.ellipse(0, -34, 19, 6, 0, 0, TAU); x.fill();
      x.strokeStyle = '#a0784a'; x.lineWidth = 0.8;
      for (let i = -16; i <= 16; i += 4) { x.beginPath(); x.moveTo(i, -37); x.lineTo(i + 3, -31); x.stroke(); }
      disc(x, 6, -42, 4, '#f2ede0');
      poly(x, [9, -43, 14, -41, 9, -39.5], '#e8a417');
      x.fillStyle = '#e6dcc4'; x.beginPath(); x.moveTo(2, -38); x.quadraticCurveTo(-8, -50, -16, -46); x.quadraticCurveTo(-8, -40, -2, -36); x.fill();
      flag(x, -18, -32, 20, col.main);
    },
    workshop(x, col) {
      shadow(x, 3, 20, 30, 9);
      woodWall(x, -24, -4, 48, 28, '#b98d5a');
      line(x, -24, -4, -24, 24, 2, '#4a3420'); line(x, 0, -4, 0, 24, 2, '#4a3420'); line(x, 24, -4, 24, 24, 2, '#4a3420');
      line(x, 0, -4, 24, 24, 1.6, '#4a3420'); line(x, -24, 10, 0, 10, 1.6, '#4a3420');
      stoneWall(x, 10, -34, 8, 22, '#8f8577');
      hipRoof(x, 0, -4, 56, 18, col.main);
      x.fillStyle = '#6a6e73'; x.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16, r = i % 2 ? 9 : 11; x.lineTo(-12 + Math.cos(a) * r, 11 + Math.sin(a) * r); }
      x.closePath(); x.fill();
      disc(x, -12, 11, 5, '#3f4246'); disc(x, -12, 11, 2, '#8a8f96');
      for (let i = 0; i < 3; i++) { x.fillStyle = i % 2 ? '#9a6b3c' : '#b98d5a'; x.beginPath(); x.ellipse(15, 21 - i * 3.2, 7, 1.8, 0, 0, TAU); x.fill(); }
    },
    tower(x, col) {
      shadow(x, 3, 20, 20, 8);
      stoneWall(x, -13, -44, 26, 68, '#c9bea3');
      stoneWall(x, -17, -54, 34, 11, '#c9bea3');
      crenels(x, -17, -54, 34, '#c9bea3');
      for (const yy of [-34, -16]) rect(x, -1.2, yy, 2.4, 8, '#2a1c10');
      shieldEmblem(x, 0, 2, 5, col);
      archDoor(x, 0, 24, 9, 12);
      flag(x, 0, -58, 20, col.main);
    },
    market(x, col) {
      shadow(x, 2, 20, 30, 9);
      const stall = (cx, cy, s) => {
        rect(x, cx - 12 * s, cy, 24 * s, 10 * s, '#8a5f37');
        rect(x, cx - 12 * s, cy, 24 * s, 2 * s, '#a87a48');
        for (const [dx, c] of [[-7, '#d0402f'], [-2, '#e0b040'], [3, '#7aa33a'], [8, '#c27a2a']]) disc(x, cx + dx * s, cy - 1.5 * s, 2 * s, c);
        line(x, cx - 11 * s, cy, cx - 11 * s, cy - 15 * s, 1.2, '#5c3e22'); line(x, cx + 11 * s, cy, cx + 11 * s, cy - 15 * s, 1.2, '#5c3e22');
        for (let i = 0; i < 6; i++) {
          const x0 = cx - 13 * s + i * (26 * s) / 6, x1 = x0 + (26 * s) / 6;
          poly(x, [x0 + 1.5 * s, cy - 20 * s, x1 + 1.5 * s, cy - 20 * s, x1, cy - 13 * s, x0, cy - 13 * s], i % 2 ? '#f4efe1' : col.main);
          x.fillStyle = i % 2 ? '#f4efe1' : col.main; x.beginPath(); x.arc((x0 + x1) / 2, cy - 13 * s, (13 * s) / 6, 0, Math.PI); x.fill();
        }
      };
      stall(-9, -6, 0.85);
      stall(8, 9, 1);
      rect(x, -23, 14, 8, 8, '#a0703c'); line(x, -23, 14, -15, 22, 0.8, '#5c3e22');
      x.fillStyle = '#7a5230'; x.beginPath(); x.ellipse(20, 20, 4, 5, 0, 0, TAU); x.fill();
      line(x, 21, -6, 21, -26, 1.4, '#5c3e22'); disc(x, 21, -28, 5, '#ffd76a'); disc(x, 21, -28, 3.4, '#e8b93a');
    },
  };

  function drawKeepArt(x, col) {
    shadow(x, 6, 48, 92, 22);
    const base = '#d2c6a9';
    // donjon
    stoneWall(x, -28, -92, 56, 80, '#c8bc9f'); crenels(x, -30, -92, 60, '#c8bc9f');
    for (const sx of [-12, 12]) windowLit(x, sx, -66, 6, 10, '#ffd98a');
    // round towers
    for (const sx of [-50, 50]) {
      cylinder(x, sx, -44, 16, 88, base);
      coneRoof(x, sx, -44, 21, 40, col.main);
      windowLit(x, sx, -18, 5, 8, '#2a1c10');
    }
    // curtain wall
    stoneWall(x, -36, -16, 72, 60, base); crenels(x, -36, -16, 72, base);
    // banners
    for (const sx of [-26, 26]) { rect(x, sx - 5, -10, 10, 24, col.main); poly(x, [sx - 5, 14, sx + 5, 14, sx, 19], col.main); disc(x, sx, 0, 2.6, '#ffd76a'); }
    // gatehouse
    stoneWall(x, -15, -30, 30, 74, '#c4b897'); crenels(x, -15, -30, 30, '#c4b897');
    archDoor(x, 0, 44, 20, 32, '#2a1a0e');
    x.strokeStyle = 'rgba(160,160,160,0.7)'; x.lineWidth = 1;
    for (let gx = -8; gx <= 8; gx += 4) { x.beginPath(); x.moveTo(gx, 16); x.lineTo(gx, 44); x.stroke(); }
    for (let gy = 20; gy <= 40; gy += 5) { x.beginPath(); x.moveTo(-9, gy); x.lineTo(9, gy); x.stroke(); }
    shieldEmblem(x, 0, -20, 6, col);
  }

  // ---- people-specific touches drawn over every building ---------------------
  function tusk(x, bx, by, s, len) {
    x.fillStyle = '#efe6cf';
    x.beginPath(); x.moveTo(bx - 2.2, by); x.quadraticCurveTo(bx - 1 + s * len * 0.2, by - len * 0.6, bx + s * len * 0.45, by - len);
    x.quadraticCurveTo(bx + s * len * 0.05, by - len * 0.55, bx + 2.2, by); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(120,100,70,0.5)'; x.lineWidth = 0.6; x.stroke();
  }
  function stake(x, bx, by, h, c) {
    poly(x, [bx - 2.2, by, bx + 2.2, by, bx + 2.2, by - h + 3, bx, by - h, bx - 2.2, by - h + 3], c || '#7a5230');
    line(x, bx - 1, by - 1, bx - 1, by - h + 4, 0.6, 'rgba(255,220,160,0.25)');
  }
  function gravestone(x, bx, by, s) {
    x.fillStyle = '#8e8a98'; x.beginPath(); x.moveTo(bx - 4 * s, by); x.lineTo(bx - 4 * s, by - 6 * s); x.arc(bx, by - 6 * s, 4 * s, Math.PI, 0); x.lineTo(bx + 4 * s, by); x.closePath(); x.fill();
    rect(x, bx - 4 * s, by - 1, 8 * s, 1.4, 'rgba(0,0,0,0.25)');
    line(x, bx - 1.6 * s, by - 7 * s, bx + 1.6 * s, by - 7 * s, 0.7, '#5e5a68'); line(x, bx - 1.2 * s, by - 5 * s, bx + 1.2 * s, by - 5 * s, 0.7, '#5e5a68');
  }
  function skull(x, cx, cy, s) {
    disc(x, cx, cy, 2.6 * s, '#e8e2cc'); rect(x, cx - 1.6 * s, cy + 1.4 * s, 3.2 * s, 1.8 * s, '#e8e2cc');
    disc(x, cx - 1 * s, cy - 0.2 * s, 0.7 * s, '#1b1420'); disc(x, cx + 1 * s, cy - 0.2 * s, 0.7 * s, '#1b1420');
  }
  function wisp(x, cx, cy, r) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(170,255,170,0.75)'); g.addColorStop(1, 'rgba(90,255,120,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  }
  function decorate(x, fac, type, col) {
    if (fac === 'orcs') {
      tusk(x, -23, 25, -1, 16); tusk(x, 23, 25, 1, 16);
      if (type !== 'tower') {
        line(x, -27, 25, -27, -14, 1.6, '#4a3020');
        poly(x, [-27, -14, -17, -12, -19, -8, -17, -4, -27, -6], col.main);
        tusk(x, -27, -14, 1, 6);
      }
    } else if (fac === 'undead') {
      gravestone(x, -21, 25, 0.9); gravestone(x, 22, 25, 0.75);
      skull(x, -21, 17, 0.7);
      wisp(x, 18, -12, 5); wisp(x, -14, -20, 4);
      for (let sx = -12; sx <= 12; sx += 6) { line(x, sx, 26, sx, 19, 0.9, '#2a2430'); poly(x, [sx - 1.2, 19, sx + 1.2, 19, sx, 16.5], '#2a2430'); }
      line(x, -13, 21, 13, 21, 0.8, '#2a2430');
    }
  }

  // a few buildings that look nothing like the kingdom's
  const SPECIAL = {
    orcs: {
      temple(x, col) { // war drums on a log platform
        shadow(x, 3, 20, 30, 9);
        logWall(x, -24, 8, 48, 14);
        for (const [dx, r] of [[-11, 10], [11, 8]]) {
          x.fillStyle = '#7a5230'; x.beginPath(); x.ellipse(dx, 0, r, r * 0.9, 0, 0, TAU); x.fill();
          x.fillStyle = '#e9dcbc'; x.beginPath(); x.ellipse(dx, -r * 0.7, r, r * 0.35, 0, 0, TAU); x.fill();
          x.strokeStyle = col.main; x.lineWidth = 1.4; x.beginPath(); x.moveTo(dx - r, -r * 0.2); x.lineTo(dx, r * 0.6); x.lineTo(dx + r, -r * 0.2); x.stroke();
        }
        line(x, -18, -18, -8, -8, 1.6, '#5e3d1f'); disc(x, -18, -18, 2, '#efe6cf');
        line(x, 20, -16, 12, -6, 1.6, '#5e3d1f'); disc(x, 20, -16, 2, '#efe6cf');
        for (const sx of [-26, 26]) { line(x, sx, 22, sx, -30, 1.8, '#4a3020'); poly(x, [sx, -30, sx + (sx < 0 ? 10 : -10), -27, sx, -22], col.main); tusk(x, sx, -30, sx < 0 ? -1 : 1, 7); }
      },
    },
    undead: {
      temple(x, col) { // bone altar with a green flame
        shadow(x, 3, 20, 30, 9);
        stoneWall(x, -26, 12, 52, 10, '#9a94a6');
        stoneWall(x, -18, -2, 36, 14, '#8a8496');
        rect(x, -21, -4, 42, 3, '#2a2430');
        for (let i = 0; i < 7; i++) skull(x, -12 + (i % 4) * 8 + (i > 3 ? 4 : 0), i > 3 ? -10 : -6, 1.1);
        wisp(x, 0, -24, 12);
        x.fillStyle = '#9dff9a'; x.beginPath(); x.moveTo(-5, -12); x.quadraticCurveTo(-3, -26, 0, -32); x.quadraticCurveTo(3, -24, 5, -12); x.fill();
        x.fillStyle = '#e8fff0'; x.beginPath(); x.moveTo(-2, -12); x.quadraticCurveTo(0, -20, 1, -24); x.quadraticCurveTo(2, -18, 2.5, -12); x.fill();
        for (const sx of [-24, 24]) { line(x, sx, 20, sx, -22, 2, '#2a2430'); rect(x, sx - 4, -20, 8, 16, col.main); poly(x, [sx - 4, -4, sx, -8, sx + 4, -4, sx + 4, 0, sx - 4, 0], col.main); }
      },
    },
  };

  function drawKeepOrcs(x, col) {
    shadow(x, 6, 48, 94, 22);
    // great hall behind
    logWall(x, -40, -60, 80, 52);
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-50, -58); x.lineTo(0, -100); x.lineTo(50, -58); x.closePath(); x.fill();
    x.fillStyle = shade(col.main, -0.25); x.beginPath(); x.moveTo(0, -100); x.lineTo(50, -58); x.lineTo(0, -58); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 1; for (let i = -40; i <= 40; i += 10) { x.beginPath(); x.moveTo(i, -58); x.lineTo(i * 0.2, -96); x.stroke(); }
    tusk(x, -8, -98, -1, 22); tusk(x, 8, -98, 1, 22);
    windowLit(x, 0, -40, 10, 14, '#ff9a3a');
    // watch platforms on stilts
    for (const sx of [-62, 62]) {
      for (const dx of [-8, 8]) line(x, sx + dx, 40, sx + dx * 0.6, -40, 3, '#5e3d1f');
      line(x, sx - 8, 10, sx + 8, -20, 1.6, '#4a3020'); line(x, sx + 8, 10, sx - 8, -20, 1.6, '#4a3020');
      rect(x, sx - 13, -46, 26, 8, '#7a5230');
      for (let k = -12; k <= 12; k += 4) stake(x, sx + k, -44, 12, '#8a5f37');
      flag(x, sx, -56, 24, col.main);
    }
    // sharpened palisade
    for (let px = -72; px <= 72; px += 6.5) stake(x, px, 44, 40 + ((px * 7) % 9), px % 13 < 6 ? '#7a5230' : '#6b4526');
    rect(x, -74, 22, 148, 4, '#4a3020');
    // tusk gate
    archDoor(x, 0, 44, 24, 34, '#1e130a');
    tusk(x, -16, 44, -1, 30); tusk(x, 16, 44, 1, 30);
    for (const sx of [-30, 30]) { rect(x, sx - 6, 4, 12, 26, col.main); poly(x, [sx - 6, 30, sx + 6, 30, sx, 36], col.main); disc(x, sx, 14, 3, '#efe6cf'); }
  }

  function drawKeepUndead(x, col) {
    shadow(x, 6, 48, 92, 22);
    const base = '#c8c2d0';
    // side spires
    for (const sx of [-54, 54]) {
      cylinder(x, sx, -60, 12, 104, base);
      x.fillStyle = col.dark; x.beginPath(); x.moveTo(sx - 16, -60); x.lineTo(sx, -112); x.lineTo(sx + 16, -60); x.closePath(); x.fill();
      x.fillStyle = shade(col.dark, -0.3); x.beginPath(); x.moveTo(sx, -112); x.lineTo(sx + 16, -60); x.lineTo(sx, -60); x.closePath(); x.fill();
      windowLit(x, sx, -34, 5, 10, '#7dff8a');
      windowLit(x, sx, -6, 5, 10, '#7dff8a');
    }
    // central tower
    stoneWall(x, -24, -106, 48, 96, '#b8b2c4');
    x.fillStyle = col.main; x.beginPath(); x.moveTo(-30, -104); x.lineTo(0, -168); x.lineTo(30, -104); x.closePath(); x.fill();
    x.fillStyle = shade(col.main, -0.3); x.beginPath(); x.moveTo(0, -168); x.lineTo(30, -104); x.lineTo(0, -104); x.closePath(); x.fill();
    for (const sx of [-30, 30]) poly(x, [sx - 4, -104, sx + 4, -104, sx, -122], '#3b3340');
    windowLit(x, 0, -78, 10, 18, '#7dff8a');
    // curtain wall
    stoneWall(x, -44, -14, 88, 58, base); crenels(x, -44, -14, 88, base);
    for (const sx of [-30, 30]) { rect(x, sx - 5, -8, 10, 26, col.main); poly(x, [sx - 5, 18, sx, 13, sx + 5, 18, sx + 5, 22, sx - 5, 22], col.main); skull(x, sx, -1, 1.1); }
    // bone arch gate
    archDoor(x, 0, 44, 22, 34, '#120c16');
    x.strokeStyle = '#e8e2cc'; x.lineWidth = 2.4; x.beginPath(); x.arc(0, 21, 14, Math.PI, 0); x.stroke();
    for (let a = 0; a <= 6; a++) { const t = Math.PI + (a * Math.PI) / 6; disc(x, Math.cos(t) * 14, 21 + Math.sin(t) * 14, 2, '#efe9d6'); }
    skull(x, 0, 4, 1.6);
    wisp(x, -18, 30, 7); wisp(x, 20, 26, 6); wisp(x, 0, -132, 6);
    gravestone(x, -70, 46, 1.2); gravestone(x, 72, 44, 1); gravestone(x, -60, 50, 0.8);
  }

  function makeSprite(key, box, draw) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(box.w * RES); c.height = Math.ceil(box.h * RES);
    const x = c.getContext('2d');
    x.scale(RES, RES); x.translate(box.ox, box.oy);
    draw(x);
    cache[key] = c;
    return c;
  }

  function sprite(type, side, fac) {
    fac = THEMES[fac] ? fac : 'kingdom';
    const key = type + side + fac;
    if (cache[key]) return cache[key];
    const col = WM.SIDE_COLORS[side];
    TH = THEMES[fac];
    let c;
    if (type === 'keep') c = makeSprite(key, KBOX, (x) => (fac === 'orcs' ? drawKeepOrcs : fac === 'undead' ? drawKeepUndead : drawKeepArt)(x, col));
    else c = makeSprite(key, BOX, (x) => { const own = SPECIAL[fac] && SPECIAL[fac][type]; (own || DESIGNS[type])(x, col); decorate(x, fac, type, col); });
    TH = THEMES.kingdom;
    return c;
  }

  // Draw a building sprite centred on (cx, cy) in the current transform.
  WM.drawBuildingSprite = function (x, type, side, cx, cy, scale, clipFrac, fac) {
    const box = type === 'keep' ? KBOX : BOX;
    const s = sprite(type, side, fac || (WM.game ? WM.game.sides[side].faction : side === 0 ? WM.playerFaction : 'kingdom'));
    scale = scale || 1;
    const w = box.w * scale, h = box.h * scale, dx = cx - box.ox * scale, dy = cy - box.oy * scale;
    if (clipFrac != null && clipFrac < 1) {
      // reveal from the ground up while under construction
      const vis = h * clipFrac;
      x.drawImage(s, 0, s.height * (1 - clipFrac), s.width, s.height * clipFrac, dx, dy + h - vis, w, vis);
    } else x.drawImage(s, dx, dy, w, h);
  };

  // Live animated bits drawn on top of the cached art.
  WM.drawBuildingAnim = function (x, b, t) {
    const col = WM.SIDE_COLORS[b.side];
    if (b.type === 'magetower') {
      const y = b.y - 82 + Math.sin(t * 2 + b.id) * 3;
      x.fillStyle = 'rgba(140,220,255,0.25)'; x.beginPath(); x.arc(b.x, y, 9, 0, TAU); x.fill();
      x.fillStyle = '#bff4ff'; x.beginPath(); x.arc(b.x, y, 3.6, 0, TAU); x.fill();
    } else if (b.type === 'workshop') {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.5 + i / 3 + b.id * 0.13) % 1;
        x.fillStyle = `rgba(200,200,200,${0.45 * (1 - p)})`;
        x.beginPath(); x.arc(b.x + 14 + p * 10, b.y - 36 - p * 26, 3 + p * 6, 0, TAU); x.fill();
      }
    } else if (b.type === 'warlodge') {
      const f = Math.sin(t * 13 + b.id) * 1.5;
      x.fillStyle = 'rgba(255,140,40,0.35)'; x.beginPath(); x.arc(b.x + 17, b.y + 15, 7, 0, TAU); x.fill();
      x.fillStyle = '#ffb347'; x.beginPath(); x.moveTo(b.x + 13, b.y + 18); x.quadraticCurveTo(b.x + 17 + f, b.y + 6, b.x + 21, b.y + 18); x.fill();
    } else if (b.type === 'keep') {
      const px = b.x, py = b.y - 92, h = 30, wave = Math.sin(t * 4 + b.side) * 3;
      x.strokeStyle = '#3a2a1a'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - h); x.stroke();
      x.fillStyle = col.main; x.beginPath(); x.moveTo(px, py - h);
      x.quadraticCurveTo(px + 12, py - h - 2 + wave, px + 26, py - h + 3 + wave); x.lineTo(px + 24, py - h + 13 + wave);
      x.quadraticCurveTo(px + 12, py - h + 10 - wave, px, py - h + 12); x.closePath(); x.fill();
    }
  };

  WM.buildingTop = function (b) { return b.type === 'keep' ? b.y - 140 : b.type === 'tower' ? b.y - 80 : b.type === 'magetower' ? b.y - 92 : b.y - 52; };
})();
