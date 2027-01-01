// Warmarch — the 3D view (Three.js). It reads the same game state as the 2D renderer.
// The simulation stays a flat strip; only the picture bends it into a winding forest path,
// so the game logic, the AI and online play are untouched.
// Units and buildings are built from a few primitive shapes drawn as instanced batches
// (one draw call per shape), so the frame cost hardly grows with the size of the battle.
(function () {
  const R3 = WM.R3 = { ready: false, failed: false, on: true };
  try { R3.on = localStorage.getItem('wm-3d') !== '0'; } catch (e) { /* storage unavailable */ }
  R3.active = () => R3.on && R3.ready;
  R3.setOn = (v) => { R3.on = !!v; try { localStorage.setItem('wm-3d', v ? '1' : '0'); } catch (e) { /* ignore */ } };

  const TAU = Math.PI * 2;
  const TOUCH = matchMedia('(pointer: coarse)').matches;
  const U = 25;                 // logical pixels per metre
  const LEN = WM.W / U;         // 192 m of path
  const DS = 0.25, NS = Math.round(LEN / DS);
  let T = null;                 // THREE
  // graphics quality: 'low' (sharpness 1, no shadows, sparse ambience), 'med', 'high' (glow, colour grading)
  // 'auto' (the default) starts at the device's usual level and steps down when the frame rate drops
  R3.GFX = ['auto', 'low', 'med', 'high'];
  R3.gfx = 'auto';
  try { const q = localStorage.getItem('wm-gfx'); if (R3.GFX.includes(q)) R3.gfx = q; } catch (e) { /* storage unavailable */ }
  const GFX_START = TOUCH ? 'med' : 'high';
  R3.q = R3.gfx === 'auto' ? GFX_START : R3.gfx; // the level actually drawn
  let AMBK = 1, FXK = 1;           // how much ambience and how many effect particles, by quality
  let renderer, scene, camera, sun, cv3;
  let PX, PZ, TX, TZ;           // centreline points and unit tangents, every DS metres
  let BOX;                      // world bounds of the map
  let fogTex, fogData, fogIdx, FOGU;
  const tmpV = [];

  // ---- the bend: heading along the path; straight in both territories ----------------
  function heading(s) {
    const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
    const w = sm(21, 38, s) * (1 - sm(154, 171, s));
    return 0.62 * Math.sin(TAU * (s - 21) / 75) * w;
  }
  function buildPath() {
    PX = new Float32Array(NS + 1); PZ = new Float32Array(NS + 1); TX = new Float32Array(NS + 1); TZ = new Float32Array(NS + 1);
    let x = 0, z = 0;
    for (let i = 0; i <= NS; i++) {
      const h = heading(i * DS);
      PX[i] = x; PZ[i] = z; TX[i] = Math.cos(h); TZ[i] = Math.sin(h);
      x += DS * TX[i]; z += DS * TZ[i];
    }
    // centre the map on the origin
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i <= NS; i++) { x0 = Math.min(x0, PX[i]); x1 = Math.max(x1, PX[i]); z0 = Math.min(z0, PZ[i]); z1 = Math.max(z1, PZ[i]); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i <= NS; i++) { PX[i] -= cx; PZ[i] -= cz; }
    const M = 46;
    BOX = { x0: x0 - cx - M, x1: x1 - cx + M, z0: z0 - cz - M, z1: z1 - cz + M };
  }
  // logical (x, y) -> world (X, Z) on the ground
  // Lines beside the centre of a bend are longer (outside) or shorter (inside) than the
  // centre line. To keep a soldier's speed the same everywhere, a logical distance x is
  // measured along the soldier's own line: centre position s solves s - off * heading(s) = x / U.
  function alongCentre(s0, off) {
    if (!off) return s0;
    let s = s0;
    for (let n = 0; n < 4; n++) {
      const h = heading(s), k = (heading(s + 0.02) - heading(s - 0.02)) / 0.04;
      s -= (s - off * h - s0) / (1 - off * k);
    }
    return s;
  }
  function map(x, y, out) {
    const off = (y - WM.KEEP_Y) / U, s = alongCentre(x / U, off);
    let i, k;
    if (s <= 0) { i = 0; k = s / DS; } else if (s >= LEN) { i = NS; k = (s - LEN) / DS; } else { const f = s / DS; i = Math.min(NS - 1, Math.floor(f)); k = f - i; }
    // the side direction turns smoothly along the bend (not in steps between samples)
    const hd = heading(Math.max(0, Math.min(LEN, s))), tx = Math.cos(hd), tz = Math.sin(hd);
    let px, pz;
    if (i === NS || s <= 0) { px = PX[i] + tx * k * DS; pz = PZ[i] + tz * k * DS; } else { px = PX[i] + (PX[i + 1] - PX[i]) * k; pz = PZ[i] + (PZ[i + 1] - PZ[i]) * k; }
    out.x = px - tz * off; out.z = pz + tx * off;
    return out;
  }
  // tangent angle (around Y, three.js convention) at logical x
  function yawAt(x) { const i = Math.max(0, Math.min(NS, Math.round(x / U / DS))); return Math.atan2(-TZ[i], TX[i]); }
  // world (X, Z) -> logical (x, y)
  let grid = null, GC = 3, GW = 0, GH = 0;
  function nearestIdx(X, Z, hint) {
    let best = 1e18, bi = 0;
    const a = hint == null ? 0 : Math.max(0, hint - 40), b = hint == null ? NS : Math.min(NS, hint + 40);
    for (let i = a; i <= b; i++) { const dx = PX[i] - X, dz = PZ[i] - Z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    return bi;
  }
  function buildGrid() {
    GW = Math.ceil((BOX.x1 - BOX.x0) / GC) + 1; GH = Math.ceil((BOX.z1 - BOX.z0) / GC) + 1;
    grid = new Int32Array(GW * GH);
    for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) {
      const X = BOX.x0 + gx * GC, Z = BOX.z0 + gz * GC;
      let best = 1e18, bi = 0;
      for (let i = 0; i <= NS; i += 8) { const dx = PX[i] - X, dz = PZ[i] - Z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
      grid[gz * GW + gx] = bi;
    }
  }
  function unmap(X, Z, out) {
    const gx = Math.max(0, Math.min(GW - 1, Math.round((X - BOX.x0) / GC))), gz = Math.max(0, Math.min(GH - 1, Math.round((Z - BOX.z0) / GC)));
    const i = nearestIdx(X, Z, grid[gz * GW + gx]);
    const dx = X - PX[i], dz = Z - PZ[i];
    const s = i * DS + dx * TX[i] + dz * TZ[i], off = -dx * TZ[i] + dz * TX[i];
    out.x = (s - off * heading(s)) * U; out.y = WM.KEEP_Y + off * U;
    // refine: map the guess back and correct by the leftover, in the local road frame
    for (let n = 0; n < 2; n++) {
      map(out.x, out.y, um);
      const sc = alongCentre(out.x / U, (out.y - WM.KEEP_Y) / U), h = heading(Math.max(0, Math.min(LEN, sc)));
      const ex = X - um.x, ez = Z - um.z, tx = Math.cos(h), tz = Math.sin(h);
      out.x += (ex * tx + ez * tz) * U; out.y += (-ex * tz + ez * tx) * U;
    }
    return out;
  }
  const um = {};
  R3.map = map; R3.unmap = unmap;

  // ---- fog of war, applied to every material in world space ---------------------------
  const FOG_RES = 1; // metres per fog texel
  function buildFog(game) {
    const W = Math.ceil((BOX.x1 - BOX.x0) / FOG_RES), H = Math.ceil((BOX.z1 - BOX.z0) / FOG_RES);
    fogData = new Uint8Array(W * H).fill(255);
    fogTex = new T.DataTexture(fogData, W, H, T.RedFormat, T.UnsignedByteType);
    fogTex.magFilter = T.LinearFilter; fogTex.minFilter = T.LinearFilter; fogTex.needsUpdate = true;
    FOGU = { uFog: { value: fogTex }, uFogBox: { value: new T.Vector4(BOX.x0, BOX.z0, W * FOG_RES, H * FOG_RES) } };
    const f = game.fog, cs = WM.FOG_CELL, p = {};
    fogIdx = new Int32Array(W * H);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      unmap(BOX.x0 + (x + 0.5) * FOG_RES, BOX.z0 + (z + 0.5) * FOG_RES, p);
      const c = Math.max(0, Math.min(f.cols - 1, Math.floor(p.x / cs))), r = Math.max(0, Math.min(f.rows - 1, Math.floor(p.y / cs)));
      fogIdx[z * W + x] = r * f.cols + c;
    }
  }
  let fogWasOn = true, fogTmp = null, fogCol = new Float32Array(4096);
  function updateFog(game, on) {
    if (!on) { if (fogWasOn) { fogData.fill(255); fogTex.needsUpdate = true; fogWasOn = false; } return; }
    fogWasOn = true;
    const v = game.fog.visible, e = game.fog.explored, W = fogTex.image.width, H = fogTex.image.height;
    if (!fogTmp) fogTmp = new Uint8Array(fogData.length);
    for (let i = 0; i < fogIdx.length; i++) { const j = fogIdx[i]; fogTmp[i] = v[j] ? 255 : e[j] ? 135 : 28; }
    // soften the cell edges: a small box blur, across then down
    for (let z = 0; z < H; z++) {
      const r = z * W;
      for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let d = -2; d <= 2; d++) sum += fogTmp[r + Math.max(0, Math.min(W - 1, x + d))];
        fogData[r + x] = sum / 5;
      }
    }
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < H; z++) fogCol[z] = fogData[z * W + x];
      for (let z = 0; z < H; z++) {
        let sum = 0;
        for (let d = -2; d <= 2; d++) sum += fogCol[Math.max(0, Math.min(H - 1, z + d))];
        fogData[z * W + x] = sum / 5;
      }
    }
    fogTex.needsUpdate = true;
  }
  // wind: plants marked with userData.wind = [strength, base height] sway with gusts, more at the top
  const WIND = { uTime: { value: 0 } };
  function fogify(mat, additive) {
    // programs are cached by this key: plants with wind need their own
    // fine grain (stone, wood, grass): 'world' for the land, 'local' for moving models so it sticks to them
    if (mat.userData.grain === undefined) mat.userData.grain = additive || mat.isMeshBasicMaterial ? '' : 'world';
    mat.customProgramCacheKey = () => 'fog' + (additive ? 'A' : '') + (mat.userData.wind ? 'W' + mat.userData.wind.join(',') : '') + 'G' + mat.userData.grain + (mat.userData.water ? 'H2O' : '');
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFog = FOGU.uFog; sh.uniforms.uFogBox = FOGU.uFogBox;
      const w = mat.userData.wind;
      if (w) {
        sh.uniforms.uTime = WIND.uTime;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            mat3 im = mat3(1.0); vec3 ip = vec3(0.0);
            #ifdef USE_INSTANCING
              im = mat3(instanceMatrix); ip = instanceMatrix[3].xyz;
            #endif
            float wh = max(position.y * length(im[1]) + ${w[1].toFixed(3)}, 0.0);
            float ph = uTime * 1.7 + ip.x * 0.21 + ip.z * 0.13;
            float gust = 0.55 + 0.45 * sin(uTime * 0.42 + ip.x * 0.025 - ip.z * 0.01);
            vec3 off = vec3(sin(ph) + 0.6, 0.0, 0.45 * sin(ph * 0.71 + 1.3)) * ${w[0].toFixed(4)} * gust * wh * wh;
            transformed += inverse(im) * off;
          }`);
      }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFogUv;\nuniform vec4 uFogBox;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 fwp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fwp = instanceMatrix * fwp;
          #endif
          fwp = modelMatrix * fwp;
          vFogUv = (fwp.xz - uFogBox.xy) / uFogBox.zw;
          #ifdef GRAIN_WORLD
            vGp = fwp.xyz;
          #endif
          #ifdef GRAIN_LOCAL
            vGp = position;
            #ifdef USE_INSTANCING
              vGp *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            #endif
          #endif`);
      const gr = mat.userData.grain;
      if (gr) {
        const def = gr === 'local' ? '#define GRAIN_LOCAL\n' : '#define GRAIN_WORLD\n';
        sh.vertexShader = def + sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;');
        sh.fragmentShader = def + sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vGp;
          float gHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float gNoise(vec3 x) {
            vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y),
                       mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
          }`).replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.rgb *= 0.9 + 0.16 * (gNoise(vGp * 3.1) * 0.6 + gNoise(vGp * 9.7) * 0.4);`);
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFogUv;\nuniform sampler2D uFog;')
        .replace('#include <dithering_fragment>', additive
          ? '#include <dithering_fragment>\n gl_FragColor.rgb *= texture2D(uFog, vFogUv).r;'
          : '#include <dithering_fragment>\n gl_FragColor.rgb = mix(vec3(0.045, 0.05, 0.075), gl_FragColor.rgb, texture2D(uFog, vFogUv).r);');
    };
    return mat;
  }

  // ---- instanced part batches -----------------------------------------------------
  const GEO = {};
  const pools = {}; // key 'geo|kind' -> { mesh, n, cap }
  function makeGeos() {
    GEO.box = new T.BoxGeometry(1, 1, 1);
    GEO.sph = new T.IcosahedronGeometry(0.5, 1);
    GEO.gem = new T.IcosahedronGeometry(0.5, 0);
    GEO.cyl = new T.CylinderGeometry(0.5, 0.5, 1, 8);
    GEO.cone = new T.ConeGeometry(0.5, 1, 8);
    GEO.pyr = new T.ConeGeometry(0.5 * Math.SQRT2, 1, 4); GEO.pyr.rotateY(Math.PI / 4);
    // a gable roof: ridge along X at the top, 1 wide (X), 1 high (Y, centred), 1 deep (Z)
    const v = [], A = [-0.5, -0.5], B = [0.5, 0], C = [-0.5, 0.5]; // (y, z) of the cross-section
    const tri = (a, b, c) => v.push(...a, ...c, ...b), q = (x, yz) => [x, yz[0], yz[1]];
    for (const [a, b] of [[A, B], [B, C], [C, A]]) { tri(q(-0.5, a), q(0.5, a), q(0.5, b)); tri(q(-0.5, a), q(0.5, b), q(-0.5, b)); }
    tri(q(0.5, A), q(0.5, C), q(0.5, B)); tri(q(-0.5, A), q(-0.5, B), q(-0.5, C));
    const pr = new T.BufferGeometry(); pr.setAttribute('position', new T.Float32BufferAttribute(v, 3)); pr.computeVertexNormals();
    GEO.prism = pr;
    GEO.disc = new T.CylinderGeometry(0.5, 0.5, 1, 16);
    // rounder people: limbs with rounded ends, a torso wider at the shoulders, a smoother head
    GEO.cap = new T.CapsuleGeometry(0.5, 1, 3, 10); GEO.cap.scale(1, 0.5, 1);
    GEO.torso = new T.CylinderGeometry(0.5, 0.36, 1, 12);
    GEO.head = new T.IcosahedronGeometry(0.5, 2);
    GEO.oct = new T.OctahedronGeometry(0.5, 0);
    GEO.ring = new T.RingGeometry(0.34, 0.5, 32); GEO.ring.rotateX(-Math.PI / 2);
  }
  const MAT = {};
  function makeMats() {
    MAT.lit = fogify(new T.MeshLambertMaterial({ flatShading: true }));
    MAT.amb = fogify(new T.MeshLambertMaterial({ flatShading: true })); // like lit, without shadows
    MAT.glow = fogify(new T.MeshBasicMaterial({ toneMapped: false }));
    MAT.add = fogify(new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), true);
    MAT.glow.userData.bloom = true; MAT.add.userData.bloom = true;
    MAT.lit.userData.grain = 'local'; MAT.amb.userData.grain = 'local';
    // polished steel and gold: shiny, reflecting a soft sky
    const metal = new T.MeshStandardMaterial({ flatShading: true, metalness: 0.8, roughness: 0.32 });
    metal.userData.grain = '';
    MAT.metal = fogify(metal);
  }
  // a soft sky (top colour, horizon, ground and a bright sun spot) for metal and water to reflect
  let envRT = null;
  function buildEnv(th) {
    const es = new T.Scene(), g = new T.SphereGeometry(50, 24, 12), c = [], tmp = new T.Color();
    const top = col(th.sky), hor = col(th.bg), bot = col(th.grd);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 50;
      if (y > 0) tmp.copy(hor).lerp(top, Math.min(1, y * 1.6)); else tmp.copy(hor).lerp(bot, Math.min(1, -y * 2.5));
      c.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    es.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const sunM = new T.Mesh(new T.SphereGeometry(6, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(4, 3.6, 3) }));
    sunM.position.set(-26, 40, 30); es.add(sunM);
    const pm = new T.PMREMGenerator(renderer);
    const rt = pm.fromScene(es, 0.04);
    pm.dispose(); g.dispose();
    if (envRT) envRT.dispose();
    envRT = rt;
    MAT.metal.envMap = rt.texture; MAT.metal.needsUpdate = true;
    if (waterMat) { waterMat.envMap = rt.texture; waterMat.needsUpdate = true; }
  }
  let waterMat = null;
  // parts in these colours are metal: blades, helmets, armour plates, gold
  const METALS = new Set(['#d6dbe0', '#9aa2aa', '#a8b0b8', '#c4ccd4', '#b9c1cb', '#c9d0d8', '#5c544a', '#6e6a7c', '#7a7470', '#ffd76a', '#8a8476']);
  function pool(geo, kind) {
    const key = geo + '|' + kind;
    let p = pools[key];
    if (!p) { p = pools[key] = { geo, kind, mesh: null, n: 0, cap: 0 }; grow(p, kind === 'lit' ? 1024 : 256); }
    return p;
  }
  function grow(p, cap) {
    if (p.mesh) { scene.remove(p.mesh); p.mesh.dispose(); }
    const m = new T.InstancedMesh(GEO[p.geo], MAT[p.kind], cap);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0, new T.Color(1, 1, 1));
    m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = p.kind === 'lit' || p.kind === 'metal'; m.receiveShadow = p.kind === 'lit' || p.kind === 'metal';
    if (p.kind === 'add') m.renderOrder = 5;
    m.count = 0;
    scene.add(m);
    p.mesh = m; p.cap = cap;
  }
  // what the camera sees, for things drawn in bulk; near: close enough for the full detail
  const FRU = { f: null, m: null, s: null };
  R3.sees = (x, y, z, r) => { if (!FRU.f) return true; FRU.s.center.set(x, y, z); FRU.s.radius = r; return FRU.f.intersectsSphere(FRU.s); };
  function look() {
    if (!FRU.f) { FRU.f = new T.Frustum(); FRU.m = new T.Matrix4(); FRU.s = new T.Sphere(); }
    camera.updateMatrixWorld(); FRU.f.setFromProjectionMatrix(FRU.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const px = R3.man = 2 / (2 * Math.tan(camera.fov * Math.PI / 360) * camD) * renderer.domElement.height; // a man's height in pixels
    R3.near = px > 125;
    R3.far = R3.far ? px < 78 : px < 70; // zoomed out: much is in sight and all of it small, so the coarse shapes will do
  }
  function beginPools() { look(); for (const k in pools) pools[k].n = 0; if (WM.Detail) WM.Detail.begin(); if (WM.World) WM.World.begin(); }
  function endPools() {
    if (WM.Detail) WM.Detail.end(envRT && envRT.texture);
    if (WM.World && WM.World.ready) WM.World.end(envRT && envRT.texture, performance.now() / 1000);
    for (const k in pools) {
      const p = pools[k], m = p.mesh;
      m.count = p.n;
      if (p.n) { m.instanceMatrix.addUpdateRange(0, p.n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.addUpdateRange(0, p.n * 3); m.instanceColor.needsUpdate = true; }
    }
  }
  function put(geo, kind, mat4, r, g, b) {
    const p = pool(geo, kind);
    if (p.n >= p.cap) {
      const om = p.mesh.instanceMatrix.array.slice(0, p.n * 16), oc = p.mesh.instanceColor.array.slice(0, p.n * 3);
      grow(p, p.cap * 2);
      p.mesh.instanceMatrix.array.set(om); p.mesh.instanceColor.array.set(oc);
    }
    mat4.toArray(p.mesh.instanceMatrix.array, p.n * 16);
    const c = p.mesh.instanceColor.array, j = p.n * 3;
    c[j] = r; c[j + 1] = g; c[j + 2] = b;
    p.n++;
  }

  // ---- colours ----------------------------------------------------------------------
  const colCache = new Map();
  function col(hex) {
    let c = colCache.get(hex);
    if (!c) { c = new T.Color(hex); colCache.set(hex, c); }
    return c;
  }
  let TEAM = [];
  function teamColors() {
    TEAM = WM.SIDE_COLORS.map((s) => ({ T: col(s.main), D: col(s.dark), L: col(s.light) }));
  }

  // ---- models: lists of parts --------------------------------------------------------
  // a part: [geo, colour, x, y, z, sx, sy, sz, rx, ry, rz, anim, kind]
  // colour: '#hex', or 'T' / 'D' / 'L' for the side's main / dark / light colour
  function P(geo, c, x, y, z, sx, sy, sz, rx, ry, rz, anim, kind) { return [geo, c, x, y, z, sx, sy, sz, rx || 0, ry || 0, rz || 0, anim || null, kind || 'lit']; }
  const PIVOT = {
    legL: [0, 0.82, -0.14], legR: [0, 0.82, 0.14], armL: [0, 1.38, -0.34], armR: [0, 1.38, 0.34], aimL: [0, 1.38, -0.34], aimR: [0, 1.38, 0.34], spearArm: [0, 1.38, 0.34], spear: [0, 1.38, 0.34],
    wingL: [0, 0, -0.3], wingR: [0, 0, 0.3],
    hlegF: [0.5, 0.82, 0], hlegB: [-0.5, 0.82, 0], hlegF2: [0.5, 0.82, 0], hlegB2: [-0.5, 0.82, 0],
    throw: [0.1, 1.0, 0], cape: [-0.24, 1.4, 0], plume: [0, 1.82, 0], bob: [0, 0, 0], spin: [0, 0, 0], body: [0, 0, 0], tail: [-0.75, 1.1, 0],
  };
  function compile(parts) {
    const e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3();
    return parts.map((p) => {
      const m = new T.Matrix4();
      m.compose(v.set(p[2], p[3], p[4]), q.setFromEuler(e.set(p[8], p[9], p[10])), s.set(p[5], p[6], p[7]));
      const c = p[1];
      let anim = p[11], piv = null, sh = null;
      if (anim) {
        sh = anim.endsWith('@') ? p[13] : null;
        if (sh) anim = anim.slice(0, -1);
        const b = PIVOT[anim] || PIVOT.bob;
        piv = sh ? [b[0] * sh[3] + sh[0], b[1] * sh[3] + sh[1], b[2] * sh[3] + sh[2]] : b;
      }
      const kind = p[12] === 'lit' && METALS.has(c) ? 'metal' : p[12];
      return { geo: p[0], c: c.length === 1 ? c : col(c), m, anim, kind, piv, wingY: p[3], hs: sh ? sh[3] : 1 };
    });
  }

  // --- people palettes
  const PAL = {
    kingdom: { skin: '#eac39c', cloth: 'T', armor: '#b9c1cb', dark: '#5b6470', leather: '#7a5230', wood: '#8a5a32', glow: '#ffb347', hair: '#6b4424' },
    orcs: { skin: '#6f9a45', cloth: '#5d3b24', armor: '#5c544a', dark: '#3a322c', leather: '#6b4226', wood: '#5e3d22', glow: '#ff7a2a', hair: '#1e1a16' },
    undead: { skin: '#e6dfc8', cloth: '#3b3552', armor: '#6e6a7c', dark: '#2a2634', leather: '#4a4050', wood: '#3e3442', glow: '#8dff6a', hair: '#e6dfc8' },
  };
  const FAC_OF = {};
  for (const f of WM.FACTION_ORDER) for (const k in WM.FACTIONS[f].units) FAC_OF[WM.FACTIONS[f].units[k]] = f;

  // a person standing at the origin, facing +X; right hand is +Z (towards the camera)
  // a capsule from point a to point b, w thick
  function limb(geo, c, a, b, w, anim) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    const ux = -dx / L, uy = -dy / L, uz = -dz / L; // pointing up the limb
    return P(geo, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, L + w * 0.6, w, Math.atan2(uz, uy), 0, -Math.asin(ux), anim);
  }
  function person(o) {
    const pal = PAL[o.fac], k = o.bulk || 1, thin = o.skeleton ? 0.6 : 1;
    const skin = o.skin || pal.skin, body = o.body || pal.cloth, legs = o.legs || (o.skeleton ? skin : pal.leather);
    const out = [];
    const lean = o.lean || 0;
    if (o.robe) {
      out.push(P('cone', o.robe, 0, 0.52, 0, 0.78 * k, 1.05, 0.78 * k, 0, 0, 0, 'body'));
    } else if (!o.mounted) {
      out.push(P('cap', legs, 0, 0.46, -0.14, 0.2 * thin, 0.86, 0.2 * thin, 0, 0, 0, 'legL'));
      out.push(P('cap', legs, 0, 0.46, 0.14, 0.2 * thin, 0.86, 0.2 * thin, 0, 0, 0, 'legR'));
      out.push(P('sph', o.boots || pal.dark, 0.06, 0.08, -0.14, 0.32, 0.16, 0.22, 0, 0, 0, 'legL'));
      out.push(P('sph', o.boots || pal.dark, 0.06, 0.08, 0.14, 0.32, 0.16, 0.22, 0, 0, 0, 'legR'));
      if (!o.skeleton) out.push(P('sph', legs, 0, 0.84, 0, 0.34 * k, 0.24, 0.46 * k, 0, 0, 0, 'body')); // hips
    } else {
      // astride the mount: the thighs spread over its flanks, the shins hang down its sides
      for (const zs of [-1, 1]) {
        const hip = [0.02, 0.8, 0.17 * zs], knee = [0.22, 0.44, 0.44 * zs], foot = [0.12, 0.04, 0.44 * zs];
        out.push(limb('cap', legs, hip, knee, 0.21 * thin, 'body'), limb('cap', legs, knee, foot, 0.18 * thin, 'body'));
        out.push(P('sph', o.boots || pal.dark, foot[0] + 0.07, foot[1] + 0.02, foot[2], 0.3, 0.15, 0.2, 0, 0, 0, 'body'));
      }
    }
    // torso
    if (o.skeleton) {
      out.push(P('box', skin, 0, 1.08, 0, 0.12, 0.6, 0.12, 0, 0, lean, 'body')); // spine, up to the neck
      out.push(P('sph', skin, 0, 0.82, 0, 0.26, 0.16, 0.42, 0, 0, 0, 'body')); // pelvis
      for (let i = 0; i < 3; i++) out.push(P('box', skin, 0.02, 1.08 + i * 0.1, 0, 0.18, 0.05, 0.44, 0, 0, lean, 'body'));
      if (o.body) out.push(P('box', o.body, 0, 1.12, 0, 0.36, 0.42, 0.5, 0, 0, lean, 'body'));
    } else {
      out.push(P('torso', body, 0, 1.1, 0, 0.46 * k, 0.62, 0.6 * k, 0, 0, lean, 'body'));
      if (o.armor) out.push(P('torso', o.armor, 0.01, 1.2, 0, 0.5 * k, 0.4, 0.64 * k, 0, 0, lean, 'body'));
      // a short tunic skirt over the hips breaks the stiff, boxy outline
      if (!o.robe && !o.mounted) out.push(P('torso', o.armor && !o.pads ? o.armor : body, 0, 0.7, 0, 0.44 * k, 0.28, 0.56 * k, Math.PI, 0, 0, 'body'));
      if (o.tabard) out.push(P('box', 'T', 0.24 * k, 0.98, 0, 0.03, 0.66, 0.26 * k, 0, 0, -0.06, 'body'), P('box', '#e8c45a', 0.255 * k, 1.12, 0, 0.02, 0.12, 0.12, 0, 0, 0, 'body')); // a tabard in the army's colour with a badge
      if (o.belt !== false) out.push(P('cyl', pal.leather, 0, 0.84, 0, 0.36 * k, 0.09, 0.46 * k, 0, 0, 0, 'body'));
      if (o.pads) for (const z of [-0.32, 0.32]) out.push(P('sph', o.pads, 0, 1.38, z * k, 0.3, 0.18, 0.26, 0, 0, 0, 'body'));
      else for (const z of [-0.3, 0.3]) out.push(P('sph', o.sleeve || body, 0, 1.36, z * k, 0.2, 0.18, 0.2, 0, 0, 0, 'body')); // shoulders
    }
    if (o.cape) out.push(P('box', o.cape, -0.24 * k, 1.0, 0, 0.06, 0.8, 0.5 * k, 0, 0, -0.12, 'cape'));
    // head
    const hy = 1.62 + (k - 1) * 0.3, hx = lean ? -Math.sin(lean) * 0.5 : 0;
    out.push(P('cyl', skin, hx * 0.6, hy - 0.22, 0, o.skeleton ? 0.08 : 0.15, 0.16, o.skeleton ? 0.08 : 0.15, 0, 0, 0, 'body')); // neck
    out.push(P('head', skin, hx, hy, 0, 0.37, 0.42, 0.36, 0, 0, 0, 'body'));
    if (!o.skeleton) {
      out.push(P('sph', skin, hx + 0.18, hy - 0.03, 0, 0.09, 0.1, 0.08, 0, 0, 0, 'body')); // nose
      if (!o.eyes) for (const z of [-0.075, 0.075]) out.push(P('sph', '#1a1410', hx + 0.16, hy + 0.05, z, 0.05, 0.06, 0.05, 0, 0, 0, 'body'));
    }
    if (o.skeleton || o.eyes) for (const z of [-0.08, 0.08]) out.push(P('box', o.eyes || '#111', hx + 0.17, hy + 0.02, z, 0.06, 0.06, 0.06, 0, 0, 0, 'body', o.eyes ? 'glow' : 'lit'));
    if (o.tusks) {
      for (const z of [-0.08, 0.08]) out.push(P('cone', '#f0ead8', hx + 0.2, hy - 0.08, z, 0.05, 0.14, 0.05, 0, 0, 0, 'body'));
      out.push(P('sph', skin, hx + 0.1, hy - 0.12, 0, 0.26, 0.18, 0.3, 0, 0, 0, 'body'));                  // heavy jaw
      out.push(P('box', skin, hx + 0.15, hy + 0.1, 0, 0.1, 0.06, 0.3, 0, 0, -0.2, 'body'));               // brow
      for (const z of [-1, 1]) out.push(P('cone', skin, hx - 0.02, hy + 0.04, z * 0.22, 0.1, 0.28, 0.07, z * 1.25, 0, 0.25, 'body')); // pointed ears
    }
    if (o.skeleton) out.push(P('box', skin, hx + 0.1, hy - 0.17, 0, 0.18, 0.07, 0.22, 0, 0, 0.15, 'body')); // the skull's jaw
    const h = o.head;
    if (h === 'helm') { out.push(P('sph', o.helmCol || pal.armor, hx, hy + 0.07, 0, 0.42, 0.34, 0.42, 0, 0, 0, 'body')); out.push(P('box', o.helmCol || pal.armor, hx + 0.16, hy - 0.02, 0, 0.06, 0.2, 0.06, 0, 0, 0, 'body')); }
    if (h === 'plume') { out.push(P('sph', pal.armor, hx, hy + 0.05, 0, 0.44, 0.42, 0.44, 0, 0, 0, 'body')); out.push(P('box', 'T', hx - 0.04, hy + 0.3, 0, 0.32, 0.16, 0.06, 0, 0, 0.3, 'plume')); }
    if (h === 'hood') {
      // a cloth hood: round over the head, open at the face, with a point falling back
      out.push(P('head', o.hoodCol || 'T', hx - 0.1, hy + 0.05, 0, 0.4, 0.5, 0.46, 0, 0, 0, 'body'));
      out.push(P('cone', o.hoodCol || 'T', hx - 0.3, hy + 0.12, 0, 0.18, 0.32, 0.16, 0, 0, 1.25, 'body'));
      out.push(P('torso', o.hoodCol || 'T', hx * 0.6 - 0.02, hy - 0.26, 0, 0.42, 0.12, 0.5, 0, 0, 0, 'body')); // the hood's collar
    }
    if (h === 'hat') { out.push(P('disc', o.hatCol || 'D', hx, hy + 0.16, 0, 0.6, 0.04, 0.6, 0, 0, 0, 'body')); out.push(P('cone', o.hatCol || 'D', hx - 0.04, hy + 0.42, 0, 0.36, 0.56, 0.36, 0, 0, -0.18, 'body')); }
    if (h === 'horns') { out.push(P('sph', o.helmCol || pal.armor, hx, hy + 0.08, 0, 0.42, 0.3, 0.42, 0, 0, 0, 'body')); for (const z of [-1, 1]) out.push(P('cone', '#efe6cf', hx, hy + 0.22, z * 0.24, 0.1, 0.32, 0.1, z * 0.7, 0, 0, 'body')); }
    if (h === 'hair') out.push(P('sph', o.hairCol || pal.hair, hx - 0.05, hy + 0.1, 0, 0.36, 0.26, 0.4, 0, 0, 0, 'body'));
    if (h === 'mohawk') out.push(P('cap', o.hairCol || '#2a1a12', hx - 0.04, hy + 0.19, 0, 0.16, 0.46, 0.09, 0, 0, Math.PI / 2 - 0.15, 'body'));
    if (o.beard) out.push(P('cone', o.beard, hx + 0.13, hy - 0.24, 0, 0.26, 0.32, 0.3, Math.PI, 0, -0.25, 'body'));
    if (h === 'crown') for (let i = 0; i < 5; i++) out.push(P('cone', '#ffd76a', hx + Math.cos(i * 1.26) * 0.15, hy + 0.24, Math.sin(i * 1.26) * 0.15, 0.06, 0.14, 0.06, 0, 0, 0, 'body'));
    // arms
    const aw = 0.15 * thin, ay = 1.1, az = 0.34 * k;
    const spearish = !o.aim && (o.weapon === 'spear' || o.weapon === 'pike');
    const armL = o.aim ? 'aimL' : 'armL', armR = o.aim ? 'aimR' : spearish ? 'spearArm' : 'armR';
    const sleeve = o.sleeve || (o.skeleton && !o.body ? skin : body);
    out.push(P('cap', sleeve, 0, ay, -az, aw, 0.62, aw, 0, 0, 0, armL));
    out.push(P('cap', sleeve, 0, ay, az, aw, 0.62, aw, 0, 0, 0, armR));
    out.push(P('sph', skin, 0, 0.78, -az, 0.16, 0.16, 0.16, 0, 0, 0, armL));
    out.push(P('sph', skin, 0, 0.78, az, 0.16, 0.16, 0.16, 0, 0, 0, armR));
    // weapons
    const w = o.weapon, wz = az + 0.04;
    const steel = '#d6dbe0';
    if (w === 'sword') { out.push(P('box', steel, 0.34, 0.78, wz, 0.66, 0.07, 0.04, 0, 0, 0, armR)); out.push(P('box', '#8a6a2a', 0.04, 0.78, wz, 0.06, 0.06, 0.24, 0, 0, 0, armR)); }
    if (w === 'axe1') { out.push(P('box', pal.wood, 0.28, 0.78, wz, 0.6, 0.06, 0.06, 0, 0, 0, armR)); out.push(P('box', '#9aa2aa', 0.54, 0.70, wz, 0.18, 0.28, 0.04, 0, 0, 0, armR)); }
    if (w === 'axe2') { out.push(P('box', pal.wood, 0.42, 0.78, wz, 0.95, 0.07, 0.07, 0, 0, 0, armR)); out.push(P('box', '#a8b0b8', 0.8, 0.68, wz, 0.24, 0.46, 0.05, 0, 0, 0, armR)); out.push(P('box', '#a8b0b8', 0.8, 0.88, wz, 0.18, 0.14, 0.05, 0, 0, 0, armR)); }
    if (w === 'spear' || w === 'pike') {
      // shaft through the fist, tilted a little forward; the head sits on the shaft's top end
      const L = w === 'pike' ? 2.3 : 1.9, a = 0.15, sa = Math.sin(a), ca = Math.cos(a), hx0 = 0.02, hy0 = 0.8;
      const cy = 0.26 + L / 2, cx = hx0 + (cy - hy0) * sa / ca, tl = L / 2 + 0.14;
      out.push(P('box', pal.wood, cx, cy, wz, 0.05, L, 0.05, 0, 0, -a, 'spear'));
      out.push(P('cone', w === 'pike' ? '#e6dfc8' : steel, cx + tl * sa, cy + tl * ca, wz, 0.11, 0.3, 0.11, 0, 0, -a, 'spear'));
    }
    if (w === 'hammer') { out.push(P('box', pal.wood, 0.25, 0.78, wz, 0.5, 0.05, 0.05, 0, 0, 0, armR)); out.push(P('box', '#7a7470', 0.5, 0.78, wz, 0.14, 0.24, 0.14, 0, 0, 0, armR)); }
    if (w === 'throwaxe') { out.push(P('box', pal.wood, 0.18, 0.78, wz, 0.36, 0.05, 0.05, 0, 0, 0, armR)); out.push(P('box', '#a8b0b8', 0.34, 0.72, wz, 0.12, 0.2, 0.04, 0, 0, 0, armR)); out.push(P('box', pal.wood, -0.02, 0.86, -0.27, 0.05, 0.42, 0.05, 0, 0, 0.4, 'body'), P('box', '#a8b0b8', -0.08, 1.0, -0.28, 0.12, 0.18, 0.04, 0, 0, 0.4, 'body')); } // a spare axe tucked in the belt
    if (w === 'claws') for (const z of [-az, az]) for (let i = 0; i < 3; i++) out.push(P('cone', '#e6dfc8', 0.1, 0.66, z + (i - 1) * 0.055, 0.05, 0.24, 0.05, 0, 0, -2.62, z < 0 ? armL : armR)); // from the fingers, curving down and forward
    if (w === 'bow') {
      // a strung recurve bow held out in the left fist; authored in the aimed pose, then folded back to rest
      const bz = -az, wood = pal.wood, string = '#f2ead8', parts = [];
      const seg = (c, ax, ay2, bx, by, t) => { const dx = bx - ax, dy = by - ay2; parts.push(['box', c, (ax + bx) / 2, (ay2 + by) / 2, bz, t, Math.hypot(dx, dy), t, Math.atan2(-dx, dy)]); };
      const gx = 0.64, gy = 1.25;
      const up = [[gx, gy + 0.1], [gx - 0.03, gy + 0.36], [gx - 0.11, gy + 0.56], [gx - 0.1, gy + 0.64]];
      seg(pal.leather, gx, gy - 0.12, gx, gy + 0.12, 0.09);
      for (const sg of [1, -1]) {
        let px = gx, py = gy + 0.1 * sg;
        for (let i = 1; i < up.length; i++) { const nx = up[i][0], ny = gy + (up[i][1] - gy) * sg; seg(wood, px, py, nx, ny, i === up.length - 1 ? 0.045 : 0.065); px = nx; py = ny; }
      }
      const tx = gx - 0.11, ty = 0.56;
      seg(string, tx, gy + ty, tx, gy - ty, 0.022);
      seg(pal.wood, tx - 0.02, gy, gx + 0.26, gy, 0.03);
      parts.push(['cone', steel, gx + 0.31, gy, bz, 0.07, 0.12, 0.07, -Math.PI / 2]);
      for (const z of [-0.025, 0.025]) parts.push(['box', '#e8e2d2', tx + 0.02, gy, bz + z, 0.1, 0.05, 0.01, 0]);
      const R = 1.35, cr = Math.cos(-R), sr = Math.sin(-R), pv = PIVOT.aimL;
      for (const q of parts) {
        const rx = q[2] - pv[0], ry = q[3] - pv[1];
        out.push(P(q[0], q[1], pv[0] + rx * cr - ry * sr, pv[1] + rx * sr + ry * cr, q[4], q[5], q[6], q[7], 0, 0, q[8] - R, armL));
      }
      out.push(P('cyl', pal.leather, -0.26, 1.2, 0.12, 0.14, 0.55, 0.14, 0, 0, 0.3, 'body'));
      for (let i = 0; i < 3; i++) out.push(P('box', '#e8e2d2', -0.36 + i * 0.03, 1.52, 0.08 + i * 0.04, 0.03, 0.12, 0.06, 0, 0, 0.3, 'body'));
    }
    if (w === 'staff' || w === 'skullstaff') {
      // staff gripped in the right fist: the shaft runs through the hand and the head rides with it
      const sx = 0.05, sz = az + 0.03;
      out.push(P('box', pal.wood, sx, 1.02, sz, 0.07, 1.72, 0.07, 0, 0, 0, armR));
      if (w === 'staff') {
        out.push(P('box', pal.wood, sx, 1.86, sz, 0.2, 0.05, 0.2, 0, 0.6, 0, armR));
        out.push(P('gem', o.glow || pal.glow, sx, 2.0, sz, 0.24, 0.24, 0.24, 0, 0, 0, armR, 'glow'));
      } else {
        out.push(P('sph', '#e6dfc8', sx, 1.98, sz, 0.26, 0.26, 0.26, 0, 0, 0, armR));
        for (const z of [-0.06, 0.06]) out.push(P('gem', pal.glow, sx + 0.11, 2.0, sz + z, 0.07, 0.07, 0.07, 0, 0, 0, armR, 'glow'));
      }
    }
    if (w === 'drum') { out.push(P('cyl', 'T', 0.42, 0.98, 0, 0.5, 0.42, 0.5, 0, 0, Math.PI / 2, 'body')); out.push(P('disc', '#e8dcc0', 0.42, 1.2, 0, 0.46, 0.02, 0.46, 0, 0, 0, 'body')); for (const z of [-az, az]) out.push(P('box', pal.wood, 0.2, 0.78, z, 0.42, 0.04, 0.04, 0, 0, 0.5, z < 0 ? armL : armR)); }
    if (o.shield) out.push(P(o.shield === 'round' ? 'disc' : 'box', o.shieldCol || 'T', 0.14, 1.0, -az - 0.1, o.shield === 'round' ? 0.62 : 0.08, o.shield === 'round' ? 0.06 : 0.62, o.shield === 'round' ? 0.62 : 0.48, o.shield === 'round' ? Math.PI / 2 : 0, 0, 0, armL));
    if (o.shield === 'round') out.push(P('sph', '#b9b2a2', 0.14, 1.0, -az - 0.14, 0.16, 0.16, 0.1, 0, 0, 0, armL)); // the boss
    else if (o.shield) {
      out.push(P('pyr', o.shieldCol || 'T', 0.14, 0.6, -az - 0.1, 0.34, 0.26, 0.06, Math.PI, 0, 0, armL));  // the kite's point
      out.push(P('box', '#e8c45a', 0.14, 0.92, -az - 0.15, 0.06, 0.7, 0.02, 0, 0, 0, armL), P('box', '#e8c45a', 0.14, 1.06, -az - 0.15, 0.4, 0.06, 0.02, 0, 0, 0, armL));
    }
    return out;
  }
  function shift(parts, dx, dy, dz, sc) {
    sc = sc || 1;
    return parts.map((p) => { const q = p.slice(); q[2] = p[2] * sc + dx; q[3] = p[3] * sc + dy; q[4] = p[4] * sc + dz; q[5] *= sc; q[6] *= sc; q[7] *= sc; if (q[11] && q[11] !== 'bob' && q[11] !== 'body') { q[11] = q[11] + '@'; q[13] = [dx, dy, dz, sc]; } return q; });
  }
  // a wolf: long and low-slung, deep chest, the head thrust forward on a short neck,
  // a long snout, pointed ears and a bushy tail
  // BK shortens the back half (haunch, hind legs, tail) towards the chest; the front stays put
  R3.wolfBack = 0.72;
  function wolf(c, mane, eyes) {
    const BK = R3.wolfBack, bx = (x) => (x < 0 ? x * BK : x);
    const back = 0.6 + 0.7 * BK; // the body runs from the shoulders (0.6) back to -0.7 * BK
    const out = [
      P('cap', c, (0.6 - 0.7 * BK) / 2, 1.0, 0, 0.5, back, 0.48, 0, 0, Math.PI / 2 + 0.06, 'body'), // body
      P('sph', c, 0.42, 1.06, 0, 0.66, 0.66, 0.6, 0, 0, 0, 'body'),                         // chest
      P('sph', mane, 0.6, 1.18, 0, 0.5, 0.62, 0.66, 0, 0, -0.3, 'body'),                    // ruff
      P('sph', c, bx(-0.5), 1.02, 0, 0.5, 0.48, 0.48, 0, 0, 0, 'body'),                     // haunch
      P('head', c, 0.9, 1.32, 0, 0.48, 0.44, 0.42, 0, 0, 0, 'body'),                        // skull
      P('cap', c, 1.22, 1.22, 0, 0.22, 0.5, 0.2, 0, 0, -Math.PI / 2 - 0.12, 'body'),        // snout
      P('sph', '#1a1414', 1.47, 1.2, 0, 0.09, 0.08, 0.1, 0, 0, 0, 'body'),                  // nose
      P('box', '#efe6d2', 1.24, 1.12, 0, 0.32, 0.03, 0.14, 0, 0, -0.1, 'body'),             // teeth
    ];
    // the tail and hind legs move with the haunch, and so do the points they swing from
    const tdx = -0.75 * BK + 0.75, ldx = -0.5 * BK + 0.5;
    const moved = (p, dx) => { p[11] += '@'; p[13] = [dx, 0, 0, 1]; return p; };
    out.push(moved(P('cap', mane, -0.98 + tdx, 0.92, 0, 0.26, 0.74, 0.24, 0, 0, 2.2, 'tail'), tdx));  // bushy tail
    out.push(moved(P('sph', '#d8d4cc', -1.22 + tdx, 0.7, 0, 0.16, 0.18, 0.16, 0, 0, 0, 'tail'), tdx)); // its pale tip
    for (const z of [-0.12, 0.12]) out.push(P('cone', c, 0.84, 1.6, z, 0.15, 0.3, 0.1, z * 1.6, 0, -0.15, 'body'));
    const leg = (x, z, a, dx) => {
      const l = [P('cap', c, x, 0.46, z, 0.15, 0.84, 0.15, 0, 0, 0, a), P('sph', mane, x + 0.05, 0.06, z, 0.18, 0.1, 0.14, 0, 0, 0, a)];
      for (const p of l) out.push(dx ? moved(p, dx) : p);
    };
    leg(0.5, -0.16, 'hlegF', 0); leg(0.5, 0.16, 'hlegF2', 0); leg(-0.5 + ldx, -0.16, 'hlegB', ldx); leg(-0.5 + ldx, 0.16, 'hlegB2', ldx);
    if (eyes) for (const z of [-0.1, 0.1]) out.push(P('box', eyes, 1.08, 1.38, z, 0.06, 0.05, 0.05, 0, 0, 0, 'body', 'glow'));
    else for (const z of [-0.1, 0.1]) out.push(P('sph', '#f2c440', 1.08, 1.38, z, 0.06, 0.05, 0.05, 0, 0, 0, 'body'));
    return out;
  }
  function horse(c, mane, eyes, opts) {
    opts = opts || {};
    if (opts.wolf && !opts.ribs && !opts.cloth) return wolf(c, mane, eyes);
    const L = opts.wolf ? 0.8 : 1;
    // rounded: a barrel body, a muscled neck, a long head with a muzzle, hooves
    const out = [
      P('cap', c, 0, 1.1, 0, 0.6, 1.5 * L, 0.58, 0, 0, Math.PI / 2, 'body'),
      P('sph', c, 0.5 * L, 1.14, 0, 0.62, 0.64, 0.6, 0, 0, 0, 'body'),
      P('sph', c, -0.5 * L, 1.12, 0, 0.6, 0.62, 0.58, 0, 0, 0, 'body'),
      P('cap', c, 0.74 * L, 1.46, 0, 0.34, 0.78, 0.3, 0, 0, -0.55, 'body'),
      P('head', c, 1.0 * L, 1.72, 0, 0.36, 0.34, 0.3, 0, 0, 0, 'body'),
      P('cap', c, 1.16 * L, 1.6, 0, 0.26, 0.46, 0.24, 0, 0, -1.2, 'body'),
      P('cone', c, 0.92 * L, 1.94, -0.08, 0.08, 0.18, 0.06, 0, 0, 0.2, 'body'),
      P('cone', c, 0.92 * L, 1.94, 0.08, 0.08, 0.18, 0.06, 0, 0, 0.2, 'body'),
      P('cap', mane, 0.6 * L, 1.56, 0, 0.14, 0.8, 0.1, 0, 0, -0.55, 'body'),        // mane along the back of the neck
      P('sph', mane, 0.94 * L, 1.88, 0, 0.16, 0.1, 0.12, 0, 0, 0, 'body'),            // forelock
    ];
    // the tail: a short dock out of the rump, then long hair falling and flaring towards the hocks;
    // it swings from the root
    const R = [-0.66 * L, 1.28, 0], M = [-0.94 * L, 1.0, 0], E = [-1.0 * L, 0.5, 0]; // R sits inside the haunch
    const tpiv = [R[0] + 0.75, R[1] - 1.1];
    const tl = (p) => { p[11] += '@'; p[13] = [tpiv[0], tpiv[1], 0, 1]; return p; };
    out.push(tl(limb('cap', mane, R, M, 0.16, 'tail')), tl(limb('cap', mane, M, E, 0.21, 'tail')));
    out.push(tl(P('sph', mane, M[0], M[1], 0, 0.19, 0.19, 0.17, 0, 0, 0, 'tail')));
    for (const [x, z, a] of [[0.55, -0.18, 'hlegF'], [0.55, 0.18, 'hlegF2'], [-0.55, -0.18, 'hlegB'], [-0.55, 0.18, 'hlegB2']])
      out.push(P('cap', c, x * L, 0.46, z, 0.16, 0.86, 0.16, 0, 0, 0, a), P('cyl', mane, x * L, 0.07, z, 0.18, 0.12, 0.18, 0, 0, 0, a));
    if (eyes) for (const z of [-0.1, 0.1]) out.push(P('box', eyes, 1.2 * L, 1.7, z, 0.06, 0.06, 0.06, 0, 0, 0, 'body', 'glow'));
    else for (const z of [-0.13, 0.13]) out.push(P('sph', '#140c08', 1.06 * L, 1.76, z, 0.07, 0.08, 0.05, 0, 0, 0, 'body'));
    // a white blaze down the face
    if (!eyes && !opts.ribs) out.push(P('box', '#f0e8dc', 1.2 * L, 1.66, 0, 0.26, 0.05, 0.08, 0, 0, -1.0, 'body'));
    if (opts.cloth) out.push(P('box', opts.cloth, 0, 1.0, 0, 1.0, 0.5, 0.6, 0, 0, 0, 'body'));
    if (opts.ribs) for (let i = 0; i < 4; i++) out.push(P('box', '#e6dfc8', -0.3 + i * 0.2, 1.08, 0, 0.06, 0.6, 0.6, 0, 0, 0, 'body'));
    return out;
  }
  // broad feathered wings: an inner wing, long flight feathers overlapping like a closed fan, and a row
  // of short coverts over their roots. Every part sits at the shoulder's height (y 1.2), because a wing
  // flaps around each part's own height. k stretches the feathers (a vulture's are longer and ragged).
  function featherWings(out, inner, f1, f2, k) {
    for (const [zs, a] of [[-1, 'wingL'], [1, 'wingR']]) {
      out.push(P('cap', inner, 0.04, 1.2, zs * 0.62, 0.56, 0.72, 0.08, Math.PI / 2, 0, 0, a));
      for (let i = 0; i < 7; i++) {
        const rz = 0.08 + i * 0.12, len = (0.98 - i * 0.05) * k * (k > 1 && i % 2 ? 0.9 : 1), root = [0.24 - i * 0.085, 1.2, zs * 0.86];
        const dx = -Math.sin(rz), dz = Math.cos(rz) * zs;
        out.push(P('cap', i % 2 ? f2 : f1, root[0] + dx * len / 2, 1.2, root[2] + dz * len / 2, 0.3, len, 0.05, Math.PI / 2, 0, zs * rz, a));
      }
      for (let i = 0; i < 4; i++) {
        const rz = 0.1 + i * 0.18, len = 0.42, root = [0.2 - i * 0.12, 1.2, zs * 0.78];
        const dx = -Math.sin(rz), dz = Math.cos(rz) * zs;
        out.push(P('cap', inner, root[0] + dx * len / 2, 1.2, root[2] + dz * len / 2, 0.3, len, 0.07, Math.PI / 2, 0, zs * rz, a));
      }
    }
  }
  function flyer(kind, pal) {
    // body, head and big wings; drawn lifted off the ground
    const out = [];
    if (kind === 'gryphon') {
      // an eagle in front (white head, hooked beak, feathered chest, yellow talons), a lion behind
      // (tawny body, haunches, paws, tufted tail), and broad feathered wings
      const Tw = '#c89a58', Td = '#a87a40', W = '#f2ece0', Y = '#f2b630', F1 = '#efe4c8', F2 = '#cdb88c';
      out.push(P('cap', Tw, -0.12, 1.0, 0, 0.6, 1.3, 0.56, 0, 0, Math.PI / 2, 'body'));            // lion body
      out.push(P('sph', Tw, -0.55, 0.98, 0, 0.6, 0.58, 0.56, 0, 0, 0, 'body'));                    // haunch
      out.push(P('sph', W, 0.4, 1.08, 0, 0.64, 0.66, 0.58, 0, 0, 0, 'body'));                      // feathered chest
      out.push(limb('cap', W, [0.48, 1.14, 0], [0.8, 1.44, 0], 0.36, 'body'));                     // neck
      out.push(P('head', W, 0.88, 1.52, 0, 0.42, 0.4, 0.36, 0, 0, 0, 'body'));                     // head
      for (const z of [-0.1, 0.1]) out.push(P('cone', W, 0.7, 1.66, z, 0.08, 0.26, 0.06, 0, 0, 1.75, 'body')); // feather tufts
      out.push(P('cone', Y, 1.14, 1.47, 0, 0.17, 0.34, 0.15, 0, 0, -Math.PI / 2 - 0.3, 'body'));   // hooked beak
      for (const z of [-0.13, 0.13]) {
        out.push(P('sph', '#14121a', 1.0, 1.58, z, 0.08, 0.08, 0.05, 0, 0, 0, 'body'));            // eye
        out.push(P('box', '#e8d8b0', 1.0, 1.64, z * 1.02, 0.16, 0.04, 0.05, 0, 0, -0.25, 'body')); // brow
      }
      // legs tucked for flight: eagle talons in front, lion paws behind
      for (const z of [-0.14, 0.14]) {
        out.push(limb('cap', Y, [0.42, 0.86, z], [0.6, 0.56, z], 0.11, 'body'));
        for (const dz of [-0.05, 0, 0.05]) out.push(P('cone', '#2a2420', 0.68, 0.52, z + dz, 0.04, 0.14, 0.04, 0, 0, -2.2, 'body'));
        out.push(limb('cap', Tw, [-0.55, 0.86, z * 1.1], [-0.82, 0.56, z * 1.1], 0.17, 'body'));
        out.push(P('sph', Td, -0.86, 0.52, z * 1.1, 0.2, 0.15, 0.17, 0, 0, 0, 'body'));
        for (const dz of [-0.05, 0, 0.05]) out.push(P('cone', '#2a2420', -0.78, 0.47, z * 1.1 + dz, 0.035, 0.11, 0.035, 0, 0, -2.2, 'body')); // its claws
      }
      featherWings(out, F1, F2, F1, 1);
      // the lion's tail, from inside the haunch down to a dark tuft; it swings from its root
      const R = [-0.72, 1.02, 0], M = [-1.12, 0.86, 0], E = [-1.3, 0.58, 0];
      const tl = (p) => { p[11] += '@'; p[13] = [R[0] + 0.75, R[1] - 1.1, 0, 1]; return p; };
      out.push(tl(limb('cap', Tw, R, M, 0.12, 'tail')), tl(limb('cap', Tw, M, E, 0.1, 'tail')));
      out.push(tl(P('sph', Tw, M[0], M[1], 0, 0.12, 0.12, 0.12, 0, 0, 0, 'tail')), tl(P('sph', '#6b4a2a', E[0] - 0.03, E[1] - 0.06, 0, 0.2, 0.26, 0.2, 0, 0, 0.3, 'tail')));
    } else {
      // a vulture: dark brown feathered body, white ruff, long bald pink neck and head, hooked beak,
      // grey talons, a short fanned tail, and long dark ragged wings
      const B = '#3a2c2a', Bd = '#2a201e', Ru = '#e6dfc8', Sk = '#c98a7a', Bk = '#d8c890';
      out.push(P('cap', B, -0.1, 1.0, 0, 0.62, 1.3, 0.56, 0, 0, Math.PI / 2, 'body'));             // body
      out.push(P('sph', Bd, 0.32, 1.02, 0, 0.6, 0.6, 0.56, 0, 0, 0, 'body'));                      // breast
      out.push(P('sph', Ru, 0.5, 1.2, 0, 0.5, 0.42, 0.56, 0, 0, -0.4, 'body'));                    // white ruff
      out.push(limb('cap', Sk, [0.56, 1.24, 0], [0.84, 1.5, 0], 0.17, 'body'));                    // bald neck
      out.push(P('sph', Sk, 0.92, 1.52, 0, 0.3, 0.27, 0.26, 0, 0, 0, 'body'));                     // bald head
      out.push(P('cone', Bk, 1.13, 1.47, 0, 0.13, 0.28, 0.12, 0, 0, -Math.PI / 2 - 0.35, 'body')); // hooked beak
      for (const z of [-0.11, 0.11]) out.push(P('sph', '#14121a', 0.98, 1.57, z, 0.06, 0.06, 0.04, 0, 0, 0, 'body'));
      for (let i = -2; i <= 2; i++) out.push(P('cap', Bd, -0.82, 1.02, i * 0.1, 0.16, 0.6, 0.05, Math.PI / 2, 0, Math.PI / 2 + i * 0.25, 'body')); // tail fan
      for (const z of [-0.14, 0.14]) {
        out.push(limb('cap', '#8a8478', [0.18, 0.82, z], [0.3, 0.54, z], 0.1, 'body'));
        for (const dz of [-0.05, 0, 0.05]) out.push(P('cone', '#2a2420', 0.36, 0.5, z + dz, 0.04, 0.13, 0.04, 0, 0, -2.2, 'body'));
      }
      featherWings(out, '#4a3a34', '#2e2420', '#241c1a', 1.12);
    }
    return out;
  }
  function siege(fac) {
    const pal = PAL[fac], out = [];
    const wood = fac === 'undead' ? '#3e3442' : fac === 'orcs' ? '#5e3d22' : '#8a5a32';
    out.push(P('box', wood, 0, 0.62, 0, 1.6, 0.2, 0.9));
    for (const x of [-0.55, 0.55]) for (const z of [-0.5, 0.5]) out.push(P('disc', '#4a3220', x, 0.36, z, 0.62, 0.1, 0.62, Math.PI / 2, 0, 0, 'spin'));
    if (fac === 'undead') {
      for (let i = 0; i < 4; i++) out.push(P('box', '#e6dfc8', -0.6 + i * 0.4, 1.05, 0, 0.06, 0.7, 0.9));
      out.push(P('sph', '#6f7f5e', 0, 1.0, 0, 0.7, 0.5, 0.6));
      out.push(P('gem', pal.glow, 0, 1.3, 0, 0.3, 0.3, 0.3, 0, 0, 0, 'bob', 'glow'));
    }
    out.push(P('box', wood, 0.1, 0.95, -0.32, 0.12, 0.6, 0.12), P('box', wood, 0.1, 0.95, 0.32, 0.12, 0.6, 0.12));
    out.push(P('box', wood, -0.25, 1.05, 0, 1.3, 0.1, 0.1, 0, 0, 0.35, 'throw'));
    out.push(P('box', wood, -0.85, 1.28, 0, 0.3, 0.12, 0.3, 0, 0, 0.35, 'throw'));
    out.push(P('sph', fac === 'undead' ? '#6f7f5e' : '#7a766e', -0.85, 1.42, 0, 0.3, 0.3, 0.3, 0, 0, 0, 'throw'));
    out.push(P('box', 'T', -0.6, 0.85, 0, 0.3, 0.3, 0.92));
    return out;
  }

  const UNIT_SPEC = {
    footman: { fac: 'kingdom', armor: '#b9c1cb', tabard: true, head: 'helm', weapon: 'sword', shield: 'kite' },
    archer: { fac: 'kingdom', body: '#5f7a3a', head: 'hood', hoodCol: 'T', weapon: 'bow', aim: true },
    spearman: { fac: 'kingdom', armor: '#a8b0ba', tabard: true, head: 'helm', weapon: 'spear', shield: 'kite' },
    berserker: { fac: 'kingdom', body: '#eac39c', legs: 'T', head: 'hair', hairCol: '#c8642a', beard: '#c8642a', weapon: 'axe2', bulk: 1.2, belt: true, pads: '#7a5230' },
    knight: { fac: 'kingdom', mount: ['#8a5a34', '#2e1c12', null, 'T'], armor: '#c9d0d8', tabard: true, head: 'plume', weapon: 'sword', shield: 'kite' },
    mage: { fac: 'kingdom', robe: 'T', body: 'T', head: 'hat', weapon: 'staff', hair: true, beard: '#e8e4dc' },
    cleric: { fac: 'kingdom', beard: '#8a6a4a', robe: '#efe9da', body: '#efe9da', sleeve: '#efe9da', head: 'hood', hoodCol: '#efe9da', weapon: 'staff', glow: '#fff3a0', cape: 'T' },
    gryphon: { fac: 'kingdom', fly: 'gryphon', armor: '#c9d0d8', head: 'helm', weapon: 'spear' },
    catapult: { fac: 'kingdom', siege: true },
    grunt: { fac: 'orcs', body: '#6f9a45', legs: '#5d3b24', pads: '#4a4038', head: 'mohawk', weapon: 'axe1', shield: 'round', shieldCol: '#6b4a2a', bulk: 1.18, tusks: true },
    axethrower: { fac: 'orcs', body: '#7a5a3a', head: 'mohawk', weapon: 'throwaxe', tusks: true },
    trapper: { fac: 'orcs', body: '#8a6a44', cape: '#6a5a48', head: 'hood', hoodCol: '#6a5a48', weapon: 'pike', tusks: true },
    bloodrager: { fac: 'orcs', skin: '#7f8a3a', body: '#7f8a3a', legs: '#4a2a1a', head: 'horns', weapon: 'axe2', bulk: 1.32, tusks: true, pads: '#5a1e16' },
    wolfrider: { fac: 'orcs', mount: ['#6c6a72', '#3e3c44', null, null, true], body: '#5d3b24', head: 'mohawk', weapon: 'axe1', tusks: true },
    shaman: { fac: 'orcs', robe: '#6e4e30', body: '#6e4e30', head: 'horns', helmCol: '#e6dfc8', weapon: 'staff', tusks: true },
    drummer: { fac: 'orcs', body: '#6f9a45', legs: '#5d3b24', head: 'mohawk', weapon: 'drum', bulk: 1.2, tusks: true },
    vulture: { fac: 'orcs', fly: 'vulture', body: '#5d3b24', head: 'mohawk', weapon: 'axe1', tusks: true },
    boulder: { fac: 'orcs', siege: true },
    skeleton: { fac: 'undead', skeleton: true, weapon: 'sword', shield: 'round', shieldCol: '#4a4050' },
    bonearcher: { fac: 'undead', skeleton: true, weapon: 'bow', aim: true, head: 'hood', hoodCol: '#3b3552' },
    bonepike: { fac: 'undead', skeleton: true, body: '#5a5668', head: 'helm', helmCol: '#5a5668', weapon: 'pike' },
    ghoul: { fac: 'undead', skin: '#8f9c80', body: '#8f9c80', legs: '#4a4050', weapon: 'claws', lean: -0.5, eyes: '#ff5a3a' },
    deathrider: { fac: 'undead', mount: ['#2a2830', '#141218', '#8dff6a'], armor: '#3e3a48', body: '#2a2634', head: 'horns', helmCol: '#3e3a48', weapon: 'sword', eyes: '#8dff6a' },
    hexer: { fac: 'undead', robe: '#4c3a6e', body: '#4c3a6e', head: 'hood', hoodCol: '#4c3a6e', weapon: 'staff', eyes: '#8dff6a' },
    necro: { fac: 'undead', skeleton: true, robe: '#24202e', body: '#24202e', head: 'hood', hoodCol: '#24202e', weapon: 'skullstaff', eyes: '#8dff6a' },
    wraith: { fac: 'undead', ghost: true },
    bonecart: { fac: 'undead', siege: true },
  };
  const modelCache = new Map();
  R3._model = (type) => unitModel(type, 1); R3._GEO = GEO; R3._clearModels = () => modelCache.clear(); // for tests
  function unitModel(type, level) {
    const key = type + level;
    let m = modelCache.get(key);
    if (m) return m;
    const sp = Object.assign({}, UNIT_SPEC[type] || UNIT_SPEC.footman);
    if (!sp.fac) sp.fac = FAC_OF[type] || 'kingdom';
    let parts;
    if (sp.siege) parts = siege(sp.fac);
    else if (sp.ghost) {
      // a hooded wraith: a robe that thins into tattered wisps, an empty hood with glowing eyes, and
      // ragged sleeves reaching out with bony fingers
      const Ro = '#55627e', Rd = '#3c4660', Vo = '#12141e', Bo = '#cfe8ff';
      parts = [
        P('cap', Ro, 0, 1.36, 0, 0.62, 0.8, 0.56, 0, 0, 0, 'body'),                                // chest of the robe
        P('cone', Ro, 0, 0.86, 0, 0.78, 1.1, 0.74, Math.PI, 0, 0, 'body'),                         // skirt, narrowing downward
        P('sph', Rd, 0, 1.86, 0, 0.5, 0.52, 0.48, 0, 0, 0, 'body'),                                // hood
        P('cone', Rd, -0.2, 2.08, 0, 0.2, 0.36, 0.2, 0, 0, 0.9, 'body'),                           // its point, falling back
        P('sph', Vo, 0.16, 1.82, 0, 0.3, 0.36, 0.34, 0, 0, 0, 'body'),                             // the dark inside
        P('sph', '#b6ffe0', 0.33, 1.86, -0.08, 0.05, 0.035, 0.05, 0, 0, 0, 'body', 'glow'),
        P('sph', '#b6ffe0', 0.33, 1.86, 0.08, 0.05, 0.035, 0.05, 0, 0, 0, 'body', 'glow'),
        P('cap', Rd, 0, 1.6, 0, 0.7, 0.16, 0.62, 0, 0, 0, 'body'),                                 // shoulders of the cloak
      ];
      for (let i = 0; i < 7; i++) {                                                                 // tattered strips, fading into wisps
        const a = i / 7 * Math.PI * 2, r = 0.18, len = 0.62 + (i % 3) * 0.14;
        parts.push(P('cone', i % 2 ? Rd : Ro, Math.cos(a) * r, 0.98 - len / 2, Math.sin(a) * r, 0.14, len, 0.08, Math.PI + Math.sin(a) * 0.25, a, -Math.cos(a) * 0.25, 'body'));
      }
      for (const [zs, a] of [[-1, 'armL'], [1, 'armR']]) {                                          // sleeves, then bony fingers
        const sh = [0.02, 1.5, zs * 0.34], el = [0.3, 1.34, zs * 0.42], wr = [0.52, 1.24, zs * 0.42];
        parts.push(limb('cap', Ro, sh, el, 0.24, a), limb('cone', Ro, el, wr, 0.26, a));
        for (const dz of [-0.06, 0, 0.06]) parts.push(limb('cone', Bo, [wr[0] - 0.02, wr[1], wr[2] + dz], [wr[0] + 0.2, wr[1] - 0.08, wr[2] + dz * 1.4], 0.04, a));
      }
    } else if (sp.mount) {
      const [c, mane, eyes, cloth, wolf, ribs] = sp.mount;
      parts = horse(c, mane, eyes, { cloth, wolf, ribs }).concat(shift(person(Object.assign({}, sp, { mounted: true })), -0.05, 0.65, 0, 0.95));
    } else if (sp.fly) {
      parts = flyer(sp.fly).concat(shift(person(Object.assign({}, sp, { mounted: true })), -0.05, 0.62, 0, 0.85));
    } else parts = person(sp);
    if (level >= 2 && !sp.siege) parts.push(P('gem', '#ffd76a', -0.1, 2.12 + (sp.mount ? 0.62 : 0) + (sp.fly ? 0.5 : 0), 0, 0.12, 0.12, 0.12, 0, 0, 0, 'bob', 'glow'));
    m = { parts: compile(parts), fly: !!(sp.fly || sp.ghost), ride: !!(sp.mount || sp.fly), top: sp.siege ? 1.8 : sp.mount ? 2.7 : sp.fly ? 2.6 : 2.2 };
    modelCache.set(key, m);
    return m;
  }
  const BUILDER = {};
  function builderModel(fac) {
    if (BUILDER[fac]) return BUILDER[fac];
    const sp = fac === 'orcs' ? { fac, body: '#7a5a3a', head: 'mohawk', tusks: true, weapon: 'hammer' }
      : fac === 'undead' ? { fac, robe: '#3b3552', body: '#3b3552', head: 'hood', hoodCol: '#3b3552', weapon: 'hammer', eyes: '#8dff6a' }
        : { fac, body: '#a0773f', head: 'hat', hatCol: '#d9b860', weapon: 'hammer' };
    return (BUILDER[fac] = { parts: compile(person(sp)), top: 2.2 });
  }

  // --- buildings (footprint about 2 m; the keep about 4.4 m) ---------------------------
  const STYLE = {
    kingdom: { wall: '#e9e0c8', base: '#9b958a', roof: '#4d5f8f', roof2: '#a8452e', wood: '#7a5230', trim: '#5a4030', shape: 'gable', metal: '#b9c1cb', bone: '#efe9da' },
    orcs: { wall: '#7b5535', base: '#5a4a3c', roof: '#a8865a', roof2: '#8a5a3a', wood: '#5a3a20', trim: '#3a281a', shape: 'cone', metal: '#5c544a', bone: '#e2d8be' },
    undead: { wall: '#6c6784', base: '#4a4560', roof: '#3e3858', roof2: '#5a4c78', wood: '#3a3040', trim: '#24202e', shape: 'spire', metal: '#6e6a7c', bone: '#e6dfc8' },
  };
  const GLOW = { kingdom: '#ffcf5a', orcs: '#ff7a2a', undead: '#8dff6a' };
  function roof(st, x, y, z, w, d, h, c) {
    c = c || st.roof;
    if (st.shape === 'gable') return [P('prism', c, x, y + h / 2, z, w * 1.08, h, d * 1.12), P('box', st.trim, x, y + 0.04, z, w * 1.1, 0.08, d * 1.14)];
    if (st.shape === 'cone') return [P('cone', c, x, y + h * 0.55, z, Math.max(w, d) * 1.25, h * 1.1, Math.max(w, d) * 1.25), P('cone', st.wood, x, y + h * 1.18, z, 0.08, 0.5, 0.08)];
    return [P('pyr', c, x, y + h * 0.8, z, w * 0.98, h * 1.6, d * 0.98), P('box', st.trim, x, y + 0.05, z, w * 1.04, 0.1, d * 1.04)];
  }
  function banner(x, y, z, h) { return [P('box', '#5a4030', x, y + h / 2, z, 0.06, h, 0.06), P('box', 'T', x + 0.24, y + h - 0.22, z, 0.44, 0.34, 0.03, 0, 0, 0, 'bob')]; }
  function windows(st, fac, x, y, z, n, w) {
    const out = [], c = fac === 'undead' ? GLOW.undead : '#2a1d14', k = fac === 'undead' ? 'glow' : 'lit';
    for (let i = 0; i < n; i++) out.push(P('box', c, x + (i - (n - 1) / 2) * w, y, z, 0.18, 0.24, 0.04, 0, 0, 0, null, k));
    return out;
  }
  function hall(st, fac, w, h, d, x, z) {
    x = x || 0; z = z || 0;
    const out = [P('box', st.wall, x, 0.2 + h / 2, z, w, h, d)];
    if (fac === 'kingdom') for (const xx of [-w / 2, w / 2]) out.push(P('box', st.wood, x + xx, 0.2 + h / 2, z + d / 2 + 0.01, 0.08, h, 0.04));
    if (fac === 'orcs') for (let i = 0; i < 5; i++) out.push(P('box', '#6a4628', x - w / 2 + (i + 0.5) * w / 5, 0.2 + h / 2, z + d / 2 + 0.01, 0.04, h, 0.03));
    if (fac === 'undead') out.push(P('box', st.trim, x, 0.24, z, w + 0.1, 0.1, d + 0.1));
    return out.concat(roof(st, x, 0.2 + h, z, w, d, Math.min(1.1, 0.4 + w * 0.32)));
  }
  function door(st, x, z, w, h) { return [P('box', '#2a1d14', x, 0.2 + h / 2, z, w, h, 0.05)]; }
  function spikes(n, r, h, c) { const out = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; out.push(P('cone', c, Math.cos(a) * r, h, Math.sin(a) * r, 0.1, 0.5, 0.1, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)); } return out; }

  function buildingParts(type, fac) {
    const st = STYLE[fac] || STYLE.kingdom, g = GLOW[fac], O = fac === 'orcs', D = fac === 'undead';
    let out = type === 'keep' ? [] : [P('box', st.base, 0, 0.1, 0, 2.15, 0.2, 2.15)];
    const front = 0.62;
    // a round faction tower: white crenellated stone (kingdom), dark stone with a leaning spire (undead)
    // or a stake tower with a hide roof (orcs). top: 'crown' (battlements), 'roof', 'mage' (tall roof), 'nest'
    function ftower(x, z, r, h, top) {
      const o = [];
      if (O) {
        const q = r * 0.78;
        for (const dx of [-q, q]) for (const dz of [-q, q]) o.push(P('box', st.wood, x + dx, 0.2 + h / 2, z + dz, 0.12, h, 0.12));
        o.push(P('box', st.wall, x, 0.2 + h * 0.45, z, r * 1.5, h * 0.9, r * 1.5), P('box', st.wood, x, 0.25 + h, z, r * 2.1, 0.1, r * 2.1));
        for (const sd of [-1, 1]) o.push(P('box', '#6a4628', x, 0.45 + h, z + sd * r, r * 2.0, 0.34, 0.06), P('box', '#6a4628', x + sd * r, 0.45 + h, z, 0.06, 0.34, r * 2.0));
        if (top !== 'nest' && top !== 'crown') o.push(P('cone', st.roof, x, 0.7 + h + r * (top === 'mage' ? 1.1 : 0.7), z, r * 2.6, r * (top === 'mage' ? 2.2 : 1.4), r * 2.6), P('cone', st.bone, x, 0.8 + h + r * (top === 'mage' ? 2.3 : 1.5), z, 0.08, 0.4, 0.08));
        else o.push(P('sph', st.bone, x + r, 0.85 + h, z + r, 0.2, 0.2, 0.2));
        o.push(P('box', '#2a1d14', x, 0.2 + h * 0.5, z + r * 0.76, 0.16, 0.24, 0.03), P('box', GLOW.orcs, x, 0.2 + h * 0.5, z + r * 0.77, 0.1, 0.16, 0.02, 0, 0, 0, null, 'glow'));
        return o;
      }
      const stn = D ? '#5e587a' : '#ece6dc', stD = D ? '#433d5a' : '#c9c0b4', tp = 0.2 + h;
      o.push(P('cyl', stD, x, 0.38, z, r * 2.25, 0.36, r * 2.25), P('cyl', stn, x, 0.2 + h / 2, z, r * 2, h, r * 2));
      o.push(P('cyl', 'T', x, 0.2 + h * 0.64, z, r * 2.06, 0.16, r * 2.06), P('cyl', stD, x, tp + 0.11, z, r * 2.3, 0.22, r * 2.3));
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + Math.PI / 2 + 0.6; o.push(P('box', D ? g : '#2a1d14', x + Math.cos(a) * r, 0.2 + h * 0.4, z + Math.sin(a) * r, 0.09, 0.24, 0.04, 0, Math.PI / 2 - a, 0, null, D ? 'glow' : 'lit')); }
      o.push(P('box', D ? g : '#ffcf5a', x, 0.2 + h * 0.82, z + r * 1.0, 0.12, 0.2, 0.04, 0, 0, 0, null, 'glow'));
      if (top === 'crown' || top === 'nest' || (D && top === 'roof' && false)) {
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * TAU + Math.PI / 8;
          if (D) o.push(P('cone', st.bone, x + Math.cos(a) * r * 1.05, tp + 0.38, z + Math.sin(a) * r * 1.05, 0.12, 0.34, 0.12));
          else o.push(P('box', stn, x + Math.cos(a) * r * 1.06, tp + 0.36, z + Math.sin(a) * r * 1.06, r * 0.55, 0.3, 0.16, 0, Math.PI / 2 - a, 0));
        }
        if (D && top === 'crown') o.push(P('sph', st.bone, x, tp + 0.45, z, 0.46, 0.46, 0.46), P('box', g, x - 0.1, tp + 0.47, z + 0.22, 0.07, 0.08, 0.03, 0, 0, 0, null, 'glow'), P('box', g, x + 0.1, tp + 0.47, z + 0.22, 0.07, 0.08, 0.03, 0, 0, 0, null, 'glow'));
      } else {
        const tall = top === 'mage' ? 2.6 : 1.9;
        if (D) { o.push(P('pyr', st.roof2, x + 0.06, tp + 0.22 + r * tall * 0.5, z, r * 1.6, r * tall * 1.15, r * 1.6, 0, 0, -0.08)); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; o.push(P('cone', st.bone, x + Math.cos(a) * r * 1.08, tp + 0.36, z + Math.sin(a) * r * 1.08, 0.1, 0.3, 0.1)); } }
        else o.push(P('cone', top === 'mage' ? 'T' : st.roof, x, tp + 0.22 + r * tall * 0.5, z, r * 2.45, r * tall, r * 2.45), P('sph', '#ffd76a', x, tp + 0.24 + r * tall, z, 0.1, 0.1, 0.1));
      }
      return o;
    }
    // a faction hall: whitewash and timber with a blue gable (kingdom), dark stone with buttresses and a
    // steep spiked roof (undead), or a log longhouse with a hide roof and crossed poles (orcs)
    function fhall(w, h, d, x, z) {
      const o = [], y0 = 0.2, fz = z + d / 2;
      if (O) {
        o.push(P('box', st.wall, x, y0 + h / 2, z, w, h, d));
        const n = Math.max(4, Math.round(w / 0.2));
        for (let i = 0; i < n; i++) o.push(P('cyl', '#6a4628', x - w / 2 + (i + 0.5) * w / n, y0 + h / 2, fz + 0.03, 0.16, h, 0.08));
        o.push(P('prism', st.roof, x, y0 + h + 0.32, z, w * 1.12, 0.65, d * 1.2));
        for (const sd of [-1, 1]) { o.push(P('box', st.wood, x + sd * w * 0.5, y0 + h + 0.7, z, 0.06, 0.7, 0.06, 0, 0, sd * 0.5), P('box', st.wood, x + sd * w * 0.5, y0 + h + 0.7, z, 0.06, 0.7, 0.06, 0, 0, -sd * 0.5)); }
        o.push(P('cone', st.bone, x - 0.18, y0 + h * 0.85, fz + 0.12, 0.08, 0.4, 0.08, 1.2, 0, 0.4), P('cone', st.bone, x + 0.18, y0 + h * 0.85, fz + 0.12, 0.08, 0.4, 0.08, 1.2, 0, -0.4));
        return o;
      }
      if (D) {
        o.push(P('box', st.wall, x, y0 + h / 2, z, w, h, d), P('box', st.trim, x, y0 + 0.05, z, w + 0.12, 0.1, d + 0.12));
        for (const sd of [-1, 1]) o.push(P('box', st.trim, x + sd * w / 2, y0 + h * 0.4, fz, 0.16, h * 0.8, 0.22), P('cone', st.bone, x + sd * w / 2, y0 + h * 0.85, fz, 0.1, 0.3, 0.1));
        for (const xx of [-w * 0.28, w * 0.28]) o.push(P('box', g, x + xx, y0 + h * 0.6, fz + 0.01, 0.12, 0.24, 0.03, 0, 0, 0, null, 'glow'));
        o.push(P('prism', st.roof2, x, y0 + h + 0.48, z, w * 1.06, 0.95, d * 1.1), P('box', st.trim, x, y0 + h + 0.04, z, w * 1.08, 0.08, d * 1.12));
        for (let i = 0; i < 3; i++) o.push(P('cone', st.bone, x - w * 0.3 + i * w * 0.3, y0 + h + 1.05, z, 0.1, 0.32, 0.1));
        return o;
      }
      o.push(P('box', '#c9c0b4', x, y0 + 0.14, z, w + 0.06, 0.28, d + 0.06), P('box', st.wall, x, y0 + h / 2 + 0.1, z, w, h - 0.2, d));
      for (const xx of [-w / 2, w / 2, 0]) o.push(P('box', st.wood, x + xx, y0 + h / 2 + 0.1, fz + 0.01, 0.07, h - 0.2, 0.04));
      o.push(P('box', st.wood, x, y0 + h * 0.62, fz + 0.01, w, 0.06, 0.04));
      for (const xx of [-w * 0.27, w * 0.27]) o.push(P('box', '#ffcf5a', x + xx, y0 + h * 0.4, fz + 0.02, 0.14, 0.2, 0.03, 0, 0, 0, null, 'glow'), P('box', st.wood, x + xx, y0 + h * 0.4, fz + 0.03, 0.18, 0.03, 0.03));
      o.push(P('prism', st.roof, x, y0 + h + 0.36, z, w * 1.1, 0.72, d * 1.16), P('box', st.trim, x, y0 + h + 0.03, z, w * 1.12, 0.07, d * 1.18));
      o.push(P('box', '#c9c0b4', x + w * 0.32, y0 + h + 0.55, z - d * 0.2, 0.18, 0.55, 0.18), P('box', '#8a8476', x + w * 0.32, y0 + h + 0.85, z - d * 0.2, 0.22, 0.06, 0.22));
      return o;
    }
    function skullPost(x, z) { return [P('box', st.wood, x, 0.7, z, 0.07, 1.1, 0.07), P('sph', st.bone, x, 1.3, z, 0.22, 0.22, 0.2), P('cone', st.bone, x - 0.1, 1.42, z, 0.05, 0.2, 0.05, 0, 0, 0.6), P('cone', st.bone, x + 0.1, 1.42, z, 0.05, 0.2, 0.05, 0, 0, -0.6)]; }
    function brazier(x, z) { return [P('cyl', '#3a2a1a', x, 0.42, z, 0.22, 0.44, 0.22), P('sph', GLOW.orcs, x, 0.72, z, 0.24, 0.3, 0.24, 0, 0, 0, 'bob', 'glow')]; }
    switch (type) {
      case 'keep': {
        out.push(P('box', st.base, 0, 0.12, 0, 4.6, 0.24, 4.6));
        if (O) {
          for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; if (Math.abs(a - Math.PI / 2) < 0.28) continue; out.push(P('cyl', '#6a4628', Math.cos(a) * 2.05, 0.95, Math.sin(a) * 2.05, 0.28, 1.5 + (i % 2) * 0.25, 0.28), P('cone', '#6a4628', Math.cos(a) * 2.05, 1.85 + (i % 2) * 0.25, Math.sin(a) * 2.05, 0.28, 0.3, 0.28)); }
          out.push(P('cyl', st.wall, 0, 1.1, -0.2, 2.4, 1.8, 2.4), P('cone', st.roof, 0, 2.9, -0.2, 3.2, 1.9, 3.2), P('cone', 'T', 0, 4.0, -0.2, 0.7, 0.6, 0.7));
          for (const x of [-1.4, 1.4]) out.push(P('box', st.wood, x, 1.6, 1.6, 0.14, 3.0, 0.14), P('sph', st.bone, x, 3.2, 1.6, 0.38, 0.38, 0.38), P('box', 'T', x + 0.3, 2.6, 1.6, 0.5, 0.7, 0.03, 0, 0, 0, 'bob'));
          out.push(P('box', '#2a1d14', 0, 0.75, 1.0, 0.8, 1.1, 0.05));
          out = out.concat(spikes(10, 2.35, 0.5, st.bone));
          // orc gate: two lookout platforms, burning braziers and great tusks over the way in
          for (const x of [-0.75, 0.75]) {
            for (const dx of [-0.22, 0.22]) for (const dz of [-0.22, 0.22]) out.push(P('box', st.wood, x + dx, 1.25, 2.1 + dz, 0.1, 2.5, 0.1));
            out.push(P('box', st.wood, x, 2.45, 2.1, 0.75, 0.1, 0.75), P('box', '#6a4628', x, 2.65, 2.1, 0.72, 0.3, 0.06), P('cone', st.roof2, x, 3.05, 2.1, 0.95, 0.6, 0.95));
            out.push(P('cyl', '#3a2a1a', x * 1.7, 0.45, 2.45, 0.24, 0.5, 0.24), P('sph', GLOW.orcs, x * 1.7, 0.78, 2.45, 0.26, 0.32, 0.26, 0, 0, 0, 'bob', 'glow'));
            out.push(P('cone', st.bone, x * 0.55, 2.0, 2.2, 0.16, 1.1, 0.16, 0.3, 0, -Math.sign(x) * 0.7));
          }
          out.push(P('cone', st.bone, -0.5, 4.0, -0.2, 0.14, 0.8, 0.14, 0, 0, 0.6), P('cone', st.bone, 0.5, 4.0, -0.2, 0.14, 0.8, 0.14, 0, 0, -0.6));
        } else if (D) {
          // the undead citadel: a crooked necropolis of leaning spires, bone and green fire
          const stn = '#5e587a', stD = '#433d5a', bn = st.bone;
          const spikeRing = (x, z, r, y, n) => { for (let k = 0; k < n; k++) { const a = k / n * TAU; out.push(P('cone', bn, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.16, 0.42, 0.16)); } };
          // walls between four corner towers
          for (const [x, z, w, d] of [[0, -1.45, 2.6, 0.38], [-1.5, 0, 0.38, 2.5], [1.5, 0, 0.38, 2.5], [-0.95, 1.5, 0.75, 0.38], [0.95, 1.5, 0.75, 0.38]]) {
            out.push(P('box', stD, x, 0.85, z, w, 1.3, d));
            const n = Math.max(2, Math.round(Math.max(w, d) / 0.42));
            for (let k = 0; k < n; k++) { const f = (k + 0.5) / n - 0.5; out.push(P('cone', bn, x + (w > d ? f * w : 0), 1.7, z + (w > d ? 0 : f * d), 0.14, 0.4, 0.14)); }
          }
          for (const x of [-1.5, 1.5]) for (const z of [-1.45, 1.45]) {
            const lean = 0.1;
            out.push(P('cyl', stn, x, 1.2, z, 1.05, 2.0, 1.05), P('cyl', 'T', x, 1.6, z, 1.1, 0.18, 1.1), P('cyl', stD, x, 2.3, z, 1.25, 0.25, 1.25));
            out.push(P('pyr', st.roof, x + Math.sign(x) * 0.12, 3.35, z + Math.sign(z) * 0.12, 0.8, 1.9, 0.8, Math.sign(z) * lean, 0, -Math.sign(x) * lean));
            out.push(P('box', g, x + Math.sign(x) * 0.02, 1.2, z + 0.53, 0.12, 0.3, 0.04, 0, 0, 0, null, 'glow'));
          }
          // the central spire with its floating soul-gem
          out.push(P('cyl', stn, 0, 1.0, -0.35, 2.4, 1.6, 2.4), P('cyl', stD, 0, 1.85, -0.35, 2.6, 0.2, 2.6));
          spikeRing(0, -0.35, 1.22, 2.15, 10);
          out.push(P('cyl', stn, 0, 2.9, -0.35, 1.5, 2.0, 1.5), P('cyl', 'T', 0, 3.2, -0.35, 1.56, 0.18, 1.56), P('cyl', stD, 0, 3.98, -0.35, 1.75, 0.22, 1.75));
          spikeRing(0, -0.35, 0.82, 4.25, 8);
          out.push(P('pyr', st.roof2, 0, 5.3, -0.35, 1.25, 2.6, 1.25));
          out.push(P('gem', g, 0, 6.95, -0.35, 0.5, 0.5, 0.5, 0, 0, 0, 'bob', 'glow'));
          for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4; out.push(P('box', g, Math.cos(a) * 0.76, 2.95, -0.35 + Math.sin(a) * 0.76, 0.14, 0.34, 0.04, 0, Math.PI / 2 - a, 0, null, 'glow')); }
          for (const x of [-0.45, 0.45]) out.push(P('box', g, x, 1.15, 0.86, 0.16, 0.34, 0.04, 0, 0, 0, null, 'glow'));
          // the gate: rib bones arching over a door that glows from within, a skull above it
          out.push(P('box', stD, 0, 0.95, 1.5, 1.2, 1.5, 0.42), P('box', '#141018', 0, 0.62, 1.72, 0.66, 0.9, 0.05), P('box', g, 0, 0.62, 1.73, 0.4, 0.06, 0.02, 0, 0, 0, null, 'glow'));
          for (let k = 0; k < 4; k++) { const z = 1.95 + k * 0.18; for (const sd of [-1, 1]) out.push(P('box', bn, sd * 0.42, 1.05, z, 0.09, 1.2, 0.09, 0, 0, -sd * 0.42)); }
          out.push(P('sph', bn, 0, 1.92, 1.74, 0.5, 0.46, 0.42), P('box', '#141018', 0, 1.72, 1.92, 0.3, 0.12, 0.06));
          for (const x of [-0.11, 0.11]) out.push(P('box', g, x, 1.96, 1.95, 0.1, 0.09, 0.04, 0, 0, 0, null, 'glow'));
          out = out.concat(banner(1.75, 2.45, 1.45, 1.1));
        } else {
          // the kingdom citadel: white towers joined together, crenellated, with blue roofs and banners
          const stn = '#ece6dc', stD = '#c9c0b4', win = '#ffcf5a';
          const tower = (x, z, r, h, roofC) => {
            const top = 0.24 + h;
            out.push(P('cyl', stD, x, 0.5, z, r * 2.2, 0.55, r * 2.2), P('cyl', stn, x, 0.24 + h / 2, z, r * 2, h, r * 2));
            out.push(P('cyl', 'T', x, 0.24 + h * 0.62, z, r * 2.05, 0.2, r * 2.05), P('cyl', stD, x, top + 0.13, z, r * 2.3, 0.26, r * 2.3));
            if (roofC) { out.push(P('cone', roofC, x, top + 0.26 + r * 1.05, z, r * 2.45, r * 2.1, r * 2.45)); return top + 0.26 + r * 2.1; }
            for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + Math.PI / 8; out.push(P('box', stn, x + Math.cos(a) * r * 1.06, top + 0.42, z + Math.sin(a) * r * 1.06, r * 0.55, 0.34, 0.2, 0, Math.PI / 2 - a, 0)); }
            for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4; out.push(P('box', '#2a1d14', x + Math.cos(a) * r, 0.24 + h * 0.38, z + Math.sin(a) * r, 0.1, 0.3, 0.04, 0, Math.PI / 2 - a, 0)); }
            return top + 0.6;
          };
          tower(0, -0.15, 1.15, 3.0);
          tower(-1.15, 0.95, 0.88, 2.2);
          tower(1.15, 0.85, 0.82, 2.0);
          const tip = tower(0, -1.3, 0.72, 3.8, st.roof);
          out = out.concat(banner(0, tip - 0.1, -1.3, 1.1));
          for (const [x, z, y] of [[-1.15, 0.95, 3.3], [1.15, 0.85, 3.1]]) out.push(P('box', '#5a4030', x, y, z, 0.04, 0.5, 0.04), P('box', 'T', x + 0.14, y + 0.12, z, 0.26, 0.18, 0.02, 0, 0, 0, 'bob'));
          // gatehouse between the front towers
          out.push(P('box', stn, 0, 0.9, 1.35, 1.4, 1.35, 0.6), P('box', stD, 0, 1.64, 1.35, 1.5, 0.14, 0.7));
          for (let k = 0; k < 4; k++) out.push(P('box', stn, -0.54 + k * 0.36, 1.84, 1.62, 0.22, 0.26, 0.14));
          out.push(P('box', '#2a1d14', 0, 0.68, 1.66, 0.62, 0.86, 0.04), P('prism', '#2a1d14', 0, 1.11, 1.66, 0.62, 0.22, 0.04), P('box', '#6b5440', 0, 0.68, 1.68, 0.5, 0.74, 0.02));
          out.push(P('box', 'T', 0, 1.3, 1.68, 0.36, 0.3, 0.02), P('box', '#ffd76a', 0, 1.3, 1.69, 0.12, 0.12, 0.02, 0, 0, 0, null, 'glow'));
          // warm windows and a hanging banner on the great tower
          for (const x of [-0.45, 0.45]) out.push(P('box', win, x, 2.3, 0.97, 0.16, 0.28, 0.04, 0, 0, 0, null, 'glow'));
          out.push(P('box', 'T', 0, 2.1, 1.03, 0.42, 0.9, 0.03), P('box', '#ffd76a', 0, 2.3, 1.05, 0.16, 0.16, 0.02));
        }
        break;
      }
      case 'barracks':
        out = out.concat(fhall(1.55, 1.0, 1.15, -0.1, -0.25), door(st, -0.1, 0.36, 0.36, 0.58), ftower(0.72, -0.5, 0.34, 1.7, !O ? 'crown' : 'roof'), banner(0.85, 0.2, 0.78, 1.5));
        if (O) out = out.concat(spikes(6, 1.05, 0.45, st.bone), skullPost(-0.85, 0.75), brazier(0.4, 0.8));
        else if (D) out.push(P('sph', st.bone, -0.1, 1.08, 0.42, 0.26, 0.24, 0.22), P('box', g, -0.16, 1.1, 0.53, 0.05, 0.05, 0.02, 0, 0, 0, null, 'glow'), P('box', g, -0.04, 1.1, 0.53, 0.05, 0.05, 0.02, 0, 0, 0, null, 'glow'));
        else out.push(P('box', st.wood, -0.75, 0.5, 0.75, 0.5, 0.06, 0.06), P('box', st.metal, -0.88, 0.62, 0.78, 0.04, 0.62, 0.04, 0, 0, 0.25), P('box', st.metal, -0.62, 0.62, 0.78, 0.04, 0.62, 0.04, 0, 0, -0.25), P('disc', 'T', -0.75, 0.55, 0.84, 0.32, 0.04, 0.32, Math.PI / 2, 0, 0));
        break;
      case 'range':
        out = out.concat(ftower(-0.5, -0.4, 0.46, 1.6, 'roof'), door(st, -0.5, 0.07, 0.3, 0.5));
        out.push(P('box', st.wood, 0.55, 0.65, 0.3, 0.08, 0.9, 0.08), P('disc', O ? '#a8865a' : D ? st.bone : '#f2ead8', 0.55, 1.0, 0.36, 0.8, 0.06, 0.8, Math.PI / 2, 0, 0), P('disc', D ? '#2a2634' : '#c8372d', 0.55, 1.0, 0.4, 0.5, 0.06, 0.5, Math.PI / 2, 0, 0), P('disc', D ? g : '#f2ead8', 0.55, 1.0, 0.43, 0.2, 0.06, 0.2, Math.PI / 2, 0, 0, null, D ? 'glow' : 'lit'));
        out.push(P('box', st.wood, 0.35, 0.45, 0.3, 0.06, 0.6, 0.06, 0.4, 0, 0), P('box', st.wood, 0.75, 0.45, 0.3, 0.06, 0.6, 0.06, 0.4, 0, 0));
        out.push(P('cyl', st.wood, 0.75, 0.45, -0.6, 0.3, 0.5, 0.3), P('cyl', st.trim, 0.75, 0.72, -0.6, 0.32, 0.05, 0.32));
        for (const dx of [-0.06, 0, 0.06]) out.push(P('box', '#e8dcc0', 0.75 + dx, 0.85, -0.6, 0.02, 0.36, 0.02));
        out = out.concat(banner(-0.95, 0.2, 0.75, 1.4));
        if (O) out = out.concat(skullPost(0.85, -0.1));
        break;
      case 'pikeyard':
        out = out.concat(fhall(1.25, 0.85, 1.05, -0.3, -0.38), door(st, -0.3, 0.16, 0.32, 0.5));
        for (let i = 0; i < 4; i++) out.push(P('box', st.wood, 0.55 + i * 0.12, 1.1, 0.55, 0.05, 1.8, 0.05), P('cone', O ? st.bone : st.metal, 0.55 + i * 0.12, 2.05, 0.55, 0.1, 0.22, 0.1));
        out.push(P('box', st.wood, 0.73, 0.7, 0.55, 0.6, 0.06, 0.08), P('box', st.wood, 0.73, 1.4, 0.55, 0.6, 0.06, 0.08));
        for (const x of [-0.9, -0.55, -0.2]) out.push(P('box', st.wood, x, 0.4, 0.82, 0.06, 0.42, 0.06));
        out.push(P('box', st.wood, -0.55, 0.52, 0.82, 0.8, 0.05, 0.04));
        if (D) out.push(P('sph', st.bone, 0.73, 1.62, 0.6, 0.2, 0.2, 0.2));
        out = out.concat(banner(0.9, 0.2, -0.75, 1.5));
        break;
      case 'warlodge':
        out = out.concat(ftower(0, -0.15, 0.82, 1.3, 'roof'), door(st, 0, 0.66, 0.42, 0.62));
        out.push(P('box', st.wood, -0.28, 1.15, 0.74, 0.06, 0.9, 0.06, 0, 0, 0.6), P('box', st.wood, 0.28, 1.15, 0.74, 0.06, 0.9, 0.06, 0, 0, -0.6));
        out.push(P(O ? 'disc' : 'box', O ? '#6a4628' : 'T', -0.6, 0.9, 0.6, 0.34, O ? 0.05 : 0.38, 0.34, O ? Math.PI / 2 : 0, 0, 0), P(O ? 'disc' : 'box', O ? '#6a4628' : 'D', 0.6, 0.9, 0.6, 0.34, O ? 0.05 : 0.38, 0.34, O ? Math.PI / 2 : 0, 0, 0));
        if (D) out.push(P('disc', '#2a3a22', 0.65, 0.22, 0.75, 0.6, 0.04, 0.6), P('gem', g, 0.65, 0.32, 0.75, 0.28, 0.12, 0.28, 0, 0, 0, null, 'glow'));
        if (O) out = out.concat(brazier(0.75, 0.8), brazier(-0.75, 0.8));
        out = out.concat(banner(-0.92, 0.2, -0.7, 1.7));
        break;
      case 'stable':
        out = out.concat(fhall(1.9, 0.8, 0.95, 0, -0.5), door(st, -0.45, -0.02, 0.42, 0.52), door(st, 0.45, -0.02, 0.42, 0.52));
        for (const x of [-0.9, -0.3, 0.3, 0.9]) out.push(P('box', st.wood, x, 0.42, 0.78, 0.08, 0.46, 0.08));
        out.push(P('box', st.wood, 0, 0.55, 0.78, 1.9, 0.05, 0.05), P('box', st.wood, 0, 0.35, 0.78, 1.9, 0.05, 0.05));
        out.push(P('box', st.wood, -0.55, 0.3, 0.35, 0.6, 0.2, 0.22), P('box', D ? '#2a3a22' : '#5a8ab0', -0.55, 0.39, 0.35, 0.52, 0.03, 0.16, 0, 0, 0, null, D ? 'glow' : 'lit'));
        out.push(D ? P('sph', st.bone, 0.6, 0.4, 0.35, 0.4, 0.3, 0.3) : P('box', '#e0c060', 0.6, 0.38, 0.35, 0.5, 0.36, 0.4));
        if (!D) out.push(P('box', '#d6b450', 0.75, 0.3, 0.1, 0.3, 0.22, 0.3));
        out = out.concat(banner(-0.95, 0.2, 0.25, 1.3));
        break;
      case 'magetower':
        out = out.concat(ftower(0, 0, 0.55, 2.4, 'mage'), door(st, 0, 0.53, 0.32, 0.55));
        out.push(P('gem', g, 0, 4.45, 0, 0.42, 0.42, 0.42, 0, 0, 0, 'bob', 'glow'));
        for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; out.push(P('gem', g, Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9, 0.16, 0.24, 0.16, 0, 0, 0, 'bob', 'glow')); }
        out.push(P('box', st.trim, 0.3, 1.7, 0.42, 0.5, 0.06, 0.3), P('box', st.wood, 0.3, 1.82, 0.56, 0.5, 0.18, 0.03));
        if (O) out.push(P('sph', st.bone, 0.62, 2.1, 0.2, 0.26, 0.26, 0.26), P('cone', st.bone, 0.5, 2.25, 0.2, 0.08, 0.3, 0.08, 0, 0, 0.7), P('cone', st.bone, 0.74, 2.25, 0.2, 0.08, 0.3, 0.08, 0, 0, -0.7));
        break;
      case 'temple':
        if (O) { // war drums
          out.push(P('cyl', 'T', -0.45, 0.6, 0.1, 0.9, 0.8, 0.9), P('disc', '#e8dcc0', -0.45, 1.02, 0.1, 0.86, 0.04, 0.86), P('cyl', 'D', 0.5, 0.5, 0.3, 0.7, 0.6, 0.7), P('disc', '#e8dcc0', 0.5, 0.82, 0.3, 0.66, 0.04, 0.66));
          for (const [x, z] of [[-0.45, 0.1], [0.5, 0.3]]) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; out.push(P('box', '#e8dcc0', x + Math.cos(a) * (x < 0 ? 0.45 : 0.35), x < 0 ? 0.6 : 0.5, z + Math.sin(a) * (x < 0 ? 0.45 : 0.35), 0.03, x < 0 ? 0.8 : 0.6, 0.03)); }
          out.push(P('box', st.wood, 0.4, 1.3, -0.6, 0.2, 2.2, 0.2), P('box', '#c8372d', 0.4, 2.2, -0.5, 0.36, 0.3, 0.06), P('sph', st.bone, 0.4, 2.55, -0.6, 0.34, 0.34, 0.34), P('cone', st.bone, 0.25, 2.75, -0.6, 0.08, 0.36, 0.08, 0, 0, 0.6), P('cone', st.bone, 0.55, 2.75, -0.6, 0.08, 0.36, 0.08, 0, 0, -0.6));
          out = out.concat(spikes(6, 1.0, 0.45, st.bone), brazier(-0.8, -0.65));
        } else if (D) { // bone altar between two obelisks
          out.push(P('box', st.trim, 0, 0.27, 0, 1.7, 0.14, 1.2), P('box', st.wall, 0, 0.5, 0, 1.4, 0.32, 0.9), P('box', st.trim, 0, 0.71, 0, 1.5, 0.1, 1.0), P('gem', g, 0, 1.15, 0, 0.5, 0.5, 0.5, 0, 0, 0, 'bob', 'glow'));
          for (const x of [-0.85, 0.85]) out.push(P('box', st.wall, x, 0.95, -0.45, 0.3, 1.5, 0.3), P('pyr', st.roof2, x, 1.95, -0.45, 0.32, 0.5, 0.32), P('box', g, x, 1.1, -0.29, 0.08, 0.5, 0.02, 0, 0, 0, null, 'glow'), P('sph', st.bone, x, 0.4, -0.15, 0.24, 0.22, 0.2));
          for (let i = 0; i < 5; i++) out.push(P('box', st.bone, -0.6 + i * 0.3, 0.26, 0.75, 0.08, 0.08, 0.36, 0, i, 0));
          for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; out.push(P('cyl', '#2a2634', Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.4, 0.08, 0.14, 0.08), P('sph', g, Math.cos(a) * 0.55, 0.92, Math.sin(a) * 0.4, 0.07, 0.1, 0.07, 0, 0, 0, 'bob', 'glow')); }
        } else { // white temple with columns, steps and a golden light
          out.push(P('box', '#d8d0c2', 0, 0.26, 0.05, 1.9, 0.12, 1.9), P('box', '#e2dccf', 0, 0.34, 0.1, 1.75, 0.1, 1.75));
          out.push(P('box', st.wall, 0, 0.92, -0.3, 1.5, 1.1, 1.0));
          for (const x of [-0.62, -0.21, 0.21, 0.62]) out.push(P('cyl', '#f4efe2', x, 0.92, 0.45, 0.17, 1.05, 0.17), P('box', '#e2dccf', x, 1.47, 0.45, 0.24, 0.06, 0.24), P('box', '#e2dccf', x, 0.41, 0.45, 0.24, 0.06, 0.24));
          out.push(P('box', st.wall, 0, 1.55, 0.05, 1.6, 0.14, 1.8), P('box', 'T', 0, 1.47, 0.95, 1.6, 0.06, 0.02), P('prism', st.roof, 0, 1.92, 0.05, 1.95, 0.6, 1.75, 0, Math.PI / 2, 0), P('box', st.trim, 0, 1.64, 0.05, 1.74, 0.06, 1.94));
          out.push(P('gem', g, 0, 2.45, 0.15, 0.3, 0.3, 0.3, 0, 0, 0, 'bob', 'glow'), P('box', '#ffd76a', 0, 0.85, 0.21, 0.4, 0.62, 0.03, 0, 0, 0, null, 'glow'));
        }
        break;
      case 'aerie':
        if (O) {
          for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) out.push(P('box', st.wood, x, 1.2, z, 0.14, 2.2, 0.14));
          out.push(P('box', st.wood, 0, 0.9, 0, 1.3, 0.08, 0.08, 0, 0, 0.9), P('box', st.wood, 0, 0.9, 0, 0.08, 0.08, 1.3, 0.9, 0, 0));
          out.push(P('box', st.wood, 0, 2.3, 0, 1.6, 0.14, 1.6));
          out = out.concat(spikes(6, 1.0, 0.45, st.bone));
        } else out = out.concat(ftower(0, 0, 0.62, 2.05, 'nest'));
        if (D) { // a soul fire, no nest: spirits live here, not birds
          out.push(P('gem', g, 0, 2.75, 0, 0.42, 0.8, 0.42, 0, 0, 0, 'bob', 'glow'), P('gem', g, 0.5, 2.9, 0.3, 0.16, 0.3, 0.16, 0, 0, 0, 'bob', 'glow'), P('gem', g, -0.45, 3.1, -0.2, 0.14, 0.26, 0.14, 0, 0, 0, 'bob', 'glow'));
          out = out.concat(banner(0.85, 0.2, 0.85, 1.4));
          break;
        }
        for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; out.push(P('box', O ? '#6a4a2a' : D ? st.bone : '#a07a4a', Math.cos(a) * 0.62, 2.55, Math.sin(a) * 0.62, 0.5, 0.18, 0.18, 0, -a + Math.PI / 2, 0.2)); }
        out.push(P('gem', D ? g : '#f2ead8', 0, 2.65, 0, 0.3, 0.24, 0.3, 0, 0, 0, null, D ? 'glow' : 'lit'), P('gem', D ? g : '#efe2c6', 0.15, 2.62, 0.1, 0.22, 0.18, 0.22, 0, 0, 0, null, D ? 'glow' : 'lit'));
        for (const sd of [-1, 1]) out.push(P('box', '#e8dcc0', sd * 0.25, 2.62, -0.2, 0.1, 0.02, 0.24, 0, sd * 0.6, 0));
        out = out.concat(banner(0.85, 0.2, 0.85, 1.4));
        break;
      case 'workshop':
        out = out.concat(fhall(1.45, 0.95, 1.15, -0.3, -0.35), door(st, -0.3, 0.24, 0.62, 0.62));
        out.push(P('box', O ? '#5a4a3c' : D ? st.trim : '#8a8476', 0.42, 1.45, -0.65, 0.34, 1.5, 0.34), P('box', O ? '#3a2a1a' : '#5a544a', 0.42, 2.25, -0.65, 0.4, 0.12, 0.4));
        out.push(P('sph', D ? g : '#ff8a3a', 0.42, 2.38, -0.65, 0.18, 0.12, 0.18, 0, 0, 0, 'bob', 'glow'));
        out.push(P('disc', st.wood, 0.75, 0.6, 0.55, 0.9, 0.1, 0.9, Math.PI / 2, 0, 0, 'spin'), P('box', st.metal, 0.75, 0.6, 0.6, 0.12, 0.12, 0.1));
        for (let k = 0; k < 4; k++) out.push(P('box', st.wood, 0.75, 0.6, 0.56, 0.84, 0.06, 0.04, 0, 0, k * Math.PI / 4, 'spin'));
        out.push(P('box', st.wood, 0.1, 1.9, 0.2, 0.08, 1.6, 0.08, 0.3, 0, 0), P('box', st.wood, 0.1, 2.55, 0.55, 0.08, 0.08, 0.9), P('box', '#3a2a1a', 0.1, 2.25, 0.95, 0.02, 0.6, 0.02), P('box', st.metal, 0.1, 1.95, 0.95, 0.2, 0.14, 0.2));
        out.push(P('box', '#a07a4a', -0.85, 0.32, 0.75, 0.28, 0.28, 0.28), P('cyl', '#7a5230', -0.55, 0.36, 0.8, 0.26, 0.34, 0.26));
        if (D) out.push(P('gem', g, -0.3, 2.3, -0.35, 0.22, 0.22, 0.22, 0, 0, 0, 'bob', 'glow'));
        break;
      case 'tower':
        out = out.concat(ftower(0, 0, 0.56, 2.45, 'crown'));
        out = out.concat(banner(0.0, 3.05, 0, 1.0));
        break;
      case 'market':
        for (const x of [-0.8, 0.8]) for (const z of [-0.5, 0.5]) out.push(P('box', st.wood, x, 0.8, z, 0.08, 1.2, 0.08));
        for (let i = 0; i < 5; i++) out.push(P('box', i % 2 ? (O ? '#a8865a' : D ? '#463c5c' : '#f2ead8') : 'T', -0.72 + i * 0.36, 1.48, 0, 0.36, 0.08, 1.3, 0.25, 0, 0));
        for (let i = 0; i < 5; i++) out.push(P('prism', i % 2 ? (O ? '#a8865a' : D ? '#463c5c' : '#f2ead8') : 'T', -0.72 + i * 0.36, 1.25, 0.66, 0.36, 0.16, 0.05));
        out.push(P('box', st.wood, 0, 0.55, 0.15, 1.5, 0.12, 0.7));
        out.push(P('box', '#a07a4a', -0.6, 0.38, 0.78, 0.36, 0.36, 0.36), P('box', '#a07a4a', -0.25, 0.32, 0.85, 0.26, 0.26, 0.26), P('box', '#8a6238', -0.6, 0.62, 0.78, 0.2, 0.12, 0.2));
        out.push(P('cyl', '#7a5230', 0.85, 0.38, 0.75, 0.32, 0.44, 0.32), P('cyl', '#3a2a1a', 0.85, 0.5, 0.75, 0.34, 0.04, 0.34), P('cyl', '#7a5230', 0.55, 0.34, 0.85, 0.26, 0.36, 0.26));
        out.push(P('disc', '#ffd76a', 0.2, 0.68, 0.15, 0.3, 0.06, 0.3, 0, 0, 0, null, 'glow'), P('disc', '#ffd76a', 0.5, 0.7, 0.2, 0.24, 0.08, 0.24, 0, 0, 0, null, 'glow'), P('disc', '#ffd76a', 0.32, 0.76, 0.12, 0.2, 0.06, 0.2, 0, 0, 0, null, 'glow'));
        out.push(P('box', '#5a4030', -0.4, 0.95, 0.12, 0.3, 0.04, 0.3), P('sph', '#c8372d', -0.45, 1.0, 0.1, 0.12, 0.12, 0.12), P('sph', '#e0a030', -0.33, 1.0, 0.16, 0.12, 0.12, 0.12));
        out.push(P('box', '#2a1d14', 0.8, 1.35, 0.5, 0.02, 0.2, 0.02), P('box', D ? g : '#ffcf5a', 0.8, 1.2, 0.5, 0.1, 0.14, 0.1, 0, 0, 0, null, 'glow'));
        if (D) out.push(P('sph', st.bone, 0.7, 0.62, 0.15, 0.22, 0.2, 0.2));
        if (O) out.push(P('sph', st.bone, 0.0, 1.62, 0.66, 0.2, 0.2, 0.2));
        break;
      default:
        out = out.concat(hall(st, fac, 1.6, 1.0, 1.3));
    }
    return out;
  }
  const BTOP = { keep: 6.4, tower: 3.5, magetower: 4.8, aerie: 3.0, temple: 2.6, warlodge: 2.9, range: 3.0, workshop: 2.7 };
  const bModels = new Map();
  function buildingModel(type, fac) {
    const key = type + '|' + fac;
    let m = bModels.get(key);
    if (!m) { m = { parts: compile(buildingParts(type, fac)), top: BTOP[type] || 2.3 }; bModels.set(key, m); }
    return m;
  }

  // what an upgrade adds: level 2 gets gilded edges and two banners at the back, level 3 also banners in
  // front, golden lanterns and a crown jewel floating over the roof. The model also grows taller (LV_TALL).
  const LV_TALL = 0.08;
  function levelParts(type, fac, lv) {
    const st = STYLE[fac] || STYLE.kingdom, top = BTOP[type] || 2.3, gold = '#ffd76a', o = [];
    for (const [x, z, w, d] of [[0, 1.08, 2.2, 0.06], [0, -1.08, 2.2, 0.06], [1.08, 0, 0.06, 2.2], [-1.08, 0, 0.06, 2.2]]) o.push(P('box', gold, x, 0.22, z, w, 0.07, d));
    const pole = (x, z) => {
      o.push(P('box', '#5a4030', x, 0.95, z, 0.05, 1.5, 0.05), P('box', 'T', x + 0.17 * Math.sign(-x || 1), 1.5, z, 0.32, 0.24, 0.02, 0, 0, 0, 'bob'));
      if (fac === 'undead') o.push(P('sph', st.bone, x, 1.76, z, 0.13, 0.13, 0.12), P('box', GLOW.undead, x, 1.77, z + 0.06, 0.08, 0.03, 0.02, 0, 0, 0, null, 'glow'));
      else if (fac === 'orcs') o.push(P('cone', st.bone, x - 0.06, 1.8, z, 0.05, 0.22, 0.05, 0, 0, 0.5), P('cone', st.bone, x + 0.06, 1.8, z, 0.05, 0.22, 0.05, 0, 0, -0.5));
      else o.push(P('sph', gold, x, 1.74, z, 0.1, 0.1, 0.1));
    };
    pole(-0.98, -0.98); pole(0.98, -0.98);
    if (lv >= 3) {
      pole(-0.98, 0.98); pole(0.98, 0.98);
      for (const x of [-0.6, 0.6]) o.push(P('box', '#3a2a1a', x, 0.35, 1.02, 0.12, 0.3, 0.12), P('box', fac === 'undead' ? GLOW.undead : gold, x, 0.56, 1.02, 0.14, 0.14, 0.14, 0, 0, 0, null, 'glow'));
      o.push(P('gem', fac === 'undead' ? GLOW.undead : gold, 0, top / (1 + 2 * LV_TALL) + 0.75, 0, 0.32, 0.4, 0.32, 0, 0, 0, 'bob', 'glow'));
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; o.push(P('cone', gold, Math.cos(a) * 0.2, top / (1 + 2 * LV_TALL) + 0.42, Math.sin(a) * 0.2, 0.08, 0.18, 0.08, 0, 0, 0, 'bob', 'glow')); }
    }
    return o;
  }
  function levelModel(type, fac, lv) {
    const key = type + '|' + fac + '|L' + lv;
    let m = bModels.get(key);
    if (!m) { m = { parts: compile(levelParts(type, fac, lv)), top: 0 }; bModels.set(key, m); }
    return m;
  }
  // what is left of a destroyed building: broken wall stubs, rubble, charred beams, embers and a torn banner
  function ruinParts(fac, big) {
    const st = STYLE[fac] || STYLE.kingdom, k = big ? 2.1 : 1, o = [P('box', '#3a3430', 0, 0.08, 0, 2.1 * k, 0.12, 2.1 * k)];
    const a1 = fac === 'orcs' ? '#6a4628' : fac === 'undead' ? '#5e587a' : '#ece6dc', a2 = fac === 'orcs' ? '#4a3420' : fac === 'undead' ? '#433d5a' : '#c9c0b4';
    const n = big ? 8 : 5;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, h = 0.25 + hsh(i, 7) * (big ? 1.7 : 0.9); o.push(P('box', i % 2 ? a1 : a2, Math.cos(a) * 0.75 * k, 0.12 + h / 2, Math.sin(a) * 0.75 * k, 0.3 * k, h, 0.3, 0, Math.PI / 2 - a, (hsh(i, 9) - 0.5) * 0.3)); }
    for (let i = 0; i < (big ? 30 : 14); i++) { const sz = 0.12 + hsh(i, 3) * 0.28; o.push(P(i % 3 ? 'box' : 'gem', i % 2 ? a1 : a2, (hsh(i, 1) - 0.5) * 1.8 * k, 0.12 + sz * 0.35, (hsh(i, 2) - 0.5) * 1.8 * k, sz, sz * 0.7, sz * 1.2, hsh(i, 4) * 2, hsh(i, 5) * 3, hsh(i, 6) * 2)); }
    for (let i = 0; i < (big ? 5 : 3); i++) o.push(P('box', '#2a201a', (hsh(i, 8) - 0.5) * 1.2 * k, 0.3, (hsh(i, 10) - 0.5) * 1.2 * k, 0.1, 0.1, 0.7 * k, 0.4 + hsh(i, 11) * 0.6, hsh(i, 12) * 3, 0));
    for (let i = 0; i < (big ? 5 : 3); i++) o.push(P('gem', '#ff6a20', (hsh(i, 13) - 0.5) * k, 0.18, (hsh(i, 14) - 0.5) * k, 0.14, 0.08, 0.14, 0, 0, 0, null, 'glow'));
    if (fac === 'undead') o.push(P('sph', st.bone, 0.3 * k, 0.25, 0.2 * k, 0.3, 0.27, 0.25));
    if (fac === 'orcs') o.push(P('cone', st.bone, -0.3 * k, 0.3, 0.3 * k, 0.12, 0.6, 0.12, 1.2, 0, 0.3));
    o.push(P('box', '#5a4030', -0.6 * k, 0.55, -0.5 * k, 0.05, 0.9, 0.05, 0, 0, 0.35), P('box', 'T', -0.46 * k, 0.78, -0.5 * k, 0.28, 0.22, 0.02, 0, 0, 0.35));
    return o;
  }
  function ruinModel(fac, big) {
    const key = 'ruin|' + fac + '|' + (big ? 1 : 0);
    let m = bModels.get(key);
    if (!m) { m = { parts: compile(ruinParts(fac, big)), top: 0 }; bModels.set(key, m); }
    return m;
  }
  // display-only memory of destroyed buildings (the simulation simply removes them)
  const ruins = [], prevB = new Map();
  let ruinGame = null;
  function trackRuins(game, rt) {
    if (ruinGame !== game) { ruins.length = 0; prevB.clear(); ruinGame = game; }
    const now = new Set(game.buildings);
    for (const b of game.buildings) if (!prevB.has(b.id)) prevB.set(b.id, b);
    for (const [id, b] of prevB) {
      if (now.has(b)) continue;
      prevB.delete(id);
      if (b.sold || b.state === 'planned') continue;
      const fac = b.fac || (game.sides[b.side] && game.sides[b.side].faction) || 'kingdom';
      ruins.push({ x: b.x, y: b.y, fac, type: b.type, side: b.side, big: b.type === 'keep', t0: rt, id, lv: b.type === 'keep' ? 1 : b.level || 1 });
      R3.lastFall = { x: b.x, y: b.y, side: b.side };
      const q = map(b.x, b.y, {}), big = b.type === 'keep';
      if (!(R3.fogOn && b.side !== (game.me || 0) && !game.isVisible(b.x, b.y))) {
        shake = Math.max(shake, big ? 1 : 0.45);
        chips(q.x, 1.2, q.z, big ? 40 : 18, col(fac === 'orcs' ? '#6a4628' : fac === 'undead' ? '#5e587a' : '#d8d0c2'), big ? 6 : 4);
        sparks(q.x, 1, q.z, big ? 24 : 10, col('#ffb04a'), 4);
      }
    }
    for (let i = ruins.length - 1; i >= 0; i--) { const r = ruins[i]; if (game.buildings.some((b) => Math.abs(b.x - r.x) < 22 && Math.abs(b.y - r.y) < 22)) ruins.splice(i, 1); }
  }
  // the detailed look (src/world3d.js): soft painted smoke and fire
  const hdOn = () => WM.World && WM.World.on();
  const GREY = [0.13, 0.12, 0.115], FIRE = [{ r: 1, g: 0.09, b: 0.008 }, { r: 1, g: 0.24, b: 0.02 }, { r: 1, g: 0.55, b: 0.1 }], HOT = { r: 1, g: 0.2, b: 0.03 };
  // smoke rising from damaged buildings and ruins; flames once badly hurt
  function smoke(X, Z, Y, id, n, spread, dark, rt) {
    if (hdOn()) {
      const g = dark > 0.6 ? 0.07 : dark > 0.3 ? 0.13 : 0.24, c = { r: g * 1.06, g, b: g * 0.97 };
      for (let i = 0; i < n * 2; i++) {
        const u = (rt * 0.2 + hsh(id, i)) % 1, ox = (hsh(id, i + 10) - 0.5) * spread, oz = (hsh(id, i + 20) - 0.5) * spread;
        WM.World.fx(1 + i % 2, X + ox + u * u * 1.6, Y + u * 4.2, Z + oz + u * 0.4, 0.4 + u * 1.25, c, 0.62 * Math.sin(Math.pow(u, 0.6) * Math.PI) * (0.6 + 0.4 * dark), i * 2.4 + u * (i % 3 - 1) * 1.4);
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const u = (rt * 0.28 + hsh(id, i)) % 1, ox = (hsh(id, i + 10) - 0.5) * spread, oz = (hsh(id, i + 20) - 0.5) * spread;
      const sz = (0.28 + u * 0.8) * Math.sin(Math.min(1, u * 1.15) * Math.PI) + 0.05;
      prim('sph', 'amb', X + ox + u * 0.9, Y + u * 3.2, Z + oz + u * 0.4, sz, sz * 0.85, sz, u * 2, col(dark > 0.6 ? '#5a5552' : dark > 0.3 ? '#77716c' : '#948e88'));
    }
  }
  function flames(X, Z, Y, id, n, spread, rt) {
    const hd = hdOn();
    for (let i = 0; i < n; i++) {
      const ox = (hsh(id, i + 30) - 0.5) * spread, oz = (hsh(id, i + 40) - 0.5) * spread, y = Y * (0.35 + hsh(id, i + 50) * 0.55);
      if (hd) { fire(X + ox, y, Z + oz, 0.55 + 0.25 * hsh(id, i + 60), rt + i * 0.37); continue; }
      const f = 0.75 + 0.25 * Math.sin(rt * 13 + i * 2.1) + 0.12 * Math.sin(rt * 23 + i);
      prim('cone', 'glow', X + ox, y + 0.28 * f, Z + oz, 0.42 * f, 0.6 * f, 0.42 * f, rt * 2 + i, col('#ff5a1a'));
      prim('cone', 'glow', X + ox, y + 0.2 * f, Z + oz, 0.24 * f, 0.42 * f, 0.24 * f, rt * 3 + i, col('#ffd24a'));
    }
  }
  // one fire: tongues that rise and fade one after another, over a glow, with a few embers
  function fire(x, y, z, s, t) {
    const w = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3);
    WM.World.fx(0, x, y + 0.3 * s, z, 2.6 * s * w, HOT, 0.2, 0, true);
    for (let j = 0; j < 4; j++) { const u = (t * 1.5 + j * 0.25) % 1, k = Math.floor(t * 1.5 + j * 0.25), q = hash(k * 4 + j); WM.World.burn(3 + (k + j) % 3, x + (q - 0.5) * 0.7 * s, y - 0.1 * s, z, s * (0.55 + 0.35 * u), FIRE[j % 3], 0.95 * Math.sin(Math.sqrt(u) * Math.PI), (q - 0.5) * 0.3, 1.1 + 0.9 * u, 0.9 + 0.6 * u); }
    for (let j = 0; j < 2; j++) { const u = (t * 0.8 + j * 0.5) % 1, a = hash(Math.floor(t * 0.8 + j * 0.5) + j * 9); WM.World.fx(0, x + (a - 0.5) * s + Math.sin(u * 7 + a * 9) * 0.12, y + s * (0.6 + u * 2.6), z, 0.1, FIRE[1], (1 - u) * 1.0, 0, true); }
  }
  function damageFx(b, X, Z, top, rt) {
    const f = b.hp / b.maxHp;
    if (f > 0.72) return;
    const sev = Math.min(1, (0.72 - f) / 0.62), k = b.type === 'keep' ? 2 : 1;
    smoke(X, Z, top * 0.75, b.id, Math.round((2 + sev * 5) * (k > 1 ? 1.6 : 1)), 1.2 * k, sev, rt);
    if (f < 0.45) flames(X, Z, top, b.id, Math.round((1 + (0.45 - f) / 0.45 * 3) * k), 1.3 * k, rt);
  }

  // ---- drawing models -----------------------------------------------------------------
  const M_ROOT = [], M_A = [], M_B = [];
  let mRoot, mA, mOut, vQ, qF, vS, vP, qY, eTmp;
  function drawModel(model, X, Y, Z, yaw, sc, side, st) {
    // st: { walk, atk, t, ph, flash, tint, sy, fly }
    qY.setFromAxisAngle(vP.set(0, 1, 0), yaw);
    if (st.fall) qY.multiply(qF.setFromAxisAngle(vP.set(0, 0, 1), st.fall));
    if (st.bank) qY.multiply(qF.setFromAxisAngle(vP.set(1, 0, 0), st.bank));
    mRoot.compose(vP.set(X, Y, Z), qY, vS.set(sc, sc * (st.sy || 1), sc));
    const team = TEAM[side] || TEAM[0];
    const walk = st.walk || 0, ph = st.ph || 0, atk = st.atk || 0, t = st.t || 0;
    const sw = Math.sin(ph * 9) * walk;
    // a rider holds the reins: the arms rest forward and only bounce with the gallop
    const ride = model.ride, rein = ride ? 0.45 + 0.07 * Math.abs(Math.sin(ph * 9)) * walk : 0, asw = ride ? 0 : sw;
    for (const p of model.parts) {
      let m = p.m;
      if (p.anim) {
        const a = p.anim;
        let rz = 0, rx = 0, dy = 0, ox = 0, oy = 0;
        switch (a) {
          case 'legL': rz = 0.6 * sw; break;
          case 'legR': rz = -0.6 * sw; break;
          case 'armL': rz = ride ? rein : -0.4 * sw + Math.sin(t * 2.2 + X) * 0.05 * (1 - walk); break;
          case 'armR': rz = atk > 0 ? 2.0 * Math.sin(atk * Math.PI) + 0.2 : ride ? rein + (st.ready ? 0.2 : 0) : 0.4 * sw + (st.ready ? 0.5 : 0); break;
          case 'spearArm': rz = atk > 0 ? 0.35 * Math.sin(atk * Math.PI) : 0.4 * asw + (st.ready ? 0.3 : 0); break;
          case 'spear': {
            // rides the arm, then pivots in the fist: the point drops forward into a thrust
            const r1 = atk > 0 ? 0.35 * Math.sin(atk * Math.PI) : 0.4 * asw + (st.ready ? 0.3 : 0);
            const r2 = atk > 0 ? -1.45 * Math.sin(atk * Math.PI) : st.ready ? -0.45 : 0;
            const L = 0.6 * p.hs, hx = L * Math.sin(r1), hy = -L * Math.cos(r1); // fist, from the shoulder
            const c2 = Math.cos(r2), s2 = Math.sin(r2);
            ox = hx + (-hx) * c2 - (-hy) * s2; oy = hy + (-hx) * s2 + (-hy) * c2; // where the shoulder point ends up
            rz = r1 + r2; break;
          }
          case 'aimL': rz = 1.35; break;
          case 'aimR': rz = 1.2 - atk * 0.5; break;
          case 'body': dy = Math.abs(Math.sin(ph * 9)) * 0.05 * walk + Math.sin(t * 2.2 + X) * 0.012 * (1 - walk); break;
          case 'bob': dy = Math.sin(t * 2.4 + X) * 0.08; break;
          case 'hlegF': case 'hlegB2': rz = 0.55 * Math.sin(ph * 9) * walk; break;
          case 'hlegB': case 'hlegF2': rz = -0.55 * Math.sin(ph * 9) * walk; break;
          case 'tail': rz = Math.sin(t * 5 + X) * 0.15; break;
          case 'wingL': rx = -Math.sin(t * 7 + X) * 0.55; break;
          case 'wingR': rx = Math.sin(t * 7 + X) * 0.55; break;
          case 'spin': rz = -(st.roll || 0); break;
          case 'throw': rz = atk > 0 ? -1.4 * Math.sin(atk * Math.PI) : 0; break;
          case 'cape': rz = -(0.06 + 0.5 * walk) + 0.07 * Math.sin(t * 3.1 + X) + 0.05 * sw; break;
          case 'plume': rz = -0.35 * walk + 0.1 * Math.sin(t * 6 + X); break;
        }
        if (rz || rx || dy || ox || oy) {
          const pv = p.piv;
          let px = pv[0], py = pv[1], pz = pv[2];
          if (a === 'wingL' || a === 'wingR') { py = p.wingY; }
          if (a === 'spin') { px = p.m.elements[12]; py = p.m.elements[13]; pz = p.m.elements[14]; }
          eTmp.set(rx, 0, rz);
          mA.makeRotationFromEuler(eTmp);
          const e = mA.elements;
          e[12] = px - (e[0] * px + e[4] * py + e[8] * pz) + ox;
          e[13] = py - (e[1] * px + e[5] * py + e[9] * pz) + dy + oy;
          e[14] = pz - (e[2] * px + e[6] * py + e[10] * pz);
          mA.multiply(p.m);
          m = mA;
        }
      }
      mOut.multiplyMatrices(mRoot, m);
      let c = p.c;
      if (typeof c === 'string') c = team[c];
      let r = c.r, g = c.g, b = c.b;
      if (st.tint) { r = r * 0.35 + st.tint.r * 0.65; g = g * 0.35 + st.tint.g * 0.65; b = b * 0.35 + st.tint.b * 0.65; }
      if (st.ice) { const l = 0.3 * r + 0.5 * g + 0.2 * b, k = st.ice; r += (0.16 + l * 0.45 - r) * k; g += (0.42 + l * 0.6 - g) * k; b += (0.8 + l * 0.5 - b) * k; } // frozen: ice blue, with a hint of its own colours
      if (st.mend) { const l = 0.3 * r + 0.5 * g + 0.2 * b, k = st.mend; r += (0.1 + l * 0.5 - r) * k; g += (0.72 + l * 0.5 - g) * k; b += (0.26 + l * 0.45 - b) * k; } // healed: a green light washes over it
      if (st.flash) { r = r * 0.84 + 0.16; g *= 0.84; b *= 0.84; } // a light red wash, so the unit's own colours still show
      put(p.geo, p.kind, mOut, r, g, b);
    }
  }
  // a detailed soldier (src/detail3d.js): it bends by itself, so only its place and its fall are set here
  function drawDetail(type, X, Y, Z, yaw, sc, side, tint, s, fall) {
    qY.setFromAxisAngle(vP.set(0, 1, 0), yaw);
    if (fall) qY.multiply(qF.setFromAxisAngle(vP.set(0, 0, 1), fall));
    mRoot.compose(vP.set(X, Y, Z), qY, vS.set(sc * 1.06, sc * 1.06, sc * 1.06));
    WM.Detail.put(type, mRoot, (TEAM[side] || TEAM[0]).T, tint, s);
  }
  // a detailed building (src/world3d.js). False: it has no such model yet, so the plain one is drawn
  function drawWorld(set, name, X, Y, Z, yaw, sy, side, tint) {
    if (!WM.World || !WM.World.on()) return false;
    qY.setFromAxisAngle(vP.set(0, 1, 0), yaw); mRoot.compose(vP.set(X, Y, Z), qY, vS.set(1, sy, 1));
    return WM.World.put(set, name, mRoot, (TEAM[side] || TEAM[0]).T, tint ? [tint.r, tint.g, tint.b, 0.6] : null);
  }
  // a single primitive at a world position
  function prim(geo, kind, X, Y, Z, sx, sy, sz, yaw, c, r, g, b, rx, rz) {
    eTmp.set(rx || 0, yaw || 0, rz || 0, 'YXZ');
    vQ.setFromEuler(eTmp);
    mOut.compose(vP.set(X, Y, Z), vQ, vS.set(sx, sy, sz));
    if (c) put(geo, kind, mOut, c.r, c.g, c.b); else put(geo, kind, mOut, r, g, b);
    eTmp.order = 'XYZ';
  }

  // ---- terrain -------------------------------------------------------------------------
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rr = (a, b) => a + rnd() * (b - a);
  // where a ground point lies for the scenery: metres along the centre line and to its side.
  // Measured straight to the nearest point of the centre line, which changes smoothly even far
  // from the road, where the bent battlefield mapping folds over itself.
  function laneOff(X, Z) {
    const gx = Math.max(0, Math.min(GW - 1, Math.round((X - BOX.x0) / GC))), gz = Math.max(0, Math.min(GH - 1, Math.round((Z - BOX.z0) / GC)));
    const i = nearestIdx(X, Z, grid[gz * GW + gx]), dx = X - PX[i], dz = Z - PZ[i];
    return { s: i * DS + dx * TX[i] + dz * TZ[i], off: -dx * TZ[i] + dz * TX[i] };
  }
  const ZW = WM.COLS * WM.CELL / U, ZONE_S = [WM.ZONE_X[0] / U, WM.ZONE_X[1] / U];
  function inZone(s, off, m) { m = m || 0; return Math.abs(off) < 15.2 + m && ZONE_S.some((z) => s > z - 0.8 - m && s < z + ZW + 0.8 + m); }
  const ROAD_S = [(WM.ROAD[0] - 30) / U, (WM.ROAD[1] + 30) / U];
  const LANE_HALF = (WM.LANE_BOTTOM - WM.LANE_TOP) / 2 / U; // 13.6 m
  // a stream winds beside the road on one side, between the battle lane and the hills
  const STREAM = { s0: 30, s1: LEN - 30, half: 1.4 };
  const streamOff = (s) => -20.2 + 1.3 * Math.sin(s * 0.08) + 0.5 * Math.sin(s * 0.23);
  const streamW = (s) => STREAM.half * Math.min(1, Math.max(0, (s - STREAM.s0) / 6), Math.max(0, (STREAM.s1 - s) / 6));
  function nearStream(s, off, m) { return s > STREAM.s0 - m && s < STREAM.s1 + m && Math.abs(off - streamOff(s)) < streamW(Math.max(STREAM.s0, Math.min(STREAM.s1, s))) + m; }

  // ---- map themes -------------------------------------------------------------------------
  const THEMES = {
    autumn: {
      land: { a: 15, b: 12, size: 2.6, rock: 1 },
      bg: '#f0c27a', sky: '#fff1d6', grd: '#8a5a7a', hemi: 1.15, sunC: '#fff0d4', sunI: 2.4, exposure: 1.05,
      ground: ['#e48a3c', '#d9733a', '#eaa24a'], road: ['#e2a656', '#f2c776', '#f8d68e'], yard: ['#a8774e', '#9a6c46', '#b48658'], yardLine: '#5a3a22',
      water: '#4a8aa0', reeds: ['#a8a050', '#8a8a3a', '#c4a44a'],
      trees: [{ kind: 'birch', n: 950, leaves: ['#f6c23e', '#f29a2e', '#e8622c', '#fbd45a', '#f4b02f'] }],
      tufts: ['#b9c25a', '#d9b24a'], rocks: ['#8a8592', '#6f6a78'], pillar: '#7d7a8c',
    },
    forest: {
      land: { a: 12, b: 15, size: 2.6, rock: 1 },
      water: '#3a86a8', reeds: ['#6a8a3a', '#7a9a44', '#5a7a30'],
      bg: '#bfe0ee', sky: '#f4fbff', grd: '#4f6a3a', hemi: 1.2, sunC: '#fff6e0', sunI: 2.5, exposure: 1.05,
      ground: ['#5c9a3c', '#4c8a32', '#74ad48'], road: ['#b8925a', '#cfaa70', '#dcbd86'], yard: ['#9a8a5c', '#8a7a4e', '#a8986a'], yardLine: '#3e3420',
      trees: [{ kind: 'oak', n: 520, leaves: ['#3f8a34', '#4f9a3a', '#5aa844', '#367a2e'] }, { kind: 'pine', n: 420, leaves: ['#2e6a3a', '#245a32', '#3a7a42'] }],
      tufts: ['#6aa842', '#8ac24e'], rocks: ['#9a9a92', '#80807a'], pillar: '#8a9080',
      flowers: ['#ff7ab0', '#ffffff', '#ffd84a', '#b48aff', '#ff5a4a', '#7ac8ff'], bushes: ['#3f8a34', '#4c9a3a', '#2f7a30'],
    },
    haunted: {
      land: { a: 13, b: 12, size: 2.8, rock: 1 },
      water: '#2f4a44', reeds: ['#4a4a3a', '#5a5444', '#3e4038'],
      bg: '#3d3554', sky: '#b8b0e8', grd: '#3a3040', hemi: 1.3, sunC: '#c4d2ff', sunI: 1.9, exposure: 1.2,
      ground: ['#4f4a5a', '#433e50', '#5e576a'], road: ['#6e655a', '#857a6a', '#958876'], yard: ['#5e5666', '#544c5c', '#6a6272'], yardLine: '#25202c',
      trees: [{ kind: 'dead', n: 700, leaves: ['#2a2228', '#342a30', '#1e1a1e'] }],
      tufts: ['#6a6450', '#5a5444'], rocks: ['#5a5664', '#4a4654'], pillar: '#4e4a5c',
      graves: true, wisps: ['#8dff6a', '#6affc8', '#b48aff'],
    },
  };
  R3.THEMES = Object.keys(THEMES);
  R3.theme = 'autumn';
  try { const t = localStorage.getItem('wm-map'); if (t && THEMES[t]) R3.theme = t; } catch (e) { /* storage unavailable */ }
  R3.ownTheme = R3.theme; // the player's own map, as against one battle's
  let terrain = null, hemi = null;
  // ---- graphics quality and post-processing -------------------------------------------------
  // The high setting renders twice: once with everything black except glowing parts (so walls
  // still hide the glow behind them), blurred into a bloom; then the normal picture with the bloom
  // added, tone mapped, and graded with a per-map colour look and a vignette.
  const GRADE = {
    autumn: { sat: 1.1, con: 1.06, tint: [1.04, 1.0, 0.94], vig: 0.32 },
    forest: { sat: 1.14, con: 1.05, tint: [0.98, 1.03, 0.98], vig: 0.3 },
    haunted: { sat: 0.9, con: 1.1, tint: [0.92, 0.95, 1.08], vig: 0.5 },
  };
  let post = null, postBusy = false, DARK = null;
  // the detailed look is fetched when it is first drawn: not on the low level, nor when it is switched off
  function startDetail() {
    if (!R3.ready || !WM.Detail || !WM.Detail.mode || R3.q === 'low' || WM.Detail.busy) return;
    WM.Detail.load(T, scene, fogify).catch((e) => console.warn('detailed soldiers', e));
    // the land is laid again once its surfaces have arrived
    WM.World.onset = (set) => { if (set === 'scenery') buildTerrain(); };
    WM.World.load(T, scene, fogify).then(() => { if (WM.World.on()) WM.World.want('scenery'); }).catch((e) => console.warn('detailed world', e));
  }
  R3.setDetail = (on) => { WM.Detail.choose(on); meter.n = 0; meter.t = 0; meter.bad = 0; meter.good = 0; applyGfx(); };
  function applyGfx() {
    if (!renderer) return;
    startDetail();
    const q = R3.q, dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(q === 'low' ? 1 : Math.min(dpr, TOUCH && q === 'med' ? 1.75 : 2));
    sun.castShadow = q !== 'low';
    const ms = q === 'high' ? 2048 : TOUCH ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    AMBK = q === 'low' ? 0.35 : 1; FXK = q === 'low' ? 0.5 : 1;
    if (q === 'high' && !post && !postBusy) loadPost();
    if (post) post.size(-1, -1);
    if (terrain && !!terrain.userData.hd !== !!(WM.World && WM.World.on() && WM.World.want('scenery'))) buildTerrain(); // the detailed land comes and goes with the level
  }
  R3._gl = () => renderer; // for measuring
  R3.setGfx = function (q) {
    if (!R3.GFX.includes(q)) return;
    R3.gfx = q;
    R3.q = q === 'auto' ? GFX_START : q;
    try { localStorage.setItem('wm-gfx', q); } catch (e) { /* ignore */ }
    meter.n = 0; meter.t = 0; meter.bad = 0; meter.good = 0; meter.ups = 0;
    applyGfx();
  };
  // auto quality: the frame rate is measured in 3-second windows. Two slow windows in a row step
  // the level down; a long run of smooth ones steps it back up, at most twice, so it never seesaws
  const meter = { last: 0, n: 0, t: 0, bad: 0, good: 0, ups: 0 };
  function autoGfx() {
    const now = performance.now(), d = (now - meter.last) / 1000;
    meter.last = now;
    if (R3.gfx !== 'auto' || d <= 0) return;
    if (d > 0.25) { meter.n = 0; meter.t = 0; return; } // the tab was hidden or something stalled once
    meter.n++; meter.t += d;
    if (meter.t < 3) return;
    const fps = meter.n / meter.t, L = R3.GFX, i = L.indexOf(R3.q);
    meter.n = 0; meter.t = 0;
    if (fps < 40) {
      meter.good = 0;
      if (++meter.bad >= 2 && i > 1) {
        // high to medium; then without the detailed look; only then low
        if (L[i] === 'med' && WM.Detail && WM.Detail.mode && WM.Detail.ready) { WM.Detail.tooSlow(); if (R3.onDetail) R3.onDetail(); } else R3.q = L[i - 1];
        meter.bad = 0; applyGfx();
      }
    }
    else if (fps > 56) { meter.bad = 0; if (++meter.good >= 6 && i < L.indexOf(GFX_START) && meter.ups < 2) { R3.q = L[i + 1]; meter.good = 0; meter.ups++; applyGfx(); } }
    else { meter.bad = 0; meter.good = 0; }
  }
  async function loadPost() {
    postBusy = true;
    try {
      const base = new URL('lib/jsm/postprocessing/', document.baseURI).href;
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all(
        ['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map((f) => import(base + f + '.js')));
      DARK = new T.MeshBasicMaterial({ color: 0x000000 });
      const glowRT = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
      const glowC = new EffectComposer(renderer, glowRT);
      glowC.renderToScreen = false;
      glowC.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 1.1, 0.55, 0.02);
      glowC.addPass(bloom);
      const mainRT = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 });
      const mainC = new EffectComposer(renderer, mainRT);
      mainC.addPass(new RenderPass(scene, camera));
      const mix = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, tGlow: { value: glowC.renderTarget2.texture } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D tDiffuse; uniform sampler2D tGlow; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv) + vec4(texture2D(tGlow, vUv).rgb, 0.0); }',
      });
      mainC.addPass(mix);
      mainC.addPass(new OutputPass());
      const grade = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, sat: { value: 1 }, con: { value: 1 }, tint: { value: new T.Vector3(1, 1, 1) }, vig: { value: 0.3 }, asp: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, vig, asp; uniform vec3 tint; varying vec2 vUv;
          void main(){
            vec3 c = texture2D(tDiffuse, vUv).rgb;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            c = mix(vec3(l), c, sat);
            c = (c - 0.5) * con + 0.5;
            c *= tint;
            vec2 d = (vUv - 0.5) * vec2(asp, 1.0) / max(asp, 1.0);
            c *= 1.0 - vig * smoothstep(0.25, 0.75, length(d) * 1.25);
            gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
          }`,
      });
      mainC.addPass(grade);
      let lw = 0, lh = 0, lp = 0;
      post = {
        glowC, mainC, bloom, grade, mix,
        size(W, H) {
          if (W < 0) { W = lw; H = lh; lw = 0; }
          const pr = renderer.getPixelRatio();
          if (W === lw && H === lh && pr === lp) return false;
          lw = W; lh = H; lp = pr;
          for (const c of [glowC, mainC]) { c.setPixelRatio(pr); c.setSize(W, H); }
          bloom.resolution.set(W * pr / 2, H * pr / 2);
          mix.uniforms.tGlow.value = glowC.readBuffer.texture;
          grade.uniforms.asp.value = W / Math.max(1, H);
          return true;
        },
      };
    } catch (e) { post = null; R3.postFailed = String(e); }
    postBusy = false;
  }
  // the glow pass: every mesh that is not marked to glow is drawn black, on a black background
  const swapped = [];
  function glowPass() {
    const bg = scene.background, fogC = (fogKeep || (fogKeep = new T.Color())).copy(scene.fog.color);
    scene.traverse((o) => { if (o.isMesh && !(o.material && o.material.userData && o.material.userData.bloom)) { swapped.push(o, o.material); o.material = DARK; } });
    scene.background = col('#000000'); scene.fog.color.set(0, 0, 0);
    if (WM.World) WM.World.fxShow(false);
    if (WM.Detail) WM.Detail.simple(true);
    if (WM.World) WM.World.simple(true);
    if (soft) soft.mist.visible = soft.ground.visible = false; // painted light and mist do not bloom: they would wash out the soldiers
    const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    post.glowC.render();
    renderer.shadowMap.autoUpdate = sh;
    if (soft) soft.mist.visible = soft.ground.visible = true;
    if (WM.World) WM.World.fxShow(true);
    if (WM.Detail) WM.Detail.simple(false);
    if (WM.World) WM.World.simple(false);
    for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
    swapped.length = 0;
    scene.background = bg; scene.fog.color.copy(fogC);
  }
  function renderPost(W, H, keep) { // keep: the glow of the last frame will do
    const fresh = post.size(W, H); if (fresh) keep = false;
    const g = GRADE[R3.theme] || GRADE.autumn, u = post.grade.uniforms;
    u.sat.value = g.sat; u.con.value = g.con; u.tint.value.set(g.tint[0], g.tint[1], g.tint[2]); u.vig.value = g.vig;
    if (!keep) glowPass();
    post.mix.uniforms.tGlow.value = post.glowC.readBuffer.texture;
    post.mainC.render();
  }

  // ---- display-only battle effects: sparks, chips, debris, shock rings, falling soldiers, shake ----
  const fx = [];
  let shake = 0;
  const built = new Map(); // ids of buildings seen under construction
  R3.timeScale = 1; // below 1: debris, dust and falling soldiers in slow motion (the last building falling)
  R3.bigShake = (k) => { shake = Math.max(shake, k); };
  R3.lastFall = null; // where the latest building fell, in game coordinates
  function spawn(geo, kind, x, y, z, vx, vy, vz, life, size, c, grav, grow, spin) {
    if (fx.length > 900) return;
    fx.push({ geo, kind, x, y, z, vx, vy, vz, life, age: 0, size, c, grav: grav == null ? 9 : grav, grow: grow || 0, spin: spin || 0, r: Math.random() * 6 });
  }
  function sparks(x, y, z, n, c, speed) {
    if (hdOn()) for (let i = 0; i < Math.round(n * 1.5 * FXK); i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random()); spawn(0, 'spark', x, y, z, Math.cos(a) * v, 1 + Math.random() * 3.2, Math.sin(a) * v, 0.25 + Math.random() * 0.35, 0.1 + Math.random() * 0.07, c, 12); }
    else for (let i = 0; i < Math.round(n * FXK); i++) {
      const a = Math.random() * TAU, v = speed * (0.5 + Math.random());
      spawn('gem', 'glow', x, y, z, Math.cos(a) * v, 1 + Math.random() * 2.5, Math.sin(a) * v, 0.25 + Math.random() * 0.25, 0.07 + Math.random() * 0.05, c, 12);
    }
  }
  function chips(x, y, z, n, c, speed) {
    for (let i = 0; i < Math.round(n * FXK); i++) {
      const a = Math.random() * TAU, v = speed * (0.4 + Math.random());
      spawn('box', 'amb', x, y, z, Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v, 0.7 + Math.random() * 0.5, 0.1 + Math.random() * 0.14, c, 14, 0, 8);
    }
  }
  function explode(x, z, r, kind) {
    const c = kind === 'plague' ? col('#8dff6a') : kind === 'fire' ? col('#ff7a2a') : col('#ffd9a0');
    if (hdOn()) return explodeSoft(x, z, r, kind, c);
    if (kind !== 'rock') {
      // a spell (r = the splash radius): a bright hit in the middle, a thin ring sweeping out to
      // the edge of the splash and embers thrown over it, so you can see who else is caught
      spawn('sph', 'add', x, 0.5, z, 0, 0, 0, 0.26, 0.55, c, 0, 1.4);
      const ring = 2 * r + 0.6, s0 = 0.5;
      spawn('ring', 'add', x, 0.14, z, 0, 0, 0, 0.42, s0, c, 0, ring / s0 - 1);
      spawn('disc', 'add', x, 0.1, z, 0, 0, 0, 0.3, 0.6, c, 0, (ring * 0.7) / 0.6 - 1);
      const n = Math.round(10 * FXK);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + Math.random() * 0.5, v = (r + 0.2) / 0.32 * (0.75 + Math.random() * 0.35);
        spawn('gem', 'glow', x, 0.35, z, Math.cos(a) * v, 1.2 + Math.random(), Math.sin(a) * v, 0.34, 0.15, c, 6);
      }
      return;
    }
    spawn('sph', 'add', x, 0.5, z, 0, 0, 0, 0.35, r * 0.9, c, 0, r * 5);
    spawn('disc', 'add', x, 0.15, z, 0, 0, 0, 0.45, r * 0.6, c, 0, r * 9);
    sparks(x, 0.6, z, 10, c, 5);
    chips(x, 0.3, z, 8, col('#6a5a48'), 4);
    for (let i = 0; i < Math.round(4 * FXK); i++) spawn('sph', 'amb', x + (Math.random() - 0.5) * r, 0.5, z + (Math.random() - 0.5) * r, (Math.random() - 0.5), 1.2 + Math.random(), (Math.random() - 0.5), 1.1, 0.4, col('#8a8278'), -0.5, 0.9);
  }
  function explodeSoft(x, z, r, kind, c) {
    const R = (a, b) => a + Math.random() * (b - a), out = (n, k, r0, r1, make) => { for (let i = 0; i < Math.round(n * FXK); i++) { const a = (i + Math.random() * 0.7) / Math.round(n * FXK) * TAU, v = R(r0, r1); make(a, Math.cos(a) * v, Math.sin(a) * v, i); } };
    const add = (tile, ...q) => spawn(tile, 'light', ...q), mist = (tile, ...q) => spawn(tile, 'mist', ...q);
    if (kind !== 'rock') {
      const ring = 2 * r + 0.6, hot = kind === 'plague' ? { r: 0.4, g: 1, b: 0.15 } : { r: 1, g: 0.5, b: 0.08 }, sm = kind === 'plague' ? { r: 0.07, g: 0.14, b: 0.05 } : { r: 0.09, g: 0.075, b: 0.07 };
      add(6, x, 0.7, z, 0, 0, 0, 0.2, 1.1, hot, 0, 0.6); add(0, x, 0.4, z, 0, 0, 0, 0.45, r * 1.5, c, 0, 0.3);
      spawn('ring', 'add', x, 0.14, z, 0, 0, 0, 0.42, 0.5, c, 0, ring / 0.5 - 1);
      out(7, 0, 0.8, r * 1.9, (a, vx, vz, i) => add(7, x, 0.5, z, vx, R(0.3, 1.6), vz, R(0.3, 0.55), R(0.45, 0.7), Math.random() < 0.4 ? hot : kind === 'plague' ? { r: 0.08, g: 0.6, b: 0.03 } : FIRE[i % 2], 0, 0.8, R(-2, 2)));
      out(4, 0, 0.2, r, (a, vx, vz, i) => mist(1 + i % 2, x, 0.6, z, vx, R(0.8, 1.5), vz, R(0.7, 1.0), 0.6, sm, 0, 1.1, R(-1, 1)));
      out(12, 0, r * 2.2, r * 3.4, (a, vx, vz) => spawn(0, 'spark', x, 0.4, z, vx, R(1, 2.8), vz, R(0.25, 0.5), R(0.1, 0.17), hot, 7));
      return;
    }
    add(6, x, 0.7, z, 0, 0, 0, 0.16, r * 1.3, c, 0, 0.4); add(0, x, 0.4, z, 0, 0, 0, 0.35, r * 1.6, c, 0, 0.4);
    const d = col(DUST[R3.theme] || '#b8a88a'), dust = { r: d.r * 0.62, g: d.g * 0.62, b: d.b * 0.62 }, dark = { r: d.r * 0.3, g: d.g * 0.3, b: d.b * 0.32 };
    out(11, 0, r * 1.2, r * 2.4, (a, vx, vz, i) => mist(1 + i % 2, x, 0.35, z, vx, R(0.2, 0.9), vz, R(0.8, 1.4), 0.55, dust, 0, 1.6, R(-1, 1)));
    out(5, 0, 0, 0.7, (a, vx, vz, i) => mist(1 + i % 2, x, 0.5, z, vx, R(2, 4), vz, R(0.7, 1.1), 0.5, dark, 2.2, 1.7, R(-1, 1)));
    sparks(x, 0.6, z, 8, c, 5); chips(x, 0.3, z, 14, col('#6a5a48'), 4.5); chips(x, 0.3, z, 6, col('#3a3028'), 3);
  }
  // a raised skeleton: green glow and a ring on the ground, earth and bone thrown up, green motes rising
  const RAISE_C = '#9dff9a';
  function raiseFx(x, z) {
    const c = col(RAISE_C);
    spawn('disc', 'add', x, 0.06, z, 0, 0, 0, WM.RAISE_TIME + 0.3, 0.6, c, 0, 1.6);
    spawn('ring', 'add', x, 0.1, z, 0, 0, 0, 0.9, 0.5, c, 0, 3.4);
    spawn('ring', 'add', x, 0.1, z, 0, 0, 0, WM.RAISE_TIME, 0.4, c, 0, 2.2);
    spawn('sph', 'add', x, 0.5, z, 0, 0, 0, 0.6, 0.5, c, 0, 1.2);
    for (let i = 0; i < Math.round(22 * FXK); i++) {
      const a = Math.random() * TAU, rr = Math.random() * 0.45;
      spawn('gem', 'glow', x + Math.cos(a) * rr, 0.15, z + Math.sin(a) * rr, Math.cos(a) * 0.4, 1.6 + Math.random() * 1.8, Math.sin(a) * 0.4, 0.9 + Math.random() * (WM.RAISE_TIME - 0.4), 0.07 + Math.random() * 0.05, c, -1.5);
    }
    chips(x, 0.15, z, 9, col('#5a4a3a'), 2.6);
    chips(x, 0.15, z, 5, col('#e8e0cc'), 2.2);
  }
  // ---- the player's spells: soft painted light on the ground, drifting mist, and real-looking lightning
  // Decals lie on the ground, puffs face the camera. Both are handed out anew each frame.
  let soft = null;
  function softInit() {
    const tex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256); draw(x); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
    const radial = (x, stops, r) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r || 254); for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(-256, -256, 512, 512); };
    const R = (a, b) => a + Math.random() * (b - a);
    soft = { mist: new T.Group(), ground: new T.Group(), puffs: [], decals: [], np: 0, nd: 0, tex: {
      glow: tex((x) => radial(x, [[0, 1], [0.25, 0.62], [0.55, 0.2], [1, 0]])),
      puff: tex((x) => { for (let i = 0; i < 26; i++) { const a = R(0, TAU), d = R(0, 105); x.save(); x.translate(Math.cos(a) * d, Math.sin(a) * d); const r = R(60, 130), g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore(); } }),
      // a wave front: bright at the rim, trailing off inwards in uneven streaks
      wave: tex((x) => {
        radial(x, [[0, 0], [0.45, 0.02], [0.72, 0.16], [0.88, 0.5], [0.94, 0.95], [0.965, 0.7], [1, 0]]);
        x.globalCompositeOperation = 'destination-out'; x.filter = 'blur(7px)';
        for (let i = 0; i < 90; i++) { const a = R(0, TAU), w = R(0.01, 0.06); x.fillStyle = `rgba(0,0,0,${R(0.1, 0.55)})`; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R(190, 238), a, a + w); x.fill(); }
      }),
      // rime: feathers of ice growing out from the middle
      frost: tex((x) => {
        radial(x, [[0, 0.5], [0.5, 0.4], [0.8, 0.2], [1, 0]]);
        x.lineCap = 'round';
        const fern = (px, py, a, L, w, d) => {
          let X = px, Y = py;
          for (let i = 0; i < 7; i++) {
            const nx = X + Math.cos(a) * L / 7, ny = Y + Math.sin(a) * L / 7, fade = Math.max(0, 1 - Math.hypot(nx, ny) / 250);
            x.strokeStyle = `rgba(255,255,255,${0.75 * Math.min(1, fade * 2.2)})`; x.lineWidth = w * (1 - i / 9); x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke();
            X = nx; Y = ny; a += R(-0.09, 0.09);
            if (d && i) for (const q of [-1, 1]) fern(X, Y, a + q * R(0.75, 1.05), L * 0.3 * (1 - i / 9), w * 0.55, d - 1);
          }
        };
        for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + R(-0.12, 0.12), d = R(5, 60); fern(Math.cos(a) * d, Math.sin(a) * d, a, R(130, 190), 4, 2); }
      }),
      scorch: tex((x) => { radial(x, [[0, 0.95], [0.3, 0.7], [0.6, 0.22], [1, 0]], 200); for (let i = 0; i < 40; i++) { const a = R(0, TAU), L = R(110, 245); x.strokeStyle = `rgba(255,255,255,${R(0.1, 0.4)})`; x.lineWidth = R(2, 9); x.beginPath(); x.moveTo(Math.cos(a) * 40, Math.sin(a) * 40); x.lineTo(Math.cos(a) * L, Math.sin(a) * L); x.stroke(); } }),
    } };
    soft.geo = new T.PlaneGeometry(2, 2); soft.geo.rotateX(-Math.PI / 2);
    scene.add(soft.ground, soft.mist);
  }
  const mq = {}, ma = {}, mb = {};
  // a painted patch around a battlefield point, following the bend of the road
  function decal(tex, gx, gy, r, c, alpha, add, turn, lift) {
    if (alpha <= 0.004 || r <= 0) return;
    let m = soft.decals[soft.nd];
    if (!m) { m = new T.Mesh(soft.geo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.matrixAutoUpdate = false; m.frustumCulled = false; soft.decals.push(m); soft.ground.add(m); }
    m.renderOrder = 5 + soft.nd++; m.visible = true;
    const M = m.material, bl = add ? T.AdditiveBlending : T.NormalBlending;
    if (M.map !== soft.tex[tex] || M.blending !== bl) { M.map = soft.tex[tex]; M.blending = bl; M.needsUpdate = true; }
    M.color.copy(col(c)); M.opacity = Math.min(1, alpha);
    map(gx, gy, mq); map(gx + 30, gy, ma); map(gx, gy + 30, mb);
    const k = r / 30, cs = Math.cos(turn || 0), sn = Math.sin(turn || 0);
    const ax = (ma.x - mq.x) * k, az = (ma.z - mq.z) * k, bx = (mb.x - mq.x) * k, bz = (mb.z - mq.z) * k;
    m.matrix.set(ax * cs + bx * sn, 0, bx * cs - ax * sn, mq.x, 0, 1, 0, 0.09 + (lift || 0) + soft.nd * 0.004, az * cs + bz * sn, 0, bz * cs - az * sn, mq.z, 0, 0, 0, 1);
    m.matrixWorldNeedsUpdate = true;
  }
  function puff(tex, x, y, z, size, c, alpha, add, turn) {
    if (alpha <= 0.004 || soft.np > 150) return;
    let m = soft.puffs[soft.np];
    if (!m) { m = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false })); soft.puffs.push(m); soft.mist.add(m); }
    soft.np++; m.visible = true; m.renderOrder = 40;
    const M = m.material, bl = add ? T.AdditiveBlending : T.NormalBlending;
    if (M.map !== soft.tex[tex] || M.blending !== bl) { M.map = soft.tex[tex]; M.blending = bl; M.needsUpdate = true; }
    M.color.copy(col(c)); M.opacity = Math.min(1, alpha); M.rotation = turn || 0;
    m.position.set(x, y, z); m.scale.set(size, size, 1);
  }
  const puffs = []; // wisps the soldiers ask for, drawn with the effects
  const mended = new WeakMap(); // soldiers a healing spell has just reached: when, in battle time
  const hash = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  function spellStart(e, x, z, r, now) {
    if (e.k === 'heal') { for (const u of e.who || []) mended.set(u, now); return; }
    if (e.k !== 'bolt') return;
    shake = Math.max(shake, 0.6);
    const c = col('#cfe0ff');
    sparks(x, 0.5, z, 34, c, 7); chips(x, 0.3, z, 16, col('#4a3c30'), 5);
    e.path = boltPath(e.x + e.y * 3);
  }
  // each frame while a spell lasts
  function spellGround(e, x, z, r) {
    const t = e.t, ease = (v) => 1 - (1 - Math.min(1, v)) ** 3, out = (a, b) => Math.max(0, Math.min(1, (b - t) / (b - a)));
    if (e.k === 'bolt') {
      const f = boltLight(t);
      decal('scorch', e.x, e.y, 62, '#120c0a', 0.75 * out(1.6, e.life), false, e.x);
      decal('glow', e.x, e.y, 210, '#7f98ff', f * 0.5, true);
      decal('glow', e.x, e.y, 60, '#ffffff', f * 0.8, true);
      puff('glow', x, 1.1, z, 4.5 * (0.7 + f * 0.5), '#a9bcff', f * 0.7, true);
      for (let i = 0; i < 9; i++) { const k = Math.min(1, t / (1.5 + hash(i) * 1.1)), a = hash(i + 40) * TAU, d = hash(i + 9) * 0.9; puff('puff', x + Math.cos(a) * d * (1 + k), 0.4 + k * (1.8 + hash(i + 3) * 1.6), z + Math.sin(a) * d * (1 + k), 1.5 + k * 2.6, i % 3 ? '#4c4650' : '#77707c', 0.6 * Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.7 * (1 - k * 0.5), false, a + k); }
      return;
    }
    const heal = e.k === 'heal', deep = heal ? '#19c765' : '#2f9cf0', pale = heal ? '#c4ffd2' : '#dcf4ff';
    // the wave: like a mage's blast, a front that sweeps out to the edge, a second fainter one behind it
    for (const [d0, a] of [[0, 1], [0.16, 0.5]]) {
      const w = t - d0; if (w < 0 || w > 0.85) continue;
      const R0 = e.r * 1.06 * ease(w / 0.6), fade = Math.min(1, w * 14) * (1 - Math.max(0, (w - 0.4) / 0.45));
      decal('wave', e.x, e.y, R0, deep, a * 0.95 * fade, false, e.x + d0 * 9);
      decal('wave', e.x, e.y, R0, pale, a * 0.3 * fade, true, e.y);
    }
    decal('glow', e.x, e.y, e.r * 0.7, pale, Math.max(0, 1 - t / 0.3) * 0.5, true);
    if (heal) {
      decal('glow', e.x, e.y, e.r * 1.15, '#1fd36c', 0.5 * Math.min(1, t * 6) * out(0.7, e.life), false);
      const n = Math.round(26 * FXK);
      for (let i = 0; i < n; i++) { // motes of light rising through the group, one after another
        const st = hash(i) * 0.8, k = (t - st) / 1.1; if (k <= 0 || k >= 1) continue;
        const a = hash(i + 60) * TAU + k * 1.6, d = Math.sqrt(hash(i + 30)) * r * 0.92, s = 0.32 + hash(i + 90) * 0.4;
        const mx = x + Math.cos(a) * d, mz = z + Math.sin(a) * d, my = 0.2 + k * (2 + hash(i + 7) * 1.6), al = Math.sin(k * Math.PI);
        puff('glow', mx, my, mz, s * 2.4, '#27dd74', al * 0.75, false); puff('glow', mx, my, mz, s, '#f0ffe8', al, true);
      }
    } else {
      const grow = ease(t / 0.55), melt = out(e.life - 0.8, e.life);
      decal('glow', e.x, e.y, e.r * 1.12 * grow, '#5fb4ee', 0.5 * melt, false);
      decal('frost', e.x, e.y, e.r * 1.1 * grow, '#ffffff', 0.95 * melt, false, e.x);
      const n = Math.round(24 * FXK);
      for (let i = 0; i < n; i++) { // cold mist creeping over the ground
        const a = hash(i) * TAU + t * (hash(i + 5) - 0.5) * 0.5, d = (0.25 + 0.8 * Math.sqrt(hash(i + 30))) * r * ease(t / 0.8);
        puff('puff', x + Math.cos(a) * d, 0.35 + hash(i + 70) * 0.6 + t * 0.1, z + Math.sin(a) * d, 2.2 + hash(i + 12) * 1.8 + t * 0.3, i % 2 ? '#eaf8ff' : '#bfe4fb', (0.2 + 0.28 * hash(i + 21)) * Math.min(1, t * 4) * melt, false, a + t * 0.15);
      }
      if (Math.random() < 0.35 * FXK && melt === 1) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; spawn('gem', 'glow', x + Math.cos(a) * d, 1.6 + Math.random() * 1.6, z + Math.sin(a) * d, 0.2, -0.5, 0.1, 1.3, 0.06, col('#ffffff'), 0.3); }
    }
  }
  // how bright the lightning is t seconds after it struck: a flash, a flicker, a second stroke, a dying glow
  function boltLight(t) { return t < 0.05 ? 1 : t < 0.1 ? 0.3 : t < 0.17 ? 0.95 : t < 0.21 ? 0.35 : t < 0.27 ? 0.75 : Math.max(0, 0.6 * (1 - (t - 0.27) / 0.3)); }
  // lightning's shape: a channel broken again and again at its midpoints, with branches that thin out.
  // In its own space: x sideways, y from 0 (the cloud) to 1 (the ground), both in shares of its height.
  function boltPath(sd) {
    let q = Math.abs(sd) % 1000 + 1; const rnd2 = () => hash(q++ * 1.37);
    const jag = (a, b, amp, n) => { let p = [a, b]; for (let i = 0; i < n; i++) { const o = [p[0]]; for (let j = 1; j < p.length; j++) { const A = p[j - 1], B = p[j], h = (rnd2() - 0.5) * amp; o.push([(A[0] + B[0]) / 2 + h * (B[1] - A[1] > 0 ? 1 : 0.6), (A[1] + B[1]) / 2 + (rnd2() - 0.5) * amp * 0.25], B); } p = o; amp *= 0.54; } return p; };
    const main = jag([(rnd2() - 0.5) * 0.5, 0], [0, 1], 0.26, 6), arms = [];
    for (let i = 0; i < 8; i++) {
      const at = main[Math.floor((0.12 + 0.72 * (i + rnd2()) / 8) * (main.length - 1))], sg = i % 2 ? 1 : -1, L = (0.12 + rnd2() * 0.24) * (1.1 - at[1] * 0.5), an = 0.35 + rnd2() * 0.75;
      const arm = jag(at, [at[0] + sg * Math.sin(an) * L, at[1] + Math.cos(an) * L], L * 0.4, 5); arms.push([arm, 0.45]);
      if (i % 2) { const b = arm[Math.floor(arm.length * 0.5)]; arms.push([jag(b, [b[0] + sg * L * 0.5, b[1] + L * 0.25], L * 0.25, 4), 0.25]); }
    }
    return { main, arms };
  }
  const WHITE1 = { r: 1, g: 1, b: 0.9 };
  function stepFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.age += dt;
      if (f.age >= f.life) { fx[i] = fx[fx.length - 1]; fx.pop(); continue; }
      f.vy -= f.grav * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      if (f.y < 0.08 && f.grav > 0) { f.y = 0.08; f.vy *= -0.3; f.vx *= 0.5; f.vz *= 0.5; f.spin *= 0.5; }
      f.r += f.spin * dt;
      const k = f.age / f.life, s = f.size + f.grow * k * f.size;
      if (f.kind === 'light') { const a = (1 - k) * (1 - k * 0.3); if (f.geo === 7) WM.World.burn(7, f.x, f.y, f.z, s, f.c, a, f.r); else WM.World.fx(f.geo, f.x, f.y, f.z, s, f.c, a, f.r, true); }
      else if (f.kind === 'mist') WM.World.fx(f.geo, f.x, f.y, f.z, s, f.c, 0.75 * Math.min(1, k * 9) * (1 - k), f.r);
      else if (f.kind === 'spark') { WM.World.fx(0, f.x, f.y, f.z, s * (1 - k * 0.5), f.c, 1, 0, true); WM.World.fx(0, f.x, f.y, f.z, s * 0.4 * (1 - k * 0.5), WHITE1, 1, 0, true); }
      else if (f.kind === 'add') { const a = 1 - k; prim(f.geo, 'add', f.x, f.y, f.z, s, f.geo === 'disc' ? 0.04 : s, s, 0, null, f.c.r * a * 0.8, f.c.g * a * 0.8, f.c.b * a * 0.8); }
      else { const sz = f.kind === 'glow' ? s * (1 - k * 0.6) : f.kind === 'amb' && f.grow ? s * Math.sin(Math.min(1, k * 1.2) * Math.PI) : s; prim(f.geo, f.kind, f.x, f.y, f.z, sz, sz, sz, f.r, f.c, 0, 0, 0, f.r * 0.7); }
    }
  }
  // soldiers who die topple over and sink into the ground instead of vanishing
  const corpses = [];
  const DUST = { autumn: '#d8a86a', forest: '#b8a88a', haunted: '#7a7488' };
  R3._fx = fx; R3._corpses = corpses;

  const yardGrids = [];
  let yardFade = 0;
  // persist false: a map for one battle only (the daily challenge); the player's own choice stays
  R3.setTheme = function (name, persist) {
    if (!THEMES[name]) return;
    if (persist !== false) { R3.ownTheme = name; try { localStorage.setItem('wm-map', name); } catch (e) { /* ignore */ } }
    if (name === R3.theme) return;
    R3.theme = name;
    if (R3.ready) buildTerrain();
  };
  // the time of day follows the battle clock: a sunny afternoon, a golden sunset, a blue moonlit night,
  // a pink dawn, and around again (a full day is ten minutes; the first minute is always daytime)
  const DAY = [
    { u: 0.00, c: [1, 1, 1], i: 1, el: 52, h: 1, ht: [1, 1, 1], bg: [1, 1, 1], night: 0 },
    { u: 0.34, c: [1, 1, 1], i: 1, el: 46, h: 1, ht: [1, 1, 1], bg: [1, 1, 1], night: 0 },
    { u: 0.46, c: [1.3, 0.66, 0.36], i: 0.95, el: 16, h: 0.8, ht: [1.08, 0.82, 0.78], bg: [1.12, 0.72, 0.62], night: 0 },
    { u: 0.55, c: [1.1, 0.45, 0.42], i: 0.45, el: 12, h: 0.62, ht: [0.85, 0.7, 0.95], bg: [0.62, 0.46, 0.62], night: 0.4 },
    { u: 0.63, c: [0.62, 0.74, 1.1], i: 0.5, el: 42, h: 0.58, ht: [0.7, 0.76, 0.98], bg: [0.38, 0.41, 0.58], night: 1 },
    { u: 0.84, c: [0.62, 0.74, 1.1], i: 0.5, el: 42, h: 0.58, ht: [0.7, 0.76, 0.98], bg: [0.38, 0.41, 0.58], night: 1 },
    { u: 0.93, c: [1.25, 0.78, 0.72], i: 0.7, el: 14, h: 0.75, ht: [1.0, 0.85, 0.9], bg: [1.0, 0.76, 0.76], night: 0.2 },
    { u: 1.00, c: [1, 1, 1], i: 1, el: 52, h: 1, ht: [1, 1, 1], bg: [1, 1, 1], night: 0 },
  ];
  const DAYLEN = 600, cur = { c: [1, 1, 1], ht: [1, 1, 1], bg: [1, 1, 1], i: 1, el: 52, h: 1, night: 0 };
  let sunEl = 52;
  R3.dayAt = null; // for testing: a fixed point of the day 0..1
  function dayLight(t) {
    const th = THEMES[R3.theme] || THEMES.autumn;
    const u = R3.dayAt != null ? R3.dayAt : (t / DAYLEN + 0.1) % 1;
    let a = DAY[0], b = DAY[1];
    for (let k = 0; k < DAY.length - 1; k++) if (u >= DAY[k].u && u <= DAY[k + 1].u) { a = DAY[k]; b = DAY[k + 1]; break; }
    let f = (u - a.u) / Math.max(1e-6, b.u - a.u); f = f * f * (3 - 2 * f);
    const L = (x, y) => x + (y - x) * f;
    for (const k of ['c', 'ht', 'bg']) for (let j = 0; j < 3; j++) cur[k][j] = L(a[k][j], b[k][j]);
    cur.i = L(a.i, b.i); cur.el = L(a.el, b.el); cur.h = L(a.h, b.h); cur.night = L(a.night, b.night);
    // the haunted land is already dim and blue: its day changes only half as much
    if (R3.theme === 'haunted') {
      for (const k of ['c', 'ht', 'bg']) for (let j = 0; j < 3; j++) cur[k][j] = 1 + (cur[k][j] - 1) * 0.5;
      cur.i = 1 + (cur.i - 1) * 0.5; cur.h = 1 + (cur.h - 1) * 0.5;
    }
    const bg = col(th.bg), sc = col(th.sunC), sky = col(th.sky), grd = col(th.grd);
    scene.background.setRGB(bg.r * cur.bg[0], bg.g * cur.bg[1], bg.b * cur.bg[2]);
    scene.fog.color.copy(scene.background);
    sun.color.setRGB(sc.r * cur.c[0], sc.g * cur.c[1], sc.b * cur.c[2]); sun.intensity = th.sunI * cur.i;
    hemi.color.setRGB(sky.r * cur.ht[0], sky.g * cur.ht[1], sky.b * cur.ht[2]);
    hemi.groundColor.setRGB(grd.r * cur.ht[0], grd.g * cur.ht[1], grd.b * cur.ht[2]);
    hemi.intensity = th.hemi * cur.h;
    sunEl = cur.el;
    R3.night = cur.night;
    const ei = 0.35 + 0.65 * Math.min(1, cur.i);
    if (MAT.metal) MAT.metal.envMapIntensity = ei;
    if (waterMat) waterMat.envMapIntensity = ei * 0.55;
  }
  // ---- weather: drawn anew for each battle, for looks only (the simulation never sees it) -------
  R3.WEATHER = ['clear', 'rain', 'fog', 'snow'];
  R3.weather = 'clear';
  R3.pickWeather = function () {
    const f = (location.search.match(/[?&]wx=(\w+)/) || [])[1];
    const r = Math.random();
    R3.weather = R3.WEATHER.includes(f) ? f : r < 0.45 ? 'clear' : r < 0.65 ? 'rain' : r < 0.85 ? 'fog' : 'snow';
  };
  // how much each kind greys the sky and dims the sun, and how close the haze comes
  const WX = { clear: { k: 0, near: 1, far: 1 }, rain: { k: 0.4, near: 0.85, far: 0.82, grey: [0.58, 0.62, 0.68] }, fog: { k: 0.55, near: 0.3, far: 0.55, grey: [0.7, 0.72, 0.74] }, snow: { k: 0.3, near: 0.9, far: 0.9, grey: [0.88, 0.9, 0.96] } };
  function weatherLight() {
    const w = WX[R3.weather] || WX.clear;
    if (!w.k) return;
    const c = scene.background;
    c.setRGB(c.r + (w.grey[0] - c.r) * w.k, c.g + (w.grey[1] - c.g) * w.k, c.b + (w.grey[2] - c.b) * w.k);
    scene.fog.color.copy(c);
    sun.intensity *= 1 - w.k * 0.55;
  }
  let wx = null, wxOb = null;
  function weatherMesh(kind) {
    if (wx && wx.kind === kind) return wx;
    if (wx) { scene.remove(wx.mesh); wx.mesh.geometry.dispose(); wx.mesh.material.dispose(); wx = null; }
    if (kind !== 'rain' && kind !== 'snow') return null;
    const rain = kind === 'rain', n = Math.round((rain ? 700 : 500) * FXK);
    const geo = rain ? new T.BoxGeometry(0.03, 0.8, 0.03) : new T.IcosahedronGeometry(0.07, 0);
    const mat = new T.MeshBasicMaterial({ color: rain ? 0xc4d4ff : 0xffffff, transparent: true, opacity: rain ? 0.42 : 0.9, depthWrite: false });
    const mesh = new T.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false; mesh.renderOrder = 5;
    scene.add(mesh);
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < pts.length; i++) pts[i] = Math.random();
    return (wx = { mesh, kind, pts, n });
  }
  // rain or snow falls in a box that travels with the camera
  function drawWeather(dt) {
    const w = weatherMesh(R3.weather);
    if (!w) return;
    const ob = wxOb || (wxOb = new T.Object3D()), B = camD * 0.85, Hh = camD * 0.65, rain = w.kind === 'rain';
    const fall = ((rain ? 24 : 2.4) * dt) / Hh, rt = performance.now() / 1000, P = w.pts;
    for (let i = 0; i < w.n; i++) {
      const j = i * 3;
      let y = P[j + 1] - fall * (0.75 + 0.5 * P[j + 2]);
      if (y < 0) y += 1;
      P[j + 1] = y;
      const sway = rain ? (1 - y) * 0.9 : Math.sin(rt * 0.9 + i) * 0.7;
      ob.position.set(camT.x + (P[j] - 0.5) * 2 * B + sway, y * Hh, camT.z + (P[j + 2] - 0.5) * 2 * B);
      if (rain) ob.rotation.set(0, 0, 0.16); else ob.rotation.set(rt + i, rt * 0.7, 0);
      ob.updateMatrix(); w.mesh.setMatrixAt(i, ob.matrix);
    }
    w.mesh.instanceMatrix.needsUpdate = true;
  }
  function applyLights(th) {
    scene.background = col(th.bg).clone();
    scene.fog.color = col(th.bg).clone();
    hemi.color = col(th.sky).clone(); hemi.groundColor = col(th.grd).clone(); hemi.intensity = th.hemi;
    sun.color = col(th.sunC).clone(); sun.intensity = th.sunI;
    renderer.toneMappingExposure = th.exposure;
  }

  function buildTerrain() {
    const th = THEMES[R3.theme] || THEMES.autumn;
    if (terrain) {
      scene.remove(terrain);
      terrain.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    terrain = new T.Group(); R3._terrain = terrain;
    scene.add(terrain);
    applyLights(th);
    buildEnv(th);
    seed = 7;
    const hd = WM.World && WM.World.on() && WM.World.want('scenery') ? WM.World : null; if (WM.World) WM.World.still.length = 0; // detailed land
    terrain.userData.hd = !!hd;
    const add = (m) => { terrain.add(m); return m; };
    let geo = new T.PlaneGeometry(BOX.x1 - BOX.x0, BOX.z1 - BOX.z0, Math.round((BOX.x1 - BOX.x0) / (hd ? 1.5 : 2.2)), Math.round((BOX.z1 - BOX.z0) / (hd ? 1.5 : 2.2)));
    if (!hd) geo = geo.toNonIndexed(); // flat facets on the plain land, rounded hills on the detailed one
    geo.rotateX(-Math.PI / 2);
    geo.translate((BOX.x0 + BOX.x1) / 2, 0, (BOX.z0 + BOX.z1) / 2);
    const pos = geo.attributes.position, cols = [];
    const cA = col(th.ground[0]), cB = col(th.ground[1]), cC = col(th.ground[2]), tmp = new T.Color();
    const hc = new Map();
    const height = (x, z) => {
      const key = Math.round(x * 100) + ',' + Math.round(z * 100);
      let h = hc.get(key);
      if (h != null) return h;
      const l = laneOff(x, z), d = Math.abs(l.off);
      h = (Math.sin(x * 0.21) + Math.cos(z * 0.27 + x * 0.05)) * 0.55 + Math.sin(x * 0.07 + z * 0.11) * 0.9;
      h = Math.max(0, h) * Math.min(1, Math.max(0, (d - 17) / 8));
      if (l.s < 20 || l.s > LEN - 20) h *= Math.min(1, Math.max(0, (d - 18) / 10));
      if (d > 30) h += (d - 30) * 0.3;
      if (l.s < -4) h += (-4 - l.s) * 0.3; else if (l.s > LEN + 4) h += (l.s - LEN - 4) * 0.3;
      // the stream bed
      if (l.s > STREAM.s0 - 3 && l.s < STREAM.s1 + 3) {
        const w = streamW(Math.max(STREAM.s0, Math.min(STREAM.s1, l.s))), dd = Math.abs(l.off - streamOff(l.s));
        if (w > 0.05 && dd < w + 2.2) {
          const k = Math.min(1, Math.max(0, (dd - w) / 2.2));
          h = h * k * k - 0.9 * (w / STREAM.half) * (1 - Math.max(0, Math.min(1, (dd - w) / 1.4)) ** 2);
        }
      }
      hc.set(key, h);
      return h;
    };
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    if (hd) for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), n = (Math.sin(x * 0.09 + z * 0.05) + Math.sin(z * 0.13 - x * 0.04) + 2) / 4;
      tmp.copy(cB).lerp(n < 0.5 ? cA : cC, Math.abs(n - 0.5) * 2); cols.push(tmp.r, tmp.g, tmp.b);
    } else for (let i = 0; i < pos.count; i += 3) {
      const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const n = (Math.sin(x * 0.09 + z * 0.05) + Math.sin(z * 0.13 - x * 0.04) + 2) / 4;
      tmp.copy(cB).lerp(n < 0.5 ? cA : cC, Math.abs(n - 0.5) * 2);
      const j = 1 + (rnd() - 0.5) * 0.06;
      for (let k = 0; k < 3; k++) cols.push(tmp.r * j, tmp.g * j, tmp.b * j);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const ground = add(new T.Mesh(geo, hd ? hd.land(th.land || { a: 12, size: 2.6 }) : fogify(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }))));
    ground.receiveShadow = true;

    // the road: ribbons with soft, wavy edges between the two territories
    const ribbon = (half, y, color, wob) => {
      const v = [], c = [], cc = col(color), a = {}, b = {}, a2 = {}, b2 = {};
      const step = 0.8;
      for (let s = ROAD_S[0]; s < ROAD_S[1]; s += step) {
        const s2 = Math.min(ROAD_S[1], s + step);
        const wa = half * (1 + wob * Math.sin(s * 0.7) + wob * 0.6 * Math.sin(s * 1.9)), wb = half * (1 + wob * Math.sin(s2 * 0.7) + wob * 0.6 * Math.sin(s2 * 1.9));
        map(s * U, WM.KEEP_Y - wa * U, a); map(s * U, WM.KEEP_Y + wa * U, b);
        map(s2 * U, WM.KEEP_Y - wb * U, a2); map(s2 * U, WM.KEEP_Y + wb * U, b2);
        v.push(a.x, y, a.z, b.x, y, b.z, a2.x, y, a2.z, b.x, y, b.z, b2.x, y, b2.z, a2.x, y, a2.z);
        for (let k = 0; k < 6; k++) c.push(cc.r, cc.g, cc.b);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      add(new T.Mesh(g, fogify(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })))).receiveShadow = true;
    };
    if (hd) {
      // the detailed road: trodden earth, darker and stonier at the sides, with worn ragged edges
      const v = [], c = [], ix = [], q = {}, nx = 28, half = LANE_HALF + 2.6, c0 = col(th.road[0]), c1 = col(th.road[1]), c2 = col(th.road[2]); let rows = 0;
      for (let s = ROAD_S[0]; s <= ROAD_S[1] + 0.01; s += 1.0, rows++) for (let i = 0; i <= nx; i++) {
        const u = i / nx * 2 - 1, off = u * half, e = Math.min(1, Math.max(0, (half - Math.abs(off)) / 2.6)), end = Math.min(1, Math.max(0, Math.min(s - ROAD_S[0], ROAD_S[1] - s) / 3));
        map(s * U, WM.KEEP_Y + off * U, q); v.push(q.x, 0.04, q.z);
        const near = Math.min(half, Math.abs(laneOff(q.x, q.z).off)), k = Math.min(1, near / half * 1.25 + 0.1 * Math.sin(q.x * 0.19 + q.z * 0.27) + 0.08 * Math.sin(q.x * 0.41 - q.z * 0.33) + 0.1), rut = 1 - 0.1 * Math.exp(-((Math.abs(off) - 3.2) ** 2) / 1.2);
        tmp.copy(k < 0.5 ? c2 : c1).lerp(k < 0.5 ? c1 : c0, k < 0.5 ? k * 2 : (k - 0.5) * 1.2).lerp(c1, 0.35).multiplyScalar(rut * 0.92); c.push(tmp.r, tmp.g, tmp.b, Math.min(e, end));
      }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 4)); g.setIndex(ix);
      g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      const m = add(new T.Mesh(g, hd.land({ a: 13, size: 4.2, edge: 1, soft: 0.6 }))); m.receiveShadow = true; m.renderOrder = 0;
    } else {
    ribbon(LANE_HALF + 1.6, 0.03, th.road[0], 0.05);
    ribbon(LANE_HALF + 0.6, 0.05, th.road[1], 0.04);
    ribbon(LANE_HALF * 0.45, 0.06, th.road[2], 0.18);
    }

    // the two territories: a patch of trodden earth with a ragged, natural edge that fades
    // into the land, and a faint grid scratched into it to show where each building goes
    // The grid only shows while you are placing a building (see yardGrids in render).
    const o = {}, yardCols = th.yard;
    yardGrids.length = 0;
    for (const s of [0, 1]) {
      const zx = WM.ZONE_X[s], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL, zy = WM.ZONE_TOP;
      const M = 70, STEP = 10, nx = Math.ceil((zw + 2 * M) / STEP), ny = Math.ceil((zh + 2 * M) / STEP);
      const yA = col(yardCols[0]), yB = col(yardCols[1]), yC = col(yardCols[2]), tmp = new T.Color();
      const v = [], c = [], idx = [];
      for (let iy = 0; iy <= ny; iy++) for (let ix = 0; ix <= nx; ix++) {
        const lx = zx - M + ix * STEP, ly = zy - M + iy * STEP;
        // how far outside the build rectangle, against a wobbly edge
        const dx = Math.max(zx - lx, 0, lx - zx - zw), dy = Math.max(zy - ly, 0, ly - zy - zh), d = Math.hypot(dx, dy);
        const wob = 26 + 16 * Math.sin(lx * 0.031 + ly * 0.017 + s * 3) + 12 * Math.sin(ly * 0.053 - lx * 0.021) + 8 * Math.sin((lx + ly) * 0.11);
        let a = 1 - Math.min(1, Math.max(0, (d - wob + 14) / 28));
        a = a * a * (3 - 2 * a);
        map(lx, ly, o);
        v.push(o.x, Math.max(0, height(o.x, o.z)) + 0.045, o.z);
        const n = (Math.sin(lx * 0.045 + ly * 0.02) + Math.sin(ly * 0.07 - lx * 0.03) + 2) / 4, j = 1 + (rnd() - 0.5) * 0.08;
        tmp.copy(yB).lerp(n < 0.5 ? yA : yC, Math.abs(n - 0.5) * 2);
        c.push(tmp.r * j, tmp.g * j, tmp.b * j, a * 0.92);
      }
      for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
        const k = iy * (nx + 1) + ix;
        idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c, 4));
      g.setIndex(idx); g.computeVertexNormals();
      const ym = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      ym.userData.grain = 'world';
      const yard = add(new T.Mesh(g, hd ? hd.land({ a: 13, size: 3.2, edge: 2, soft: 0.8 }) : fogify(ym)));
      yard.receiveShadow = true; yard.renderOrder = 1;
      // the grid: thin dark lines along the cell edges, a little fainter at the outer edge
      const gv = [], gc = [], lw = 2.2, gcol = col(th.yardLine);
      const seg = (x0, y0, x1, y1, al) => {
        const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 15));
        for (let k = 0; k < n; k++) {
          if (k % 2) continue; // dashed, like chalk marks
          const ax = x0 + (x1 - x0) * k / n, ay = y0 + (y1 - y0) * k / n, bx = x0 + (x1 - x0) * (k + 1) / n, by = y0 + (y1 - y0) * (k + 1) / n;
          const px = (y1 - y0) ? lw : 0, py = (x1 - x0) ? lw : 0;
          const q = [[ax - px, ay - py], [bx - px, by - py], [bx + px, by + py], [ax + px, ay + py]].map(([qx, qy]) => { map(qx, qy, o); return [o.x, Math.max(0, height(o.x, o.z)) + 0.07, o.z]; });
          for (const t of [0, 1, 2, 0, 2, 3]) { gv.push(...q[t]); gc.push(gcol.r, gcol.g, gcol.b, al); }
        }
      };
      for (let cc = 0; cc <= WM.COLS; cc++) seg(zx + cc * WM.CELL, zy, zx + cc * WM.CELL, zy + zh, cc === 0 || cc === WM.COLS ? 0.22 : 0.3);
      for (let r = 0; r <= WM.ROWS; r++) seg(zx, zy + r * WM.CELL, zx + zw, zy + r * WM.CELL, r === 0 || r === WM.ROWS ? 0.22 : 0.3);
      const gg = new T.BufferGeometry();
      gg.setAttribute('position', new T.Float32BufferAttribute(gv, 3));
      gg.setAttribute('color', new T.Float32BufferAttribute(gc, 4));
      const gm = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      gm.opacity = 0;
      const grid = add(new T.Mesh(gg, fogify(gm)));
      grid.renderOrder = 2; grid.visible = false;
      yardGrids[s] = grid;
    }

    // instanced scenery: each kind of thing is one batch
    const inst = (g, mat, list, shadow) => {
      if (!list.length) return;
      const m = add(new T.InstancedMesh(g, fogify(mat), list.length)), ob = new T.Object3D();
      list.forEach((it, i) => {
        ob.position.set(it.x, (it.y || 0) + height(it.x, it.z) - 0.05, it.z); ob.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); ob.scale.set(it.sx || it.s, it.sy || it.s, it.sz || it.s);
        ob.updateMatrix(); m.setMatrixAt(i, ob.matrix);
        if (it.c) m.setColorAt(i, col(it.c));
      });
      m.castShadow = shadow; m.receiveShadow = true;
    };
    const lit = (c) => new T.MeshLambertMaterial(c ? { color: c, flatShading: true } : { flatShading: true });
    const windy = (m, k, base) => { m.userData.wind = [k, base || 0]; return m; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    // places off the road: far = forest, near = scattered things beside the road
    const scatter = (n, tries, minD, zoneM, thin) => {
      const out = [];
      for (let k = 0; k < tries && out.length < n; k++) {
        const x = rr(BOX.x0 + 4, BOX.x1 - 4), z = rr(BOX.z0 + 4, BOX.z1 - 4), l = laneOff(x, z), d = Math.abs(l.off);
        // past the keeps (beyond either end of the road) the country is open to the forest too
        const dEnd = l.s < 0 ? -l.s : l.s > LEN ? l.s - LEN : 0;
        if ((d < minD && dEnd < 4) || inZone(l.s, l.off, zoneM) || nearStream(l.s, l.off, 1.6)) continue;
        if (thin && l.s > -2 && l.s < LEN + 2 && d < 20 && rnd() < thin) continue;
        out.push({ x, z });
      }
      return out;
    };

    const HO = (o) => Object.assign({ height: (x, z) => height(x, z) - 0.05 }, o);
    for (const tr of th.trees) {
      const spots = scatter(Math.round(tr.n * 1.15), tr.n * 12, LANE_HALF + 3.2, 2.5, 0.5);
      const trees = spots.map((p) => ({ x: p.x, z: p.z, s: rr(0.85, 1.4), ry: rnd() * 6, c: pick(tr.leaves) }));
      if (hd) { hd.scatter(add, tr.kind, trees, HO({ shadow: true, sway: 0.035, wind: [0.008, 0] })); continue; }
      const bare = trees.map((t) => ({ ...t, c: null }));
      if (tr.kind === 'birch') {
        const trunk = new T.CylinderGeometry(0.14, 0.2, 4.2, 6); trunk.translate(0, 2.1, 0);
        inst(trunk, windy(lit('#f1ece2'), 0.008), bare, true);
        const leaf = new T.IcosahedronGeometry(1, 0); leaf.scale(0.9, 2.7, 0.9); leaf.translate(0, 4, 0);
        inst(leaf, windy(lit(), 0.012), trees, true);
        const leaf2 = new T.IcosahedronGeometry(0.7, 0); leaf2.scale(1, 1.8, 1); leaf2.translate(0.5, 2.6, 0.3);
        inst(leaf2, windy(lit(), 0.012), trees.filter(() => rnd() < 0.6), true);
      } else if (tr.kind === 'oak') {
        const trunk = new T.CylinderGeometry(0.22, 0.34, 2.8, 6); trunk.translate(0, 1.4, 0);
        inst(trunk, windy(lit('#6b4a2a'), 0.006), bare, true);
        const crown = new T.IcosahedronGeometry(1.7, 0); crown.scale(1, 0.85, 1); crown.translate(0, 3.6, 0);
        inst(crown, windy(lit(), 0.011), trees, true);
        const crown2 = new T.IcosahedronGeometry(1.1, 0); crown2.translate(0.9, 3.0, 0.5);
        inst(crown2, windy(lit(), 0.011), trees.map((t) => ({ ...t, c: pick(tr.leaves) })), true);
      } else if (tr.kind === 'pine') {
        const trunk = new T.CylinderGeometry(0.16, 0.24, 1.6, 6); trunk.translate(0, 0.8, 0);
        inst(trunk, windy(lit('#5a3c22'), 0.006), bare, true);
        for (const [r, h, y] of [[1.6, 2.2, 2.2], [1.25, 1.9, 3.4], [0.85, 1.6, 4.5]]) {
          const c = new T.ConeGeometry(r, h, 7); c.translate(0, y, 0);
          inst(c, windy(lit(), 0.009), trees, true);
        }
      } else if (tr.kind === 'dead') {
        const trunk = new T.CylinderGeometry(0.1, 0.3, 4.4, 5); trunk.translate(0, 2.2, 0);
        inst(trunk, windy(lit(), 0.004), trees.map((t) => ({ ...t, rz: rr(-0.12, 0.12) })), true);
        for (const [a, y, l, tilt] of [[0, 2.6, 1.6, 0.9], [2.2, 3.2, 1.3, 0.8], [4.2, 2.0, 1.2, 1.0], [1.1, 3.8, 0.9, 0.6]]) {
          const b = new T.CylinderGeometry(0.03, 0.08, l, 4); b.translate(0, l / 2, 0); b.rotateZ(-tilt); b.rotateY(a); b.translate(0, y, 0);
          inst(b, windy(lit(), 0.006), trees, true);
        }
      }
    }
    // grass, rocks
    const tufts = [];
    for (let k = 0; k < 4000 && tufts.length < 700; k++) {
      const x = rr(BOX.x0, BOX.x1), z = rr(BOX.z0, BOX.z1), l = laneOff(x, z), d = Math.abs(l.off);
      if (inZone(l.s, l.off, 0.5) || nearStream(l.s, l.off, 0.4)) continue;
      if (d < LANE_HALF + 0.8 && l.s > -3 && l.s < LEN + 3 && rnd() < 0.85) continue;
      tufts.push({ x, z, s: rr(0.35, 0.7), ry: rnd() * 6, rz: rr(-0.3, 0.3), c: pick(th.tufts) });
    }
    if (hd) {
      const more = tufts.slice(); for (const t of tufts) for (let i = 0; i < 2; i++) { const x = t.x + rr(-0.9, 0.9), z = t.z + rr(-0.9, 0.9), l = laneOff(x, z); if (!inZone(l.s, l.off, 0.3) && !nearStream(l.s, l.off, 0.3)) more.push({ x, z, s: rr(0.4, 0.85), ry: rnd() * 6, c: pick(th.tufts) }); }
      hd.scatter(add, 'tuft', more, HO({ sway: 0.05 }));
    }
    const tg = new T.ConeGeometry(0.18, 1.2, 4); tg.translate(0, 0.5, 0);
    if (!hd) inst(tg, windy(lit(), 0.22), tufts, false);
    const rocks = scatter(70, 900, LANE_HALF + 1.5, 1).map((p) => ({ ...p, s: rr(0.5, 1.6), sy: rr(0.4, 0.9), ry: rnd() * 6, c: pick(th.rocks) }));
    if (hd) hd.scatter(add, 'rock', rocks.map((q) => ({ ...q, sy: q.s * rr(0.8, 1.2) })), HO({ shadow: true })); else inst(new T.DodecahedronGeometry(1, 0), lit(), rocks, true);

    // a green forest: meadow flowers and bushes
    if (th.flowers) {
      const fl = scatter(1600, 9000, LANE_HALF + 1.0, 0.6).map((p) => ({ ...p, y: 0.25, s: rr(0.16, 0.26), ry: rnd() * 6, c: pick(th.flowers) }));
      if (hd) hd.scatter(add, 'flower', fl.filter((_, i) => i % 3 === 0).map((f) => ({ ...f, y: 0, s: rr(0.8, 1.2) })), HO({ sway: 0 }));
      else inst(new T.IcosahedronGeometry(1, 0), windy(new T.MeshLambertMaterial({ flatShading: true, emissive: '#222222' }), 0.5, 0.3), fl, false);
      const stems = fl.map((f) => ({ x: f.x, z: f.z, s: 1, ry: f.ry, c: null }));
      const sg = new T.CylinderGeometry(0.025, 0.025, 0.3, 3); sg.translate(0, 0.12, 0);
      if (!hd) inst(sg, windy(lit('#3f7a2e'), 0.5, 0.0), stems, false);
      const bushes = scatter(220, 3000, LANE_HALF + 2.0, 1.5).map((p) => ({ ...p, y: 0.35, s: rr(0.6, 1.1), sy: rr(0.5, 0.8), ry: rnd() * 6, c: pick(th.bushes) }));
      if (hd) hd.scatter(add, 'bush', bushes.map((q) => ({ ...q, y: 0, sy: q.s })), HO({ shadow: true, sway: 0.03 })); else inst(new T.IcosahedronGeometry(1, 0), windy(lit(), 0.05, 0.4), bushes, true);
    }
    // the haunted land: graves, bones, glowing wisps and mushrooms
    if (th.graves) {
      const graves = scatter(160, 4000, LANE_HALF + 1.8, 1.5).map((p) => ({ ...p, s: rr(0.8, 1.2), ry: rr(-0.4, 0.4), rz: rr(-0.15, 0.15), rx: rr(-0.1, 0.1), c: pick(['#a29eae', '#8e8a9a', '#b0aab8']) }));
      if (hd) hd.scatter(add, 'grave', graves.filter((_, i) => i % 4 !== 3).map((q) => ({ ...q, c: null, rx: 0, rz: q.rz * 0.6 })), HO({ shadow: true }));
      const slabG = new T.BoxGeometry(0.7, 0.9, 0.18); slabG.translate(0, 0.45, 0);
      if (!hd) inst(slabG, lit(), graves, true);
      const topG = new T.CylinderGeometry(0.35, 0.35, 0.18, 8); topG.rotateX(Math.PI / 2); topG.translate(0, 0.9, 0);
      if (!hd) inst(topG, lit(), graves, true);
      const crossG = new T.BoxGeometry(0.1, 0.9, 0.1); crossG.translate(0, 0.45, 0);
      const crosses = scatter(70, 2000, LANE_HALF + 1.8, 1.5).map((p) => ({ ...p, s: rr(0.9, 1.3), ry: rr(-0.5, 0.5), rz: rr(-0.2, 0.2), c: '#4a3a36' }));
      if (!hd) inst(crossG, lit(), crosses, true);
      const barG = new T.BoxGeometry(0.55, 0.1, 0.1); barG.translate(0, 0.62, 0);
      if (!hd) inst(barG, lit(), crosses, true);
      const bones = scatter(260, 4000, LANE_HALF - 2, 0.8).map((p) => ({ ...p, y: 0.1, s: 1, sx: rr(0.3, 0.6), sy: 0.08, sz: 0.08, ry: rnd() * 6, c: '#d8d0b8' }));
      if (hd) hd.scatter(add, 'bones', bones.filter((_, i) => i % 3 === 0).map((q) => ({ x: q.x, z: q.z, s: rr(0.8, 1.2), ry: q.ry })), HO({ shadow: true })); else inst(new T.BoxGeometry(1, 1, 1), lit(), bones, false);
      const skulls = scatter(60, 2000, LANE_HALF + 0.5, 0.8).map((p) => ({ ...p, y: 0.18, s: rr(0.2, 0.3), ry: rnd() * 6, c: '#e6dfc8' }));
      if (!hd) inst(new T.IcosahedronGeometry(1, 1), lit(), skulls, false);
      // glowing things: unlit, so they shine in the gloom
      const glow = new T.MeshBasicMaterial({ toneMapped: false }); glow.userData.bloom = true;
      const shrooms = scatter(240, 4000, LANE_HALF + 1.2, 1).map((p) => ({ ...p, y: 0.18, s: rr(0.2, 0.34), sy: rr(0.12, 0.2), ry: rnd() * 6, c: pick(th.wisps) }));
      if (hd) hd.scatter(add, 'shroom', shrooms.map((q) => ({ x: q.x, z: q.z, s: q.s * 4.5, ry: q.ry, c: q.c })), HO({})); else inst(new T.SphereGeometry(1, 8, 4, 0, TAU, 0, Math.PI / 2), glow, shrooms, false);
      const wisps = scatter(90, 3000, LANE_HALF + 3, 2).map((p) => ({ ...p, y: rr(1.2, 3.5), s: rr(0.16, 0.26), c: pick(th.wisps) }));
      inst(new T.IcosahedronGeometry(1, 0), glow.clone(), wisps, false);
      inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), wisps.map((w) => ({ ...w, s: w.s * 3.2 })), false);
      // pools of sickly green mist
      const pools = scatter(26, 1500, LANE_HALF + 3, 2).map((p) => ({ ...p, y: 0.08, s: 1, sx: rr(1.4, 3), sy: 0.04, sz: rr(1.0, 2.2), ry: rnd() * 6, c: '#22603a' }));
      inst(new T.CylinderGeometry(1, 1, 1, 12), new T.MeshBasicMaterial({ toneMapped: false }), pools, false);
    }
    // the stream: clear water that flows, ripples and reflects the sky; reeds and stones on its banks
    {
      const v = [], uv = [], o = {}, step = 0.6, y = -0.08;
      // edges come from the stream's own centre line, so the ribbon never folds over itself on bends
      const C = [], cA = {}, cB = {};
      for (let s = STREAM.s0; s <= STREAM.s1 + 1e-6; s += step) { map(s * U, WM.KEEP_Y + streamOff(s) * U, o); C.push({ s, x: o.x, z: o.z, w: streamW(s) + 0.2 }); }
      const E = C.map((c, i) => {
        const p0 = C[Math.max(0, i - 2)], p1 = C[Math.min(C.length - 1, i + 2)];
        let tx = p1.x - p0.x, tz = p1.z - p0.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        return { ax: c.x - tz * c.w, az: c.z + tx * c.w, bx: c.x + tz * c.w, bz: c.z - tx * c.w, s: c.s };
      });
      for (let i = 0; i < E.length - 1; i++) {
        const p = E[i], q = E[i + 1];
        v.push(p.ax, y, p.az, q.ax, y, q.az, p.bx, y, p.bz, p.bx, y, p.bz, q.ax, y, q.az, q.bx, y, q.bz);
        uv.push(p.s, 0, q.s, 0, p.s, 1, p.s, 1, q.s, 0, q.s, 1);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      const wm = new T.MeshStandardMaterial({ color: th.water || '#3a86a8', roughness: 0.48, metalness: 0.05, side: T.DoubleSide });
      wm.userData.grain = ''; wm.userData.water = true;
      // the ribbon's pieces overlap a little on bends and lie almost level with the bed: drawn
      // after everything solid and without writing depth, so they never flicker against each other
      wm.depthWrite = false;
      if (envRT) wm.envMap = envRT.texture;
      fogify(wm);
      const fog = wm.onBeforeCompile;
      wm.onBeforeCompile = (sh) => {
        fog(sh);
        sh.uniforms.uTime = WIND.uTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSUv = uv;');
        // the water is lit as if seen from straight along the camera's axis, so its sheen and
        // the sky it mirrors stay put on the water when the view is dragged or zoomed
        const lfb = T.ShaderChunk.lights_fragment_begin.replace('normalize( vViewPosition )', 'vec3( 0.0, 0.0, 1.0 )');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <lights_fragment_begin>', lfb)
          .replace('#include <common>', '#include <common>\nvarying vec2 vSUv;\nuniform float uTime;')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            float fl = vSUv.x * 0.7 - uTime * 0.8;
            vec3 rip = vec3(sin(fl + vSUv.y * 2.0), 0.0, cos(fl * 0.8 + vSUv.y * 3.0)) * 0.03;
            normal = normalize(normal + (viewMatrix * vec4(rip, 0.0)).xyz);`)
          .replace('#include <color_fragment>', `#include <color_fragment>
            float edge = smoothstep(0.0, 0.18, vSUv.y) * smoothstep(1.0, 0.82, vSUv.y);
            // a few soft flecks of foam drifting downstream, and slow broad bands of light and shade
            float foam = smoothstep(0.82, 1.0, sin(vSUv.x * 1.1 - uTime * 1.1) * sin(vSUv.y * 5.0 + vSUv.x * 0.37)) * 0.09;
            float tone = sin(vSUv.x * 0.45 - uTime * 0.7 + vSUv.y * 1.5) * 0.05;
            diffuseColor.rgb = mix(diffuseColor.rgb * 1.2, diffuseColor.rgb * 0.85, edge) * (1.0 + tone) + foam;`);
      };
      waterMat = wm;
      const water = add(new T.Mesh(g, wm));
      water.receiveShadow = false; water.renderOrder = 1;
      // reeds and stones on the banks
      const reeds = [], stones = [];
      for (let k = 0; k < 1400 && reeds.length < 260; k++) {
        const s = rr(STREAM.s0 + 4, STREAM.s1 - 4), side = rnd() < 0.5 ? -1 : 1, off = streamOff(s) + side * (streamW(s) + rr(0.1, 1.0));
        map(s * U, WM.KEEP_Y + off * U, o);
        if (rnd() < 0.8) reeds.push({ x: o.x, z: o.z, s: rr(0.5, 0.9), ry: rnd() * 6, rz: rr(-0.2, 0.2), c: pick(th.reeds || th.tufts) });
        else stones.push({ x: o.x, z: o.z, s: rr(0.25, 0.5), sy: rr(0.3, 0.5), ry: rnd() * 6, c: pick(th.rocks) });
      }
      const rg = new T.ConeGeometry(0.07, 1.4, 3); rg.translate(0, 0.6, 0);
      if (hd) { hd.scatter(add, 'reed', reeds, HO({ sway: 0.05 })); hd.scatter(add, 'rock', stones.map((q) => ({ ...q, sy: q.s * 0.9 })), HO({ shadow: true })); } else {
      inst(rg, windy(lit(), 0.25), reeds, false);
      inst(new T.DodecahedronGeometry(1, 0), lit(), stones, true);
      }
    }
    // stone pillars along the road
    const pil = [];
    for (let s = 34; s < LEN - 30; s += 26) {
      const side = (Math.round(s) % 2) ? 1 : -1;
      map(s * U, WM.KEEP_Y + side * (LANE_HALF + 2.4) * U, o);
      const h = rr(2.4, 3.8);
      for (const [w, y, hh] of [[1.4, 0, 0.5], [1.0, 0.5, h], [1.3, h + 0.5, 0.42], [0.9, h + 0.92, 0.36]]) pil.push({ x: o.x, z: o.z, y: y + hh / 2, sx: w, sy: hh, sz: w, ry: s, c: th.pillar });
    }
    if (hd) {
      const ps = pil.filter((_, i) => i % 4 === 0); ps.forEach((q, i) => { q.s = 1; q.i = i; });
      hd.scatter(add, 'pillar', ps.filter((q) => q.i % 3 !== 1).map((q) => ({ x: q.x, z: q.z, s: 1, ry: q.ry, c: null })), HO({ shadow: true })); hd.scatter(add, 'stub', ps.filter((q) => q.i % 3 === 1).map((q) => ({ x: q.x, z: q.z, s: 1, ry: q.ry, c: null })), HO({ shadow: true }));
      return;
    }
    const pm = add(new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), fogify(lit()), pil.length)), ob = new T.Object3D();
    pil.forEach((it, i) => { ob.position.set(it.x, it.y, it.z); ob.rotation.set(0, it.ry, 0); ob.scale.set(it.sx, it.sy, it.sz); ob.updateMatrix(); pm.setMatrixAt(i, ob.matrix); pm.setColorAt(i, col(it.c)); });
    pm.castShadow = true; pm.receiveShadow = true;
  }

  // ---- set-up -------------------------------------------------------------------------
  function init(game) {
    T = window.THREE;
    const stage = document.getElementById('stage'), cv = document.getElementById('cv');
    cv3 = document.createElement('canvas'); cv3.id = 'cv3';
    cv3.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    stage.insertBefore(cv3, cv);
    try {
      renderer = new T.WebGLRenderer({ canvas: cv3, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { cv3.remove(); R3.failed = true; return; }
    // phones drop the GPU context (app switch, low memory): draw in 2D until it is back,
    // then send every texture to the GPU again
    cv3.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R3.lost = true; }, false);
    cv3.addEventListener('webglcontextrestored', () => {
      R3.lost = false;
      scene.traverse((o) => {
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].needsUpdate = true; m.needsUpdate = true; }
      });
      if (scene.background && scene.background.isTexture) scene.background.needsUpdate = true;
    }, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TOUCH ? 1.75 : 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap; // PCFSoft is gone from this Three.js and fell back to this anyway
    scene = new T.Scene();
    scene.background = new T.Color('#f0c27a');
    scene.fog = new T.Fog('#f0c27a', 80, 200);
    camera = new T.PerspectiveCamera(34, 2, 1, 400);
    hemi = new T.HemisphereLight('#fff1d6', '#8a5a7a', 1.15);
    scene.add(hemi);
    sun = new T.DirectionalLight('#fff0d4', 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    mRoot = new T.Matrix4(); mA = new T.Matrix4(); mOut = new T.Matrix4();
    vQ = new T.Quaternion(); qF = new T.Quaternion(); vS = new T.Vector3(); vP = new T.Vector3(); qY = new T.Quaternion(); eTmp = new T.Euler();
    buildPath(); buildGrid();
    buildFog(game);
    makeGeos(); makeMats();
    buildTerrain();
    R3.ready = true;
    applyGfx();
  }

  // ---- camera ---------------------------------------------------------------------------
  const camT = { x: 0, z: 0 };
  let camD = 40;
  let lastW = 16, lastH = 9;
  const pitch = 0.88;
  // camera distance and half the visible width (logical) for a view
  function geom(view) {
    const asp = lastW / lastH, fov = asp < 1 ? 52 : 34;
    const widthM = Math.min(view.vw, WM.W) / U;
    const visM = (view.vh >= WM.H ? WM.H : view.vh) / U;
    let d = Math.max(widthM / (2 * Math.tan(fov * Math.PI / 360) * asp) * 0.82, visM * 0.8 * Math.sin(pitch) / (fov * Math.PI / 180));
    if (asp < 1) d = Math.min(d, 70);
    d *= R3.dz || 1;
    // the 3D view can be narrower than the 2D one: the camera's range is stretched so
    // that both ends of the map still come fully into view
    const hw = Math.min(WM.W / 2, d * Math.tan(fov * Math.PI / 360) * asp * U * 0.92);
    return { asp, fov, widthM, d, hw };
  }
  // the logical x the 3D camera looks at, and back
  function centreX(view, g) {
    const vw = Math.min(view.vw, WM.W), k = WM.W > vw ? Math.max(0, Math.min(1, view.camX / (WM.W - vw))) : 0.5;
    return g.hw + k * (WM.W - 2 * g.hw);
  }
  R3.centreX = (view) => centreX(view, geom(view));
  R3.aim = (view) => { if (R3.ready) placeCamera(view, lastW, lastH); };
  R3.camXFor = (cx, view) => {
    const g = geom(view), vw = Math.min(view.vw, WM.W);
    const k = Math.max(0, Math.min(1, (cx - g.hw) / Math.max(1, WM.W - 2 * g.hw)));
    return k * (WM.W - vw);
  };
  // The camera moves freely over the ground (not along the bending road). Its ground
  // target lives in world metres (free); whenever other code moves the logical view
  // (view.camX / camY, e.g. a jump to an event), the target snaps back onto the road.
  const free = { x: 0, z: 0, cx: NaN, cy: NaN, d: NaN };
  const EDGE = 9;                   // metres of country always kept between the screen and the world's end
  const fp = { v: null };
  // ground point (y = 0) under canvas fraction (u, v), relative to the camera's target
  function footprint(u, v, out) {
    if (!fp.v) fp.v = new T.Vector3();
    fp.v.set(u * 2 - 1, -v * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    const k = -camera.position.y / Math.min(-1e-3, fp.v.y);
    out.x = camera.position.x + fp.v.x * k - camT.x; out.z = camera.position.z + fp.v.z * k - camT.z;
    return out;
  }
  const fA = { x: 0, z: 0 }, fB = { x: 0, z: 0 }, fC = { x: 0, z: 0 };
  function setCam() {
    camera.position.set(camT.x, camD * Math.sin(pitch), camT.z + camD * Math.cos(pitch));
    camera.lookAt(camT.x, 0, camT.z);
    camera.updateMatrixWorld();
  }
  function clampFree() {
    setCam();
    footprint(0, 1, fA); footprint(0.5, 0, fB); footprint(0, 0, fC);
    // left/right: the near corners and (more loosely, the fog hides them) the far ones
    const hx = Math.max(-fA.x, -fC.x * 0.8);
    const lo = BOX.x0 + EDGE + hx, hi = BOX.x1 - EDGE - hx;
    free.x = lo > hi ? (BOX.x0 + BOX.x1) / 2 : Math.max(lo, Math.min(hi, free.x));
    const zlo = BOX.z0 + EDGE - fB.z, zhi = BOX.z1 - EDGE - fA.z;
    free.z = zlo > zhi ? (BOX.z0 + BOX.z1) / 2 : Math.max(zlo, Math.min(zhi, free.z));
  }
  const um2 = { x: 0, y: 0 };
  function placeCamera(view, W, H) {
    lastW = W; lastH = H;
    const g = geom(view), asp = g.asp, widthM = g.widthM;
    camera.aspect = asp;
    camera.fov = g.fov;
    camD = g.d;
    camera.far = camD * 5; camera.near = Math.max(0.5, camD * 0.1);
    camera.updateProjectionMatrix();
    if (view.camX !== free.cx || view.camY !== free.cy) {
      const cy = view.camY + Math.min(view.vh, WM.H) / 2;
      map(centreX(view, g), cy + 40, camT);
      free.x = camT.x; free.z = camT.z;
    }
    camT.x = free.x; camT.z = free.z;
    clampFree();
    camT.x = free.x; camT.z = free.z;
    setCam();
    // keep the logical view (minimap, alerts) in step with where the camera looks
    unmap(camT.x, camT.z, um2);
    view.camX = R3.camXFor(um2.x, view);
    view.camY = um2.y - 40 - Math.min(view.vh, WM.H) / 2;
    free.cx = view.camX; free.cy = view.camY;
    const wf = WX[R3.weather] || WX.clear;
    scene.fog.near = camD * 1.25 * wf.near; scene.fog.far = camD * 3.4 * wf.far;
    const S = Math.max(26, widthM * 0.75);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 });
    sun.shadow.camera.updateProjectionMatrix();
    const hz = 39.7, hy = hz * Math.tan(sunEl * Math.PI / 180);
    sun.position.set(camT.x - 26, hy, camT.z + 30);
    sun.target.position.set(camT.x, 0, camT.z);
  }
  // drag: the ground point grabbed at (px0, py0) follows the finger to (px, py)
  const gA = { x: 0, z: 0 }, gB = { x: 0, z: 0 };
  R3.grab = (view) => (R3.ready ? { x: free.x, z: free.z } : null);
  R3.dragTo = function (view, start, px0, py0, px, py, cw, ch) {
    if (!R3.ready || !start) return;
    footprint(px0 / cw, py0 / ch, gA); footprint(px / cw, py / ch, gB);
    free.x = start.x + gA.x - gB.x; free.z = start.z + gA.z - gB.z;
    free.cx = view.camX; free.cy = view.camY;
    placeCamera(view, lastW, lastH);
  };
  // zoom keeping the ground under (px, py) where it is: call before and after the zoom changes
  R3.zoomAnchor = (px, py, cw, ch) => { if (!R3.ready) return null; const o = footprint(px / cw, py / ch, { x: 0, z: 0 }); return { x: o.x + camT.x, z: o.z + camT.z }; };
  R3.zoomKeep = function (view, a, px, py, cw, ch) {
    if (!R3.ready || !a) return;
    free.cx = view.camX; free.cy = view.camY;
    placeCamera(view, lastW, lastH);
    footprint(px / cw, py / ch, gB);
    free.x = a.x - gB.x; free.z = a.z - gB.z;
    placeCamera(view, lastW, lastH);
  };
  R3.nudge = function (view, dx) { if (!R3.ready) return; free.x += dx / U; free.cx = view.camX; free.cy = view.camY; placeCamera(view, lastW, lastH); };
  const ray = { o: null, d: null };
  // canvas pixel -> logical point on a plane h metres above the ground
  R3.toWorld = function (px, py, cw, ch, h) {
    if (!R3.ready) return null;
    if (!ray.o) { ray.o = new T.Vector3(); ray.d = new T.Vector3(); }
    ray.d.set(px / cw * 2 - 1, -(py / ch) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    const o = camera.position;
    const k = ((h || 0) - o.y) / (ray.d.y || -1e-6);
    const X = o.x + ray.d.x * k, Z = o.z + ray.d.z * k;
    return unmap(X, Z, {});
  };
  const pv = { x: 0, z: 0 };
  let pvec = null, ovW = 1, ovH = 1;
  function project(x, y, h) {
    map(x, y, pv);
    pvec.set(pv.x, h, pv.z).project(camera);
    return { x: (pvec.x + 1) / 2 * ovW, y: (1 - pvec.y) / 2 * ovH, ok: pvec.z < 1 && pvec.z > -1 };
  }
  R3.project = (x, y, h) => (R3.ready ? project(x, y, h || 0) : null);


  // ---- ambience: falling leaves, birds and butterflies, creeping mist and bats -----------
  const hsh = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const wrap = (v, r) => ((v + r) % (2 * r) + 2 * r) % (2 * r) - r;
  const AMB_R = 75;
  function ambience(rt) {
    const th = THEMES[R3.theme] || THEMES.autumn;
    const R = AMB_R, cx = camT.x, cz = camT.z; // fixed size: zooming must not move anything
    // fireflies come out after sunset
    if (R3.night > 0.05 && R3.theme !== 'haunted') {
      const nf = Math.round(220 * AMBK * R3.night), c = col('#d8ff6a');
      for (let i = 0; i < nf; i++) {
        const X = cx + wrap(hsh(i, 31) * 2 * R + Math.sin(rt * 0.3 + i) * 1.5 - cx, R), Z = cz + wrap(hsh(i, 32) * 2 * R + Math.cos(rt * 0.27 + i * 1.7) * 1.5 - cz, R);
        const blink = Math.max(0, Math.sin(rt * (1.2 + hsh(i, 33)) + i * 2.3)), s = 0.09 * blink * R3.night;
        if (s > 0.01) prim('gem', 'glow', X, 0.5 + hsh(i, 34) * 1.8 + Math.sin(rt + i) * 0.3, Z, s, s, s, 0, c);
      }
    }
    if (R3.theme === 'autumn') {
      const pal = th.trees[0].leaves.map(col);
      for (let i = 0, n = Math.round(520 * AMBK); i < n; i++) {
        const H = 13, vs = 0.55 + hsh(i, 4) * 0.6;
        const y = H - ((rt * vs + hsh(i, 3) * H) % H);
        const X = cx + wrap(hsh(i, 1) * 2 * R + rt * 1.3 + Math.sin(rt * 1.1 + i) * 0.7 - cx, R);
        const Z = cz + wrap(hsh(i, 2) * 2 * R + Math.sin(rt * 0.8 + i * 2) * 1.2 - cz, R);
        prim('box', 'amb', X, y + 0.05, Z, 0.3, 0.02, 0.21, rt * (1.5 + hsh(i, 5)) + i, pal[i % pal.length], 0, 0, 0, Math.sin(rt * 2.6 + i) * 1.1, Math.cos(rt * 2.1 + i) * 0.9);
      }
    } else if (R3.theme === 'forest') {
      // birds flying across in small flocks
      const dark = col('#5a4c46');
      for (let f = 0, n = Math.max(2, Math.round(9 * AMBK)); f < n; f++) {
        // each flock flies its own line across the world (it does not follow the camera)
        const dir = f % 2 ? -1 : 1, sp = 5 + hsh(f, 3) * 2;
        const bx = cx + wrap(hsh(f, 4) * 2 * R + dir * sp * rt - cx, R), bz = cz + wrap(hsh(f, 1) * 2 * R - cz, R), by = 9 + hsh(f, 2) * 3;
        for (let j = -2; j <= 2; j++) {
          const X = bx - dir * Math.abs(j) * 1.3, Z = bz + j * 1.1, Y = by + Math.sin(rt * 1.5 + j) * 0.2;
          const yaw = dir > 0 ? 0 : Math.PI, a = Math.sin(rt * 11 + j * 1.7) * 0.7;
          prim('box', 'amb', X, Y, Z, 0.26, 0.08, 0.1, yaw, dark);
          for (const sd of [-1, 1]) prim('box', 'amb', X, Y + Math.sin(a) * 0.1, Z + sd * Math.cos(a) * 0.19, 0.15, 0.02, 0.38, yaw, dark, 0, 0, 0, sd * a, 0);
        }
      }
      // butterflies over the meadows
      const pal = ['#ffd84a', '#ff8ac0', '#ffffff', '#8ac8ff', '#ffa040'].map(col);
      for (let i = 0, n = Math.round(160 * AMBK); i < n; i++) {
        const X = cx + wrap(hsh(i, 1) * 2 * R + Math.sin(rt * 0.45 + i) * 3 + rt * 0.3 - cx, R);
        const Z = cz + wrap(hsh(i, 2) * 2 * R + Math.cos(rt * 0.37 + i * 1.3) * 3 - cz, R);
        const Y = 0.7 + Math.sin(rt * 1.9 + i) * 0.35, a = Math.abs(Math.sin(rt * 14 + i)) * 1.2, yaw = rt * 0.6 + i;
        for (const sd of [-1, 1]) { const o = sd * Math.cos(a) * 0.07; prim('box', 'amb', X + Math.sin(yaw) * o, Y + Math.sin(a) * 0.07, Z + Math.cos(yaw) * o, 0.16, 0.01, 0.15, yaw, pal[i % pal.length], 0, 0, 0, sd * a, 0); }
      }
    } else if (R3.theme === 'haunted') {
      // mist creeping along the ground
      for (let i = 0, n = Math.round(150 * AMBK); i < n; i++) {
        const X = cx + wrap(hsh(i, 1) * 2 * R + rt * 0.7 - cx, R);
        const Z = cz + wrap(hsh(i, 2) * 2 * R + Math.sin(rt * 0.2 + i) * 2 - cz, R);
        const pulse = 0.7 + 0.3 * Math.sin(rt * 0.6 + i * 1.7), sx = 6 + hsh(i, 3) * 6, sz = 4 + hsh(i, 4) * 4, q = 0.0028 * pulse; // tiny: additive blending works on the screen (sRGB) values
        // three thin layers, each smaller: a soft edge without a texture
        for (const k of [1, 0.72, 0.45]) prim('sph', 'add', X, 0.3 + (1 - k) * 0.3, Z, sx * k, 0.25, sz * k, hsh(i, 5) * 3, null, q, q * 0.95, q * 1.45);
      }
      // bats flitting overhead
      const bat = col('#141018');
      for (let i = 0, n = Math.round(40 * AMBK); i < n; i++) {
        const dir = i % 2 ? 1 : -1;
        const X = cx + wrap(hsh(i, 1) * 2 * R + dir * rt * 3.2 + Math.sin(rt * 2.1 + i) * 1.5 - cx, R);
        const Z = cz + wrap(hsh(i, 2) * 2 * R + Math.sin(rt * 1.6 + i * 2) * 3 - cz, R);
        const Y = 5 + Math.sin(rt * 2.4 + i) * 1.6 + hsh(i, 3) * 3, a = Math.sin(rt * 19 + i) * 0.9, yaw = (dir > 0 ? 0 : Math.PI) + Math.sin(rt * 2.1 + i) * 0.5;
        prim('sph', 'amb', X, Y, Z, 0.22, 0.18, 0.18, yaw, bat);
        for (const sd of [-1, 1]) { const o = sd * Math.cos(a) * 0.26; prim('box', 'amb', X + Math.sin(yaw) * o, Y + Math.sin(a) * 0.15, Z + Math.cos(yaw) * o, 0.22, 0.02, 0.5, yaw, bat, 0, 0, 0, sd * a, 0); }
      }
    }
  }
  // ---- per-frame drawing ------------------------------------------------------------------
  let fogKeep = null, sizeV = null; // reused every frame
  const disp = new Map(); // unit id -> smoothed position, heading, stride
  let dispGame = null;
  const fxSeen = new WeakSet(), hitSeen = new WeakSet();
  let lastFrame = performance.now();
  R3.disp = disp;
  const floBase = new WeakMap();
  let lastT = 0, fpsN = 0, fpsT = performance.now(), fpsV = 0;
  const SHOW_FPS = /[?&]fps/.test(location.search);
  const TINT_OK = { r: 0.35, g: 1, b: 0.45 }, TINT_BAD = { r: 1, g: 0.25, b: 0.2 };
  R3.render = function (ctx, game, view, ui) {
    autoGfx();
    if (!R3.ready) {
      if (R3.failed || !window.THREE) return false;
      init(game);
      if (!R3.ready) return false;
    }
    if (R3.lost) return false;
    if (!pvec) pvec = new T.Vector3();
    const cv = ctx.canvas, W = cv.clientWidth || 1, H = cv.clientHeight || 1;
    const sz = renderer.getSize(sizeV || (sizeV = new T.Vector2()));
    if (sz.x !== W || sz.y !== H) renderer.setSize(W, H, false);
    ovW = cv.width; ovH = cv.height;
    teamColors();
    dayLight(game.time || 0);
    weatherLight();
    WIND.uTime.value = performance.now() / 1000;
    placeCamera(view, W, H);
    // a short shake when something big is destroyed
    const fdt0 = Math.min(0.1, Math.max(0.001, (performance.now() - (R3._lf || performance.now())) / 1000)) * R3.timeScale;
    R3._lf = performance.now();
    drawWeather(fdt0);
    if (shake > 0.002) {
      const q = performance.now() / 1000, a = shake * camD * 0.012;
      camera.position.x += Math.sin(q * 61) * a; camera.position.y += Math.sin(q * 53 + 1) * a * 0.6; camera.position.z += Math.sin(q * 47 + 2) * a;
      shake *= Math.exp(-fdt0 * 7);
    } else shake = 0;
    const fogOn = !ui.noFog;
    R3.fogOn = fogOn;
    updateFog(game, fogOn);
    const me = game.me || 0;
    const t = game.time, rt = performance.now() / 1000;
    const p = {};
    beginPools();

    // territory markers: stakes with ribbons in the side colours along the edge of each territory
    for (const s of [0, 1]) {
      const zx = WM.ZONE_X[s], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL, zy = WM.ZONE_TOP, c = TEAM[s].T;
      const pts = [];
      for (let cc = 0; cc <= WM.COLS; cc++) pts.push([zx + cc * WM.CELL, zy - 6], [zx + cc * WM.CELL, zy + zh + 6]);
      for (let r = 2; r < WM.ROWS; r += 2) pts.push([zx - 6, zy + r * WM.CELL], [zx + zw + 6, zy + r * WM.CELL]);
      for (const [px, py] of pts) {
        map(px, py, p);
        prim('box', 'lit', p.x, 0.45, p.z, 0.09, 0.9, 0.09, 0, col('#6a4a2a'));
        prim('box', 'lit', p.x + 0.22, 0.76, p.z, 0.3, 0.22, 0.02, Math.sin(rt * 3 + px * 0.01) * 0.15, c);
      }
    }
    // the build grid fades in while you place a building, and away once it is placed
    {
      const want = ui.placing && (ui.placing !== 'keep' || game.phase === 'setup') ? 1 : 0;
      yardFade += (want - yardFade) * Math.min(1, fdt0 * 10);
      yardGrids.forEach((gr, s) => { if (!gr) return; gr.material.opacity = s === me ? yardFade : 0; gr.visible = gr.material.opacity > 0.01; });
    }

    const seeEnemy = (e) => !fogOn || e.side === me || game.isVisible(e.x, e.y);
    // ruins of destroyed buildings: the old building sinks into a dust cloud, then rubble smoulders
    trackRuins(game, rt);
    for (const r of ruins) {
      if (fogOn && r.side !== me && !game.isVisible(r.x, r.y)) continue;
      map(r.x, r.y, p);
      const age = rt - r.t0, k = r.big ? 2 : 1;
      if (age < 0.9) {
        const m = buildingModel(r.type, r.fac), q = age / 0.9;
        const sy = Math.max(0.05, (1 - q * q)) * (1 + LV_TALL * (r.lv - 1));
        if (!drawWorld(r.fac, r.type, p.x, -q * q * 1.2, p.z, 0, sy, r.side)) drawModel(m, p.x, -q * q * 1.2, p.z, 0, 1, r.side, { t: rt, sy });
        for (let i = 0; i < 10 * k; i++) {
          const a = hsh(r.id, i) * TAU, d = (0.6 + q * 1.6) * k * (0.6 + hsh(r.id, i + 5) * 0.6), sz = (0.5 + q) * k * 0.6 * (1 - q * 0.5);
          prim('sph', 'amb', p.x + Math.cos(a) * d, 0.4 + q * 0.8 + hsh(r.id, i + 9) * 0.6, p.z + Math.sin(a) * d, sz, sz * 0.8, sz, a, col('#a89a86'));
        }
      }
      const g = Math.min(1, age / 0.6);
      if (!drawWorld(r.fac, r.big ? 'ruin_big' : 'ruin', p.x, 0, p.z, hsh(r.id, 3) * 0.6, g, r.side)) drawModel(ruinModel(r.fac, r.big), p.x, 0, p.z, hsh(r.id, 3) * 0.6, 1, r.side, { t: rt, sy: g });
      const n = Math.round((age < 14 ? 5 - age * 0.25 : 1.5) * (r.big ? 1.6 : 1));
      if (n > 0) smoke(p.x, p.z, 0.4, r.id + 0.5, n, 1.1 * k, 0.5, rt);
    }
    // buildings
    for (const b of game.buildings) {
      if (fogOn && b.side !== me && !b.seen) continue;
      map(b.x, b.y, p);
      const fac = b.fac || (game.sides[b.side] && game.sides[b.side].faction) || 'kingdom';
      if (b.state === 'planned') {
        prim('box', 'lit', p.x, 0.2, p.z, 2.1, 0.06, 2.1, 0, TEAM[b.side].L);
        for (const [dx, dz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) prim('box', 'lit', p.x + dx, 0.45, p.z + dz, 0.08, 0.5, 0.08, 0, col('#7a5532'));
        continue;
      }
      const model = buildingModel(b.type, fac);
      const building = b.state === 'constructing';
      const lv = b.type === 'keep' ? 1 : Math.min(3, b.level || 1), tall = 1 + LV_TALL * (lv - 1);
      // no white hit flash on buildings: damage shows as smoke and fire instead
      const bsy = (building ? Math.max(0.08, b.progress) : 1) * tall;
      if (!drawWorld(fac, b.type, p.x, 0, p.z, 0, bsy, b.side)) drawModel(model, p.x, 0, p.z, 0, 1, b.side, { t: rt, sy: bsy, roll: rt * 1.5 });
      if (!building && lv > 1 && !drawWorld(fac, 'level' + lv, p.x, 0, p.z, 0, tall, b.side)) drawModel(levelModel(b.type, fac, lv), p.x, 0, p.z, 0, 1, b.side, { t: rt, sy: tall });
      if (!building) damageFx(b, p.x, p.z, model.top * tall, rt);
      if (b.hitFlash > 0.1 && !hitSeen.has(b)) {
        hitSeen.add(b);
        const yy = 0.6 + Math.random() * model.top * 0.6, a = Math.random() * TAU, r = b.type === 'keep' ? 1.8 : 0.9;
        chips(p.x + Math.cos(a) * r, yy, p.z + Math.sin(a) * r, 3, col(fac === 'orcs' ? '#6a4628' : fac === 'undead' ? '#5e587a' : '#d8d0c2'), 2.2);
        sparks(p.x + Math.cos(a) * r, yy, p.z + Math.sin(a) * r, 3, col('#ffd27a'), 2.5);
      } else if (b.hitFlash <= 0.1) hitSeen.delete(b);
      if (building) {
        // scaffolding that rises with the walls: poles, two rings of planks, cross braces
        const h = 0.3 + 2.3 * b.progress, c = col('#7a5532'), c2 = col('#9a7448');
        for (const [dx, dz] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) prim('box', 'lit', p.x + dx, h / 2 + 0.2, p.z + dz, 0.09, h, 0.09, 0, c);
        for (const yy of [h * 0.5 + 0.2, h + 0.2]) {
          prim('box', 'lit', p.x, yy, p.z + 1.05, 2.2, 0.06, 0.16, 0, c2); prim('box', 'lit', p.x, yy, p.z - 1.05, 2.2, 0.06, 0.16, 0, c2);
          prim('box', 'lit', p.x + 1.05, yy, p.z, 0.16, 0.06, 2.2, 0, c2); prim('box', 'lit', p.x - 1.05, yy, p.z, 0.16, 0.06, 2.2, 0, c2);
        }
        const br = Math.atan2(2.1, h * 0.5);
        prim('box', 'lit', p.x, h * 0.25 + 0.2, p.z + 1.07, 0.06, Math.hypot(2.1, h * 0.5), 0.06, 0, c, undefined, undefined, undefined, 0, br);
        // dust kicked up at the foot of the walls, now and then a few sparks of the hammer
        if (Math.random() < 0.12 * FXK) {
          const a = Math.random() * TAU;
          spawn('sph', 'amb', p.x + Math.cos(a) * 1.2, 0.2, p.z + Math.sin(a) * 1.2, Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5, 1.1, 0.5, col(DUST[R3.theme] || '#c8a878'), -0.15, 1.1);
        }
        if (Math.random() < 0.05 * FXK) sparks(p.x + (Math.random() - 0.5) * 1.6, h + 0.25, p.z + 1.05, 3, col('#ffd27a'), 1.8);
        built.set(b.id, 1);
      } else if (built.has(b.id)) {
        // just finished: a puff of dust all round and a few flying planks
        built.delete(b.id);
        for (let i = 0; i < Math.round(14 * FXK); i++) {
          const a = i / 14 * TAU;
          spawn('sph', 'amb', p.x + Math.cos(a) * 1.3, 0.3, p.z + Math.sin(a) * 1.3, Math.cos(a) * 1.6, 0.6, Math.sin(a) * 1.6, 1.0, 0.6, col(DUST[R3.theme] || '#c8a878'), -0.2, 1.3);
        }
        chips(p.x, 1.4, p.z, 8, col('#9a7448'), 3);
      }
    }
    // ghosts while placing
    if (ui.placing === 'keep' && ui.hover && game.phase === 'setup') {
      const c = WM.keepCell(ui.hover, me);
      if (c) {
        const ok = game.canPlaceKeep(me, c.col, c.row);
        map(WM.ZONE_X[me] + (c.col + 1) * WM.CELL, WM.ZONE_TOP + (c.row + 1) * WM.CELL, p);
        prim('box', 'lit', p.x, 0.2, p.z, 4.7, 0.06, 4.7, 0, ok ? TINT_OK : TINT_BAD);
        if (!drawWorld(game.sides[me].faction, 'keep', p.x, 0, p.z, 0, 1, me, ok ? TINT_OK : TINT_BAD)) drawModel(buildingModel('keep', game.sides[me].faction), p.x, 0, p.z, 0, 1, me, { t: rt, tint: ok ? TINT_OK : TINT_BAD });
      }
    }
    if (ui.placing && ui.placing !== 'keep' && ui.hover) {
      const cell = WM.cellAt(me, ui.hover.x, ui.hover.y);
      if (cell) {
        const cc = WM.cellCenter(me, cell.col, cell.row), ok = game.canPlace(me, ui.placing, cell.col, cell.row);
        map(cc.x, cc.y, p);
        prim('box', 'lit', p.x, 0.2, p.z, 2.3, 0.06, 2.3, 0, ok ? TINT_OK : TINT_BAD);
        if (!drawWorld(game.sides[me].faction, ui.placing, p.x, 0, p.z, 0, 1, me, ok ? TINT_OK : TINT_BAD)) drawModel(buildingModel(ui.placing, game.sides[me].faction), p.x, 0, p.z, 0, 1, me, { t: rt, tint: ok ? TINT_OK : TINT_BAD });
      }
    }

    // units. The picture is smoothed per soldier: the simulation nudges units apart and
    // steps at its own rate, which would otherwise make them shiver, spin and snap legs.
    const alive = new Set();
    const fdt = Math.min(0.1, Math.max(0.001, (performance.now() - lastFrame) / 1000)) * R3.timeScale;
    lastFrame = performance.now();
    const kPos = 1 - Math.exp(-fdt * 14), kVel = 1 - Math.exp(-fdt * 5), kWalk = 1 - Math.exp(-fdt * 7);
    // unit ids start again at 1 in every game: forget the last game's units when the game changes
    if (dispGame !== game) { disp.clear(); dispGame = game; }
    for (const u of game.units) {
      if (!seeEnemy(u)) continue;
      map(u.x, u.y, p);
      alive.add(u.id);
      const model = unitModel(u.type, u.level || 1);
      let d = disp.get(u.id);
      if (!d) {
        d = { x: p.x, z: p.z, vx: 0, vz: 0, yaw: yawAt(u.x) + (u.face < 0 ? Math.PI : 0), walk: u.moving ? 1 : 0, ph: u.anim, hf: 0 };
        disp.set(u.id, d);
        // a skeleton a necromancer just raised climbs out of the ground
        if (u.rising > 0) raiseFx(p.x, p.z);
      }
      d.u = u;
      // jumps (a raised skeleton, a big shove) are not smoothed
      if ((p.x - d.x) ** 2 + (p.z - d.z) ** 2 > 9) { d.x = p.x; d.z = p.z; }
      const nx = d.x + (p.x - d.x) * kPos, nz = d.z + (p.z - d.z) * kPos;
      d.vx += ((nx - d.x) / fdt - d.vx) * kVel; d.vz += ((nz - d.z) / fdt - d.vz) * kVel;
      d.x = nx; d.z = nz;
      // heading: the way it walks; while fighting, towards its target; turning at a set rate
      let want = null;
      if (u.target && !u.moving) { const tp = map(u.target.x, u.target.y, {}); want = Math.atan2(-(tp.z - p.z), tp.x - p.x); }
      else if (d.vx * d.vx + d.vz * d.vz > 0.6) want = Math.atan2(-d.vz, d.vx);
      const y0 = d.yaw;
      if (want != null) d.yaw = turnRate(d.yaw, want, fdt * 7);
      let dy = d.yaw - y0; if (dy > Math.PI) dy -= TAU; else if (dy < -Math.PI) dy += TAU;
      d.turn = (d.turn || 0) + (dy / fdt - (d.turn || 0)) * Math.min(1, fdt * 6);
      d.walk += ((u.moving ? 1 : 0) - d.walk) * kWalk;
      // the stride follows the distance actually walked, so feet never skate or jump
      d.ph += Math.min(8, Math.sqrt(d.vx * d.vx + d.vz * d.vz)) * fdt * 0.3;
      const sc = 1.25 * (1 + 0.07 * ((u.level || 1) - 1)) * (WM.UNITS[u.type].radius >= 16 ? 1.08 : 1);
      // in a fight the ridden flyers of the detailed look come lower, so that beak and weapon reach the foe (less over a building, not at all against another flyer)
      const det = R3.q !== 'low' && WM.Detail && WM.Detail.use(u.type, u.id), foe = u.target, high = !!(foe && foe.kind !== 'building' && WM.UNITS[foe.type] && WM.UNITS[foe.type].flying);
      const lowW = det && model.fly && WM.UNITS[u.type].mounted && foe && !u.moving && !high ? (foe.kind === 'building' ? 0.4 : 0.9) : 0; d.low = (d.low || 0) + (lowW - (d.low || 0)) * Math.min(1, fdt * 3.5);
      const lift = model.fly ? 2.6 - d.low + Math.sin(u.anim * 2.6) * 0.3 * (1 - d.low * 0.5) : 0;
      d.sc = sc; d.lift = lift;
      if (u.hitFlash > d.hf + 0.03) sparks(d.x, lift + model.top * sc * 0.55, d.z, 4, col(u.side === me ? '#ffe08a' : '#ffb870'), 2.4);
      d.hf = u.hitFlash;
      // lean forward when running, and into the turn
      const spd = Math.sqrt(d.vx * d.vx + d.vz * d.vz), mnt = WM.UNITS[u.type].mounted;
      const lean = -Math.min(mnt ? 0.08 : 0.16, spd * 0.035) * d.walk, bank = Math.max(-0.2, Math.min(0.2, d.turn * 0.05)) * Math.min(1, spd / 2);
      let riseY = 0, riseT = 0;
      if (u.rising > 0) {
        // slow at first, as if pushing through the earth, then standing up
        const q = 1 - u.rising / WM.RAISE_TIME, e = q * q * (3 - 2 * q);
        riseY = -(1 - e) * model.top * sc * 1.05; riseT = (1 - e) * 0.3 * Math.sin(u.anim * 11);
        if (Math.random() < fdt * 10 * FXK) chips(d.x, 0.12, d.z, 1, col(Math.random() < 0.6 ? '#5a4a3a' : '#e8e0cc'), 1.4);
      }
      if (u.attackAnim > (d.aa || 0)) d.hit = 0; else d.hit = (d.hit == null ? 9 : d.hit) + fdt; // seconds since its last blow
      d.aa = u.attackAnim || 0;
      if (det) {
        const mend = mended.has(u) ? 0.55 * Math.max(0, Math.sin(Math.min(1, (t - mended.get(u) + 0.12) / 1.5) * Math.PI)) : 0;
        const ti = u.frozen > 0 ? [0.3, 0.62, 1, 0.75 * Math.min(1, u.frozen * 3)] : mend ? [0.25, 1, 0.4, mend] : u.hitFlash > 0 ? [1, 0.25, 0.2, 0.3] : null;
        drawDetail(u.type, d.x, lift + riseY, d.z, d.yaw, sc, u.side, ti, { walk: d.walk, ph: d.ph, t: u.anim, sw: d.hit, cd: u.cd, ready: !u.moving && !!u.target, high });
        if ((u.level || 1) >= 2) { const y = lift + riseY + (WM.Detail.top(u.type) + 0.05 * Math.sin(u.anim * 3)) * sc, g = (u.level > 2 ? 0.2 : 0.15) * sc; prim('gem', 'glow', d.x, y, d.z, g, g * 1.2, g, rt, col('#ffd76a')); }
      } else drawModel(model, d.x, lift + riseY, d.z, d.yaw + riseT, sc, u.side, { walk: d.walk, ph: d.ph, atk: u.attackAnim ? u.attackAnim / 0.18 : 0, t: u.anim, flash: u.hitFlash > 0, ice: u.frozen > 0 ? 0.78 * Math.min(1, u.frozen * 3) : 0, mend: mended.has(u) ? 0.7 * Math.max(0, Math.sin(Math.min(1, (t - mended.get(u) + 0.12) / 1.5) * Math.PI)) : 0, roll: d.ph * 6, fall: lean, bank: model.fly ? bank * 2.5 : bank });
      // frozen: shards of ice around the feet, and a cold glint
      if (u.frozen > 0) {
        const w = 0.42 * sc * (WM.UNITS[u.type].radius >= 16 ? 1.5 : 1), up = Math.min(1, (WM.SPELLS.freeze.time - u.frozen) * 6), gone = Math.min(1, u.frozen * 4), h = up * gone * 0.8;
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + u.id, q = 0.55 + ((u.id * 7 + i * 5) % 5) * 0.12; prim('cone', 'lit', d.x + Math.cos(a) * w, lift + q * h * 0.5, d.z + Math.sin(a) * w, 0.3, q * h * 1.2, 0.3, 0, null, 0.25, 0.68, 1.0, Math.sin(a) * 0.35, -Math.cos(a) * 0.35); }
        if (Math.random() < fdt * 3 * FXK) spawn('gem', 'glow', d.x + (Math.random() - 0.5) * w * 2, lift + Math.random() * model.top * sc, d.z + (Math.random() - 0.5) * w * 2, 0, 0.15, 0, 0.5, 0.07, col('#e8fbff'), 0);
        // its breath of cold: wisps sinking off the body
        if (soft) for (let i = 0; i < 2; i++) { const k = (t * 0.55 + i / 2 + (u.id % 7) / 7) % 1; puffs.push([d.x + Math.sin(u.id + i * 3 + k * 2) * w * 0.9, lift + model.top * sc * (0.95 - k * 0.75), d.z + Math.cos(u.id + i * 3) * w * 0.7, 1 + k * 1.1, 0.42 * Math.sin(k * Math.PI) * gone]); }
      }
      // dust kicked up by horses and wolves
      if (mnt && !model.fly && spd > 1.5 && Math.random() < fdt * 9 * FXK) {
        const bx = d.x - Math.cos(d.yaw) * 0.8, bz = d.z + Math.sin(d.yaw) * 0.8;
        spawn('sph', 'amb', bx + (Math.random() - 0.5) * 0.5, 0.25, bz + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4, 0.9, 0.45, col(DUST[R3.theme] || '#c8a878'), -0.2, 1.2);
      }
      if (u.plague > 0) for (let i = 0; i < 3; i++) { const k = (u.anim * 0.8 + i / 3) % 1; prim('sph', 'add', d.x + (i - 1) * 0.3, lift + model.top * sc + k * 0.8, d.z, 0.16 + k * 0.1, 0.16 + k * 0.1, 0.16 + k * 0.1, 0, null, 0.3 * (1 - k), 0.8 * (1 - k), 0.2 * (1 - k)); }
    }
    for (const [id, d] of disp) {
      if (alive.has(id)) continue;
      disp.delete(id);
      if (d.u && d.u.hp <= 0 && corpses.length < 80) corpses.push({ id, type: d.u.type, level: d.u.level || 1, side: d.u.side, x: d.x, z: d.z, yaw: d.yaw, sc: d.sc || 1.25, y: d.lift || 0, vy: 0, age: 0, dir: Math.random() < 0.5 ? 1 : -1 });
    }
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i];
      c.age += fdt;
      if (c.age > 1.6) { corpses.splice(i, 1); continue; }
      if (c.y > 0) { c.vy -= 14 * fdt; c.y = Math.max(0, c.y + c.vy * fdt); }
      const k = Math.min(1, c.age / 0.45), fall = c.dir * (Math.PI / 2) * (1 - (1 - k) * (1 - k)) * (c.dir > 0 ? 1 : 0.92);
      const sink = c.age > 0.9 ? (c.age - 0.9) * 0.9 : 0;
      if (R3.q !== 'low' && WM.Detail && WM.Detail.use(c.type, c.id)) drawDetail(c.type, c.x, c.y - sink, c.z, c.yaw, c.sc, c.side, null, { walk: 0, ph: 0, t: 0, sw: 9, cd: 9, dead: k }, fall);
      else drawModel(unitModel(c.type, c.level), c.x, c.y - sink, c.z, c.yaw, c.sc, c.side, { fall, t: 0 });
    }
    // builders
    for (const s of [0, 1]) {
      const bd = game.sides[s].builder;
      if (bd.hidden) continue;
      if (!(s === me || !fogOn || game.isVisible(bd.x, bd.y))) continue;
      map(bd.x, bd.y, p);
      const moving = bd.lx3 != null && (Math.abs(bd.lx3 - bd.x) + Math.abs(bd.ly3 - bd.y)) > 0.01;
      let yaw = bd.yaw3;
      if (moving) { const q = map(bd.lx3, bd.ly3, {}); yaw = Math.atan2(-(p.z - q.z), p.x - q.x); }
      if (yaw == null) yaw = s === 0 ? 0 : Math.PI;
      bd.yaw3 = yaw; bd.lx3 = bd.x; bd.ly3 = bd.y;
      const swing = bd.task && bd.task.state === 'constructing' && !moving ? (Math.sin(rt * 9) * 0.5 + 0.5) : 0;
      const wk = 'worker_' + game.sides[s].faction[0];
      if (R3.q !== 'low' && WM.Detail && WM.Detail.has(wk)) { const q = (rt * 1.3) % 1; drawDetail(wk, p.x, 0, p.z, yaw, 1.15, s, null, { walk: moving ? 1 : 0, ph: rt * 0.75, t: rt, sw: swing ? q * 0.77 : 9, cd: swing && q > 0.75 ? (1 - q) * 1.2 : 9, ready: !!swing }); }
      else drawModel(builderModel(game.sides[s].faction), p.x, 0, p.z, yaw, 1.15, s, { walk: moving ? 1 : 0, ph: rt, atk: swing, t: rt });
    }

    // projectiles
    for (const pr of game.projectiles) {
      if (fogOn && pr.side !== me && !game.isVisible(pr.x, pr.y)) continue;
      map(pr.x, pr.y, p);
      // a shot at a flyer climbs to its height
      const tg = pr.target, H = 1.4 + (tg && tg.kind === 'unit' && WM.UNITS[tg.type].flying ? 2.1 * Math.max(0, Math.min(1, 1 - Math.hypot(pr.tx - pr.x, pr.ty - pr.y) / (Math.hypot(pr.tx - pr.sx, pr.ty - pr.sy) || 1))) : 0);
      const base = yawAt(pr.x);
      const ang = pr.angle != null ? pr.angle : Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
      const yaw = base - ang; // logical angle measured from the path direction
      if (hdOn() && (pr.type === 'fire' || pr.type === 'holy' || pr.type === 'plague')) {
        // a ball of fire or light with a tail that lags behind it
        const c = pr.type === 'fire' ? FIRE[0] : pr.type === 'holy' ? { r: 1, g: 0.62, b: 0.14 } : { r: 0.1, g: 0.7, b: 0.05 }, h = pr.type === 'fire' ? FIRE[2] : pr.type === 'holy' ? WHITE1 : { r: 0.5, g: 1, b: 0.25 }, X = Math.cos(yaw), Z = -Math.sin(yaw), W3 = WM.World;
        W3.fx(0, p.x, H, p.z, 1.25, c, 0.6, 0, true); W3.burn(7, p.x, H, p.z, 0.55, c, 1, t * 9); W3.fx(7, p.x, H, p.z, 0.34, h, 1, -t * 7, true);
        for (let i = 1; i < 6; i++) W3.burn(7, p.x - X * i * 0.24, H + Math.sin(t * 21 + i * 2) * 0.05, p.z - Z * i * 0.24, 0.44 - i * 0.06, i < 2 ? h : c, 0.8 - i * 0.13, t * 6 + i);
        if (Math.random() < fdt0 * 40 * FXK) spawn(0, 'spark', p.x, H, p.z, (Math.random() - 0.5) * 0.9, 0.5, (Math.random() - 0.5) * 0.9, 0.4, 0.1, h, 1);
      } else if (pr.type === 'arrow') {
        prim('box', 'lit', p.x, H, p.z, 0.8, 0.05, 0.05, yaw, col('#3a2a1a'));
        prim('box', 'add', p.x - Math.cos(yaw) * 0.9, H, p.z + Math.sin(yaw) * 0.9, 1.4, 0.03, 0.03, yaw, null, 0.25, 0.23, 0.2);
      } else if (pr.type === 'fire') {
        prim('sph', 'glow', p.x, H, p.z, 0.35, 0.35, 0.35, yaw, col('#ffd27a'));
        prim('sph', 'add', p.x, H, p.z, 0.8, 0.6, 0.6, yaw, null, 0.9, 0.35, 0.05);
        // a tail of embers
        if (Math.random() < fdt0 * 40 * FXK) spawn('gem', 'glow', p.x + (Math.random() - 0.5) * 0.2, H + (Math.random() - 0.5) * 0.2, p.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.6, 0.6, (Math.random() - 0.5) * 0.6, 0.35, 0.12, col(Math.random() < 0.5 ? '#ff8a2a' : '#ffd24a'), -0.5);
      } else if (pr.type === 'holy') {
        prim('sph', 'glow', p.x, H, p.z, 0.25, 0.25, 0.25, 0, col('#fffbe0'));
        prim('sph', 'add', p.x, H, p.z, 0.6, 0.6, 0.6, 0, null, 0.6, 0.55, 0.3);
      } else if (pr.type === 'axe') {
        prim('box', 'lit', p.x, H - 0.1, p.z, 0.4, 0.06, 0.06, yaw, col('#6b4a24'), 0, 0, 0, 0, (pr.x + pr.y) * 0.12);
        prim('box', 'lit', p.x, H - 0.1, p.z, 0.16, 0.22, 0.04, yaw, col('#c4ccd4'), 0, 0, 0, 0, (pr.x + pr.y) * 0.12);
      } else if (pr.type === 'plague') {
        prim('sph', 'glow', p.x, H, p.z, 0.3, 0.3, 0.3, 0, col('#d8ffc0'));
        prim('sph', 'add', p.x, H, p.z, 0.75, 0.75, 0.75, 0, null, 0.25, 0.7, 0.15);
        if (Math.random() < fdt0 * 30 * FXK) spawn('gem', 'glow', p.x, H, p.z, (Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5, 0.4, 0.1, col('#9dff6a'), -0.3);
      } else if (pr.type === 'rock' || pr.type === 'corpse') {
        const total = Math.hypot(pr.tx - pr.sx, pr.ty - pr.sy) || 1;
        const done = Math.max(0, Math.min(1, 1 - Math.hypot(pr.tx - pr.x, pr.ty - pr.y) / total));
        const lift = 1.2 + Math.sin(done * Math.PI) * 5;
        prim('gem', 'lit', p.x, lift, p.z, 0.55, 0.5, 0.55, done * 6, col(pr.type === 'corpse' ? '#6f7f5e' : '#77736b'));
        if (pr.type === 'corpse') prim('sph', 'add', p.x, lift, p.z, 0.8, 0.8, 0.8, 0, null, 0.2, 0.5, 0.1);
      }
    }
    // effects
    if (!soft) softInit();
    soft.np = soft.nd = 0;
    for (const q of puffs) puff('puff', q[0], q[1], q[2], q[3], '#e6f6ff', q[4], false, q[0]);
    puffs.length = 0;
    // a spell in the hand: a faint light on the ground where it would land
    if (ui.spell && ui.hover && game.spells) {
      const S = WM.SPELLS[ui.spell], hit = game.spellTargets(me, ui.spell, ui.hover.x, ui.hover.y), ok = hit.list.length && game.isVisible(ui.hover.x, ui.hover.y);
      const c = !ok ? '#ffffff' : ui.spell === 'heal' ? '#19c765' : ui.spell === 'freeze' ? '#2f9cf0' : '#5a6cff', beat = 0.85 + 0.15 * Math.sin(rt * 5);
      decal('glow', hit.x, hit.y, S.r * 1.25, c, (ok ? 0.7 : 0.25) * beat, false); // no outline: the owner found drawn circles childish
    }
    for (const e of game.effects) {
      if (fogOn && !game.isVisible(e.x, e.y) && !(e.type === 'die' && e.side === me)) continue;
      const k = e.t / e.life;
      map(e.x, e.y, p);
      if (e.type === 'boom') {
        // spells (fire, plague) burst small and soft, so several casters don't hide the fight;
        // only siege stones keep the big blast
        const spell = e.plague || e.fire, sz = spell ? 0.42 : 1;
        if (!fxSeen.has(e)) { fxSeen.add(e); explode(p.x, p.z, spell ? e.r / U : Math.max(0.6, e.r / U), e.plague ? 'plague' : e.fire ? 'fire' : 'rock'); if (!spell && e.r / U > 1.5) shake = Math.max(shake, 0.25); }
        const r = (e.r / U) * sz * (0.5 + 0.7 * k) * 1.2, f = (1 - k) * (spell ? 0.75 : 1);
        if (hdOn()) continue; // drawn by explodeSoft
        if (e.plague) prim('sph', 'add', p.x, 0.4, p.z, r * 2, r * 1.2, r * 2, 0, null, 0.3 * f, 0.8 * f, 0.2 * f);
        else if (e.fire) prim('sph', 'add', p.x, 0.4, p.z, r * 2, r * 1.2, r * 2, 0, null, 1.0 * f, 0.45 * f, 0.1 * f);
        else prim('sph', 'add', p.x, 0.4, p.z, r * 2, r, r * 2, 0, null, 0.45 * f, 0.4 * f, 0.32 * f);
        if (!spell) for (let i = 0; i < 5; i++) { const a = i * 1.3 + e.r; prim('gem', 'lit', p.x + Math.cos(a) * r * 0.8, 0.3 + k * 1.6, p.z + Math.sin(a) * r * 0.5, r * 0.4 * f, r * 0.4 * f, r * 0.4 * f, a, col('#6a645c')); }
      } else if (e.type === 'spark') {
        const c = col(e.color || '#ffffff'), f = 1 - k, s = 0.25 + k * 0.5;
        if (hdOn()) { WM.World.fx(6, p.x, 1.25, p.z, 0.42 + k * 0.35, c, f, hash(e.x) * 6, true); if (!fxSeen.has(e)) { fxSeen.add(e); sparks(p.x, 1.2, p.z, 3, c, 2.4); } continue; }
        prim('oct', 'add', p.x, 1.2, p.z, s, s, s, k * 4, null, c.r * f, c.g * f, c.b * f);
      } else if (e.type === 'counter') {
        // strong-against hit: a gold star that bursts and spins, brighter than a plain spark
        const f = 1 - k, s = 0.35 + k * 0.9;
        if (hdOn()) { WM.World.fx(6, p.x, 1.35, p.z, 0.75 + k * 0.7, FIRE[1], f, k * 1.5, true); WM.World.fx(6, p.x, 1.35, p.z, 0.4 + k * 0.4, WHITE1, f, -k * 2, true); if (!fxSeen.has(e)) { fxSeen.add(e); sparks(p.x, 1.3, p.z, 8, FIRE[1], 3.4); } continue; }
        prim('oct', 'add', p.x, 1.3, p.z, s, s * 1.3, s, k * 5, null, 1.0 * f, 0.7 * f, 0.15 * f);
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k * 2; prim('box', 'add', p.x + Math.cos(a) * s * 0.9, 1.3, p.z + Math.sin(a) * s * 0.9, s * 0.9, 0.06, 0.06, -a, null, 1.0 * f, 0.8 * f, 0.3 * f); }
      } else if (e.type === 'spell') {
        if (!fxSeen.has(e)) { fxSeen.add(e); spellStart(e, p.x, p.z, e.r / U, t); }
        spellGround(e, p.x, p.z, e.r / U);
      } else if (e.type === 'heal') {
        const f = 1 - k;
        for (let i = 0; i < 3; i++) {
          const y = 1.4 + k * 1.4 + i * 0.25, x = p.x + (i - 1) * 0.35;
          prim('box', 'add', x, y, p.z, 0.08, 0.3, 0.08, 0, null, 0.4 * f, 1.0 * f, 0.45 * f);
          prim('box', 'add', x, y, p.z, 0.3, 0.08, 0.08, 0, null, 0.4 * f, 1.0 * f, 0.45 * f);
        }
      } else if (e.type === 'die') {
        const s = 1 - k;
        prim('sph', 'lit', p.x, 0.12, p.z, 1.0 * s + 0.2, 0.1, 0.7 * s + 0.2, 0, TEAM[e.side] ? TEAM[e.side].D : TEAM[0].D);
      } else if (e.type === 'debris') {
        prim('box', 'lit', p.x, 0.4 + Math.sin(k * Math.PI) * 1.4, p.z, 0.22, 0.16, 0.22, e.t * 8, col('#8a7a62'), 0, 0, 0, e.t * 6);
      }
    }
    for (let i = soft.nd; i < soft.decals.length; i++) soft.decals[i].visible = false;
    for (let i = soft.np; i < soft.puffs.length; i++) soft.puffs[i].visible = false;
    stepFx(fdt0);
    if (hdOn()) { WM.World.fxEnd(); for (const sd of game.sides) WM.World.want(sd.faction); }
    if (!R3.noAmbience) ambience(rt);
    endPools();
    // zoomed out with the detailed look, the shadows and the glow are drawn anew in turns, one in each frame
    const sm = renderer.shadowMap, turns = R3.far && hdOn() && sm.autoUpdate, skip = turns && (R3.odd = !R3.odd); if (skip) sm.autoUpdate = false;
    if (R3.q === 'high' && post) renderPost(W, H, turns && !skip);
    else renderer.render(scene, camera);
    if (skip) sm.autoUpdate = true;

    // ---- overlay on the 2D canvas: bars, rings, numbers --------------------------------
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const dpr = cv.width / W;
    const circle = (x, y, r, style, dash, lw) => {
      ctx.strokeStyle = style; ctx.lineWidth = (lw || 1.5) * dpr; ctx.setLineDash(dash ? dash.map((d) => d * dpr) : []);
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.25); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    const bar = (q, w, ratio, color) => {
      w *= dpr;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(q.x - w / 2 - dpr, q.y - dpr, w + 2 * dpr, 5 * dpr);
      ctx.fillStyle = color || (ratio > 0.5 ? '#5fd35f' : ratio > 0.25 ? '#e8c33a' : '#e2493b');
      ctx.fillRect(q.x - w / 2, q.y, w * ratio, 3 * dpr);
    };
    if (ui.placing === 'keep' && ui.hover && game.phase === 'setup') {
      const c = WM.keepCell(ui.hover, me);
      if (c) circle(WM.ZONE_X[me] + (c.col + 1) * WM.CELL, WM.ZONE_TOP + (c.row + 1) * WM.CELL, WM.KEEP.range, 'rgba(255,255,255,0.45)', [8, 8]);
    }
    if (game.phase === 'setup' && ui.placing === 'keep') {
      const zx = WM.ZONE_X[me], zw = WM.COLS * WM.CELL, zh = WM.ROWS * WM.CELL;
      ctx.strokeStyle = `rgba(255,215,106,${0.5 + 0.4 * Math.sin(performance.now() / 250)})`; ctx.lineWidth = 4 * dpr;
      ctx.beginPath();
      [[zx - 8, WM.ZONE_TOP - 8], [zx + zw + 8, WM.ZONE_TOP - 8], [zx + zw + 8, WM.ZONE_TOP + zh + 8], [zx - 8, WM.ZONE_TOP + zh + 8], [zx - 8, WM.ZONE_TOP - 8]].forEach(([x, y], i) => { const q = project(x, y, 0.3); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.stroke();
    }
    if (ui.placing && ui.placing !== 'keep' && ui.hover && WM.BUILDINGS[ui.placing].defense) {
      const cell = WM.cellAt(me, ui.hover.x, ui.hover.y);
      if (cell) { const cc = WM.cellCenter(me, cell.col, cell.row); circle(cc.x, cc.y, WM.BUILDINGS[ui.placing].defense.range, 'rgba(255,255,255,0.45)'); }
    }
    // lightning: the sky darkens for a blink, and the bolt burns through it
    for (const e of game.effects) {
      if (e.type !== 'spell' || !e.path || e.t > 0.6 || (fogOn && !game.isVisible(e.x, e.y))) continue;
      const f = boltLight(e.t), g0 = project(e.x, e.y, 0.1), top = project(e.x, e.y, 13), H = Math.max(120 * dpr, (g0.y - top.y) * 1.6);
      ctx.fillStyle = `rgba(14,16,52,${(0.42 * Math.max(0, 1 - e.t / 0.6)).toFixed(3)})`; ctx.fillRect(0, 0, cv.width, cv.height);
      if (e.t < 0.05) { ctx.fillStyle = 'rgba(200,214,255,0.16)'; ctx.fillRect(0, 0, cv.width, cv.height); }
      const jit = Math.floor(e.t / 0.05) * 1.7, X = (q) => g0.x + (q[0] + Math.sin(q[1] * 40 + jit) * 0.004 * (1 - q[1])) * H, Y = (q) => g0.y - (1 - q[1]) * H;
      const run = (pts, w, thin) => { // each stretch a little thinner than the last
        const n = pts.length - 1, step = 4;
        for (let i = 0; i < n; i += step) { ctx.lineWidth = Math.max(0.6, w * (thin ? 1 - 0.85 * i / n : 1 - 0.25 * i / n)) * dpr; ctx.beginPath(); ctx.moveTo(X(pts[i]), Y(pts[i])); for (let j = i + 1; j <= Math.min(n, i + step); j++) ctx.lineTo(X(pts[j]), Y(pts[j])); ctx.stroke(); }
      };
      ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
      const arms = e.t < 0.12 ? 1 : e.t < 0.3 ? 0.35 : 0; // the branches belong to the first stroke
      for (const [w, c, a] of [[15, '#3a48ff', 0.13], [7.5, '#6f86ff', 0.3], [3.4, '#c3d0ff', 0.75], [1.8, '#ffffff', 1]]) {
        ctx.strokeStyle = c;
        ctx.globalAlpha = a * f; run(e.path.main, w);
        if (arms) for (const [arm, k] of e.path.arms) { ctx.globalAlpha = a * f * arms; run(arm, w * k * 1.3, true); }
      }
      ctx.restore();
    }
    const sel = ui.selected;
    if (sel && game.buildings.includes(sel)) {
      if (sel.type === 'tower' && sel.state === 'active') circle(sel.x, sel.y, WM.BUILDINGS.tower.defense.range + 15 * (sel.level - 1), 'rgba(255,255,255,0.4)');
    }
    // builder path
    const bd0 = game.sides[me].builder;
    const tgt = bd0.task ? { x: bd0.task.x, y: bd0.task.y + 22 } : bd0.tx != null ? { x: bd0.tx, y: bd0.ty } : null;
    if (tgt && !bd0.hidden) {
      const a = project(bd0.x, bd0.y, 0.2), b = project(tgt.x, tgt.y, 0.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([4 * dpr, 6 * dpr]); ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    // buildings: production, level and health
    for (const b of game.buildings) {
      if (fogOn && b.side !== me && !b.seen) continue;
      if (b.state === 'planned') continue;
      const top = (BTOP[b.type] || 2.3) + 0.4;
      const q = project(b.x, b.y, top);
      if (!q.ok || q.x < -60 || q.x > ovW + 60) continue;
      let y = q.y;
      if (b.state === 'constructing') { bar({ x: q.x, y: project(b.x, b.y, 0.5 + 2.3 * b.progress).y - 10 * dpr }, 48, b.progress, '#ffd76a'); continue; }
      if (b.hp < b.maxHp) { bar({ x: q.x, y }, b.type === 'keep' ? 90 : 46, Math.max(0, b.hp / b.maxHp)); y += 6 * dpr; }
      if (b.every && b.state === 'active' && b.prod != null && b.side === me) {
        bar({ x: q.x, y }, b.type === 'keep' ? 60 : 38, Math.max(0, Math.min(1, 1 - b.prod / b.every)), WM.BUILDINGS[b.type] && WM.BUILDINGS[b.type].unit ? WM.SIDE_COLORS[b.side].light : '#ffd76a');
        y += 6 * dpr;
      }
      if (b.type !== 'keep' && b.level > 1) {
        for (let i = 0; i < b.level; i++) {
          const x = q.x - (b.level - 1) * 4.5 * dpr + i * 9 * dpr;
          ctx.fillStyle = '#2a1d14'; ctx.beginPath(); ctx.arc(x, y + 4 * dpr, 4 * dpr, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x, y + 4 * dpr, 2.8 * dpr, 0, TAU); ctx.fill();
        }
      }
    }
    // units: health
    for (const u of game.units) {
      if (u.hp >= u.maxHp || !seeEnemy(u)) continue;
      const m = unitModel(u.type, u.level || 1);
      const q = project(u.x, u.y, (m.fly ? 2.6 : 0) + m.top * 1.3 + 0.3);
      if (!q.ok) continue;
      bar(q, Math.max(18, WM.UNITS[u.type].radius * 1.8), Math.max(0, u.hp / u.maxHp));
    }
    // rings (expanding circles)
    for (const e of game.effects) {
      if (e.type !== 'ring' || (fogOn && !game.isVisible(e.x, e.y))) continue;
      const k = e.t / e.life;
      ctx.globalAlpha = 1 - k; circle(e.x, e.y, e.r + (e.max - e.r) * k, e.color, null, 3); ctx.globalAlpha = 1;
    }
    // countdown
    if (game.phase === 'countdown' && !ui.noFog) {
      const n = Math.ceil(game.countdown);
      const cx = cv.width / 2, cy = cv.height * 0.42, s = Math.min(cv.height * 0.22, 220);
      ctx.font = `900 ${s}px Cinzel, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(n, cx + 4, cy + 6);
      ctx.fillStyle = '#ffd76a'; ctx.fillText(n, cx, cy);
      ctx.font = `700 ${s * 0.22}px Cinzel, "Frank Ruhl Libre", serif`;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(WM.t('prepare'), cx + 2, cy + s * 0.7 + 2);
      ctx.fillStyle = '#fff'; ctx.fillText(WM.t('prepare'), cx, cy + s * 0.7);
    }
    // floating numbers
    ctx.font = `bold ${16 * dpr}px "Alegreya Sans", "Assistant", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (const f of game.floaters) {
      let by = floBase.get(f);
      if (by == null) { by = f.y + 40; floBase.set(f, by); }
      const q = project(f.x, by, 2.6 + f.t * 1.6);
      if (!q.ok) continue;
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
      if (f.big) ctx.font = `900 ${18 * dpr * (1 + Math.max(0, 0.25 - f.t) * 1.6)}px "Alegreya Sans", "Assistant", sans-serif`;
      if (f.big) { ctx.lineWidth = 3.5 * dpr; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(40,16,0,0.9)'; ctx.strokeText(f.text, q.x, q.y); }
      else { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(f.text, q.x + dpr, q.y + dpr); }
      ctx.fillStyle = f.color; ctx.fillText(f.text, q.x, q.y);
      if (f.big) ctx.font = `bold ${16 * dpr}px "Alegreya Sans", "Assistant", sans-serif`;
    }
    ctx.globalAlpha = 1;
    // frame rate readout for testing on phones: add ?fps to the address
    if (SHOW_FPS) {
      const now = performance.now(); fpsN++;
      if (now - fpsT > 1000) { fpsV = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; }
      ctx.font = `bold ${13 * dpr}px sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(4 * dpr, 4 * dpr, 64 * dpr, 18 * dpr);
      ctx.fillStyle = '#fff'; ctx.fillText(fpsV + ' FPS', 9 * dpr, 17 * dpr);
    }
    lastT = t;
    return true;
  };
  function turnRate(a, b, max) { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + Math.max(-max, Math.min(max, d)); }
  function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * k; }
  R3.show = (v) => { if (cv3) cv3.style.display = v ? 'block' : 'none'; };
})();
