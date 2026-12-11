// Warmarch 3D prototype: a winding path through an autumn forest, two castles with their
// buildings, and soldiers marching out from both sides to fight in the middle.
// Everything is built in code from simple shapes (low-poly), no model files.
import * as THREE from './vendor/three.min.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
const cv = document.getElementById('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.6 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f0c27a');
scene.fog = new THREE.Fog('#f0c27a', 70, 150);

// ---------- seeded random, so the map looks the same every time ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rnd() * (b - a);

// ---------- the path ----------
const MAP_X = 64, MAP_Z = 30;
const curve = new THREE.CatmullRomCurve3([
  [-56, 9], [-44, 2], [-36, -9], [-22, -6], [-12, 7], [0, 8], [10, -4], [22, -10], [34, -2], [44, 9], [56, 4],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
const PATH_LEN = curve.getLength();
const SAMPLES = 1200;
const PP = [], PN = []; // points and sideways normals along the path, evenly spaced
for (let i = 0; i <= SAMPLES; i++) {
  const p = curve.getPointAt(i / SAMPLES), t = curve.getTangentAt(i / SAMPLES);
  PP.push(p); PN.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
}
function pathAt(s, off, out) { // s: metres along the path, off: metres to the side
  const f = Math.max(0, Math.min(1, s / PATH_LEN)) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(f)), k = f - i;
  const a = PP[i], b = PP[i + 1], n = PN[i];
  out.set(a.x + (b.x - a.x) * k + n.x * off, 0, a.z + (b.z - a.z) * k + n.z * off);
  return out;
}
function distToPath(x, z) {
  let best = 1e9;
  for (let i = 0; i <= SAMPLES; i += 6) { const dx = PP[i].x - x, dz = PP[i].z - z, d = dx * dx + dz * dz; if (d < best) best = d; }
  return Math.sqrt(best);
}
const PATH_W = 4.6;

// ---------- ground: low-poly terrain, flat near the path ----------
const CASTLE = [new THREE.Vector3(-56, 0, 9), new THREE.Vector3(56, 0, 4)];
function nearCastle(x, z, r) { return CASTLE.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < r * r); }
{
  const geo = new THREE.PlaneGeometry(MAP_X * 2 + 60, MAP_Z * 2 + 40, 110, 50).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = [];
  const cA = new THREE.Color('#e48a3c'), cB = new THREE.Color('#d9733a'), cC = new THREE.Color('#eaa24a'), tmp = new THREE.Color();
  const hcache = new Map();
  const height = (x, z) => {
    const key = x.toFixed(2) + ',' + z.toFixed(2);
    if (hcache.has(key)) return hcache.get(key);
    const d = distToPath(x, z);
    let h = (Math.sin(x * 0.21) + Math.cos(z * 0.27 + x * 0.05)) * 0.55 + Math.sin(x * 0.07 + z * 0.11) * 0.9;
    h = Math.max(0, h) * Math.min(1, Math.max(0, (d - 4) / 8));
    if (nearCastle(x, z, 16)) h *= 0.15;
    if (Math.abs(z) > MAP_Z) h += (Math.abs(z) - MAP_Z) * 0.35;
    hcache.set(key, h);
    return h;
  };
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  for (let i = 0; i < pos.count; i += 3) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = (Math.sin(x * 0.09 + z * 0.05) + Math.sin(z * 0.13 - x * 0.04) + 2) / 4; // 0..1, broad patches
    tmp.copy(cB).lerp(n < 0.5 ? cA : cC, Math.abs(n - 0.5) * 2);
    const j = 1 + (rnd() - 0.5) * 0.06;
    for (let k = 0; k < 3; k++) cols.push(tmp.r * j, tmp.g * j, tmp.b * j);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  ground.receiveShadow = true;
  scene.add(ground);
}

// the sand path itself: a ribbon with soft, wavy edges
function ribbon(width, y, color, wobble) {
  const v = [], c = [], col = new THREE.Color(color);
  for (let i = 0; i < SAMPLES; i += 3) {
    const j = Math.min(SAMPLES, i + 3);
    const wi = width * (1 + wobble * Math.sin(i * 0.05) + wobble * 0.6 * Math.sin(i * 0.13)), wj = width * (1 + wobble * Math.sin(j * 0.05) + wobble * 0.6 * Math.sin(j * 0.13));
    const a = PP[i], b = PP[j], na = PN[i], nb = PN[j];
    const L1 = [a.x + na.x * wi, y, a.z + na.z * wi], R1 = [a.x - na.x * wi, y, a.z - na.z * wi];
    const L2 = [b.x + nb.x * wj, y, b.z + nb.z * wj], R2 = [b.x - nb.x * wj, y, b.z - nb.z * wj];
    v.push(...L1, ...R1, ...L2, ...R1, ...R2, ...L2);
    for (let k = 0; k < 6; k++) c.push(col.r, col.g, col.b);
  }
  // round caps at the castles
  for (const [p, r] of [[PP[0], width * 1.4], [PP[SAMPLES], width * 1.4]]) {
    for (let k = 0; k < 16; k++) {
      const a1 = (k / 16) * Math.PI * 2, a2 = ((k + 1) / 16) * Math.PI * 2;
      v.push(p.x, y, p.z, p.x + Math.cos(a2) * r, y, p.z + Math.sin(a2) * r, p.x + Math.cos(a1) * r, y, p.z + Math.sin(a1) * r);
      for (let q = 0; q < 3; q++) c.push(col.r, col.g, col.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  scene.add(m);
}
ribbon(PATH_W + 1.1, 0.03, '#e9b25e', 0.1);   // darker rim
ribbon(PATH_W, 0.05, '#f6cf7c', 0.08);        // sand
ribbon(PATH_W * 0.55, 0.06, '#fadd96', 0.12); // sun-bleached middle

// ---------- lights ----------
scene.add(new THREE.HemisphereLight('#fff1d6', '#8a5a7a', 1.15));
const sun = new THREE.DirectionalLight('#fff0d4', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- forest, grass, rocks and ruins (instanced: many copies, few draw calls) ----------
function instanced(geo, mat, list, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y || 0, it.z); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); o.scale.set(it.sx || it.s, it.sy || it.s, it.sz || it.s);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (it.c) m.setColorAt(i, col.set(it.c));
  });
  m.castShadow = shadow; m.receiveShadow = true;
  scene.add(m);
  return m;
}
const trees = [];
for (let n = 0; n < 6000 && trees.length < 520; n++) {
  const x = rr(-MAP_X - 20, MAP_X + 20), z = rr(-MAP_Z - 14, MAP_Z + 14);
  const d = distToPath(x, z);
  if (d < PATH_W + 1.6 || nearCastle(x, z, 14)) continue;
  if (d < 9 && rnd() < 0.4) continue; // a few trees close to the path, the forest gets thicker away from it
  trees.push({ x, z, s: rr(0.8, 1.35), c: ['#f6c23e', '#f29a2e', '#e8622c', '#fbd45a', '#f4b02f'][Math.floor(rnd() * 5)] });
}
{
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 4.2, 6); trunkGeo.translate(0, 2.1, 0);
  instanced(trunkGeo, new THREE.MeshLambertMaterial({ color: '#f1ece2' }), trees.map((t) => ({ ...t, c: null })), true);
  const leafGeo = new THREE.IcosahedronGeometry(1, 0); leafGeo.scale(0.9, 2.7, 0.9); leafGeo.translate(0, 4, 0);
  instanced(leafGeo, new THREE.MeshLambertMaterial({ flatShading: true }), trees.map((t) => ({ ...t, ry: rnd() * 6 })), true);
  const leaf2 = new THREE.IcosahedronGeometry(0.7, 0); leaf2.scale(1, 1.8, 1); leaf2.translate(0.5, 2.6, 0.3);
  instanced(leaf2, new THREE.MeshLambertMaterial({ flatShading: true }), trees.filter(() => rnd() < 0.6).map((t) => ({ ...t, ry: rnd() * 6 })), true);
}
{
  const tufts = [];
  for (let n = 0; n < 2500 && tufts.length < 520; n++) {
    const x = rr(-MAP_X - 10, MAP_X + 10), z = rr(-MAP_Z - 6, MAP_Z + 6), d = distToPath(x, z);
    if (d < PATH_W - 0.5 || nearCastle(x, z, 9)) continue;
    tufts.push({ x, z, s: rr(0.35, 0.7), ry: rnd() * 6, rz: rr(-0.3, 0.3), c: rnd() < 0.5 ? '#b9c25a' : '#d9b24a' });
  }
  const tg = new THREE.ConeGeometry(0.18, 1.2, 4); tg.translate(0, 0.5, 0);
  instanced(tg, new THREE.MeshLambertMaterial({ flatShading: true }), tufts, false);
  const rocks = [];
  for (let n = 0; n < 600 && rocks.length < 45; n++) {
    const x = rr(-MAP_X, MAP_X), z = rr(-MAP_Z, MAP_Z), d = distToPath(x, z);
    if (d < PATH_W + 1 || nearCastle(x, z, 12)) continue;
    rocks.push({ x, z, s: rr(0.5, 1.6), sy: rr(0.4, 0.9), ry: rnd() * 6, c: rnd() < 0.5 ? '#8a8592' : '#6f6a78' });
  }
  instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), rocks, true);
  // old stone pillars beside the path
  const stone = new THREE.MeshLambertMaterial({ color: '#7d7a8c', flatShading: true });
  for (const s of [150, 420, 700, 980]) {
    const p = PP[s], n = PN[s], side = s % 3 ? 1 : -1, g = new THREE.Group();
    g.position.set(p.x + n.x * side * (PATH_W + 2.6), 0, p.z + n.z * side * (PATH_W + 2.6));
    const h = rr(2.6, 4.2);
    for (const [w, y, hh] of [[1.5, 0, 0.5], [1.1, 0.5, h], [1.4, h + 0.5, 0.45], [1.0, h + 0.95, 0.4]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), stone); b.position.y = y + hh / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
    }
    g.rotation.y = rnd(); scene.add(g);
  }
}

// ---------- castles and buildings ----------
const TEAM = [
  { main: new THREE.Color('#2f6fd6'), dark: new THREE.Color('#173a7a') },
  { main: new THREE.Color('#c8372d'), dark: new THREE.Color('#6e1a14') },
];
const M = {
  stone: new THREE.MeshLambertMaterial({ color: '#ece6dc', flatShading: true }),
  stoneD: new THREE.MeshLambertMaterial({ color: '#c9c0b4', flatShading: true }),
  trim: new THREE.MeshLambertMaterial({ color: '#8b4a5a', flatShading: true }),
  wood: new THREE.MeshLambertMaterial({ color: '#8a5a32', flatShading: true }),
  dark: new THREE.MeshLambertMaterial({ color: '#2a1a14' }),
  plaza: new THREE.MeshLambertMaterial({ color: '#d8c8a8', flatShading: true }),
};
const teamMat = TEAM.map((t) => ({ main: new THREE.MeshLambertMaterial({ color: t.main, flatShading: true }), dark: new THREE.MeshLambertMaterial({ color: t.dark, flatShading: true }) }));
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

function tower(g, x, z, r, h, side) { // an eight-sided tower with crenels and a team-coloured band
  mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 8), M.stone, x, h / 2, z, g);
  mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.35, 8), M.trim, x, h * 0.62, z, g);
  mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.02, 0.5, 8), M.stoneD, x, h + 0.25, z, g);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    mesh(new THREE.BoxGeometry(r * 0.55, 0.55, 0.35), M.stone, x + Math.cos(a) * r * 1.05, h + 0.75, z + Math.sin(a) * r * 1.05, g).rotation.y = -a + Math.PI / 2;
  }
  mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.12, 8), M.stoneD, x, h + 0.52, z, g);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; mesh(new THREE.BoxGeometry(0.22, 0.55, 0.08), M.dark, x + Math.cos(a) * r * 1.01, h * 0.4, z + Math.sin(a) * r * 1.01, g).rotation.y = -a + Math.PI / 2; }
}
function banner(g, x, y, z, side) {
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5), M.wood, x, y + 1.1, z, g);
  const f = mesh(new THREE.BoxGeometry(1.1, 0.6, 0.04), teamMat[side].main, x + 0.55, y + 1.85, z, g);
  f.userData.flag = true;
  return f;
}
const flags = [];
function castle(side) {
  const c = CASTLE[side], g = new THREE.Group();
  g.position.copy(c);
  // a paved plaza: the zone where this side builds
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(13, 13.4, 0.25, 24), M.plaza); plaza.position.y = 0.06; plaza.receiveShadow = true; g.add(plaza);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(13.1, 0.12, 4, 48), teamMat[side].main); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
  // the keep: three joined towers, like a little citadel
  tower(g, 0, 0, 2.2, 5.6, side);
  tower(g, -1.9, 1.8, 1.7, 4.2, side);
  tower(g, 1.9, 1.6, 1.6, 3.8, side);
  tower(g, 0, -2.2, 1.4, 6.8, side);
  mesh(new THREE.ConeGeometry(1.5, 2.4, 8), teamMat[side].main, 0, 8.4, -2.2, g);
  flags.push(banner(g, 0, 9.4, -2.2, side));
  // a gate facing the path
  const gate = mesh(new THREE.BoxGeometry(1.4, 1.8, 0.3), M.dark, 0, 0.9, 2.5, g);
  gate.position.x = side === 0 ? 1.2 : -1.2;
  // buildings in the zone around the keep
  const spots = [[-7, -6], [-8, 4], [6, -7], [-2, -9], [8, 6]];
  spots.forEach(([bx, bz], i) => {
    const sx = side === 0 ? bx : -bx;
    if (i % 2 === 0) { // barracks: stone hall with a pitched team roof
      mesh(new THREE.BoxGeometry(3.2, 1.8, 2.4), M.stone, sx, 0.9, bz, g);
      const roof = new THREE.CylinderGeometry(0.01, 1.9, 1.5, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1.25, 1, 0.95);
      mesh(roof, teamMat[side].main, sx, 2.55, bz, g);
      mesh(new THREE.BoxGeometry(0.7, 1, 0.1), M.dark, sx, 0.5, bz + 1.22, g);
    } else { // archery tower
      tower(g, sx, bz, 1, 4, side);
      mesh(new THREE.ConeGeometry(1.3, 1.6, 8), teamMat[side].main, sx, 5.6, bz, g);
    }
  });
  flags.push(banner(g, side === 0 ? 9 : -9, 0, -3, side));
  scene.add(g);
}
castle(0); castle(1);

// ---------- soldiers ----------
const SKIN = new THREE.MeshLambertMaterial({ color: '#f1c7a0' });
const STEEL = new THREE.MeshLambertMaterial({ color: '#b8c0c8', flatShading: true });
const LEG = new THREE.MeshLambertMaterial({ color: '#4a3a2e' });
const G = {
  body: new THREE.CylinderGeometry(0.28, 0.34, 0.8, 7),
  head: new THREE.SphereGeometry(0.24, 8, 6),
  helm: new THREE.SphereGeometry(0.27, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
  leg: (() => { const g = new THREE.BoxGeometry(0.16, 0.5, 0.16); g.translate(0, -0.25, 0); return g; })(),
  arm: (() => { const g = new THREE.BoxGeometry(0.13, 0.5, 0.13); g.translate(0, -0.22, 0); return g; })(),
  sword: (() => { const g = new THREE.BoxGeometry(0.06, 0.8, 0.12); g.translate(0, -0.6, 0); return g; })(),
  bow: new THREE.TorusGeometry(0.42, 0.03, 4, 10, Math.PI),
  shield: new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8),
};
const units = [], fx = [];
let nextId = 1;
function makeUnit(side, kind) {
  const g = new THREE.Group(), tm = teamMat[side];
  const body = mesh(G.body, tm.main, 0, 0.95, 0, g);
  mesh(G.head, SKIN, 0, 1.55, 0, g);
  mesh(G.helm, kind === 'archer' ? tm.dark : STEEL, 0, 1.6, 0, g);
  const legL = mesh(G.leg, LEG, -0.13, 0.58, 0, g), legR = mesh(G.leg, LEG, 0.13, 0.58, 0, g);
  const armL = mesh(G.arm, tm.dark, -0.38, 1.28, 0, g), armR = mesh(G.arm, tm.dark, 0.38, 1.28, 0, g);
  if (kind === 'archer') { const b = mesh(G.bow, M.wood, 0, -0.45, 0.1, armL); b.rotation.set(0, Math.PI / 2, Math.PI / 2); }
  else { mesh(G.sword, STEEL, 0, 0, 0.05, armR); const sh = mesh(G.shield, tm.dark, -0.1, -0.25, 0.18, armL); sh.rotation.x = Math.PI / 2; }
  g.scale.setScalar(1.3);
  scene.add(g);
  const u = {
    id: nextId++, side, kind, g, body, legL, legR, armL, armR,
    s: side === 0 ? 2 : PATH_LEN - 2, off: rr(-PATH_W * 0.6, PATH_W * 0.6),
    hp: kind === 'archer' ? 40 : 70, maxHp: kind === 'archer' ? 40 : 70,
    dmg: kind === 'archer' ? 7 : 10, range: kind === 'archer' ? 9 : 1.6, cd: 0, speed: rr(4.2, 4.8),
    walk: rnd() * 6, atk: 0, dead: 0, pos: new THREE.Vector3(),
  };
  pathAt(u.s, u.off, u.pos); g.position.copy(u.pos);
  units.push(u);
  return u;
}

// little bursts of light where blows land
const sparkGeo = new THREE.OctahedronGeometry(0.22, 0);
function spark(p, color) {
  const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(p); m.position.y += 1.2;
  scene.add(m); fx.push({ m, t: 0, life: 0.35, kind: 'spark' });
}
const arrowGeo = (() => { const g = new THREE.CylinderGeometry(0.025, 0.025, 0.8, 4); g.rotateX(Math.PI / 2); return g; })();
const arrowMat = new THREE.MeshBasicMaterial({ color: '#3a2a1a' });
function arrow(from, to, onHit) {
  const m = new THREE.Mesh(arrowGeo, arrowMat); scene.add(m);
  fx.push({ m, t: 0, life: from.distanceTo(to) / 18, kind: 'arrow', a: from.clone().setY(1.4), b: to.clone().setY(1.1), onHit });
}

// ---------- simulation ----------
let paused = false, spawnT = [1, 1.6];
const queue = []; // soldiers leave the gate one after another
const tmpV = new THREE.Vector3();
function update(dt, t) {
  for (let side = 0; side < 2; side++) {
    spawnT[side] -= dt;
    if (spawnT[side] <= 0) { // a wave: three swordsmen and an archer
      spawnT[side] = 6;
      for (let k = 0; k < 4; k++) queue.push({ side, kind: 'sword', at: t + k * 0.3 });
      for (let k = 0; k < 2; k++) queue.push({ side, kind: 'archer', at: t + 1.3 + k * 0.3 });
    }
  }
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].at <= t) { makeUnit(queue[i].side, queue[i].kind); queue.splice(i, 1); }
  for (const u of units) {
    if (u.dead) {
      u.dead += dt;
      u.g.rotation.z = Math.min(1.5, u.dead * 4) * (u.side ? -1 : 1);
      u.g.position.y = -Math.max(0, u.dead - 1) * 0.8;
      continue;
    }
    // nearest living enemy
    let foe = null, fd = 1e9;
    for (const v of units) if (!v.dead && v.side !== u.side) { const d = v.pos.distanceTo(u.pos); if (d < fd) { fd = d; foe = v; } }
    u.cd -= dt;
    let moving = false;
    if (foe && fd <= u.range) {
      u.g.lookAt(foe.pos.x, u.g.position.y, foe.pos.z);
      if (u.cd <= 0) {
        u.cd = u.kind === 'archer' ? 1.4 : 0.9; u.atk = 1;
        const f = foe, dmg = u.dmg * rr(0.8, 1.2);
        if (u.kind === 'archer') arrow(u.pos, f.pos, () => hurt(f, dmg));
        else { hurt(f, dmg); spark(f.pos, u.side ? '#ffb36a' : '#9ad2ff'); }
      }
    } else if (foe && fd < 9 && u.kind !== 'archer') { // close in on a nearby enemy
      tmpV.subVectors(foe.pos, u.pos).setY(0).normalize();
      u.pos.addScaledVector(tmpV, u.speed * dt); moving = true;
      u.g.lookAt(foe.pos.x, u.g.position.y, foe.pos.z);
    } else {
      const dir = u.side === 0 ? 1 : -1;
      if ((dir > 0 && u.s < PATH_LEN - 6) || (dir < 0 && u.s > 6)) {
        u.s += dir * u.speed * dt; moving = true;
        pathAt(u.s, u.off, tmpV);
        u.pos.lerp(tmpV, Math.min(1, dt * 4));
        pathAt(u.s + dir * 2, u.off, tmpV); u.g.lookAt(tmpV.x, u.g.position.y, tmpV.z);
      } else u.hp = 0; // reached the enemy gate (the prototype just removes it)
    }
    if (u.hp <= 0 && !u.dead) { u.dead = 0.001; continue; }
    u.g.position.copy(u.pos);
    // animation: legs and arms swing while walking, the sword arm chops when attacking
    if (moving) u.walk += dt * u.speed * 3.2;
    const sw = moving ? Math.sin(u.walk) * 0.7 : 0;
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    u.armL.rotation.x = -sw * 0.6;
    u.atk = Math.max(0, u.atk - dt * 3.5);
    u.armR.rotation.x = u.kind === 'archer' ? -sw * 0.6 : sw * 0.6 - Math.sin(u.atk * Math.PI) * 2.2;
    u.g.position.y = moving ? Math.abs(Math.sin(u.walk)) * 0.06 : 0;
  }
  // remove the fallen after a moment
  for (let i = units.length - 1; i >= 0; i--) if (units[i].dead > 2.2) { scene.remove(units[i].g); units.splice(i, 1); }
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i]; e.t += dt;
    const k = Math.min(1, e.t / e.life);
    if (e.kind === 'spark') { e.m.scale.setScalar(1 + k * 3); e.m.material.opacity = 1 - k; e.m.rotation.y += dt * 8; }
    else { e.m.position.lerpVectors(e.a, e.b, k); e.m.position.y += Math.sin(k * Math.PI) * 1.6; e.m.lookAt(e.b.x, e.b.y + (1 - k) * 2, e.b.z); }
    if (k >= 1) { scene.remove(e.m); if (e.kind === 'spark') e.m.material.dispose(); if (e.onHit) e.onHit(); fx.splice(i, 1); }
  }
  for (const f of flags) f.rotation.y = Math.sin(t * 3 + f.userData.phase) * 0.25;
}
function hurt(u, dmg) {
  if (u.dead) return;
  u.hp -= dmg;
  if (u.hp <= 0) u.dead = 0.001;
}

// ---------- camera: angled view, drag to pan along the map, pinch or wheel to zoom ----------
const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 300);
const view = { x: CASTLE[0].x + 10, z: 2, dist: 40, tx: CASTLE[0].x + 10 };
function placeCamera() {
  const d = view.dist;
  camera.position.set(view.x + d * 0.05, d * 0.6, view.z + d * 0.82);
  camera.lookAt(view.x, 0, view.z);
  sun.position.set(view.x - 30, 55, view.z + 25); sun.target.position.set(view.x, 0, view.z);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1.2 ? 44 : 30; // portrait: see more
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const ptrs = new Map(); let pinch0 = 0, dist0 = 0;
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = view.dist; } });
cv.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 2) {
    p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()];
    view.dist = Math.max(18, Math.min(80, dist0 * pinch0 / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))));
    return;
  }
  const k = view.dist / innerHeight * 1.1;
  view.tx -= (e.clientX - p.x) * k; view.z -= (e.clientY - p.y) * k;
  view.tx = Math.max(-MAP_X, Math.min(MAP_X, view.tx)); view.z = Math.max(-MAP_Z * 0.6, Math.min(MAP_Z * 0.6, view.z));
  p.x = e.clientX; p.y = e.clientY;
});
const up = (e) => ptrs.delete(e.pointerId);
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = Math.max(18, Math.min(80, view.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
document.getElementById('bHome').onclick = () => { view.tx = CASTLE[0].x + 10; view.z = 2; };
document.getElementById('bMid').onclick = () => { view.tx = 0; view.z = 0; };
document.getElementById('bFoe').onclick = () => { view.tx = CASTLE[1].x - 10; view.z = 0; };
document.getElementById('bPause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? 'המשך' : 'השהה'; };
document.getElementById('bShadow').onclick = (e) => {
  renderer.shadowMap.enabled = !renderer.shadowMap.enabled; e.target.classList.toggle('on', renderer.shadowMap.enabled);
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
};

// ---------- loop ----------
let last = performance.now(), frames = 0, fpsT = 0, time = 0;
const fpsEl = document.getElementById('fps');
flags.forEach((f, i) => (f.userData.phase = i));
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) { time += dt; update(dt, time); }
  view.x += (view.tx - view.x) * Math.min(1, dt * 8);
  placeCamera();
  renderer.render(scene, camera);
  frames++; fpsT += dt;
  if (fpsT >= 1) { fpsEl.textContent = frames + ' FPS · ' + units.length + ' חיילים'; frames = 0; fpsT = 0; }
  requestAnimationFrame(frame);
}
window.__proto = { units, view, scene, step(n) { for (let i = 0; i < n; i++) { time += 0.05; update(0.05, time); } } }; // for tests
requestAnimationFrame(frame);
