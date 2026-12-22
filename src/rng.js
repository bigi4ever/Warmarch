// Warmarch — deterministic helpers for networked play.
// The simulation must produce bit-identical results on every client, so it draws
// randomness from a seeded generator (never Math.random) and avoids maths whose
// rounding may differ between browsers. Render-only randomness can keep Math.random.
(function () {
  // sfc32: small, fast, 32-bit state words, identical in every JS engine
  class RNG {
    constructor(seed) {
      seed = (seed >>> 0) || 1;
      this.a = 0x9e3779b9; this.b = 0x243f6a88; this.c = 0xb7e15162; this.d = seed;
      for (let i = 0; i < 15; i++) this.u32();
    }
    u32() {
      let { a, b, c, d } = this;
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      this.a = a; this.b = b; this.c = c; this.d = d;
      return t >>> 0;
    }
    next() { return this.u32() / 4294967296; }            // [0, 1)
    range(a, b) { return a + this.next() * (b - a); }     // [a, b)
    int(n) { return Math.floor(this.next() * n); }        // 0 … n-1
    state() { return [this.a, this.b, this.c, this.d]; }
    setState(s) { [this.a, this.b, this.c, this.d] = s; }
  }
  WM.RNG = RNG;
  WM.newSeed = () => (Math.random() * 4294967296) >>> 0;

  // sqrt is correctly rounded everywhere; Math.hypot is not specified that tightly
  WM.hyp = (dx, dy) => Math.sqrt(dx * dx + dy * dy);

  // ---- state checksum (FNV-1a over everything the simulation depends on) ----
  // Fog, effects, floaters and sounds are per-client presentation and are left out.
  const buf = new DataView(new ArrayBuffer(8));
  function hasher() {
    let h = 0x811c9dc5;
    const byte = (x) => { h ^= x & 255; h = Math.imul(h, 0x01000193); };
    return {
      num(v) {
        if (v == null) v = -1e300; else if (typeof v === 'boolean') v = v ? 1 : 0;
        buf.setFloat64(0, v);
        for (let i = 0; i < 8; i++) byte(buf.getUint8(i));
      },
      str(s) { s = s || ''; for (let i = 0; i < s.length; i++) byte(s.charCodeAt(i)); byte(0); },
      get() { return h >>> 0; },
    };
  }

  WM.checksum = function (g) {
    const H = hasher();
    H.num(g.nextId); H.num(g.time); H.num(g.countdown); H.str(g.phase);
    H.num(g.over ? g.over.winner : -1);
    if (g.rng) for (const w of g.rng.state()) H.num(w);
    for (const s of g.sides) {
      H.num(s.gold); H.num(s.upgrades.weapons); H.num(s.upgrades.armor);
      const bd = s.builder; H.num(bd.x); H.num(bd.y); H.num(bd.tx); H.num(bd.ty); H.num(bd.task ? bd.task.id : -1);
      H.num(s.stats.kills); H.num(s.stats.lost); H.num(s.stats.earned); H.num(s.incomeMult);
      const kb = s.stats.killsBy || {};
      for (const k of Object.keys(kb).sort()) { H.str(k); H.num(kb[k]); }
    }
    if (g.spells) for (const k of WM.SPELL_ORDER) H.num(g.spells[k]);
    for (const b of g.buildings) {
      H.num(b.id); H.str(b.type); H.num(b.side); H.num(b.hp); H.num(b.level); H.str(b.state);
      H.num(b.progress); H.num(b.prod); H.num(b.cd); H.num(b.every); H.num(b.invested); H.num(b.maxHp);
    }
    for (const u of g.units) {
      H.num(u.id); H.str(u.type); H.num(u.x); H.num(u.y); H.num(u.hp); H.num(u.cd);
      H.num(u.retarget); H.num(u.target ? u.target.id : -1); H.num(u.plague); H.num(u.raiseCd);
      if (u.frozen > 0) H.num(u.frozen); // only with spells, so battles without them keep their sums
      H.num(u.rising); H.num(u.plagueRate); H.num(u.plagueSide); H.num(u.level); H.num(u.radius); H.num(u.maxHp);
    }
    for (const p of g.projectiles) { H.num(p.x); H.num(p.y); H.num(p.target ? p.target.id : -1); H.num(p.dmg); }
    return H.get();
  };
})();
