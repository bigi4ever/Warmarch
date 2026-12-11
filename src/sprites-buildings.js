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

  // ---- small props shared by the people designs ----
  function axe(x, cx, cy, ang, s, flip) { // a hand axe, blade to the right (flip mirrors it)
    x.save(); x.translate(cx, cy); x.rotate(ang); x.scale(s * (flip ? -1 : 1), s);
    line(x, 0, 7, 0, -8, 1.6, '#5e3d1f');
    poly(x, [0, -8, 6, -11, 8.5, -5, 6, -2.5, 0, -3.5], '#b8c0c8'); line(x, 7.6, -10, 8.6, -4, 0.7, '#e8eef4');
    x.restore();
  }
  function beastSkull(x, cx, cy, s) { // horned animal skull
    x.strokeStyle = '#efe6cf'; x.lineWidth = 1.6 * s; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cx - 2 * s, cy - 2 * s); x.quadraticCurveTo(cx - 9 * s, cy - 4 * s, cx - 8 * s, cy - 10 * s); x.stroke();
    x.beginPath(); x.moveTo(cx + 2 * s, cy - 2 * s); x.quadraticCurveTo(cx + 9 * s, cy - 4 * s, cx + 8 * s, cy - 10 * s); x.stroke();
    poly(x, [cx - 3.4 * s, cy - 3 * s, cx + 3.4 * s, cy - 3 * s, cx + 2 * s, cy + 4 * s, cx, cy + 6 * s, cx - 2 * s, cy + 4 * s], '#efe6cf');
    disc(x, cx - 1.5 * s, cy - 0.8 * s, 0.9 * s, '#2a1608'); disc(x, cx + 1.5 * s, cy - 0.8 * s, 0.9 * s, '#2a1608');
  }
  function bone(x, x1, y1, x2, y2, w) {
    line(x, x1, y1, x2, y2, w, '#e8e2cc');
    for (const [bx, by] of [[x1, y1], [x2, y2]]) { disc(x, bx - w * 0.4, by, w * 0.6, '#efe9d6'); disc(x, bx + w * 0.4, by, w * 0.6, '#efe9d6'); }
  }
  function rock(x, cx, cy, rx, ry, c) {
    x.fillStyle = c || '#7a7268'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.ellipse(cx - rx * 0.3, cy - ry * 0.35, rx * 0.45, ry * 0.35, 0, 0, TAU); x.fill();
  }
  function rag(x, px, py, w, h, c) { // a tattered banner hanging from (px, py)
    poly(x, [px, py, px + w, py, px + w, py + h, px + w * 0.75, py + h - 3, px + w * 0.5, py + h + 1, px + w * 0.25, py + h - 3, px, py + h], c);
  }
  function eyes(x, cx, cy, gap, c) { disc(x, cx - gap / 2, cy, 0.9, c); disc(x, cx + gap / 2, cy, 0.9, c); }
  function ghost(x, cx, cy, s) {
    x.fillStyle = 'rgba(215,255,225,0.72)';
    x.beginPath(); x.moveTo(cx - 5 * s, cy + 6 * s); x.quadraticCurveTo(cx - 6 * s, cy - 7 * s, cx, cy - 8 * s);
    x.quadraticCurveTo(cx + 6 * s, cy - 7 * s, cx + 5 * s, cy + 3 * s); x.quadraticCurveTo(cx + 9 * s, cy + 10 * s, cx + 12 * s, cy + 8 * s);
    x.quadraticCurveTo(cx + 4 * s, cy + 14 * s, cx - 5 * s, cy + 6 * s); x.fill();
    disc(x, cx - 2 * s, cy - 3 * s, 1.1 * s, '#16301c'); disc(x, cx + 2 * s, cy - 3 * s, 1.1 * s, '#16301c');
  }
  function bat(x, cx, cy, s) {
    poly(x, [cx, cy, cx - 3 * s, cy - 2 * s, cx - 6 * s, cy - 1 * s, cx - 3 * s, cy + 0.5 * s, cx, cy + 1.5 * s, cx + 3 * s, cy + 0.5 * s, cx + 6 * s, cy - 1 * s, cx + 3 * s, cy - 2 * s], '#1b1420');
  }
  function coffin(x, cx, cy, ang, s, c) {
    x.save(); x.translate(cx, cy); x.rotate(ang); x.scale(s, s);
    poly(x, [0, -13, 5, -9, 3.6, 12, -3.6, 12, -5, -9], c || '#5a4434');
    poly(x, [0, -13, 5, -9, 3.6, 12, 0, 12], 'rgba(0,0,0,0.25)');
    line(x, 0, -8, 0, 2, 1, '#c9b48a'); line(x, -2.6, -5, 2.6, -5, 1, '#c9b48a');
    x.restore();
  }
  function hideDome(x, w, top, base, c) { // a stitched hide tent
    x.fillStyle = c; x.beginPath(); x.moveTo(-w, base); x.quadraticCurveTo(-w, top + 6, 0, top); x.quadraticCurveTo(w, top + 6, w, base); x.closePath(); x.fill();
    x.fillStyle = shade(c, -0.25); x.beginPath(); x.moveTo(0, base); x.lineTo(0, top); x.quadraticCurveTo(w, top + 6, w, base); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(40,20,8,0.5)'; x.lineWidth = 0.8; x.setLineDash([1.6, 1.4]);
    for (const k of [0.45, 0.75]) { const y = top + (base - top) * k; x.beginPath(); x.moveTo(-w + 1, y); x.quadraticCurveTo(0, y - 6, w - 1, y); x.stroke(); }
    for (const k of [-0.5, 0.5]) { x.beginPath(); x.moveTo(k * w * 0.2, top + 1); x.quadraticCurveTo(k * w * 0.9, top + 8, k * w, base); x.stroke(); }
    x.setLineDash([]);
  }

  // Orcs and Undead have their own building for every slot (the keep is drawn separately).
  const SPECIAL = {
    orcs: {
      barracks(x, col) { // War Camp: a great hide tent
        shadow(x, 3, 20, 31, 9);
        hideDome(x, 26, -22, 23, '#8a6a44');
        rect(x, -25.5, 8, 51, 4, col.main);
        line(x, -6, -20, 5, -36, 2, '#5e3d1f'); line(x, 6, -20, -5, -36, 2, '#5e3d1f');
        tusk(x, -3, -20, -1, 10); tusk(x, 3, -20, 1, 10);
        poly(x, [-7, 23, 0, 0, 7, 23], '#2a1608'); poly(x, [0, 0, 8, 23, 12, 23], '#a8885e');
        axe(x, -15, -3, -0.5, 0.9); axe(x, -15, -3, 0.5, 0.9, true);
        for (const [sx, sy] of [[17, 15], [22, 18]]) { disc(x, sx, sy, 5, col.dark); disc(x, sx, sy, 1.6, '#c4ccd4'); x.strokeStyle = '#5e3d1f'; x.lineWidth = 1; x.beginPath(); x.arc(sx, sy, 5, 0, TAU); x.stroke(); }
        flag(x, -25, 23, 44, col.main);
      },
      range(x, col) { // Axe Range: a lean-to and a log target full of axes
        shadow(x, 2, 20, 30, 9);
        logWall(x, -24, -2, 24, 18);
        hideRoof(x, -12, -2, 30, 11, '#7a5a3a');
        line(x, 9, 24, 12, 14, 1.8, '#5e3d1f'); line(x, 19, 24, 16, 14, 1.8, '#5e3d1f');
        x.fillStyle = '#a0703c'; x.beginPath(); x.ellipse(14, 6, 10, 10, 0, 0, TAU); x.fill();
        x.strokeStyle = '#6b4526'; x.lineWidth = 0.8; for (const r of [3, 6, 9]) { x.beginPath(); x.arc(14, 6, r, 0, TAU); x.stroke(); }
        disc(x, 14, 6, 2.6, col.main);
        axe(x, 10, 1, -0.7, 0.75); axe(x, 18, 10, 0.6, 0.75); axe(x, 16, 0, 0.2, 0.7);
        line(x, -22, 20, -4, 20, 2.2, '#6b4526');
        for (const ax of [-19, -13, -7]) axe(x, ax, 22, 0, 0.55);
        flag(x, 24, 22, 40, col.main);
      },
      pikeyard(x, col) { // Hunter Lodge: a log lodge with pelts, trophies and spears
        shadow(x, 2, 20, 30, 9);
        logWall(x, -20, 2, 40, 22);
        hideRoof(x, 0, 2, 46, 13, '#6b5636');
        beastSkull(x, 0, -6, 1.1);
        archDoor(x, 0, 24, 10, 13, '#2a1608');
        line(x, -18, 6, -8, 6, 1, '#4a3020'); line(x, -18, 18, -8, 18, 1, '#4a3020');
        x.fillStyle = '#b07a44'; x.beginPath(); x.moveTo(-17, 7); x.lineTo(-9, 7); x.lineTo(-8, 12); x.lineTo(-9, 17); x.lineTo(-17, 17); x.lineTo(-18, 12); x.closePath(); x.fill();
        for (let k = 0; k < 3; k++) { const sx = 16 + k * 3; line(x, sx - 3, 24, sx + 3, -14, 1.2, '#8a5a2a'); poly(x, [sx + 3, -19, sx + 1.4, -13, sx + 4.4, -13], '#c4ccd4'); }
        x.strokeStyle = '#8a8f96'; x.lineWidth = 1.2; x.beginPath(); x.arc(-16, 24, 5, Math.PI, 0); x.stroke();
        for (let k = -4; k <= 4; k += 2) poly(x, [-16 + k - 0.8, 24 - Math.sqrt(25 - k * k), -16 + k + 0.8, 24 - Math.sqrt(25 - k * k), -16 + k * 0.8, 21 - Math.sqrt(25 - k * k) * 0.6], '#c4ccd4');
        flag(x, -20, 2, 30, col.main);
      },
      warlodge(x, col) { // Blood Pit: a fighting pit ringed with stakes
        shadow(x, 3, 20, 30, 10);
        x.fillStyle = '#4a2c18'; x.beginPath(); x.ellipse(0, 10, 25, 13, 0, 0, TAU); x.fill();
        x.fillStyle = '#7a3a24'; x.beginPath(); x.ellipse(0, 12, 19, 8.5, 0, 0, TAU); x.fill();
        for (const [bx, by, r] of [[-6, 12, 3], [5, 14, 2.2], [9, 10, 1.6], [-11, 15, 1.4]]) disc(x, bx, by, r, '#9a1e14');
        for (let i = 0; i <= 8; i++) { const a = Math.PI + (i * Math.PI) / 8; stake(x, Math.cos(a) * 24, 9 + Math.sin(a) * 12, 13, i % 2 ? '#7a5230' : '#6b4526'); }
        axe(x, -3, -4, -0.5, 1.1); axe(x, 3, -4, 0.5, 1.1, true);
        for (const sx of [-21, 21]) { line(x, sx, 22, sx, -20, 2, '#4a3020'); beastSkull(x, sx, -18, 0.75); rag(x, sx - 4, -12, 8, 12, col.main); }
        for (let i = 1; i < 8; i++) { const a = (i * Math.PI) / 8; stake(x, Math.cos(a) * 24, 11 + Math.sin(a) * 12, 7, '#6b4526'); }
        rect(x, 14, 18, 6, 5, '#3a2a1a'); x.fillStyle = '#2a1c10'; x.beginPath(); x.ellipse(17, 18, 4.5, 1.6, 0, 0, TAU); x.fill();
      },
      stable(x, col) { // Wolf Den: a rocky cave with eyes in the dark
        shadow(x, 3, 20, 31, 9);
        x.fillStyle = '#6f655a'; x.beginPath(); x.moveTo(-27, 24); x.quadraticCurveTo(-29, -8, -9, -18); x.quadraticCurveTo(7, -27, 21, -12); x.quadraticCurveTo(30, 4, 27, 24); x.closePath(); x.fill();
        x.fillStyle = 'rgba(0,0,0,0.22)'; x.beginPath(); x.moveTo(4, 24); x.quadraticCurveTo(8, -6, 21, -12); x.quadraticCurveTo(30, 4, 27, 24); x.closePath(); x.fill();
        for (const [rx, ry, a, b] of [[-17, -2, 5, 3], [12, -10, 4, 2.6], [-4, -16, 4, 2.4], [20, 6, 3.6, 2.6]]) rock(x, rx, ry, a, b, '#857a6d');
        x.fillStyle = '#5a6a34'; x.beginPath(); x.ellipse(-5, -19, 10, 3, -0.2, 0, TAU); x.fill();
        archDoor(x, 0, 24, 20, 22, '#140c08');
        eyes(x, -3, 12, 3.4, '#ffd23a'); eyes(x, 4.5, 17, 3.4, '#ffd23a');
        disc(x, -15, 8, 2.4, col.main); for (const [dx, dy] of [[-2.6, -2.6], [-0.9, -3.6], [0.9, -3.6], [2.6, -2.6]]) disc(x, -15 + dx, 8 + dy, 0.9, col.main);
        tusk(x, -11, 24, -1, 12); tusk(x, 11, 24, 1, 12);
        bone(x, 13, 22, 19, 20, 1); bone(x, -22, 22, -16, 23, 1);
        flag(x, 23, 22, 44, col.main);
      },
      magetower(x, col) { // Shaman Hut: a small hut under a tall carved totem
        shadow(x, 3, 20, 24, 8);
        logWall(x, -17, 7, 34, 17);
        poly(x, [-21, 8, 0, -20, 21, 8], '#6b5636'); poly(x, [0, -20, 21, 8, 0, 8], '#54432a');
        x.strokeStyle = 'rgba(40,20,8,0.5)'; x.lineWidth = 0.7; for (const k of [-12, -4, 4, 12]) { x.beginPath(); x.moveTo(k * 1.4, 8); x.lineTo(k * 0.2, -16); x.stroke(); }
        const faces = ['#8a5f37', col.main, '#7a5230', col.main];
        for (let k = 0; k < 4; k++) {
          const y = -62 + k * 11;
          rect(x, -4.5, y, 9, 11, faces[k]); rect(x, -4.5, y + 9.5, 9, 1.5, 'rgba(0,0,0,0.3)');
          eyes(x, 0, y + 3.5, 4, '#efe6cf'); rect(x, -2, y + 6.5, 4, 1.6, '#2a1608');
        }
        poly(x, [-4.5, -60, -15, -66, -4.5, -55], col.main); poly(x, [4.5, -60, 15, -66, 4.5, -55], col.main);
        for (const [fx, c] of [[-2, '#e8e2cc'], [0, '#c8372d'], [2, '#e8e2cc']]) line(x, fx, -62, fx * 2, -72, 1.2, c);
        windowLit(x, -9, 15, 5, 6, '#ff9a3a');
        archDoor(x, 8, 24, 8, 11, '#2a1608');
        for (const fx of [-15, 15]) { line(x, fx, 8, fx, 13, 0.6, '#3a2a1a'); poly(x, [fx - 1, 13, fx + 1, 13, fx, 17], fx < 0 ? '#c8372d' : '#e8e2cc'); }
      },
      aerie(x, col) { // Vulture Roost: a dead tree with a great nest
        shadow(x, 3, 20, 26, 9);
        rock(x, -12, 20, 9, 5); rock(x, 10, 21, 8, 4.4); rock(x, 0, 23, 6, 3);
        x.fillStyle = '#5e4a3a'; x.beginPath(); x.moveTo(-6, 22); x.quadraticCurveTo(-2, -4, -3, -34); x.lineTo(3, -34); x.quadraticCurveTo(2, -4, 6, 22); x.closePath(); x.fill();
        line(x, -2, -14, -18, -24, 2.6, '#5e4a3a'); line(x, -14, -22, -18, -32, 1.6, '#5e4a3a'); line(x, 1, -26, 14, -36, 2.4, '#5e4a3a'); line(x, -2, -30, -9, -46, 1.6, '#5e4a3a');
        rag(x, -19, -24, 7, 12, col.main);
        x.fillStyle = '#6b4e2e'; x.beginPath(); x.ellipse(4, -38, 14, 5, 0, 0, TAU); x.fill();
        x.strokeStyle = '#8a6a44'; x.lineWidth = 0.8; for (let i = -12; i <= 12; i += 3) { x.beginPath(); x.moveTo(4 + i, -41); x.lineTo(4 + i + 3, -35); x.stroke(); }
        x.fillStyle = '#3a2e2a'; x.beginPath(); x.ellipse(6, -47, 6, 7, 0.2, 0, TAU); x.fill();
        poly(x, [2, -50, -8, -44, 2, -42], '#2a201c');
        disc(x, 8, -56, 2.8, '#d99a8a'); poly(x, [10, -57, 14, -55, 10, -54], '#e8c060');
        rect(x, 4, -52, 7, 2, '#efe6cf');
        beastSkull(x, 16, 16, 0.6); bone(x, -20, 24, -14, 22, 1);
      },
      workshop(x, col) { // Boulder Works: a throwing frame and a pile of boulders
        shadow(x, 3, 20, 30, 9);
        logWall(x, -24, 12, 34, 12);
        line(x, -20, 12, -8, -24, 2.4, '#5e3d1f'); line(x, 4, 12, -8, -24, 2.4, '#5e3d1f');
        line(x, -24, 6, 12, -30, 3, '#7a5230');
        x.fillStyle = '#5e3d1f'; x.beginPath(); x.ellipse(13, -31, 4.6, 2.6, -0.7, 0, TAU); x.fill(); disc(x, 13, -33, 3, '#8a8278');
        rect(x, -27, 2, 8, 9, col.main); rect(x, -27, 2, 8, 1.6, '#3a2a1a');
        tusk(x, -8, -24, -1, 7); tusk(x, -8, -24, 1, 7);
        poly(x, [9, 12, 20, 12, 17.5, -33, 11.5, -33], '#6e6660'); poly(x, [14.5, 12, 20, 12, 17.5, -33, 14.5, -33], '#5a534d'); // rough stone chimney
        for (const [rx, ry] of [[12, 4], [17, -6], [13, -16], [16, -26]]) rock(x, rx, ry, 2.6, 1.8, '#8a8278');
        rect(x, 10.5, -35, 8, 3, '#4e4843');
        for (const [rx, ry, r] of [[13, 20, 5], [21, 19, 4.4], [17, 13, 4]]) rock(x, rx, ry, r, r * 0.9, '#8a8278');
        flag(x, -24, 12, 30, col.main);
      },
      tower(x, col) { // Spike Tower: a log tower on stilts, spiked all round
        shadow(x, 3, 20, 20, 8);
        for (const sx of [-12, 12]) line(x, sx, 24, sx * 0.75, -44, 3, '#5e3d1f');
        line(x, -11, 14, 10, -12, 1.6, '#4a3020'); line(x, 11, 14, -10, -12, 1.6, '#4a3020'); line(x, -10, -16, 9, -36, 1.4, '#4a3020'); line(x, 10, -16, -9, -36, 1.4, '#4a3020');
        rect(x, -17, -48, 34, 7, '#7a5230');
        for (let k = -15; k <= 15; k += 5) stake(x, k, -46, 12, k % 10 ? '#8a5f37' : '#7a5230');
        hideRoof(x, 0, -58, 34, 9, col.main);
        rag(x, -4, -41, 8, 10, col.main);
        for (const [sx, sy] of [[-20, 24], [-14, 25], [15, 25], [21, 24]]) stake(x, sx, sy, 9);
      },
      market(x, col) { // Trade Post: a hide awning over pelts, meat and gold
        shadow(x, 2, 20, 30, 9);
        for (const sx of [-21, 21]) { line(x, sx, 24, sx, -20, 1.8, '#5e3d1f'); tusk(x, sx, -20, sx < 0 ? -1 : 1, 7); }
        for (let i = 0; i < 6; i++) { const x0 = -23 + i * 7.7; poly(x, [x0, -20, x0 + 7.7, -20, x0 + 7.7, -9, x0, -9], i % 2 ? '#8a6a44' : col.main); }
        for (let i = 0; i < 6; i++) poly(x, [-23 + i * 7.7, -9, -19.2 + i * 7.7, -5, -15.4 + i * 7.7, -9], i % 2 ? '#8a6a44' : col.main);
        for (const mx of [-12, 2]) { line(x, mx, -9, mx, -3, 0.7, '#3a2a1a'); x.fillStyle = '#8e3a26'; x.beginPath(); x.ellipse(mx, 1, 2.6, 4, 0, 0, TAU); x.fill(); line(x, mx, 4, mx, 7, 1, '#efe6cf'); }
        rect(x, -20, 10, 40, 10, '#7a5230'); rect(x, -20, 10, 40, 2, '#9a7048');
        x.fillStyle = '#b07a44'; x.beginPath(); x.ellipse(-11, 8, 7, 3, 0, 0, TAU); x.fill();
        disc(x, 6, 8, 3.4, '#ffd76a'); disc(x, 10, 8.5, 2.6, '#e8b93a'); disc(x, 8, 6, 2.4, '#ffd76a');
        x.fillStyle = '#6b4526'; x.beginPath(); x.ellipse(-21, 21, 4, 4.6, 0, 0, TAU); x.fill(); line(x, -25, 19, -17, 19, 0.7, '#3a2a1a');
      },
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
      barracks(x, col) { // Crypt: a pillared mausoleum
        shadow(x, 3, 21, 30, 8);
        rect(x, -26, 20, 52, 4, '#5e5868'); rect(x, -23, 16, 46, 4, '#6e6878');
        stoneWall(x, -22, -10, 44, 26, '#8a8496');
        for (const sx of [-20, -9, 9, 20]) { rect(x, sx - 2, -9, 4, 25, '#9a94a6'); rect(x, sx - 3, -10, 6, 2, '#aaa4b6'); rect(x, sx + 0.8, -9, 1.2, 25, 'rgba(0,0,0,0.2)'); }
        for (const sx of [-14.5, 14.5]) rag(x, sx - 2.5, -8, 5, 16, col.main);
        poly(x, [-27, -10, 0, -31, 27, -10], '#5c566a'); poly(x, [-19, -12, 0, -26, 19, -12], col.dark);
        skull(x, 0, -17, 1.4);
        line(x, 0, -31, 0, -40, 1.6, '#2a2430'); line(x, -3.5, -37, 3.5, -37, 1.6, '#2a2430');
        archDoor(x, 0, 16, 11, 20, '#120c16'); wisp(x, 0, 10, 7);
      },
      range(x, col) { // Ossuary: a hut walled with skulls and a skull target
        shadow(x, 2, 20, 30, 9);
        rect(x, -24, -2, 30, 24, '#4a4454');
        for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) skull(x, -21 + c * 6 + (r % 2) * 3, 1 + r * 5.5, 0.62);
        gothicRoof(x, -9, -2, 34, 11, col.main);
        archDoor(x, -9, 22, 8, 11, '#120c16');
        line(x, 16, 24, 16, -6, 1.8, '#2a2430'); bone(x, 9, -2, 23, -2, 1.2);
        skull(x, 16, -9, 1.6);
        for (const [ax, ay, a] of [[16, -10, -0.5], [14, -7, 0.3], [18, -6, 0.9]]) { line(x, ax, ay, ax + Math.cos(a) * 9, ay + Math.sin(a) * 9, 0.8, '#3a2a1a'); poly(x, [ax + Math.cos(a) * 9, ay + Math.sin(a) * 9, ax + Math.cos(a + 0.4) * 12, ay + Math.sin(a + 0.4) * 12, ax + Math.cos(a - 0.4) * 12, ay + Math.sin(a - 0.4) * 12], '#e8e2cc'); }
        rag(x, 13, 2, 6, 10, col.main);
      },
      pikeyard(x, col) { // Barrow: a burial mound with a stone door and bone pikes
        shadow(x, 2, 20, 32, 10);
        const g = x.createLinearGradient(-28, 0, 28, 0); g.addColorStop(0, '#5a6048'); g.addColorStop(1, '#3a3e30');
        x.fillStyle = g; x.beginPath(); x.moveTo(-28, 24); x.quadraticCurveTo(-25, -18, 0, -20); x.quadraticCurveTo(25, -18, 28, 24); x.closePath(); x.fill();
        x.strokeStyle = '#6e7458'; x.lineWidth = 0.7; for (const [gx, gy] of [[-18, 2], [-8, -12], [10, -10], [19, 6], [-21, 14]]) { x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - 1, gy - 3); x.moveTo(gx, gy); x.lineTo(gx + 1.5, gy - 3); x.stroke(); }
        poly(x, [-16, -10, -12, -10, -11, -24, -15, -25], '#8e8a98'); poly(x, [11, -11, 15, -11, 16, -23, 12, -22], '#7e7a88');
        rect(x, -9, 4, 18, 20, '#7a7486'); rect(x, -11, 1, 22, 4, '#8a8496');
        rect(x, -6, 8, 12, 16, '#0e0a12'); wisp(x, 0, 16, 7);
        for (const sx of [-19, 19]) { line(x, sx, 24, sx + (sx < 0 ? -2 : 2), -4, 1.6, '#e8e2cc'); poly(x, [sx + (sx < 0 ? -2 : 2), -10, sx + (sx < 0 ? -3.8 : 0.2), -4, sx + (sx < 0 ? -0.2 : 3.8), -4], '#9aa0a8'); }
        skull(x, -21, -12, 1);
        rag(x, 21, -3, 6, 11, col.main);
      },
      warlodge(x, col) { // Ghoul Pit: a barred pit with hands reaching out
        shadow(x, 3, 20, 30, 10);
        x.fillStyle = '#5c566a'; x.beginPath(); x.ellipse(0, 10, 25, 13, 0, 0, TAU); x.fill();
        x.fillStyle = '#0c0810'; x.beginPath(); x.ellipse(0, 11, 19, 9, 0, 0, TAU); x.fill();
        eyes(x, -7, 9, 3, '#7dff8a'); eyes(x, 6, 13, 3, '#7dff8a');
        x.save(); x.beginPath(); x.ellipse(0, 11, 19, 9, 0, 0, TAU); x.clip();
        for (let gx = -18; gx <= 18; gx += 5) line(x, gx, 0, gx, 22, 1.3, '#3a3440');
        for (let gy = 4; gy <= 18; gy += 5) line(x, -20, gy, 20, gy, 1.3, '#3a3440');
        x.restore();
        for (const [hx, hy, a] of [[-4, 7, -0.4], [9, 10, 0.5]]) { line(x, hx, hy + 4, hx + Math.sin(a) * 6, hy - 4, 1.6, '#8aa07a'); for (const f of [-1, 0, 1]) line(x, hx + Math.sin(a) * 6, hy - 4, hx + Math.sin(a) * 6 + f * 1.6, hy - 7, 0.7, '#8aa07a'); }
        for (const sx of [-21, 21]) { line(x, sx, 20, sx, -18, 2, '#2a2430'); skull(x, sx, -20, 1); rag(x, sx - 4, -14, 8, 12, col.main); }
        x.strokeStyle = '#6e6878'; x.lineWidth = 0.9; x.setLineDash([1.6, 1]);
        x.beginPath(); x.moveTo(-21, -6); x.quadraticCurveTo(-14, 0, -12, 6); x.moveTo(21, -6); x.quadraticCurveTo(14, 0, 12, 6); x.stroke(); x.setLineDash([]);
        rect(x, 15, 18, 4, 5, '#2a2430'); skull(x, 17, 17, 0.8);
      },
      stable(x, col) { // Dread Stable: a black barn with a horse skull and glowing eyes
        shadow(x, 3, 20, 30, 9);
        woodWall(x, -24, -2, 48, 26, '#5a4e60');
        hipRoof(x, 0, -2, 54, 14, col.main);
        rect(x, -9, 7, 18, 17, '#1a1420');
        for (let gx = -7; gx <= 7; gx += 3.5) line(x, gx, 7, gx, 24, 1, '#6e6878');
        line(x, -9, 12, 9, 12, 1, '#6e6878');
        x.fillStyle = '#e8e2cc'; x.beginPath(); x.ellipse(0, 1, 3.6, 6, 0, 0, TAU); x.fill();
        eyes(x, 0, -1, 3, '#7dff8a'); rect(x, -1.6, 5, 3.2, 1.2, '#1b1420');
        for (const sx of [-17, 17]) { rect(x, sx - 4, 4, 8, 7, '#120c16'); eyes(x, sx, 7.5, 3, '#7dff8a'); }
        for (const [sx, dir] of [[-22, 1], [22, -1]]) for (let k = 0; k < 3; k++) { const fx = sx + dir * k * 3; line(x, fx, 25, fx, 18, 0.9, '#2a2430'); poly(x, [fx - 1.2, 18, fx + 1.2, 18, fx, 15], '#2a2430'); }
        rag(x, 18, -20, 6, 10, col.main);
      },
      magetower(x, col) { // Hex Spire: a thin black spire with green runes
        shadow(x, 3, 20, 22, 8);
        stoneWall(x, -17, 10, 34, 14, '#6a6478');
        poly(x, [-10, 11, 10, 11, 4, -52, -4, -52], '#4c4657'); poly(x, [0, 11, 10, 11, 4, -52, 0, -52], '#3a3444');
        for (const [y, dir] of [[-6, -1], [-20, 1], [-34, -1], [-44, 1]]) { const w = 10 - (11 - y) * 0.095; poly(x, [dir * w, y, dir * (w + 6), y - 5, dir * w, y - 3], '#2a2430'); }
        for (const y of [-14, 2]) { const w = 10 - (11 - y) * 0.095; rect(x, -w, y, w * 2, 3, col.main); }
        for (const a of [-0.5, 0, 0.5]) { x.strokeStyle = '#2a2430'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(Math.sin(a) * 4, -52); x.quadraticCurveTo(Math.sin(a) * 16, -62, Math.sin(a) * 7, -72); x.stroke(); }
        windowLit(x, 0, -30, 4, 7, '#7dff8a'); windowLit(x, 0, -8, 5, 8, '#7dff8a');
        for (const [rx, ry] of [[-15, -20], [14, -34], [-13, -44], [16, -8]]) { line(x, rx - 1.5, ry, rx + 1.5, ry, 0.8, '#7dff8a'); line(x, rx, ry - 2, rx, ry + 2, 0.8, '#7dff8a'); }
        archDoor(x, 0, 24, 8, 11, '#120c16');
      },
      aerie(x, col) { // Haunted Tower: a broken tower where ghosts circle
        shadow(x, 3, 20, 24, 9);
        cylinder(x, 0, -34, 13, 58, '#8a8496');
        x.save(); x.globalCompositeOperation = 'destination-out';
        poly(x, [-14, -34, -7, -34, -3, -25, 2, -31, 7, -21, 14, -28, 14, -50, -14, -50]); x.fill();
        x.restore();
        line(x, -6, -16, -2, -6, 0.8, '#3a3444'); line(x, -2, -6, -5, 4, 0.8, '#3a3444'); line(x, 6, -10, 9, 0, 0.8, '#3a3444');
        windowLit(x, 0, -12, 5, 8, '#7dff8a');
        archDoor(x, 0, 24, 9, 13, '#120c16');
        rag(x, 9, -20, 6, 14, col.main);
        rock(x, -18, 22, 5, 3, '#8a8496'); rock(x, 17, 21, 4, 2.6, '#7a7486'); rock(x, -13, 24, 3, 2, '#7a7486');
        ghost(x, -10, -44, 1); ghost(x, 12, -54, 0.8); wisp(x, 0, -40, 9);
        bat(x, -18, -30, 1); bat(x, 19, -40, 0.8);
      },
      workshop(x, col) { // Corpse Works: a shed, a cauldron and a cart of bodies
        shadow(x, 3, 20, 30, 9);
        woodWall(x, -24, -4, 30, 26, '#5a4e60');
        hipRoof(x, -9, -4, 34, 12, col.main);
        stoneWall(x, 10, -34, 8, 24, '#5c566a');
        archDoor(x, -9, 22, 9, 13, '#120c16');
        line(x, -20, -4, -20, 4, 0.7, '#8a8496'); x.fillStyle = '#b8b098'; x.beginPath(); x.ellipse(-20, 8, 2.4, 5, 0, 0, TAU); x.fill();
        x.fillStyle = '#2a2430'; x.beginPath(); x.ellipse(-16, 19, 7, 5, 0, 0, TAU); x.fill();
        x.fillStyle = '#7dff8a'; x.beginPath(); x.ellipse(-16, 15.5, 6, 1.8, 0, 0, TAU); x.fill(); disc(x, -14, 14.5, 1, '#c8ffd0'); disc(x, -18, 15, 0.8, '#c8ffd0');
        rect(x, 4, 9, 20, 9, '#4a3e36'); rect(x, 4, 9, 20, 1.6, '#5e5048');
        for (const [bx, by, a] of [[9, 7, 0.1], [17, 6, -0.15], [13, 3, 0.05]]) { x.fillStyle = '#b8b098'; x.beginPath(); x.ellipse(bx, by, 5, 2.2, a, 0, TAU); x.fill(); line(x, bx - 1, by - 2, bx - 1, by + 2, 0.6, '#7a7262'); line(x, bx + 2, by - 2, bx + 2, by + 2, 0.6, '#7a7262'); }
        line(x, 22, 10, 25, 16, 1, '#8aa07a');
        for (const wx of [8, 20]) { disc(x, wx, 19, 3.6, '#2a2430'); disc(x, wx, 19, 1.2, '#6e6878'); }
        rect(x, -2, 2, 6, 10, col.main);
      },
      tower(x, col) { // Bone Tower: a ribbed tower crowned with a great skull
        shadow(x, 3, 20, 20, 8);
        poly(x, [-13, 24, 13, 24, 10, -48, -10, -48], '#4c4657'); poly(x, [0, 24, 13, 24, 10, -48, 0, -48], '#3a3444');
        for (let y = -40; y <= 16; y += 8) { const w = 10 + (y + 48) * 0.042; x.strokeStyle = '#e8e2cc'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-w, y); x.quadraticCurveTo(0, y + 5, w, y); x.stroke(); }
        line(x, 0, -46, 0, 22, 1.6, '#e8e2cc');
        rect(x, -15, -54, 30, 6, '#2a2430');
        for (let k = -14; k <= 14; k += 4.6) poly(x, [k - 1.3, -54, k + 1.3, -54, k, -60], '#2a2430');
        skull(x, 0, -63, 2.6); eyes(x, 0, -63.5, 5.2, '#7dff8a');
        rag(x, -5, -48, 10, 13, col.main);
        archDoor(x, 0, 24, 9, 12, '#120c16');
      },
      market(x, col) { // Grave Market: coffins for sale under a ragged awning
        shadow(x, 2, 20, 30, 9);
        coffin(x, -19, 10, -0.15, 1); coffin(x, -10, 12, 0.1, 0.9, '#4a3a30');
        for (const sx of [-2, 22]) line(x, sx, 24, sx, -18, 1.6, '#2a2430');
        poly(x, [-4, -20, 24, -20, 24, -8, 20, -11, 16, -6, 12, -11, 8, -6, 4, -11, 0, -6, -4, -9], col.main);
        line(x, -4, -20, 24, -20, 1.4, '#2a2430');
        rect(x, -1, 9, 24, 10, '#3a3040'); rect(x, -1, 9, 24, 1.6, '#4c4256');
        for (const [jx, c] of [[3, '#7dff8a'], [8, '#b78cff'], [13, '#7dff8a']]) { rect(x, jx - 1.8, 3, 3.6, 6, 'rgba(200,220,210,0.45)'); rect(x, jx - 1.8, 5.5, 3.6, 3.5, c); rect(x, jx - 1, 2, 2, 1.2, '#5a4434'); }
        skull(x, 18.5, 6, 0.9);
        line(x, 10, -11, 10, -5, 0.6, '#2a2430'); wisp(x, 10, -2, 5); rect(x, 8.6, -4, 2.8, 3.4, '#7dff8a');
        disc(x, 4, 21.5, 2.6, '#ffd76a'); disc(x, 7.5, 22, 2, '#e8b93a');
      },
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
    const col = WM.SIDE_COLORS[side];
    const key = type + side + fac + col.main; // [net] colours swap when you play the right side
    if (cache[key]) return cache[key];
    TH = THEMES[fac];
    let c;
    if (type === 'keep') c = makeSprite(key, KBOX, (x) => (fac === 'orcs' ? drawKeepOrcs : fac === 'undead' ? drawKeepUndead : drawKeepArt)(x, col));
    else c = makeSprite(key, BOX, (x) => { const own = SPECIAL[fac] && SPECIAL[fac][type]; (own || DESIGNS[type])(x, col); if (!own) decorate(x, fac, type, col); });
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
      const orb = b.fac === 'orcs' ? ['rgba(255,150,60,0.3)', '#ffd49a'] : b.fac === 'undead' ? ['rgba(120,255,140,0.28)', '#d6ffd8'] : ['rgba(140,220,255,0.25)', '#bff4ff'];
      x.fillStyle = orb[0]; x.beginPath(); x.arc(b.x, y, 9, 0, TAU); x.fill();
      x.fillStyle = orb[1]; x.beginPath(); x.arc(b.x, y, 3.6, 0, TAU); x.fill();
    } else if (b.type === 'workshop') {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.5 + i / 3 + b.id * 0.13) % 1;
        x.fillStyle = b.fac === 'undead' ? `rgba(150,220,160,${0.4 * (1 - p)})` : `rgba(200,200,200,${0.45 * (1 - p)})`;
        x.beginPath(); x.arc(b.x + 14 + p * 10, b.y - 36 - p * 26, 3 + p * 6, 0, TAU); x.fill();
      }
    } else if (b.type === 'warlodge') {
      const f = Math.sin(t * 13 + b.id) * 1.5;
      const green = b.fac === 'undead';
      x.fillStyle = green ? 'rgba(110,255,130,0.35)' : 'rgba(255,140,40,0.35)'; x.beginPath(); x.arc(b.x + 17, b.y + 15, 7, 0, TAU); x.fill();
      x.fillStyle = green ? '#9dff9a' : '#ffb347'; x.beginPath(); x.moveTo(b.x + 13, b.y + 18); x.quadraticCurveTo(b.x + 17 + f, b.y + 6, b.x + 21, b.y + 18); x.fill();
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
