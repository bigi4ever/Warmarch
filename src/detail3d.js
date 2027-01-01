// Spawn To Glory: detailed soldiers (a trial). One mesh with a skeleton and painted textures per soldier type, drawn
// for all soldiers of that type in one call: the bones of every soldier travel to the GPU in a small texture.
// The models are made by tools/soldiers/. On only with ?hd=1 (all soldiers that have a model) or ?hd=2 (every
// second pair, to compare).
(function () {
  // the bones of a soldier on foot (riders too), and those of the beasts they ride
  const HIPS = 0, CHEST = 1, HEAD = 2, UAL = 3, FAL = 4, UAR = 5, FAR = 6, THL = 7, SHL = 8, FTL = 9, THR = 10, SHR = 11, FTR = 12, SWORD = 13, SHIELD = 14, ARROW = 15, CAPE = 16, EXTRA = 17;
  const PARENT = [-1, HIPS, CHEST, CHEST, UAL, CHEST, UAR, HIPS, THL, SHL, HIPS, THR, SHR, FAR, FAL, FAL, CHEST, HIPS];
  const BPARENT = [-1, 0, 1, 2, 0, 4, 1, 6, 1, 8, 0, 10, 11, 0, 13, 14, 1, 16, 1, 18, 0]; // body, chest, neck, head, tail x2, fore legs, hind legs, wings, saddle
  const EPARENT = [-1, 0, 0, 0, 3].concat(Array(16).fill(0));
  const D = WM.Detail = { mode: 0, ready: false };
  // On for everyone, unless the player switched it off ('wm-detail'), the device has little memory, or it went badly here before:
  // the page died while the look was starting ('wm-hd-start'), or it was too slow in two visits ('wm-hd-slow').
  // ?hd=1 and ?hd=0 overrule all this, ?hd=2 draws every second pair of soldiers; with ?hd= a readout is shown
  const arg = /[?&]hd=([012])/.exec(location.search);
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } return null; };
  const pref = mem('wm-detail');
  D.mode = arg ? +arg[1] : pref ? +pref : (navigator.deviceMemory || 8) < 4 || +mem('wm-hd-start') > 1 || +mem('wm-hd-slow') > 1 ? 0 : 1;
  // the player's own choice; it also clears what went wrong before
  D.choose = (on) => { D.mode = on ? 1 : 0; mem('wm-detail', on ? '1' : '0'); mem('wm-hd-start', null); mem('wm-hd-slow', null); };
  // too slow: off until the next visit
  D.tooSlow = () => { D.mode = 0; if (!arg && mem('wm-detail') == null) mem('wm-hd-slow', String(+mem('wm-hd-slow') + 1)); };
  // counts starts that never reached a quiet end: a page that is closed or hidden takes its mark back, one that crashed cannot
  function watchStart() {
    if (arg || document.hidden) return;
    const n = +mem('wm-hd-start'); mem('wm-hd-start', String(n + 1));
    const done = () => { if (!D.calm) { D.calm = true; mem('wm-hd-start', null); } };
    setTimeout(done, 60000); addEventListener('pagehide', done); document.addEventListener('visibilitychange', () => { if (document.hidden) done(); });
  }
  // once the game is running, the rest is brought quietly to the phone, one file after another, for play without a network
  async function fetchAll() {
    const c = navigator.connection, sw = navigator.serviceWorker;
    if (!window.caches || !sw || !sw.controller || (c && c.saveData)) return;
    try {
      const box = await caches.open('stg-art');
      for (const k in WM.ART) for (const p of k.startsWith('models/') ? ['color.webp', 'normal.webp', 'mix.webp', k.slice(7) + '.bin'].map((f) => k + '/' + f) : [k]) {
        if (!D.mode) return;
        const url = new URL(WM.art(p), document.baseURI).href;
        if (!(await box.match(url))) { const r = await fetch(url, { priority: 'low' }); if (!r.ok) return; await r.arrayBuffer(); }
      }
    } catch (e) { /* no network: another time */ }
  }
  let T, scene, joints; // joints: of the soldier being posed
  // how each soldier carries himself. way: what he fights with; lean: forward; arm: arms held away from the body;
  // wide: feet apart; hold: how far the shield is in front of the fist; stomp: a heavy, rolling step
  const TYPES = {
    footman: { way: 'blade', hold: 0.17 }, spearman: { way: 'spear', hold: 0.17 }, archer: { way: 'bow' },
    berserker: { way: 'great', lean: 0.12, wide: 0.04, stomp: 0.05 }, mage: { way: 'staff', robe: 1 }, cleric: { way: 'staff', robe: 1 },
    knight: { way: 'blade', hold: 0.17, on: 'horse' }, gryphon: { file: 'gryphon_rider', way: 'spear', on: 'gryphon', air: 1 }, catapult: { engine: 1 },
    grunt: { way: 'blade', lean: 0.17, arm: 0.12, wide: 0.05, hold: 0.15, stomp: 0.06 }, axethrower: { way: 'throw', lean: 0.13, arm: 0.08, wide: 0.03, stomp: 0.05 },
    trapper: { way: 'spear2', lean: 0.13, arm: 0.06, wide: 0.03, stomp: 0.05 }, bloodrager: { way: 'great', lean: 0.2, arm: 0.12, wide: 0.07, stomp: 0.07 },
    wolfrider: { way: 'blade', lean: 0.2, arm: 0.08, on: 'wolf' }, shaman: { way: 'staff', lean: 0.15, robe: 1 }, drummer: { way: 'drum', lean: 0.04, wide: 0.05, stomp: 0.05 },
    vulture: { file: 'vulture_rider', way: 'blade', lean: 0.2, arm: 0.08, on: 'vulture', air: 1 }, boulder: { engine: 1 },
    skeleton: { way: 'blade', lean: 0.05, hold: 0.12 }, bonearcher: { way: 'bow' }, bonepike: { way: 'spear2' }, ghoul: { way: 'claws', lean: 0.5, wide: 0.08 },
    deathrider: { way: 'blade', on: 'darkhorse' }, hexer: { way: 'staff', robe: 1 }, necro: { way: 'staff', robe: 1 }, wraith: { way: 'ghost' }, bonecart: { engine: 1 },
    worker_k: { way: 'hammer' }, worker_o: { way: 'hammer', lean: 0.13 }, worker_u: { way: 'hammer', robe: 1 },
    horse: { beast: 1 }, darkhorse: { beast: 1 }, wolf: { beast: 1 }, gryphon_beast: { beast: 1 }, vulture_beast: { beast: 1 },
  };
  // a coarse shape made of a mesh's own points: those that fall in one small box (of one bone, facing the same way) become one.
  // For what is only a few pixels high; the points keep their places, so nothing new is stored but the list of triangles
  D.coarse = function (pf, nor, ns, ix, from, count, cell, bone) {
    const rep = new Map(), at = new Int32Array(pf.length / 3).fill(-1), out = [];
    const of = (v) => {
      if (at[v] >= 0) return at[v];
      const f = (nor[v * ns] > 0 ? 1 : 0) + (nor[v * ns + 1] > 0 ? 2 : 0) + (nor[v * ns + 2] > 0 ? 4 : 0);
      const k = ((((Math.round(pf[v * 3] / cell) + 512) * 1024 + Math.round(pf[v * 3 + 1] / cell) + 512) * 1024 + Math.round(pf[v * 3 + 2] / cell) + 512) * 8 + f) * 64 + (bone ? bone[v * 4] : 0);
      let r = rep.get(k); if (r === undefined) rep.set(k, r = v); return (at[v] = r);
    };
    for (let i = from; i < from + count; i += 3) { const a = of(ix[i]), b = of(ix[i + 1]), c = of(ix[i + 2]); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    return out;
  };
  const KIT = {}; // type -> its mesh, textures and this frame's soldiers. Loaded the first time a type is seen
  const wanted = {};
  function want(type) { if (KIT[type]) return true; if (!wanted[type] && TYPES[type]) { wanted[type] = 1; loadKit(type).catch((e) => console.warn('no model for ' + type, e)); } return false; }
  const beastOf = (h) => h.on && (h.on === 'gryphon' || h.on === 'vulture' ? h.on + '_beast' : h.on);
  D.use = (type, id) => {
    if (!D.ready || !D.mode || !(D.mode === 1 || (id >> 1) % 2 === 0) || !TYPES[type]) return false;
    const a = want(type), b = !TYPES[type].on || want(beastOf(TYPES[type])); return a && b;
  };
  let fogify;
  D.has = (type) => D.ready && D.mode > 0 && !!TYPES[type] && want(type); // for things other than soldiers
  D.load = async function (THREE, sc, fog, only) {
    if (!D.mode || D.busy) return; D.busy = true; watchStart(); setTimeout(fetchAll, 15000);
    T = THREE; scene = sc; fogify = fog;
    if (only) await Promise.all(only.concat(only.map((k) => beastOf(TYPES[k]))).filter(Boolean).map((k) => loadKit(k)));
    D.ready = true;
  };
  async function loadKit(type) {
    const file = TYPES[type].file || type, dir = 'models/' + file + '/';
    const tex = async (f, srgb) => {
      const t = await new T.TextureLoader().loadAsync(WM.art(dir + f));
      t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace;
      return t;
    };
    const [buf, color, normal, mix] = await Promise.all([fetch(WM.art(dir + file + '.bin')).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), tex('color.webp', true), tex('normal.webp'), tex('mix.webp')]);
    const [nv, ni, nb, nl] = new Uint32Array(buf, 0, 4);
    let o = 16; const take = (C, len) => { const a = new C(buf, o, len); o += a.byteLength; return a; };
    const joints = take(Float32Array, nb * 3);
    const geo = new T.InstancedBufferGeometry();
    const pos = take(Int16Array, nv * 4), pf = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pf[i * 3 + k] = pos[i * 4 + k] / 8192;
    geo.setAttribute('position', new T.BufferAttribute(pf, 3));
    geo.setAttribute('normal', new T.BufferAttribute(take(Int8Array, nv * 4), 4, true));
    geo.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, nv * 2), 2, true));
    geo.setAttribute('bIdx', new T.BufferAttribute(take(Uint8Array, nv * 4), 4));
    geo.setAttribute('bWgt', new T.BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    // two meshes in one list: the full one, then the light one with a quarter of the triangles (from afar, on the middle level, in shadows)
    const list = take(Uint16Array, ni + nl), full = [0, ni], light = nl ? [ni, nl] : full;
    // and a third for when the camera is far out
    const tiny = D.coarse(pf, geo.attributes.normal.array, 4, list, light[0], light[1], 0.055, geo.attributes.bIdx.array), all = new Uint16Array(ni + nl + tiny.length); all.set(list); all.set(tiny, ni + nl);
    geo.setIndex(new T.BufferAttribute(all, 1)); const far = [ni + nl, tiny.length];
    const uB = { value: null };
    const HEAD_GLSL = `
      uniform sampler2D uBones; attribute vec4 bIdx, bWgt;
      mat4 bone(float b) { int x = int(b + 0.5) * 3; vec4 a = texelFetch(uBones, ivec2(x, gl_InstanceID), 0), c = texelFetch(uBones, ivec2(x + 1, gl_InstanceID), 0), d = texelFetch(uBones, ivec2(x + 2, gl_InstanceID), 0);
        return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0); }
      mat4 skin() { return bone(bIdx.x) * bWgt.x + bone(bIdx.y) * bWgt.y + bone(bIdx.z) * bWgt.z + bone(bIdx.w) * bWgt.w; }`;
    const bend = (sh) => {
      sh.uniforms.uBones = uB;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD_GLSL)
        .replace('#include <beginnormal_vertex>', 'mat4 sk = skin();\n#include <beginnormal_vertex>\nobjectNormal = mat3(sk) * objectNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (SK * vec4(transformed, 1.0)).xyz;');
    };
    const mat = new T.MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: mix, metalnessMap: mix, roughness: 1, metalness: 1, side: T.DoubleSide, envMapIntensity: 1.25 });
    mat.userData.grain = '';
    fogify(mat);
    const base = mat.onBeforeCompile;
    mat.customProgramCacheKey = () => 'detail2';
    mat.onBeforeCompile = (sh) => {
      base(sh); bend(sh);
      sh.vertexShader = sh.vertexShader.replace('SK *', 'sk *').replace('#include <common>', '#include <common>\nattribute vec3 iTeam; attribute vec4 iTint; varying vec3 vTeam; varying vec4 vTint;')
        .replace('#include <begin_vertex>', 'vTeam = iTeam; vTint = iTint;\n#include <begin_vertex>');
      // the army's colour dyes the cloth and the shield; a tint (hit, ice, healing) washes over everything
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeam; varying vec4 vTint;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float dye = texture2D(roughnessMap, vRoughnessMapUv).r;
          diffuseColor.rgb *= mix(vec3(1.0), vTeam * 1.2, dye);
          float shine = 1.0 - diffuseColor.a; diffuseColor.a = 1.0; // eyes and gems: painted into the picture's alpha
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.45 + lum * 1.1), abs(vTint.a));`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * shine * 1.7;');
    };
    const depth = new T.MeshDepthMaterial({ side: T.DoubleSide });
    depth.onBeforeCompile = (sh) => { bend(sh); sh.vertexShader = sh.vertexShader.replace('SK *', 'skin() *'); };
    KIT[type] = { how: Object.assign({ lean: 0, arm: 0, wide: 0, hold: 0, stomp: 0, NB: nb }, TYPES[type]), NB: nb, joints, geo, full, light, far, mat, depth, uB, mesh: null, n: 0, cap: 0 };
    grow(KIT[type], 32);
  }
  function grow(K, c) {
    const { mesh, geo, mat, depth, uB, bones, team, tint, NB } = K;
    const old = mesh && { b: bones, t: team, i: tint, m: mesh.instanceMatrix.array };
    if (mesh) { scene.remove(mesh); mesh.dispose(); uB.value.dispose(); }
    const nb = new Float32Array(NB * 12 * c), nt = new Float32Array(c * 3), ni = new Float32Array(c * 4);
    uB.value = new T.DataTexture(nb, NB * 3, c, T.RGBAFormat, T.FloatType);
    geo.setAttribute('iTeam', new T.InstancedBufferAttribute(nt, 3)); geo.setAttribute('iTint', new T.InstancedBufferAttribute(ni, 4));
    const m = new T.InstancedMesh(geo, mat, c);
    if (old) { nb.set(old.b); nt.set(old.t); ni.set(old.i); m.instanceMatrix.array.set(old.m); }
    m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    m.onBeforeShadow = () => geo.setDrawRange(...(WM.R3 && WM.R3.far ? K.far : K.light)); m.onAfterShadow = () => geo.setDrawRange(...K.now);
    scene.add(m);
    Object.assign(K, { cap: c, bones: nb, team: nt, tint: ni, mesh: m });
  }
  // the glow pass needs only outlines
  D.simple = (v) => { for (const k in KIT) { const K = KIT[k]; if (K.n) K.geo.setDrawRange(...(!v ? K.now : WM.R3.far ? K.far : K.light)); } };
  D.begin = () => { for (const k in KIT) KIT[k].n = 0; };
  // the trial's own readout: frames a second, the graphics level in use, detailed soldiers on screen
  let box = null, f0 = 0, fn = 0;
  function readout() {
    const now = performance.now(); fn++;
    if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:50;padding:2px 8px;border-radius:6px;background:#000a;color:#fff;font:12px monospace;direction:ltr;pointer-events:none'; document.body.appendChild(box); f0 = now; fn = 0; }
    if (now - f0 > 1000) { box.textContent = Math.round(fn * 1000 / (now - f0)) + ' fps | ' + WM.R3.q + ' | ' + Object.values(KIT).reduce((a, k) => a + k.n, 0) + ' | ' + Object.keys(KIT).length + ' types'; f0 = now; fn = 0; }
  }
  D.end = function (env) {
    if (!D.ready) return;
    if (arg && D.mode) readout();
    for (const k in KIT) {
      const { mat, mesh, n, geo, uB } = KIT[k];
      if (env && mat.envMap !== env) { mat.envMap = env; mat.needsUpdate = true; }
      mesh.count = n; mesh.visible = n > 0; if (!n) continue;
      const K = KIT[k]; K.now = !WM.R3 || (WM.R3.q === 'high' && WM.R3.near) ? K.full : WM.R3.far && WM.R3.man < 50 ? K.far : K.light; geo.setDrawRange(...K.now);
      mesh.instanceMatrix.needsUpdate = uB.value.needsUpdate = geo.attributes.iTeam.needsUpdate = geo.attributes.iTint.needsUpdate = true;
    }
  };

  // ---- the pose: angles per bone. z swings a hanging limb forward, x spreads it sideways, y twists it ----
  const NMAX = 24, A = new Float32Array(NMAX * 3), M = new Float32Array(NMAX * 12), sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, hyp = Math.hypot;
  const set = (b, z, x, y) => { A[b * 3] = x || 0; A[b * 3 + 1] = y || 0; A[b * 3 + 2] = z || 0; };
  const mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
  function solve(NB, parents) {
    for (let b = 0; b < NB; b++) {
      const x = A[b * 3], y = A[b * 3 + 1], z = A[b * 3 + 2], cx = cos(x), sx = sin(x), cy = cos(y), sy = sin(y), cz = cos(z), sz = sin(z);
      // R = Ry * Rz * Rx
      const r = [cy * cz, -cy * sz * cx + sy * sx, cy * sz * sx + sy * cx, sz, cz * cx, -cz * sx, -sy * cz, sy * sz * cx + cy * sx, -sy * sz * sx + cy * cx];
      const p = parents[b], j = b * 3, o = b * 12;
      if (!(p >= 0)) { for (let i = 0; i < 3; i++) { for (let k = 0; k < 3; k++) M[o + i * 4 + k] = r[i * 3 + k]; M[o + i * 4 + 3] = joints[j + i]; } continue; }
      const q = p * 12, lx = joints[j] - joints[p * 3], ly = joints[j + 1] - joints[p * 3 + 1], lz = joints[j + 2] - joints[p * 3 + 2];
      for (let i = 0; i < 3; i++) {
        const a = M[q + i * 4], c = M[q + i * 4 + 1], d = M[q + i * 4 + 2];
        for (let k = 0; k < 3; k++) M[o + i * 4 + k] = a * r[k] + c * r[3 + k] + d * r[6 + k];
        M[o + i * 4 + 3] = a * lx + c * ly + d * lz + M[q + i * 4 + 3];
      }
    }
  }
  // turn bone b so that its resting direction v (in the chest's frame) points along d; its joint stands at p
  const CH = CHEST * 12, tmp = [0, 0, 0];
  function aimBone(b, vx, vy, vz, dx, dy, dz, px, py, pz) {
    let l = hyp(vx, vy, vz); vx /= l; vy /= l; vz /= l; l = hyp(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const ax = M[CH] * vx + M[CH + 1] * vy + M[CH + 2] * vz, ay = M[CH + 4] * vx + M[CH + 5] * vy + M[CH + 6] * vz, az = M[CH + 8] * vx + M[CH + 9] * vy + M[CH + 10] * vz;
    const cx = ay * dz - az * dy, cy = az * dx - ax * dz, cz = ax * dy - ay * dx, c = ax * dx + ay * dy + az * dz, k = 1 / max(0.02, 1 + c);
    const r = [c + cx * cx * k, cx * cy * k - cz, cx * cz * k + cy, cy * cx * k + cz, c + cy * cy * k, cy * cz * k - cx, cz * cx * k - cy, cz * cy * k + cx, c + cz * cz * k], o = b * 12;
    for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) M[o + i * 4 + n] = r[i * 3] * M[CH + n] + r[i * 3 + 1] * M[CH + 4 + n] + r[i * 3 + 2] * M[CH + 8 + n];
    M[o + 3] = px; M[o + 7] = py; M[o + 11] = pz;
  }
  // bring a fist to (x, y, z); the elbow points out and down
  function reach(ua, fa, sd, x, y, z, out) {
    const o = ua * 12, S = [M[o + 3], M[o + 7], M[o + 11]], j = joints, u = ua * 3, f = fa * 3, w = SWORD * 3;
    const e0 = [j[f] - j[u], j[f + 1] - j[u + 1], j[f + 2] - j[u + 2]], h0 = [j[w] - j[f], j[w + 1] - j[f + 1], j[w + 2] * sd - j[f + 2]], a = hyp(...e0), b = hyp(...h0);
    let dx = x - S[0], dy = y - S[1], dz = z - S[2], l = hyp(dx, dy, dz) || 0.01; const L = max(Math.abs(a - b) + 0.02, min(l, (a + b) * 0.992)); dx /= l; dy /= l; dz /= l;
    const m = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(max(0, a * a - m * m));
    let px = -0.45, py = -0.75, pz = sd * (out == null ? 0.55 : out); const q = px * dx + py * dy + pz * dz; px -= q * dx; py -= q * dy; pz -= q * dz; const pl = hyp(px, py, pz) || 1;
    const ex = S[0] + dx * m + px / pl * h, ey = S[1] + dy * m + py / pl * h, ez = S[2] + dz * m + pz / pl * h, tx = S[0] + dx * L, ty = S[1] + dy * L, tz = S[2] + dz * L;
    aimBone(ua, ...e0, ex - S[0], ey - S[1], ez - S[2], S[0], S[1], S[2]); aimBone(fa, ...h0, tx - ex, ty - ey, tz - ez, ex, ey, ez);
    return [tx, ty, tz];
  }
  // place a held thing: bone b at point p, its x axis along (dx, dy, dz), its y axis as near to (ux, uy, uz) as can be
  function holdAt(b, p, dx, dy, dz, ux, uy, uz, k) {
    let l = hyp(dx, dy, dz); dx /= l; dy /= l; dz /= l; const q = ux * dx + uy * dy + uz * dz; ux -= q * dx; uy -= q * dy; uz -= q * dz; l = hyp(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    const o = b * 12, s = k == null ? 1 : k;
    M[o] = dx * s; M[o + 4] = dy * s; M[o + 8] = dz * s; M[o + 1] = ux * s; M[o + 5] = uy * s; M[o + 9] = uz * s;
    M[o + 2] = (dy * uz - dz * uy) * s; M[o + 6] = (dz * ux - dx * uz) * s; M[o + 10] = (dx * uy - dy * ux) * s; M[o + 3] = p[0]; M[o + 7] = p[1]; M[o + 11] = p[2];
  }
  const shrink = (b, p) => holdAt(b, p, 1, 0, 0, 0, 1, 0, 0);
  // a shaft at an angle f in the plane of the march, leaning sideways by g; the edge of a blade leads the swing
  const shaft = (p, f, g) => { const c = cos(f), s = sin(f); holdAt(SWORD, p, c, s, g || 0, -s, c, 0); return [c, s, g || 0]; };
  // how far a blow is: up (raised) and cut (struck), from the time since the last blow and until the next
  let up = 0, cut = 0;
  function blow(s, D1, D2, D3, lead) {
    const k = s.sw; up = cut = 0;
    if (k < D3) { cut = k < D1 ? sm(k / D1) : k < D2 ? 1 : 1 - sm((k - D2) / (D3 - D2)); up = k < D1 ? 1 - sm(k / D1) : 0; } else if (s.ready && s.cd < lead) up = sm(1 - s.cd / lead);
  }
  // s: { walk 0..1, ph (stride), t (clock), sw (seconds since the last blow), ready (a foe in reach), dead 0..1, cd }
  // seat: for a rider, [x, y, z, pitch] of the saddle
  function pose(s, H, seat) {
    const w = seat ? 0 : s.walk, dn = s.high ? 0.2 : 1, p = s.ph * 9, t = s.t, idle = 1 - w, sp = sin(p), cp = cos(p), br = sin(t * 2.1) * 0.025, way = H.way, lg = H.robe ? 0.62 : 1;
    const g = (s.ready ? 1 : 0.35) * idle; // the fighting stance
    // legs: the knee folds while the leg comes forward
    const kL = max(0, cos(p - 0.35)), kR = max(0, -cos(p - 0.35));
    let tL = (w * (0.52 * sp + 0.1) + g * 0.34) * lg, tR = (w * (-0.52 * sp + 0.1) - g * 0.14) * lg, nL = -(w * (0.14 + 0.95 * kL) + g * 0.4) * lg, nR = -(w * (0.14 + 0.95 * kR) + g * 0.3) * lg;
    // arms at rest: the shield covers the body, the sword is carried low and forward
    let cz = -H.lean - 0.05 - w * 0.13 - g * 0.1, cy = w * 0.16 * sp - g * 0.35, cx = 0;
    let uL = 0.35 + 0.18 * g - w * 0.14 * sp + br, fL = 0.75 + 0.25 * g, uR = -0.12 + w * 0.3 * sp + 0.45 * g + br, fR = 0.45 + 0.75 * g, uRx = -0.12 - H.arm - 0.25 * g, uRy = 0, uLx = 0.16 + H.arm + 0.12 * g, wr = 0.1 + 0.35 * g, hd = 0;
    const blade = way === 'blade' || way === 'hammer' || way === 'throw';
    blow(s, way === 'great' ? 0.16 : 0.12, way === 'staff' ? 0.45 : 0.3, way === 'staff' ? 0.9 : way === 'great' ? 0.75 : 0.62, way === 'staff' ? 0.5 : way === 'spear' || way === 'spear2' ? 0.22 : 0.32);
    if (blade && (up || cut)) {
      // a blow: fast down and across, then back to guard. Just before the next one the blade is raised
      uR = mix(uR, 2.35, up); fR = mix(fR, 1.25, up); wr = mix(wr, 0.9, up); uRx = mix(uRx, -0.5, up); cy = mix(cy, -0.55, up); cz = mix(cz, 0.08, up);
      uR = mix(uR, 0.95, cut); fR = mix(fR, 0.18, cut); wr = mix(wr, -0.45, cut); uRx = mix(uRx, 0.25, cut); cy = mix(cy, 0.55, cut); cz = mix(cz, -0.32 - H.lean * 0.5, cut);
      uL -= 0.25 * cut;
      if (H.air) { cz = mix(cz, -0.75, cut * dn); uR = mix(uR, 1.15, cut); wr = mix(wr, -1.3, cut * dn); uRx = mix(uRx, -0.1, cut); } // from the air he leans out and chops down
    } else if (!blade) {
      if (way === 'great') { cy += mix(0, -0.4, up) + 0.45 * cut; cz += 0.16 * up - 0.22 * cut; }
      if (way === 'spear' || way === 'spear2') { cy = mix(cy, -0.75, g) + 0.55 * cut - 0.1 * up; cz -= 0.14 * cut; if (H.air) cz += 0.12 * up - 0.4 * cut * dn; }
      if (way === 'staff') { cy = mix(cy, -0.1, g) + 0.2 * up; cz += 0.08 * up - 0.12 * cut; }
      if (way === 'bow') { cy = mix(cy, -1.0, s.ready ? idle : 0); cz = mix(cz, 0, s.ready ? idle : 0); }
      if (way === 'drum') cy = 0.06 * sin(t * 6.5);
      if (way === 'ghost') { cz = -0.1 - 0.25 * s.walk - 0.2 * cut; cy = 0.1 * sin(t * 1.3); hd = 0.1; }
      if (way === 'claws') {
        const q = (Math.floor(s.t * 1.3) & 1) ? 1 : -1; cy = w * 0.25 * sp + q * (0.5 * cut - 0.45 * up); cz -= 0.15 * cut + w * 0.1;
        uL = 0.75 - w * 0.5 * sp + br * 3; uR = 0.75 + w * 0.5 * sp + br * 3; fL = fR = 0.85; uLx = 0.35; uRx = -0.35;
        if (q > 0) { uR = mix(mix(uR, 2.5, up), 1.3, cut); fR = mix(mix(fR, 1.2, up), 0.15, cut); uRx = mix(uRx, 0.25, cut); } else { uL = mix(mix(uL, 2.5, up), 1.3, cut); fL = mix(mix(fL, 1.2, up), 0.15, cut); uLx = mix(uLx, -0.25, cut); }
      }
    }
    if (cut && !seat) { tL += 0.22 * cut * lg; nL -= 0.18 * cut * lg; tR -= 0.18 * cut * lg; }
    if (s.dead) { const d = sm(s.dead); tL = mix(tL, 0.5, d); nL = mix(nL, -0.9, d); tR = mix(tR, 0.1, d); nR = mix(nR, -0.35, d); uL = mix(uL, 0.9, d); uR = mix(uR, 0.7, d); uRx = mix(uRx, -0.9, d); fR = mix(fR, 0.4, d); hd = 0.35 * d; cz = mix(cz, 0.1, d); }
    const astride = seat && !s.dead;
    set(HIPS, seat ? seat[3] : 0, H.stomp * w * sp, seat ? 0 : -w * 0.12 * sp - g * 0.25);
    set(CHEST, cz, cx, cy + (seat ? 0 : w * 0.12 * sp + g * 0.25));
    set(HEAD, -cz * 0.8 + hd - 0.03 - H.lean * 0.15, 0, -cy * 0.85 + (s.ready || seat ? 0 : idle * 0.22 * sin(t * 0.7 + s.ph)));
    set(UAL, uL, uLx, 0); set(FAL, fL, 0, 0.25); set(UAR, uR, uRx, uRy); set(FAR, fR, 0, 0);
    if (astride) { tL = tR = 1.05; nL = nR = -1.2; set(THL, tL, 0.62, 0); set(THR, tR, -0.62, 0); set(SHL, nL, -0.38, 0); set(SHR, nR, 0.38, 0); set(FTL, 0.3, 0, 0); set(FTR, 0.3, 0, 0); } else {
      set(THL, tL, 0.07 + H.wide + 0.1 * g, 0); set(THR, tR, -0.07 - H.wide - 0.1 * g, 0); set(SHL, nL, 0, 0); set(SHR, nR, 0, 0);
      // the foot: flat on the ground, toes up as the leg reaches forward, heel up as it pushes off
      set(FTL, -(tL + nL) * (1 - w * 0.35), 0, 0); set(FTR, -(tR + nR) * (1 - w * 0.35), 0, 0);
    }
    set(SWORD, wr, 0, 0); set(SHIELD, 0, 0, 0); set(ARROW, 0, 0, 0);
    set(CAPE, way === 'ghost' ? -0.15 - 0.35 * s.walk + 0.1 * sin(t * 2.3) : -cz * 0.6 - 0.06 - 0.5 * s.walk - 0.06 * sin(t * 1.9 + p) * (1 + 2 * s.walk), way === 'ghost' ? 0.12 * sin(t * 1.7) : 0.05 * sin(t * 1.3 + p * 0.5), 0);
    set(EXTRA, way === 'ghost' ? -0.2 - 0.3 * s.walk + 0.22 * sin(t * 2.3 - 1) : 0, way === 'ghost' ? 0.2 * sin(t * 1.7 - 1) : 0, 0);
    solve(H.NB, PARENT);
    if (!s.dead) hands(s, H, w, g, sp, br, seat);
    if (way === 'blade' && !H.on) shieldUp(H); else if (way === 'spear' && !H.on) shieldUp(H); else if ((way === 'blade' || way === 'spear') && H.hold) shieldUp(H);
    if (way === 'ghost' && !s.dead) { const y = (0.2 * up - 1.1 * cut) * (s.high ? 0.15 : 1), x = 0.45 * cut - 0.15 * up; for (let b = 0; b < H.NB; b++) { M[b * 12 + 3] += x; M[b * 12 + 7] += y; } } // he swoops
    // stand on the lower foot
    if (seat) { const dx = seat[0] - joints[0], dy = seat[1] - joints[1], dz = seat[2] - joints[2]; for (let b = 0; b < H.NB; b++) { M[b * 12 + 3] += dx; M[b * 12 + 7] += dy; M[b * 12 + 11] += dz; } } else if (!s.dead && way !== 'ghost') {
      const low = min(M[FTL * 12 + 7] - joints[FTL * 3 + 1], M[FTR * 12 + 7] - joints[FTR * 3 + 1]); for (let b = 0; b < H.NB; b++) M[b * 12 + 7] -= low;
    }
  }
  // the shield stays upright and faces the foe, whatever the arm does
  function shieldUp(H) {
    const o = SHIELD * 12, tw = 0.95, cs = cos(tw), sn = -sin(tw), lean = 0.08;
    M[o] = cs * cos(lean); M[o + 1] = -cs * sin(lean); M[o + 2] = sn; M[o + 4] = sin(lean); M[o + 5] = cos(lean); M[o + 6] = 0; M[o + 8] = -sn * cos(lean); M[o + 9] = sn * sin(lean); M[o + 10] = cs;
    M[o + 3] -= sn * H.hold; M[o + 11] -= cs * H.hold; // held in front of the fist
  }
  // weapons that need a hand in a certain place: the fists are brought to the shaft, the string, the drum
  function hands(s, H, w, g, sp, br, seat) {
    const way = H.way, on = s.ready ? 1 - w : 0, t = s.t, R = (x, y, z, o) => reach(UAR, FAR, 1, x, y, z, o), L = (x, y, z, o) => reach(UAL, FAL, -1, x, y, z, o), yb = br * 1.2 + w * 0.03 * Math.abs(sp);
    const m3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], lerp3 = (base) => (x, k) => m3(base, x, k);
    const wd = joints[UAR * 3 + 2]; // half the breadth of the shoulders
    if (way === 'great') {
      let p = m3([0.3, 1.0, 0.2], [0.34, 1.05, 0.14], on), f = mix(1.15, 0.95, on); p[1] += yb;
      p = m3(p, [0.02, 1.72, 0.22], up); f = mix(f, 2.45, up); p = m3(p, [0.52, 1.02, 0.02], cut); f = mix(f, -0.42, cut);
      const h = R(...p), d = shaft(h, f, mix(-0.35, 0, max(up, cut))), n = hyp(...d), r = mix(0.27, 0.22, up); L(h[0] - d[0] / n * r, h[1] - d[1] / n * r, h[2] - d[2] / n * r - 0.02);
    } else if (way === 'spear' || way === 'spear2') {
      const two = way === 'spear2', y = seat ? 1.05 : 1.12;
      let p = m3([0.16, 0.98, wd + 0.06], [-0.08, y + 0.02, wd * 0.62], on), f = mix(two ? 1.2 : 1.42, 0.06, on); p[1] += yb; if (seat && !on) { f = 1.25; }
      p = m3(p, [-0.2, y + 0.1, wd * 0.7], up); p = m3(p, [two ? 0.34 : 0.5, y + 0.08, wd * 0.35], cut); f = mix(f, -0.03, cut);
      if (H.air && on) { const dn = s.high ? 0.2 : 1; p = m3([0, y + 0.22, wd + 0.12], [-0.3, y + 0.62, wd + 0.1], up); p = m3(p, [0.56, y - 0.1 * dn, wd + 0.06], cut); f = mix(mix(-0.3, -0.5, up), -0.85, cut) * dn; } // from the air: raised high, then thrust down past the beast's neck
      const h = R(...p), d = shaft(h, f, two ? -0.12 : -0.05); if (two) { const r = 0.42; L(h[0] + d[0] * r, h[1] + d[1] * r, h[2] + d[2] * r - 0.02); }
    } else if (way === 'staff') {
      let p = m3([0.3 + 0.12 * sp * w, 1.02, wd + 0.04], [0.36, 1.08, wd * 0.9], on), f = 1.5 - 0.22 * sp * w; p[1] += yb;
      p = m3(p, [0.3, 1.36, wd * 0.8], up); f = mix(f, 1.7, up); p = m3(p, [0.58, 1.3, wd * 0.4], cut); f = mix(f, 0.75, cut); const h = R(...p); shaft(h, f, 0.04);
      if (up || cut || on) { const q = m3(m3([0.24, 1.0, -wd - 0.02], [0.3, 1.5, -wd * 0.9], up), [0.62, 1.38, -wd * 0.5], cut); L(...q); }
    } else if (way === 'bow') {
      const k = s.sw, draw = on * (k < 0.55 ? 0 : sm((0.62 - s.cd) / 0.45)), have = on && (k > 0.45), sh = [M[UAL * 12 + 3], M[UAL * 12 + 7], M[UAL * 12 + 11]];
      const p = m3([0.28 + 0.1 * sp * w, 0.92 + yb, -wd - 0.08], [sh[0] + 0.5, sh[1] - 0.02, sh[2] - 0.04], on), h = L(...p), f = mix(-0.55, 0.05, on), cx = cos(f), sy = sin(f);
      holdAt(SHIELD, h, cx, sy, 0, -sy, cx, mix(0.25, -0.12, on));
      const pull = 0.13 + 0.4 * draw + (k < 0.12 ? -0.03 * sin(k * 90) : 0), n = [h[0] - cx * pull, h[1] - sy * pull, h[2]];
      holdAt(ARROW, n, cx, sy, 0, 0, 1, 0, have ? 1 : 0);
      if (on) { const back = [M[UAR * 12 + 3] - 0.08, M[UAR * 12 + 7] + 0.24, M[UAR * 12 + 11] - 0.12], q = k < 0.1 ? 0 : k < 0.3 ? sm((k - 0.1) / 0.2) : 1 - sm((k - 0.3) / 0.25); const hold = k < 0.1 ? [h[0] - 0.55, h[1] + 0.02, h[2] + 0.1] : [n[0] - 0.05, n[1], n[2] + 0.03]; R(...m3(hold, back, q), 1.2); }
    } else if (way === 'throw') { if (s.sw > 0.07 && s.sw < 0.55 && s.ready) shrink(SWORD, [M[FAR * 12 + 3], M[FAR * 12 + 7], M[FAR * 12 + 11]]); } else if (way === 'drum') {
      // the sticks: one beat each in turn, on the time of the march
      const q = t * 6.5, a = max(0, sin(q)), b = max(0, -sin(q)), c = CHEST * 12, D = (x, y, z) => { x -= joints[3]; y -= joints[4]; z -= joints[5]; return [0, 4, 8].map((i) => M[c + i] * x + M[c + i + 1] * y + M[c + i + 2] * z + M[c + i + 3]); };
      const r = R(...D(0.26, 1.3 + 0.24 * a, 0.2), 1.1), l = L(...D(0.26, 1.3 + 0.24 * b, -0.2), 1.1); holdAt(SWORD, r, 1, -0.3 + 0.95 * a, -0.35, 0, 1, 0); holdAt(SHIELD, l, 1, -0.3 + 0.95 * b, 0.35, 0, 1, 0);
    } else if (way === 'ghost') { R(...m3([0.42, 1.18 + 0.05 * sin(t * 2), wd], [0.62, 1.36, wd * 0.5], max(cut, up * 0.4))); L(...m3([0.42, 1.18 + 0.05 * sin(t * 2 + 1.4), -wd], [0.62, 1.36, -wd * 0.5], max(cut, up * 0.4))); }
    if (seat && !H.hold && way !== 'great') L(seat[0] - seat[0] + 0.34, 1.02, -0.08); // the reins
  }
  // a beast: walks when slow and gallops when fast; the winged ones beat their wings and tuck their legs
  function beast(s, fly) {
    const w = s.walk, p = s.ph * 6.5, t = s.t, idle = 1 - w, sp = sin(p), hit = s.sw < 0.5 ? sin(min(1, s.sw / 0.5) * Math.PI) : 0; blow(s, 0.12, 0.2, 0.5, 0.2);
    for (let b = 0; b < 21; b++) set(b, 0, 0, 0);
    let stab = 0;
    if (fly) {
      // the attack: he stays at his height, so the rider's blow is seen. The neck draws back slowly and stabs down at the foe with the beak, once for each blow
      const raptor = fly === 'vulture_beast', k = s.sw, d = s.dead || 0; if (d) up = cut = 0;
      const jab = d ? 0 : k < 0.26 ? sm(k / 0.26) : k < 0.34 ? 1 : 1 - sm((k - 0.34) / 0.44), coil = d || !s.ready ? 0 : k < 0.26 ? 1 - sm(k / 0.26) : sm(1 - s.cd / 0.42), busy = max(jab, coil), dn = s.high ? 0.45 : 1;
      const q = t * (6.2 + 1.2 * w), calm = 1 - busy * 0.8, f = sin(q), f2 = sin(q - 0.9);
      set(0, 0.04 * cos(q) - 0.06 * w + 0.07 * coil - 0.08 * jab, 0, 0); set(1, 0.03 * cos(q) * calm + 0.06 * coil - 0.1 * jab, 0, 0);
      set(2, -0.12 * w - 0.05 * cos(q) * calm + 0.35 * coil - (raptor ? 0.95 : 1.05) * jab * dn, 0, 0.08 * sin(t * 0.8) * calm); set(3, 0.05 * cos(q) * calm + 0.1 * w - 0.4 * coil - (raptor ? 0.2 : 0.05) * jab * dn, 0, 0.1 * sin(t * 0.8) * calm);
      set(4, -0.08 + 0.08 * f + 0.15 * jab, 0, 0.08 * sin(t * 1.4)); set(5, 0.1 * f2, 0, 0.12 * sin(t * 1.4 - 0.8));
      for (const sd of [-1, 1]) { const o = sd < 0 ? 16 : 18; set(o, 0, -sd * (0.18 + 0.62 * f) * (1 - d) + sd * 0.5 * d, sd * 0.1 * cos(q)); set(o + 1, 0, -sd * (-0.1 + 0.5 * f2) * (1 - d), 0); }
      for (const [u, k] of [[6, 1], [8, -1]]) { set(u, -0.5 + 0.35 * jab + 0.06 * sin(t * 3 + k), 0, 0); set(u + 1, 0.75 - 0.2 * jab, 0, 0); }
      for (const [u, k] of [[10, 1], [13, -1]]) { set(u, -0.55 + 0.05 * sin(t * 2.4 + k), 0, 0); set(u + 1, 0.35, 0, 0); set(u + 2, -0.5, 0, 0); }
      stab = 0.17 * jab - 0.05 * coil;
    } else {
      // a gallop: the hind legs strike nearly together, then the fore legs; each pair a little apart
      const leg = (u, ph, hind) => {
        const c = sin(p + ph), l = max(0, cos(p + ph)), sway = w * 0.62 * c;
        if (hind) { set(u, sway + 0.08 * w, 0, 0); set(u + 1, -w * (0.55 * l + 0.12), 0, 0); set(u + 2, w * (0.75 * l) - w * 0.1 * c, 0, 0); } else { set(u, sway, 0, 0); set(u + 1, -w * 1.15 * l, 0, 0); }
      };
      leg(6, 0, 0); leg(8, 0.7, 0); leg(10, 2.5, 1); leg(13, 3.2, 1);
      set(0, w * 0.075 * sin(p + 1.9) + 0.1 * cut, 0, 0); set(1, -w * 0.05 * sin(p + 1.9), 0, 0);
      set(2, -w * (0.16 + 0.1 * sin(p + 0.6)) + 0.03 * sin(t * 1.1) * idle - 0.2 * cut, 0, idle * 0.12 * sin(t * 0.5)); set(3, w * 0.12 + 0.06 * sin(t * 1.1 + 1) * idle + 0.15 * cut, 0, idle * 0.1 * sin(t * 0.5));
      set(4, -w * 0.75 - 0.05, 0.1 * sin(t * 1.6) * idle, 0.12 * sin(t * 1.6)); set(5, w * (0.25 + 0.15 * sin(p)), 0.15 * sin(t * 1.6 - 0.8) * idle, 0.15 * sin(t * 1.6 - 0.8));
    }
    solve(21, BPARENT);
    const y = fly || s.dead ? 0 : w * 0.07 * sin(p + 0.4); for (let b = 0; b < 21; b++) M[b * 12 + 7] += y;
    if (stab) { const x = M[39] - M[27], h = M[43] - M[31], l = hyp(x, h) || 1; M[39] += x / l * stab; M[43] += h / l * stab; } // the neck stretches as he stabs
    const o = 240; return [M[o + 3], M[o + 7], M[o + 11], Math.atan2(M[o + 4], M[o])];
  }
  // a siege engine: wheels, and an arm that whips up and is slowly wound down again
  function engine(s) {
    const k = s.sw, rest = 0, thrown = -1.45, a = k < 0.14 ? sm(k / 0.14) : k < 0.5 ? 1 : 1 - sm((k - 0.5) / 1.5), jolt = k < 0.5 ? 0.04 * sin(k * 25) * (1 - k * 2) : 0;
    set(0, jolt, 0, 0); set(1, -s.ph * 7, 0, 0); set(2, -s.ph * 7, 0, 0); set(3, mix(rest, thrown, a), 0, 0); set(4, 0, 0, 0); for (let b = 5; b < 21; b++) set(b, 0, 0, 0); solve(21, EPARENT);
    if (k > 0.1 && k < 2) shrink(4, [M[51], M[55], M[59]]);
  }
  // copy the finished pose into the type's list
  function store(K, m, c, ti) {
    if (K.n >= K.cap) grow(K, K.cap * 2);
    const { bones, team, tint, mesh, n, NB } = K, J = K.joints, o0 = n * NB * 12;
    for (let b = 0; b < NB; b++) {
      const o = b * 12, x = J[b * 3], y = J[b * 3 + 1], z = J[b * 3 + 2];
      for (let i = 0; i < 3; i++) {
        const a = M[o + i * 4], d = M[o + i * 4 + 1], e = M[o + i * 4 + 2], q = o0 + o + i * 4;
        bones[q] = a; bones[q + 1] = d; bones[q + 2] = e; bones[q + 3] = M[o + i * 4 + 3] - (a * x + d * y + e * z);
      }
    }
    m.toArray(mesh.instanceMatrix.array, n * 16);
    team[n * 3] = c.r; team[n * 3 + 1] = c.g; team[n * 3 + 2] = c.b;
    tint[n * 4] = ti ? ti[0] : 0; tint[n * 4 + 1] = ti ? ti[1] : 0; tint[n * 4 + 2] = ti ? ti[2] : 0; tint[n * 4 + 3] = ti ? ti[3] : 0;
    K.n++;
  }
  // draw one soldier. m: its place (Matrix4); c: the army's colour; ti: [r, g, b, strength]
  D.put = function (type, m, c, ti, s) {
    const K = KIT[type], H = K.how; let seat = null;
    const e = m.elements; if (WM.R3 && WM.R3.sees && !WM.R3.sees(e[12], e[13] + 1, e[14], 4)) return;
    if (H.on) { const k = beastOf(H), B = KIT[k]; joints = B.joints; seat = beast(s, k.endsWith('_beast') && k); store(B, m, c, ti); }
    joints = K.joints;
    if (H.engine) engine(s); else if (H.beast) beast(s, type.endsWith('_beast') && type); else pose(s, H, seat);
    if (seat) { const k = 0.9, x = seat[0], y = seat[1], z = seat[2]; for (let b = 0; b < K.NB; b++) for (let i = 0; i < 3; i++) { const o = b * 12 + i * 4; M[o] *= k; M[o + 1] *= k; M[o + 2] *= k; M[o + 3] = [x, y, z][i] + (M[o + 3] - [x, y, z][i]) * k; } } // a little smaller, as his beast is
    store(K, m, c, ti);
  };
  D.top = (type) => (TYPES[type].on ? 2.9 : TYPES[type].engine ? 1.9 : 2.25);
})();
