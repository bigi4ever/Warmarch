// Spawn To Glory: detailed buildings, land and scenery (a trial, on only with ?hd=1 or 2, like src/detail3d.js).
// All of them share 16 painted surfaces (tools/world/tiles.py) kept in one texture array; each model point names its surface,
// its tint, its soft shadow and how it moves. The models come from tools/world/buildings.py and scenery.py.
(function () {
  const W = WM.World = { ready: false };
  let T, scene, fogify, tiles, seen = 0;
  const TIME = { value: 0 }, LIFT = { value: 1.95 }, SETS = {}, KIT = {};
  const DIR = 'world/';
  // mean colour of each surface, so that a tint gives the colour asked for whatever the surface
  const MEAN = [0.62, 0.5, 0.78, 0.56, 0.56, 0.6, 0.52, 0.45, 0.76, 0.63, 0.78, 0.56, 0.42, 0.6, 0.6, 0.36];
  W.on = () => W.ready && WM.Detail.mode > 0 && WM.R3.q !== 'low';
  async function sheet(file, srgb) {
    const im = new Image(); im.src = WM.art(DIR + file); await im.decode();
    const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(n * n * 4 * 16);
    for (let i = 0; i < 16; i++) { g.clearRect(0, 0, n, n); g.drawImage(im, (i % 4) * n, (i >> 2) * n, n, n, 0, 0, n, n); data.set(g.getImageData(0, 0, n, n).data, i * n * n * 4); }
    const t = new T.DataArrayTexture(data, n, n, 16); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
    return t;
  }
  W.load = async function (THREE, sc, fog) {
    if (W.busy) return; W.busy = true; T = THREE; scene = sc; fogify = fog;
    const [c, n, m] = await Promise.all([sheet('color.webp', true), sheet('normal.webp'), sheet('mix.webp')]);
    tiles = { uTC: { value: c }, uTN: { value: n }, uTM: { value: m }, uWt: TIME, uLift: LIFT };
    W.ready = true;
  };
  function want(set) {
    if (SETS[set]) return SETS[set].models || null;
    const S = SETS[set] = { models: null };
    fetch(WM.art(DIR + set + '.bin')).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => {
      const n = new Uint32Array(b, 0, 1)[0], idx = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = {}; for (const k in idx) o[k] = parse(b, 4 + n + idx[k][0]); S.models = o; if (W.onset) W.onset(set);
    }).catch((e) => console.warn('no models: ' + set, e));
    return null;
  }
  W.want = want;
  function parse(b, o) {
    const [nv, ni] = new Uint32Array(b, o, 2), pivot = Array.from(new Float32Array(b, o + 8, 3)); o += 20;
    const take = (C, n) => { const a = new C(b, o, n); o += a.byteLength; return a; };
    const p = take(Int16Array, nv * 4), n = take(Int8Array, nv * 4), uv = take(Uint16Array, nv * 2), tint = take(Uint8Array, nv * 4), info = take(Uint8Array, nv * 4), ix = take(Uint16Array, ni);
    const pf = new Float32Array(nv * 3), uf = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) pf[i * 3 + k] = p[i * 4 + k] / 2048; uf[i * 2] = uv[i * 2] / 1024; uf[i * 2 + 1] = uv[i * 2 + 1] / 1024; }
    return { nv, ni, pivot, pf, n, uf, tint, info, ix };
  }
  function geometry(m, cell) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(m.pf, 3)); g.setAttribute('normal', new T.BufferAttribute(m.n, 4, true)); g.setAttribute('aUv', new T.BufferAttribute(m.uf, 2));
    g.setAttribute('aTint', new T.BufferAttribute(m.tint, 4, true)); g.setAttribute('aInfo', new T.BufferAttribute(m.info, 4)); 
    // the coarse shape for when the camera is far out follows the full one in the same list. Leaves: every second one
    const plant = (v) => m.info[v * 4] >> 4 === 3 || (m.info[v * 4] & 15) === 14, wall = [], leaf = []; let q = 0;
    for (let i = 0; i < m.ni; i += 3) { if (plant(m.ix[i])) { if ((q++ >> 1) % 2 === 0) leaf.push(m.ix[i], m.ix[i + 1], m.ix[i + 2]); } else wall.push(m.ix[i], m.ix[i + 1], m.ix[i + 2]); }
    const few = WM.Detail.coarse(m.pf, m.n, 4, wall, 0, wall.length, cell || 0.07).concat(leaf), all = new Uint16Array(m.ni + few.length); all.set(m.ix); all.set(few, m.ni);
    g.setIndex(new T.BufferAttribute(all, 1)); g.userData = { full: [0, m.ni], far: [m.ni, few.length] }; g.setDrawRange(0, m.ni); return g;
  }
  // which of the two lists a mesh is drawn with: the far one in the shadow and glow passes of a far view
  const shadowy = (m) => { const g = m.geometry; m.onBeforeShadow = () => { if (WM.R3.far) g.setDrawRange(...g.userData.far); }; m.onAfterShadow = () => g.setDrawRange(...(g.userData.now || g.userData.full)); };
  const STILL = [];
  W.simple = (v) => {
    if (!WM.R3.far) return;
    for (const q in KIT) if (KIT[q].n) { const g = KIT[q].geo; g.setDrawRange(...(v ? g.userData.far : g.userData.now || g.userData.full)); }
    for (const m of STILL) if (m.parent) { const g = m.geometry; g.setDrawRange(...(v ? g.userData.far : g.userData.full)); }
  };
  const SAMPLE = `
    precision highp sampler2DArray; uniform sampler2DArray uTC, uTN, uTM;
    vec3 bumped(vec3 n, vec3 vp, vec2 uv, vec3 t) { // t: the bump, 0..1; uv: where it was read
      vec3 q0 = dFdx(vp), q1 = dFdy(vp); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 q1p = cross(q1, n), q0p = cross(n, q0);
      vec3 a = q1p * s0.x + q0p * s1.x, b = q1p * s0.y + q0p * s1.y; float d = max(dot(a, a), dot(b, b)), k = d == 0.0 ? 0.0 : inversesqrt(d);
      t = t * 2.0 - 1.0; return normalize(a * k * t.x + b * k * t.y + n * t.z); }`;
  const MOVE = `
    { float mv = floor(aInfo.x / 16.0); vec3 ip = vec3(0.0);
      #ifdef USE_INSTANCING
        ip = instanceMatrix[3].xyz;
      #endif
      if (mv == 1.0) { float a = -uWt * 1.5; vec2 q = transformed.xy - uPivot.xy; transformed.xy = uPivot.xy + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
      if (mv == 4.0) { float a = uWt * 0.7; vec2 q = transformed.xz; transformed.xz = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); transformed.y += 0.1 * sin(uWt * 1.6 + atan(position.z, position.x)); }
      if (mv == 2.0) transformed.y += 0.05 * sin(uWt * 2.4 + ip.x);
      float sw = aInfo.w / 255.0 * uSway; if (sw > 0.0) { float ph = uWt * 2.2 + ip.x * 0.31 + ip.z * 0.17 + transformed.y * 2.0 + transformed.x * 3.0; transformed.z += sw * (sin(ph) + 0.4 * sin(ph * 2.3)); transformed.x += sw * 0.5 * sin(ph * 0.7); } }`;
  function material(pivot, sway) {
    // plants (surface 14, or "move" 3) are lit alike from both sides
    const mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, side: T.DoubleSide, envMapIntensity: 0.9 }); mat.userData.grain = ''; fogify(mat);
    const base = mat.onBeforeCompile, up = { value: new T.Vector3(...pivot) }, us = { value: sway };
    mat.customProgramCacheKey = () => 'world1';
    mat.onBeforeCompile = (sh) => {
      base(sh); Object.assign(sh.uniforms, tiles, { uPivot: up, uSway: us });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          uniform float uWt, uSway; uniform vec3 uPivot; attribute vec2 aUv; attribute vec4 aTint, aInfo, iTeam, iTint; varying vec2 vTuv; varying vec4 vCol, vMix; varying vec3 vTeam; varying vec4 vWash;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vTuv = aUv; vCol = vec4(aTint.rgb * aTint.rgb, aTint.a); vMix = vec4(floor(aInfo.x / 16.0) == 3.0 ? aInfo.x - 32.0 : mod(aInfo.x, 16.0), aInfo.yz / 255.0, iTeam.w); vTeam = iTeam.rgb; vWash = iTint;` + MOVE);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTuv; varying vec4 vCol, vMix; varying vec3 vTeam; varying vec4 vWash; uniform float uLift;' + SAMPLE)
        .replace('#include <map_fragment>', `float lay = floor(vMix.x + 0.5); bool plant = lay > 15.5 || lay == 14.0; if (lay > 15.5) lay -= 16.0; vec4 tc = texture(uTC, vec3(vTuv, lay)); vec3 tm = texture(uTM, vec3(vTuv, lay)).rgb;
          if (lay == 14.0 && tc.a * (1.0 + 0.35 * max(0.0, log2(512.0 * max(length(dFdx(vTuv)), length(dFdy(vTuv)))))) < 0.42) discard; // far leaves would thin out otherwise
          float hol = vCol.a * tm.r; vec3 wc = tc.rgb * vCol.rgb * uLift * mix(vec3(1.0), vTeam * 1.35, vMix.y);
          wc *= 0.42 + 0.58 * vCol.a; float lum = dot(wc, vec3(0.3, 0.5, 0.2)); wc = mix(wc, vWash.rgb * (0.35 + lum), vWash.a);
          vec3 gl = pow(vCol.rgb, vec3(2.2)) * mix(vec3(1.0), vTeam, vMix.y); diffuseColor.rgb = mix(wc, gl, vMix.z);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(tm.g, 0.5, vMix.z);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tm.b * (1.0 - vMix.z) * 0.85;')
        .replace('#include <normal_fragment_maps>', 'if (!plant) normal = bumped(normal, -vViewPosition, vTuv, texture(uTN, vec3(vTuv, lay)).xyz); else normal = normalize(vNormal);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gl * vMix.z * 0.85;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= hol; reflectedLight.indirectSpecular *= hol * hol;');
    };
    const depth = new T.MeshDepthMaterial({ side: T.DoubleSide });
    depth.customProgramCacheKey = () => 'worldD1';
    depth.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, tiles, { uPivot: up, uSway: us });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWt, uSway; uniform vec3 uPivot; attribute vec2 aUv; attribute vec4 aInfo; varying vec2 vTuv; varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTuv = aUv; vLay = mod(aInfo.x, 16.0);' + MOVE);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTC; varying vec2 vTuv; varying float vLay;').replace('#include <map_fragment>', 'if (vLay > 13.5 && vLay < 14.5 && texture(uTC, vec3(vTuv, 14.0)).a < 0.42) discard;');
    };
    return { mat, depth };
  }
  // ---- things that come and go (buildings, ruins): put them again every frame ----
  function kit(set, name) {
    const key = set + '/' + name; if (KIT[key]) return KIT[key];
    const ms = want(set); if (!ms || !ms[name]) return null;
    const geo = geometry(ms[name]), k = Object.assign({ geo, lights: lights(ms[name]), n: 0, cap: 0, mesh: null }, material(ms[name].pivot, 1)); grow(k, 4); return (KIT[key] = k);
  }
  // where a model glows (windows, candles, crystals): there a soft light is laid over it
  function lights(m) {
    const L = [];
    for (let i = 0; i < m.nv; i++) {
      if (m.info[i * 4 + 2] < 128) continue; const x = m.pf[i * 3], y = m.pf[i * 3 + 1], z = m.pf[i * 3 + 2];
      let q = L.find((o) => Math.hypot(o.x / o.n - x, o.y / o.n - y, o.z / o.n - z) < 0.45);
      if (!q) L.push(q = { x: 0, y: 0, z: 0, n: 0, r: 0, c: { r: Math.pow(m.tint[i * 4] / 255, 3.6), g: Math.pow(m.tint[i * 4 + 1] / 255, 3.6), b: Math.pow(m.tint[i * 4 + 2] / 255, 3.6) } });
      q.x += x; q.y += y; q.z += z; q.n++; q.r = Math.max(q.r, Math.hypot(q.x / q.n - x, q.y / q.n - y, q.z / q.n - z));
    }
    return L.sort((a, b) => b.r - a.r).slice(0, 16).map((q) => ({ x: q.x / q.n, y: q.y / q.n, z: q.z / q.n, s: 0.32 + q.r * 1.45, c: q.c }));
  }
  function grow(k, c) {
    const old = k.mesh, m = new T.InstancedMesh(k.geo, k.mat, c), team = new Float32Array(c * 4), tint = new Float32Array(c * 4);
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); team.set(k.team); tint.set(k.tint); scene.remove(old); old.dispose(); }
    k.geo.setAttribute('iTeam', new T.InstancedBufferAttribute(team, 4)); k.geo.setAttribute('iTint', new T.InstancedBufferAttribute(tint, 4));
    m.customDepthMaterial = k.depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; shadowy(m); scene.add(m); Object.assign(k, { mesh: m, cap: c, team, tint });
  }
  W.begin = () => { for (const q in KIT) KIT[q].n = 0; };
  W.has = (set, name) => !!kit(set, name);
  W.put = function (set, name, m, team, wash) {
    const k = kit(set, name); if (!k) return false;
    const e = m.elements; if (WM.R3.sees && !WM.R3.sees(e[12], 2, e[14], name === 'keep' ? 10 : 6)) return true; // out of sight
    if (k.n >= k.cap) grow(k, k.cap * 2);
    const n = k.n++; m.toArray(k.mesh.instanceMatrix.array, n * 16); k.team[n * 4] = team.r; k.team[n * 4 + 1] = team.g; k.team[n * 4 + 2] = team.b;
    for (let i = 0; i < 4; i++) k.tint[n * 4 + i] = wash ? wash[i] : 0;
    const dim = WM.R3.theme === 'haunted' ? 0.5 : 0.3; // turned by the building's angle only (it never leans)
    if (e[5] > 0.5) for (const q of k.lights) W.fx(0, e[0] * q.x + e[8] * q.z + e[12], e[5] * q.y + e[13], e[2] * q.x + e[10] * q.z + e[14], q.s, q.c, dim, 0, true);
    return true;
  };
  W.end = function (env, time) {
    TIME.value = time; seen = 0; LIFT.value = WM.R3.theme === 'haunted' ? 2.7 : 1.95; // the dark land needs lighter walls
    for (const q in KIT) {
      const k = KIT[q]; if (env && k.mat.envMap !== env) { k.mat.envMap = env; k.mat.needsUpdate = true; }
      k.mesh.count = k.n; k.mesh.visible = k.n > 0; seen += k.n; if (!k.n) continue;
      const u = k.geo.userData; u.now = WM.R3.far && WM.R3.man < 50 ? u.far : u.full; k.geo.setDrawRange(...u.now);
      k.mesh.instanceMatrix.needsUpdate = k.geo.attributes.iTeam.needsUpdate = k.geo.attributes.iTint.needsUpdate = true;
    }
    for (const s of W.still) if (env && s.mat.envMap !== env) { s.mat.envMap = env; s.mat.needsUpdate = true; }
  };
  W.still = [];
  // ---- scenery that stays: scattered once, in strips along the road so that what is out of sight is not drawn ----
  W.scatter = function (add, name, list, o) {
    const ms = want('scenery'); if (!ms || !list.length) return;
    const kinds = Object.keys(ms).filter((k) => k.replace(/\d+$/, '') === name), groups = {};
    list.forEach((it, i) => { const k = kinds[i % kinds.length] + '|' + Math.floor(it.x / 26) + '|' + Math.floor(it.z / 40); (groups[k] = groups[k] || []).push(it); });
    const base = {}, mats = {}, ob = new T.Object3D(), c = new T.Color();
    for (const g in groups) {
      const kind = g.split('|')[0], L = groups[g], b = base[kind] || (base[kind] = geometry(ms[kind], /birch|oak|pine|dead/.test(kind) ? 0.17 : 0.1)), M = mats[name] || (mats[name] = material([0, 0, 0], o.sway || 0));
      if (o.wind && !M.wind) { M.wind = 1; M.mat.userData.wind = o.wind; M.mat.customProgramCacheKey = () => 'world1' + o.wind.join(','); }
      const geo = new T.InstancedBufferGeometry(); geo.index = b.index; for (const a in b.attributes) geo.setAttribute(a, b.attributes[a]); geo.userData = b.userData; geo.setDrawRange(...b.userData.full);
      const team = new Float32Array(L.length * 4), m = new T.InstancedMesh(geo, M.mat, L.length);
      L.forEach((it, i) => {
        ob.position.set(it.x, (it.y || 0) + (o.height ? o.height(it.x, it.z) : 0), it.z); ob.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); ob.scale.set(it.sx || it.s, it.sy || it.s, it.sz || it.s); ob.updateMatrix(); m.setMatrixAt(i, ob.matrix);
        c.set(it.c || '#ffffff'); team[i * 4] = c.r; team[i * 4 + 1] = c.g; team[i * 4 + 2] = c.b;
      });
      geo.setAttribute('iTeam', new T.InstancedBufferAttribute(team, 4)); geo.setAttribute('iTint', new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4));
      m.customDepthMaterial = M.depth; m.castShadow = !!o.shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.name = kind; shadowy(m); STILL.push(m); add(m); W.still.push(M);
    }
  };
  // the land itself: one or two surfaces, coloured by the points of the mesh. o: { a, b (surfaces), size (metres), rock (steep parts), edge (ragged, see-through edges) }
  W.land = function (o) {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.5, transparent: !!o.edge, depthWrite: !o.edge, side: o.edge ? T.DoubleSide : T.FrontSide }); mat.userData.grain = ''; fogify(mat);
    if (o.edge) { mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -o.edge; }
    const base = mat.onBeforeCompile, key = 'land' + JSON.stringify(o); mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (sh) => {
      base(sh); Object.assign(sh.uniforms, tiles);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normal;');
      const pick = (l) => `ground(${l}.0, ${MEAN[l].toFixed(2)}, uv, uv2, gc, gn, gm);`;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vWp, vWn;` + SAMPLE + `
          float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
          void ground(float l, float mean, vec2 uv, vec2 uv2, out vec3 c, out vec3 n, out vec3 m) { // the same surface twice, at two sizes, so that it does not look repeated
            c = (texture(uTC, vec3(uv, l)).rgb * 0.62 + texture(uTC, vec3(uv2, l)).rgb * 0.38) / mean; n = texture(uTN, vec3(uv, l)).xyz; m = texture(uTM, vec3(uv, l)).rgb; }`)
        .replace('#include <color_fragment>', `vec2 uv = vWp.xz / ${o.size.toFixed(2)}, uv2 = vec2(uv.y * 0.41 - uv.x * 0.17, uv.x * 0.41 + uv.y * 0.17); vec3 gc, gn, gm; ${pick(o.a)}
          float big = soft(vWp.xz * 0.13) * 0.65 + soft(vWp.xz * 0.45) * 0.35, mid = soft(vWp.xz * 1.1 + 7.0) * 0.6 + soft(vWp.xz * 2.7) * 0.4;
          ${o.b != null ? `{ vec3 c0 = gc, n0 = gn, m0 = gm; ${pick(o.b)} float w = smoothstep(0.36, 0.6, big + (m0.r - 0.75) * 0.5); gc = mix(c0, gc, w); gn = mix(n0, gn, w); gm = mix(m0, gm, w); }` : ''}
          ${o.rock ? `{ float w = smoothstep(0.9, 0.78, normalize(vWn).y + (big - 0.5) * 0.12); if (w > 0.01) { vec3 c0 = gc, n0 = gn, m0 = gm; ${pick(11)} gc = mix(c0, gc * vec3(0.62, 0.62, 0.68), w); gn = mix(n0, gn, w); gm = mix(m0, gm, w); } }` : ''}
          diffuseColor.rgb *= mix(vec3(1.0), gc, ${(o.soft || 1).toFixed(2)}) * (0.7 + 0.36 * big + 0.28 * mid);
          ${o.edge ? 'diffuseColor.a = vColor.a; diffuseColor.a = smoothstep(0.25, 0.7, diffuseColor.a + (gm.r - 0.72) * 0.9 + (big - 0.5) * 0.35) * step(0.02, vColor.a); if (diffuseColor.a < 0.02) discard;' : ''}`.replace('diffuseColor.rgb *= mix', 'diffuseColor.rgb *= vColor.rgb * mix'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gm.g;').replace('#include <normal_fragment_maps>', 'normal = bumped(normal, -vViewPosition, uv, mix(vec3(0.5, 0.5, 1.0), gn, 0.8));')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gm.r;');
    };
    W.still.push({ mat }); return mat;
  };
  // ---- soft painted effects: fire, smoke, dust, sparks. Two draw calls in all, whatever their number ----
  // tiles: 0 glow, 1 2 smoke, 3 4 5 tongues of fire, 6 a flash with rays, 7 a ball of fire
  const FX = {}; const FN = 1000;
  function fxSheet() {
    const N = 128, cv = document.createElement('canvas'); cv.width = N * 4; cv.height = N * 2; const g = cv.getContext('2d'), im = g.createImageData(N * 4, N * 2);
    const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, sm = (f) => f * f * (3 - 2 * f), cl = (v) => Math.max(0, Math.min(1, v));
    const no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const fb = (x, y) => no(x, y) * 0.5 + no(x * 2.1 + 5, y * 2.1) * 0.27 + no(x * 4.3, y * 4.3 + 9) * 0.15 + no(x * 8.7, y * 8.7) * 0.08;
    for (let k = 0; k < 8; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N * 2 - 1, y = 1 - (j + 0.5) / N * 2, d = Math.hypot(x, y), o = k * 17; let a = 0, l = 1; const edge = cl((1 - Math.max(Math.abs(x), Math.abs(y))) * 8);
      if (k === 0) a = Math.pow(cl(1 - d), 2.2);
      else if (k < 3) { const q = fb(x * 2.2 + o, y * 2.2 + o), q2 = fb(x * 2.2 + o - 0.22, y * 2.2 + o + 0.26); a = sm(cl((1.02 - d * 0.95 - (1 - q) * 0.75) * 2.1)); l = cl(0.68 + (q - q2) * 2.2 + y * 0.2); }
      else if (k < 6) { const t = (y + 1) / 2, bend = (no(t * 2.6 + o, o) - 0.5) * 0.8 * t, w = 0.62 * Math.sqrt(cl(t * 3.2)) * Math.pow(1 - t, 0.62), q = fb(x * 3 + o, y * 1.8 - o); a = cl((w * (0.65 + q * 0.75) - Math.abs(x - bend)) * 5); l = 0.35 + 0.65 * cl((w * 0.8 - Math.abs(x - bend)) * 3.2) * (1.1 - t * 0.7); }
      else if (k === 6) { const an = Math.atan2(y, x), ray = Math.pow(0.5 + 0.5 * Math.sin(an * 7 + 2 * Math.sin(an * 3)), 3); a = cl(Math.pow(cl(1 - d), 3) * 1.6 + ray * Math.pow(cl(1 - d), 1.6) * 0.8); }
      else { const q = fb(x * 2.6 + o, y * 2.6 + o); a = sm(cl((1 - d - (1 - q) * 0.55) * 2.6)); l = 0.3 + 0.7 * cl((q - 0.3) * 2.4 * (1.15 - d)); }
      const e = ((k >> 2) * N + j) * N * 4 * 4 + ((k & 3) * N + i) * 4; im.data[e] = im.data[e + 1] = im.data[e + 2] = Math.round(l * 255); im.data[e + 3] = Math.round(cl(a) * edge * 255);
    }
    const t = new T.DataTexture(new Uint8Array(im.data.buffer), N * 4, N * 2, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }
  function fxInit() {
    const map = fxSheet();
    for (const add of [0, 1]) {
      const geo = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
      const mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: add ? T.AdditiveBlending : T.NormalBlending }); fogify(mat, !!add);
      const base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'worldfx' + add;
      mat.onBeforeCompile = (sh) => {
        base(sh); sh.uniforms.uSheet = { value: map };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iPos, iCol, iFx; varying vec2 vS; varying vec4 vC;')
          .replace('#include <begin_vertex>', 'vec3 transformed = iPos.xyz; vS = (position.xy * vec2(0.49, -0.49) + 0.5 + vec2(mod(iFx.x, 4.0), floor(iFx.x / 4.0))) * vec2(0.25, 0.5); vC = iCol;')
          .replace('#include <project_vertex>', `#include <project_vertex>
            { float c = cos(iFx.y), s = sin(iFx.y); vec2 q = position.xy * vec2(1.0, iFx.z) + vec2(0.0, iFx.w); mvPosition.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iPos.w; mvPosition.z += 0.35; gl_Position = projectionMatrix * mvPosition; }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSheet; varying vec2 vS; varying vec4 vC;')
          .replace('#include <map_fragment>', 'vec4 fx = texture2D(uSheet, vS); diffuseColor = vec4(vC.rgb * fx.r, vC.a * fx.a); if (diffuseColor.a < 0.004) discard;');
      };
      const m = new T.Mesh(geo, mat), at = {}; for (const a of ['iPos', 'iCol', 'iFx']) { at[a] = new T.InstancedBufferAttribute(new Float32Array(FN * 4), 4); at[a].setUsage(T.DynamicDrawUsage); geo.setAttribute(a, at[a]); }
      m.frustumCulled = false; m.renderOrder = 41 + add; geo.instanceCount = 0; scene.add(m); FX[add] = { m, geo, at, n: 0 };
    }
  }
  // c: colour (0..1 each); o: { rot, tall (height against width), lift (raise it by so many half-widths), add (light) }
  W.fx = function (tile, x, y, z, size, c, alpha, rot, add, tall, lift) {
    if (!FX[0]) fxInit(); const F = FX[add ? 1 : 0]; if (F.n >= FN || alpha <= 0.004) return;
    const i = F.n++ * 4, p = F.at.iPos.array, q = F.at.iCol.array, f = F.at.iFx.array;
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = size; q[i] = c.r; q[i + 1] = c.g; q[i + 2] = c.b; q[i + 3] = alpha; f[i] = tile; f[i + 1] = rot || 0; f[i + 2] = tall || 1; f[i + 3] = lift || 0;
  };
  // something that burns: a solid coloured body, so that it keeps its colour over bright ground, and light on top
  W.burn = (tile, x, y, z, size, c, a, rot, tall, lift) => { W.fx(tile, x, y, z, size, c, a, rot, false, tall, lift); W.fx(tile, x, y, z, size * 0.85, c, a * 0.4, rot, true, tall, lift); };
  W.fxShow = (v) => { for (const a in FX) FX[a].m.visible = v && FX[a].geo.instanceCount > 0; };
  W.fxEnd = function () { for (const a in FX) { const F = FX[a]; F.geo.instanceCount = F.n; F.m.visible = F.n > 0; if (F.n) for (const k in F.at) { F.at[k].clearUpdateRanges(); F.at[k].addUpdateRange(0, F.n * 4); F.at[k].needsUpdate = true; } F.n = 0; } };
  W._T = () => ({ tiles, SAMPLE, MEAN, TIME, geometry, material });
})();
