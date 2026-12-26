// Spawn To Glory: detailed soldiers (a trial). One mesh with a skeleton and painted textures per soldier type, drawn
// for all soldiers of that type in one call: the bones of every soldier travel to the GPU in a small texture.
// The models are made by tools/soldiers/. On only with ?hd=1 (all soldiers that have a model) or ?hd=2 (every
// second pair, to compare).
(function () {
  const HIPS = 0, CHEST = 1, HEAD = 2, UAL = 3, FAL = 4, UAR = 5, FAR = 6, THL = 7, SHL = 8, FTL = 9, THR = 10, SHR = 11, FTR = 12, SWORD = 13, SHIELD = 14, NB = 15;
  const PARENT = [-1, HIPS, CHEST, CHEST, UAL, CHEST, UAR, HIPS, THL, SHL, HIPS, THR, SHR, FAR, FAL];
  const D = WM.Detail = { mode: 0, ready: false };
  const arg = /[?&]hd=([12])/.exec(location.search); D.mode = arg ? +arg[1] : 0;
  let T, scene, joints; // joints: of the soldier being posed
  // how each soldier carries himself: lean forward, arms held away from the body, shield turned to the foe, lighter step
  const TYPES = {
    footman: { lean: 0, arm: 0, wide: 0, hold: 0.17, stomp: 0 },
    grunt: { lean: 0.17, arm: 0.12, wide: 0.05, hold: 0.15, stomp: 0.06 },
  };
  const KIT = {}; // type -> its mesh, textures and this frame's soldiers
  D.use = (type, id) => D.ready && !!KIT[type] && (D.mode === 1 || (D.mode === 2 && (id >> 1) % 2 === 0));

  D.load = async function (THREE, sc, fogify) {
    if (!D.mode || D.busy) return; D.busy = true;
    T = THREE; scene = sc;
    await Promise.all(Object.keys(TYPES).map((k) => loadKit(k, fogify)));
    D.ready = true;
  };
  async function loadKit(type, fogify) {
    const dir = 'assets/models/' + type + '/';
    const tex = async (f, srgb) => {
      const t = await new T.TextureLoader().loadAsync(dir + f);
      t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace;
      return t;
    };
    const [buf, color, normal, mix] = await Promise.all([fetch(dir + type + '.bin').then((r) => r.arrayBuffer()), tex('color.webp', true), tex('normal.webp'), tex('mix.webp')]);
    const [nv, ni, nb] = new Uint32Array(buf, 0, 4);
    let o = 16; const take = (C, len) => { const a = new C(buf, o, len); o += a.byteLength; return a; };
    const joints = take(Float32Array, nb * 3);
    const geo = new T.InstancedBufferGeometry();
    const pos = take(Int16Array, nv * 4), pf = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pf[i * 3 + k] = pos[i * 4 + k] / 8192;
    geo.setAttribute('position', new T.BufferAttribute(pf, 3));
    geo.setAttribute('normal', new T.BufferAttribute(take(Int8Array, nv * 4), 4, true));
    geo.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, nv * 2), 2, true));
    geo.setAttribute('bIdx', new T.BufferAttribute(take(Uint8Array, nv * 4), 4));
    geo.setAttribute('bWgt', new T.BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    geo.setIndex(new T.BufferAttribute(take(Uint16Array, ni), 1));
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
    mat.customProgramCacheKey = () => 'detail';
    mat.onBeforeCompile = (sh) => {
      base(sh); bend(sh);
      sh.vertexShader = sh.vertexShader.replace('SK *', 'sk *').replace('#include <common>', '#include <common>\nattribute vec3 iTeam; attribute vec4 iTint; varying vec3 vTeam; varying vec4 vTint;')
        .replace('#include <begin_vertex>', 'vTeam = iTeam; vTint = iTint;\n#include <begin_vertex>');
      // the army's colour dyes the cloth and the shield; a tint (hit, ice, healing) washes over everything
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeam; varying vec4 vTint;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float dye = texture2D(roughnessMap, vRoughnessMapUv).r;
          diffuseColor.rgb *= mix(vec3(1.0), vTeam * 1.2, dye);
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.45 + lum * 1.1), abs(vTint.a));`);
    };
    const depth = new T.MeshDepthMaterial({ side: T.DoubleSide });
    depth.onBeforeCompile = (sh) => { bend(sh); sh.vertexShader = sh.vertexShader.replace('SK *', 'skin() *'); };
    KIT[type] = { how: TYPES[type], joints, geo, mat, depth, uB, mesh: null, n: 0, cap: 0 };
    grow(KIT[type], 32);
  }
  function grow(K, c) {
    const { mesh, geo, mat, depth, uB, bones, team, tint } = K;
    const old = mesh && { b: bones, t: team, i: tint, m: mesh.instanceMatrix.array };
    if (mesh) { scene.remove(mesh); mesh.dispose(); uB.value.dispose(); }
    const nb = new Float32Array(NB * 12 * c), nt = new Float32Array(c * 3), ni = new Float32Array(c * 4);
    uB.value = new T.DataTexture(nb, NB * 3, c, T.RGBAFormat, T.FloatType);
    geo.setAttribute('iTeam', new T.InstancedBufferAttribute(nt, 3)); geo.setAttribute('iTint', new T.InstancedBufferAttribute(ni, 4));
    const m = new T.InstancedMesh(geo, mat, c);
    if (old) { nb.set(old.b); nt.set(old.t); ni.set(old.i); m.instanceMatrix.array.set(old.m); }
    m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    scene.add(m);
    Object.assign(K, { cap: c, bones: nb, team: nt, tint: ni, mesh: m });
  }
  D.begin = () => { for (const k in KIT) KIT[k].n = 0; };
  // the trial's own readout: frames a second, the graphics level in use, detailed soldiers on screen
  let box = null, f0 = 0, fn = 0;
  function readout() {
    const now = performance.now(); fn++;
    if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:50%;top:44px;transform:translateX(-50%);z-index:50;padding:2px 8px;border-radius:6px;background:#000a;color:#fff;font:12px monospace;direction:ltr;pointer-events:none'; document.body.appendChild(box); f0 = now; fn = 0; }
    if (now - f0 > 1000) { box.textContent = Math.round(fn * 1000 / (now - f0)) + ' fps | ' + WM.R3.q + ' | ' + Object.values(KIT).map((k) => k.n).join('+'); f0 = now; fn = 0; }
  }
  D.end = function (env) {
    if (!D.ready) return;
    readout();
    for (const k in KIT) {
      const { mat, mesh, n, geo, uB } = KIT[k];
      if (env && mat.envMap !== env) { mat.envMap = env; mat.needsUpdate = true; }
      mesh.count = n; mesh.visible = n > 0; if (!n) continue;
      mesh.instanceMatrix.needsUpdate = uB.value.needsUpdate = geo.attributes.iTeam.needsUpdate = geo.attributes.iTint.needsUpdate = true;
    }
  };

  // ---- the pose: angles per bone. z swings a hanging limb forward, x spreads it sideways, y twists it ----
  const A = new Float32Array(NB * 3), M = new Float32Array(NB * 12), sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min;
  const set = (b, z, x, y) => { A[b * 3] = x || 0; A[b * 3 + 1] = y || 0; A[b * 3 + 2] = z || 0; };
  const mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
  function solve() {
    for (let b = 0; b < NB; b++) {
      const x = A[b * 3], y = A[b * 3 + 1], z = A[b * 3 + 2], cx = cos(x), sx = sin(x), cy = cos(y), sy = sin(y), cz = cos(z), sz = sin(z);
      // R = Ry * Rz * Rx
      const r = [cy * cz, -cy * sz * cx + sy * sx, cy * sz * sx + sy * cx, sz, cz * cx, -cz * sx, -sy * cz, sy * sz * cx + cy * sx, -sy * sz * sx + cy * cx];
      const p = PARENT[b], j = b * 3, o = b * 12;
      if (p < 0) { for (let i = 0; i < 3; i++) { for (let k = 0; k < 3; k++) M[o + i * 4 + k] = r[i * 3 + k]; M[o + i * 4 + 3] = joints[j + i]; } continue; }
      const q = p * 12, lx = joints[j] - joints[p * 3], ly = joints[j + 1] - joints[p * 3 + 1], lz = joints[j + 2] - joints[p * 3 + 2];
      for (let i = 0; i < 3; i++) {
        const a = M[q + i * 4], c = M[q + i * 4 + 1], d = M[q + i * 4 + 2];
        for (let k = 0; k < 3; k++) M[o + i * 4 + k] = a * r[k] + c * r[3 + k] + d * r[6 + k];
        M[o + i * 4 + 3] = a * lx + c * ly + d * lz + M[q + i * 4 + 3];
      }
    }
  }
  // s: { walk 0..1, ph (stride), t (clock), sw (seconds since the last blow), ready (a foe in reach), dead 0..1, cd }
  function pose(s, H) {
    const w = s.walk, p = s.ph * 9, t = s.t, idle = 1 - w, sp = sin(p), cp = cos(p), br = sin(t * 2.1) * 0.025;
    const g = (s.ready ? 1 : 0.35) * idle; // the fighting stance
    // legs: the knee folds while the leg comes forward
    const kL = max(0, cos(p - 0.35)), kR = max(0, -cos(p - 0.35));
    let tL = w * (0.52 * sp + 0.1) + g * 0.34, tR = w * (-0.52 * sp + 0.1) - g * 0.14, nL = -(w * (0.14 + 0.95 * kL) + g * 0.4), nR = -(w * (0.14 + 0.95 * kR) + g * 0.3);
    // arms at rest: the shield covers the body, the sword is carried low and forward
    let cz = -H.lean - 0.05 - w * 0.13 - g * 0.1, cy = w * 0.16 * sp - g * 0.35, cx = 0;
    let uL = 0.35 + 0.18 * g - w * 0.14 * sp + br, fL = 0.75 + 0.25 * g, uR = -0.12 + w * 0.3 * sp + 0.45 * g + br, fR = 0.45 + 0.75 * g, uRx = -0.12 - H.arm - 0.25 * g, uRy = 0, wr = 0.1 + 0.35 * g, hd = 0;
    // a blow: fast down and across, then back to guard. Just before the next one the blade is raised
    const k = s.sw, D1 = 0.12, D2 = 0.3, D3 = 0.62;
    let up = 0, cut = 0;
    if (k < D3) { cut = k < D1 ? sm(k / D1) : k < D2 ? 1 : 1 - sm((k - D2) / (D3 - D2)); up = k < D1 ? 1 - sm(k / D1) : 0; }
    else if (s.ready && s.cd < 0.3) up = sm(1 - s.cd / 0.3);
    if (up || cut) {
      uR = mix(uR, 2.35, up); fR = mix(fR, 1.25, up); wr = mix(wr, 0.9, up); uRx = mix(uRx, -0.5, up); cy = mix(cy, -0.55, up); cz = mix(cz, 0.08, up);
      uR = mix(uR, 0.95, cut); fR = mix(fR, 0.18, cut); wr = mix(wr, -0.45, cut); uRx = mix(uRx, 0.25, cut); cy = mix(cy, 0.55, cut); cz = mix(cz, -0.32, cut);
      tL += 0.22 * cut; nL -= 0.18 * cut; tR -= 0.18 * cut; uL -= 0.25 * cut;
    }
    if (s.dead) { const d = sm(s.dead); tL = mix(tL, 0.5, d); nL = mix(nL, -0.9, d); tR = mix(tR, 0.1, d); nR = mix(nR, -0.35, d); uL = mix(uL, 0.9, d); uR = mix(uR, 0.7, d); uRx = mix(uRx, -0.9, d); fR = mix(fR, 0.4, d); hd = 0.35 * d; cz = mix(cz, 0.1, d); }
    set(HIPS, 0, H.stomp * w * sp, -w * 0.12 * sp - g * 0.25);
    set(CHEST, cz, cx, cy + w * 0.12 * sp + g * 0.25);
    set(HEAD, -cz * 0.8 + hd - 0.03 - H.lean * 0.15, 0, -(cy) * 0.85);
    set(UAL, uL, 0.16 + H.arm + 0.1 * g, 0.25); set(FAL, fL, 0, 0.55);
    set(UAR, uR, uRx, uRy); set(FAR, fR, 0, 0);
    set(SWORD, wr, 0, 0); 
    set(THL, tL, 0.07 + H.wide + 0.07 * g, g * 0.1); set(SHL, nL); set(FTL, -(tL + nL) * 0.85 + w * 0.25 * kL);
    set(THR, tR, -0.07 - H.wide - 0.1 * g, -g * 0.35); set(SHR, nR); set(FTR, -(tR + nR) * 0.85 + w * 0.25 * kR);
    solve();
    // the shield is kept upright and turned to the foe, whatever the arm does
    const sy = -(0.75 + 0.5 * g) + 0.35 * cut, o = SHIELD * 12, cs = cos(sy), sn = sin(sy), lean = -0.12;
    M[o] = cs * cos(lean); M[o + 1] = -cs * sin(lean); M[o + 2] = sn; M[o + 4] = sin(lean); M[o + 5] = cos(lean); M[o + 6] = 0; M[o + 8] = -sn * cos(lean); M[o + 9] = sn * sin(lean); M[o + 10] = cs;
    M[o + 3] -= sn * H.hold; M[o + 11] -= cs * H.hold; // held in front of the fist
    // stand on the lower foot
    const low = min(M[FTL * 12 + 7] - joints[FTL * 3 + 1], M[FTR * 12 + 7] - joints[FTR * 3 + 1]);
    if (!s.dead) { for (let b = 0; b < NB; b++) M[b * 12 + 7] -= low; }
  }
  // draw one soldier. m: its place (Matrix4); c: the army's colour; ti: [r, g, b, strength]
  D.put = function (type, m, c, ti, s) {
    const K = KIT[type], n = K.n;
    if (n >= K.cap) grow(K, K.cap * 2);
    const { bones, team, tint, mesh } = K;
    joints = K.joints; pose(s, K.how);
    const o0 = n * NB * 12;
    for (let b = 0; b < NB; b++) {
      const o = b * 12, x = joints[b * 3], y = joints[b * 3 + 1], z = joints[b * 3 + 2];
      for (let i = 0; i < 3; i++) {
        const a = M[o + i * 4], d = M[o + i * 4 + 1], e = M[o + i * 4 + 2], q = o0 + o + i * 4;
        bones[q] = a; bones[q + 1] = d; bones[q + 2] = e; bones[q + 3] = M[o + i * 4 + 3] - (a * x + d * y + e * z);
      }
    }
    m.toArray(mesh.instanceMatrix.array, n * 16);
    team[n * 3] = c.r; team[n * 3 + 1] = c.g; team[n * 3 + 2] = c.b;
    tint[n * 4] = ti ? ti[0] : 0; tint[n * 4 + 1] = ti ? ti[1] : 0; tint[n * 4 + 2] = ti ? ti[2] : 0; tint[n * 4 + 3] = ti ? ti[3] : 0;
    K.n++;
  };
})();
