// Warmarch — background music, synthesised live with the Web Audio API (no audio files).
// Four original looping tracks. A small step sequencer schedules notes slightly ahead of time.
(function () {
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(n);
    if (!m) throw new Error('bad note ' + n);
    return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // "D4 - F4 . A4": a note, '-' holds the previous note, '.' is a rest. Each token is `unit` steps.
  function line(str, unit) {
    const ev = []; let cur = null;
    str.trim().split(/\s+/).forEach((tk, i) => {
      if (tk === '-') { if (cur) cur.len += unit; } else if (tk === '.') cur = null;
      else { cur = { step: i * unit, m: midi(tk), len: unit }; ev.push(cur); }
    });
    return ev;
  }
  // "x..o": x = hit, o = soft hit
  function hits(str) {
    const out = [];
    [...str.replace(/\s/g, '')].forEach((c, i) => { if (c === 'x') out.push([i, 1]); else if (c === 'o') out.push([i, 0.5]); });
    return out;
  }

  const CHORD = {
    Dm: ['D3', 'F3', 'A3'], Bb: ['Bb2', 'D3', 'F3'], C: ['C3', 'E3', 'G3'], Gm: ['G2', 'Bb2', 'D3'],
    A: ['A2', 'C#3', 'E3'], Am: ['A2', 'C3', 'E3'], F: ['F2', 'A2', 'C3'], G: ['G2', 'B2', 'D3'],
    E: ['E2', 'G#2', 'B2'], Em: ['E3', 'G3', 'B3'], Fh: ['F3', 'A3', 'C4'], Ch: ['C3', 'E3', 'G3'], Dmh: ['D3', 'F3', 'A3'],
    D: ['D3', 'F#3', 'A3'], E5p: ['E2', 'B2', 'E3'], D5p: ['D2', 'A2', 'D3'], C5p: ['C2', 'G2', 'C3'],
    Cm: ['C3', 'Eb3', 'G3'], Ab: ['Ab2', 'C3', 'Eb3'], Fm: ['F2', 'Ab2', 'C3'], Db: ['Db3', 'F3', 'Ab3'],
  };

  // ---------- instruments: each is (ac, out, t, dur, freq, vol) ----------
  let ac = null;
  function envHold(g, t, a, dur, vol, r) {
    const hold = Math.max(t + a, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, hold);
    g.gain.linearRampToValueAtTime(0, hold + r);
    return hold + r + 0.05;
  }
  function envDecay(g, t, a, vol, dec) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    return t + a + dec + 0.05;
  }
  function osc(type, f, t, end, dest, detune) {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
    if (detune) o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(end);
    return o;
  }
  function lp(freq, dest, q) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q || 0.7;
    f.connect(dest); return f;
  }
  function gainTo(dest) { const g = ac.createGain(); g.connect(dest); return g; }

  const INST = {
    brass(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(500, g, 2);
      fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(1800, t + 0.06); fl.frequency.linearRampToValueAtTime(1100, t + 0.3);
      const end = envHold(g, t, 0.04, dur * 0.92, vol, 0.12);
      osc('sawtooth', f, t, end, fl); osc('sawtooth', f, t, end, fl, 8);
    },
    strings(out, t, dur, f, vol) { // short bowed notes
      const g = gainTo(out), fl = lp(2400, g);
      const end = envHold(g, t, 0.01, dur * 0.7, vol, 0.08);
      osc('sawtooth', f, t, end, fl, -6); osc('sawtooth', f, t, end, fl, 6);
    },
    flute(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(3000, g);
      const end = envHold(g, t, 0.03, dur * 0.85, vol, 0.1);
      const o = osc('triangle', f, t, end, fl);
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 12;
      lfo.connect(lg); lg.connect(o.detune); lfo.start(t); lfo.stop(end);
      const o2 = ac.createGain(); o2.gain.value = 0.15; o2.connect(fl); osc('sine', f * 2, t, end, o2);
    },
    pluck(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(2600, g);
      const end = envDecay(g, t, 0.004, vol, 0.35);
      const sq = ac.createGain(); sq.gain.value = 0.25; sq.connect(fl);
      osc('triangle', f, t, end, fl); osc('square', f, t, end, sq);
    },
    bell(out, t, dur, f, vol) {
      const g = gainTo(out), g2 = gainTo(out);
      const end = envDecay(g, t, 0.005, vol, 2.4); envDecay(g2, t, 0.005, vol * 0.35, 0.9);
      osc('sine', f, t, end, g); osc('sine', f * 2.76, t, end, g2);
    },
    pad(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(1600, g);
      const end = envHold(g, t, 0.7, dur, vol, 1.2);
      osc('sawtooth', f, t, end, fl, -9); osc('sawtooth', f, t, end, fl, 9);
    },
    bass(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(520, g);
      const end = envHold(g, t, 0.01, dur * 0.85, vol, 0.08);
      osc('triangle', f, t, end, g); osc('sawtooth', f, t, end, fl);
      // an octave-up edge so the bass line still shows on small phone speakers
      const up = ac.createGain(); up.gain.value = 0.35; up.connect(lp(1500, g)); osc('square', f * 2, t, end, up);
    },
    horn(out, t, dur, f, vol) { // low, growling war horn
      const g = gainTo(out), fl = lp(650, g, 1.5);
      const end = envHold(g, t, 0.07, dur * 0.95, vol, 0.2);
      osc('sawtooth', f, t, end, fl); osc('sawtooth', f, t, end, fl, 14);
      const sub = ac.createGain(); sub.gain.value = 0.4; sub.connect(fl); osc('square', f / 2, t, end, sub);
    },
    organ(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(1300, g);
      const end = envHold(g, t, 0.03, dur, vol, 0.4);
      osc('sine', f, t, end, g);
      const h = ac.createGain(); h.gain.value = 0.25; h.connect(fl); osc('square', f * 2, t, end, h);
      const h3 = ac.createGain(); h3.gain.value = 0.12; h3.connect(fl); osc('sawtooth', f * 3, t, end, h3);
    },
    choir(out, t, dur, f, vol) { // saws through two vowel formants: a ghostly "aah"
      const g = gainTo(out);
      const end = envHold(g, t, 0.8, dur, vol, 1.3);
      for (const [ff, q, a] of [[700, 5, 1], [1150, 6, 0.6]]) {
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
        const bg = ac.createGain(); bg.gain.value = a * 3; bp.connect(bg); bg.connect(g);
        osc('sawtooth', f, t, end, bp, -10); osc('sawtooth', f, t, end, bp, 10);
      }
    },
    harpsi(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(4200, g);
      const end = envDecay(g, t, 0.002, vol, 0.5);
      osc('sawtooth', f, t, end, fl);
      const h = ac.createGain(); h.gain.value = 0.3; h.connect(fl); osc('square', f * 2, t, end, h);
    },
    drone(out, t, dur, f, vol) {
      const g = gainTo(out);
      const end = envHold(g, t, 1.2, dur, vol, 1.5);
      osc('sine', f, t, end, g); osc('triangle', f * 2, t, end, gainTo(g));
      const up = ac.createGain(); up.gain.value = 0.25; up.connect(lp(1200, g)); osc('sawtooth', f * 4, t, end, up);
    },
  };
  function noiseHit(out, t, dur, vol, type, freq, q) {
    const src = ac.createBufferSource(); src.buffer = WM.Sound.noiseBuf();
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = gainTo(out); src.connect(f); f.connect(g);
    const end = envDecay(g, t, 0.002, vol, dur);
    src.start(t, Math.random() * 0.5); src.stop(end);
  }
  function thump(out, t, f0, f1, dur, vol) {
    const g = gainTo(out), o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g); const end = envDecay(g, t, 0.003, vol, dur); o.start(t); o.stop(end);
    // a higher 'skin' tone: phone speakers cannot play the low thump itself
    const g2 = gainTo(out), o2 = ac.createOscillator(); o2.type = 'triangle';
    o2.frequency.setValueAtTime(f0 * 2.6, t); o2.frequency.exponentialRampToValueAtTime(f1 * 2.6, t + dur * 0.5);
    o2.connect(g2); const end2 = envDecay(g2, t, 0.002, vol * 0.4, dur * 0.5); o2.start(t); o2.stop(end2);
  }
  const DRUM = {
    kick(out, t, v) { thump(out, t, 120, 42, 0.32, 0.55 * v); },
    timpani(out, t, v) { thump(out, t, 95, 70, 0.7, 0.45 * v); noiseHit(out, t, 0.08, 0.06 * v, 'lowpass', 600); },
    snare(out, t, v) { noiseHit(out, t, 0.14, 0.22 * v, 'bandpass', 1800, 0.8); thump(out, t, 230, 150, 0.08, 0.12 * v); },
    hat(out, t, v) { noiseHit(out, t, 0.04, 0.07 * v, 'highpass', 7000); },
    tom(out, t, v) { thump(out, t, 170, 90, 0.25, 0.35 * v); },
    bigdrum(out, t, v) { thump(out, t, 85, 38, 0.6, 0.7 * v); noiseHit(out, t, 0.2, 0.1 * v, 'lowpass', 320); },
    stick(out, t, v) { noiseHit(out, t, 0.03, 0.12 * v, 'bandpass', 2800, 3); },
    frame(out, t, v) { thump(out, t, 140, 80, 0.18, 0.3 * v); noiseHit(out, t, 0.05, 0.05 * v, 'bandpass', 900); },
  };

  // ---------- the tracks ----------
  // Each track: dt (seconds per step), bar (steps per bar), bars; parts are built into a step -> [fn(t)] table.
  function build(def) {
    const len = def.bar * def.bars, steps = Array.from({ length: len }, () => []);
    const at = (s, fn) => steps[s % len].push(fn);
    for (const part of def.lines || []) {
      for (const e of line(part.notes, part.unit)) {
        const d = e.len * def.dt, f = hz(e.m + (part.shift || 0));
        at(e.step, (out, t) => INST[part.inst](out, t, d, f, part.vol));
      }
    }
    (def.chords || []).forEach((name, i) => {
      for (const n of CHORD[name]) {
        const f = hz(midi(n) + (def.padShift || 0)), d = def.bar * def.dt * (def.padLen || 1);
        at(i * def.bar * (def.padEvery || 1), (out, t) => INST[def.padInst || 'pad'](out, t, d, f, def.padVol));
      }
    });
    if (def.bassFor) def.chords.forEach((name, i) => {
      for (const [s, which, l] of def.bassFor) {
        // bass lives in C2..B2; 'r' root, 'o' root an octave up, '5' the fifth
        const notes = CHORD[name], low = (n) => ((midi(n) - 36) % 12 + 12) % 12 + 36;
        let m = low(notes[0]);
        if (which === 'o') m += 12;
        if (which === '5') m += 7; // a perfect fifth above the root (works for triads and power chords)
        const f = hz(m), d = l * def.dt;
        at(i * def.bar * (def.padEvery || 1) + s, (out, t) => INST[def.bassInst || 'bass'](out, t, d, f, def.bassVol));
      }
    });
    for (const [drum, pat, onlyBars] of def.drums || []) {
      const hs = hits(pat), pl = pat.replace(/\s/g, '').length;
      for (let b = 0; b * pl < len; b++) {
        const bar = Math.floor(b * pl / def.bar);
        if (onlyBars && !onlyBars(bar, def.bars)) continue;
        for (const [s, v] of hs) at(b * pl + s, (out, t) => DRUM[drum](out, t, v));
      }
    }
    return { dt: def.dt, len, steps, gain: def.gain || 1, bar: def.bar, fac: def.fac || null };
  }

  const notFill = (bar, n) => bar !== n - 1, isFill = (bar, n) => bar === n - 1;
  const DEFS = [
    { // 1. War March: D minor, steady snare march and brass.
      key: 'm_march', dt: 60 / 96 / 4, bar: 16, bars: 8,
      lines: [{ inst: 'brass', unit: 2, vol: 0.075, notes: `
        D4 - - A3 D4 - F4 -   D4 - F4 - Bb4 - A4 G4   G4 - - E4 C4 - E4 G4   A4 - - - - - . .
        Bb4 - A4 G4 D4 - G4 -   F4 - D4 F4 Bb4 - A4 G4   A4 - E4 - C#5 - E5 -   E5 - - - C#5 - A4 -` }],
      chords: ['Dm', 'Bb', 'C', 'Dm', 'Gm', 'Bb', 'A', 'A'], padVol: 0.028,
      bassFor: [[0, 'r', 3], [4, 'r', 2], [8, '5', 2], [10, '5', 2], [12, 'r', 3]], bassVol: 0.11,
      drums: [['snare', 'x..o..o.x.oo.xo.'], ['timpani', 'x.......x.......'], ['snare', '........x.x.xxxx', isFill]],
    },
    { // 2. Battle Fury: fast A minor, driving bass and drums.
      key: 'm_battle', gain: 0.9, dt: 60 / 138 / 4, bar: 16, bars: 8,
      lines: [{ inst: 'strings', unit: 2, vol: 0.055, notes: `
        A4 C5 E5 C5 A4 C5 E5 A5   G5 - E5 - C5 - D5 E5   F5 - E5 D5 C5 - A4 -   B4 - D5 - G5 - - -
        A4 C5 E5 C5 A4 C5 E5 A5   C6 - B5 A5 G5 - E5 -   F5 - A5 - C6 - A5 F5   E5 - G#5 - B5 - E5 -` }],
      chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E'], padVol: 0.02,
      bassFor: [[0, 'r', 2], [2, 'r', 2], [4, 'o', 2], [6, 'r', 2], [8, 'r', 2], [10, 'r', 2], [12, 'o', 2], [14, '5', 2]], bassVol: 0.1,
      drums: [['kick', 'x...x...x...x.x.'], ['snare', '....x.......x...', notFill], ['hat', 'o.x.o.x.o.x.o.x.'],
        ['tom', 'x.x.x.x.xxxxxxxx', isFill]],
    },
    { // 3. Tavern Jig: 6/8 in D dorian, plucked strings and a flute.
      key: 'm_tavern', gain: 1.3, dt: 0.19, bar: 6, bars: 8,
      lines: [{ inst: 'flute', unit: 1, vol: 0.07, notes: `
        D5 E5 F5 E5 D5 C5   E5 - C5 G4 - C5   D5 - A4 F5 E5 D5   E5 - - A4 - -
        F5 G5 A5 G5 F5 E5   G5 F5 E5 C5 D5 E5   D5 B4 G4 B4 D5 B4   D5 - - . . .` }],
      chords: ['Dmh', 'Ch', 'Dmh', 'Am', 'Dmh', 'Ch', 'G', 'Dmh'], padInst: 'pluck', padVol: 0.05,
      bassFor: [[0, 'r', 2], [3, '5', 2]], bassVol: 0.11,
      drums: [['frame', 'x..o..'], ['hat', '..o..o']],
    },
    { // 4. Dark Mist: slow, E phrygian pads, a low drone and a sparse bell.
      key: 'm_mist', gain: 1.4, dt: 60 / 64 / 2, bar: 8, bars: 8,
      lines: [{ inst: 'bell', unit: 1, vol: 0.06, notes: `
        E5 . . . B4 . . .   . . C5 . . . A4 .   G4 . . . . . . .   . . F4 . E4 . . .
        B4 . . . E5 . D5 .   C5 . . . G4 . . .   A4 . F4 . . . . .   E4 . . . . . . .` }],
      chords: ['Em', 'Fh', 'Em', 'Dmh', 'Em', 'Ch', 'Fh', 'Em'], padVol: 0.03, padLen: 1.1,
      bassFor: [[0, 'r', 8]], bassInst: 'drone', bassVol: 0.09,
      drums: [['timpani', 'o...............']],
    },
    // ----- the themes of the three peoples (played by the "your people" option) -----
    { // Kingdom: Royal Anthem, G major, noble brass, strings and timpani.
      key: 'm_kingdom', fac: 'kingdom', dt: 60 / 88 / 4, bar: 16, bars: 8,
      lines: [{ inst: 'brass', unit: 2, vol: 0.075, notes: `
        G4 - - B4 D5 - - B4   A4 - F#4 - D4 - A4 -   B4 - - G4 E4 - B4 -   C5 - B4 - A4 - G4 -
        D5 - - G5 F#5 - E5 D5   E5 - D5 B4 G4 - B4 -   C5 - E5 - G5 - E5 C5   D5 - - - A4 - F#4 -` }],
      chords: ['G', 'D', 'Em', 'C', 'G', 'Em', 'C', 'D'], padVol: 0.03,
      bassFor: [[0, 'r', 4], [4, '5', 4], [8, 'r', 4], [12, '5', 4]], bassVol: 0.1,
      drums: [['timpani', 'x.......x.......'], ['snare', 'o...o...o...o.oo', notFill], ['snare', 'o.o.o.o.xoxoxxxx', isFill]],
    },
    { // Orcs: Horde Drums, E minor pentatonic, war horns over heavy drums.
      key: 'm_orcs', fac: 'orcs', gain: 0.68, dt: 60 / 84 / 4, bar: 16, bars: 8,
      lines: [{ inst: 'horn', unit: 2, vol: 0.09, notes: `
        E4 - - - G4 - E4 -   D4 - - - B3 - - -   E4 - G4 - A4 - B4 -   A4 - G4 - E4 - - -
        B4 - - - A4 - G4 -   A4 - B4 - D5 - B4 -   C5 - B4 - G4 - E4 -   D4 - - - B3 - - -` }],
      chords: ['E5p', 'E5p', 'D5p', 'E5p', 'E5p', 'E5p', 'C5p', 'D5p'], padInst: 'horn', padVol: 0.025,
      bassFor: [[0, 'r', 6], [8, 'r', 6]], bassVol: 0.12,
      drums: [['bigdrum', 'x..x..x.x.x.....'], ['tom', '....x.......x.x.', notFill], ['stick', 'x.o.x.o.x.o.x.o.'],
        ['tom', 'x.x.x.x.xxxxxxxx', isFill]],
    },
    { // Undead: Dirge of the Dead, C minor, organ, ghostly choir, harpsichord and a bell.
      key: 'm_undead', fac: 'undead', gain: 1.7, dt: 60 / 70 / 2, bar: 8, bars: 8,
      lines: [
        { inst: 'harpsi', unit: 1, vol: 0.05, notes: `
          C5 G4 Eb5 G4 C5 G4 Eb5 G4   C5 Ab4 Eb5 Ab4 C5 Ab4 Eb5 Ab4   C5 F4 Ab4 F4 C5 F4 Ab4 F4   B4 G4 D5 G4 B4 G4 D5 F5
          C5 G4 Eb5 G4 C5 G4 Eb5 G4   C5 Ab4 Eb5 Ab4 C5 Ab4 Eb5 Ab4   Db5 Ab4 F5 Ab4 Db5 Ab4 F5 Ab4   B4 G4 D5 G4 F5 D5 B4 G4` },
        { inst: 'bell', unit: 2, vol: 0.045, notes: `
          G5 - - -   Ab5 - G5 -   F5 - Eb5 -   D5 - - -   G5 - - -   C6 - Bb5 Ab5   Ab5 - F5 -   G5 - - -` },
      ],
      chords: ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Ab', 'Db', 'G'], padInst: 'choir', padVol: 0.03,
      bassFor: [[0, 'r', 8]], bassInst: 'organ', bassVol: 0.08,
      drums: [['bigdrum', 'o.o.....']],
    },
  ];
  const NUMBERED = DEFS.filter((d) => !d.fac).length; // tracks 1..4; the people themes follow

  // ---------- player ----------
  // track: 0 = off, 1..4 = a numbered track, PEOPLE = the theme of your people
  const PEOPLE = NUMBERED + 1;
  const M = { count: NUMBERED, PEOPLE, track: PEOPLE, faction: 'kingdom' };
  try { const v = localStorage.getItem('wm-music2'); if (v !== null) M.track = Math.max(0, Math.min(PEOPLE, +v || 0)); } catch (e) { /* ignore */ }
  const built = {};
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  let cur = null, bus = null, idx = 0, next = 0;
  function defFor(i) {
    if (!i) return null;
    if (i === PEOPLE) return DEFS.find((d) => d.fac === M.faction) || DEFS.find((d) => d.fac);
    return DEFS[i - 1];
  }
  M.key = (i) => (i === PEOPLE ? 'm_people' : i ? DEFS[i - 1].key : 'm_off');
  M.themeKey = () => defFor(PEOPLE).key; // the name of the people theme now playing

  function stopBus() {
    if (!bus) return;
    const old = bus, t = ac.currentTime;
    old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + 0.5);
    setTimeout(() => { old.disconnect(); if (old.out) old.out.disconnect(); }, 4000);
    bus = null;
  }
  function begin() {
    ac = WM.Sound.ctx();
    if (!ac || !WM.Sound.out()) return false;
    stopBus(); cur = null;
    const def = defFor(M.track);
    if (!def) return true;
    if (!built[def.key]) built[def.key] = build(def);
    cur = built[def.key];
    bus = ac.createGain();
    // phones (touch screens) get a louder mix: their small speakers lose much of the music
    const level = 0.85 * (TOUCH ? 1.3 : 1);
    bus.gain.setValueAtTime(0, ac.currentTime); bus.gain.linearRampToValueAtTime(level * cur.gain, ac.currentTime + 1);
    // battle heat: a filter that opens and a volume that grows as the fighting gets fiercer
    heatF = ac.createBiquadFilter(); heatF.type = 'lowpass'; heatF.Q.value = 0.5; heatF.frequency.value = heatHz(heat);
    heatG = ac.createGain(); heatG.gain.value = heatGain(heat);
    bus.connect(heatF); heatF.connect(heatG); heatG.connect(WM.Sound.out());
    bus.out = heatG;
    idx = 0; next = ac.currentTime + 0.1;
    return true;
  }
  let started = false;
  function tick() {
    if (!started) { if (WM.Sound.ctx()) started = begin(); else return; }
    if (!cur || !ac || ac.state !== 'running' || document.visibilityState === 'hidden') return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05; // fell behind (tab was hidden)
    // follow the battle heat slowly, so the music swells and calms over a few seconds
    heat += (heatWant - heat) * (heatWant > heat ? 0.035 : 0.012);
    if (heatF) { heatF.frequency.setTargetAtTime(heatHz(heat), ac.currentTime, 0.4); heatG.gain.setTargetAtTime(heatGain(heat), ac.currentTime, 0.4); }
    while (next < ac.currentTime + 0.25) {
      for (const fn of cur.steps[idx]) fn(bus, next);
      battleLayer(idx % cur.bar, next);
      next += cur.dt; idx = (idx + 1) % cur.len;
    }
  }
  // extra war drums that join in as the battle heats up, in the style of the people theme
  const HEAT_KIT = {
    kingdom: [['timpani', 'x.......x.......', 0.25], ['snare', '..o...o...o..oo.', 0.45], ['snare', 'oooooooooooooooo', 0.8]],
    orcs: [['bigdrum', 'x.....x...x.....', 0.25], ['tom', '...x.x.....x.x.x', 0.45], ['stick', 'x.x.x.x.x.x.x.x.', 0.75]],
    undead: [['frame', 'x.......x.......', 0.25], ['stick', '....x.......x.x.', 0.45], ['timpani', 'o...o...o...o...', 0.7]],
    any: [['kick', 'x.......x.......', 0.25], ['snare', '....x.......x...', 0.45], ['hat', 'o.o.o.o.o.o.o.o.', 0.75]],
  };
  const heatPat = {};
  function battleLayer(step, t) {
    if (heat < 0.2) return;
    const kit = HEAT_KIT[cur.fac || M.faction] || HEAT_KIT.any;
    for (const [drum, pat, from] of kit) {
      if (heat < from) continue;
      const key = drum + pat + cur.bar;
      let hs = heatPat[key];
      if (!hs) { // fit a 16-step pattern to bars of other lengths
        hs = heatPat[key] = new Map();
        for (const [i, v] of hits(pat)) hs.set(Math.round(i * cur.bar / 16), v);
      }
      const v = hs.get(step);
      if (v) DRUM[drum](bus, t, v * Math.min(1, (heat - from) * 2.5 + 0.35) * 0.8);
    }
  }
  let heat = 0, heatWant = 0, heatF = null, heatG = null;
  const heatHz = (h) => 2200 + 16000 * h * h;
  const heatGain = (h) => 0.82 + 0.38 * h;
  // 0 = calm, 1 = a fierce battle (set by the game a few times a second)
  M.setHeat = function (h) { heatWant = Math.max(0, Math.min(1, h || 0)); };
  M.heat = () => heat;
  setInterval(tick, 60);

  M.set = function (i) {
    M.track = i;
    try { localStorage.setItem('wm-music2', String(i)); } catch (e) { /* ignore */ }
    WM.Sound.init();
    if (WM.Sound.ctx()) started = begin();
  };
  // order of the button: your people -> 1 -> 2 -> 3 -> 4 -> off -> your people
  M.next = function () { M.set(M.track === PEOPLE ? 1 : M.track === 0 ? PEOPLE : M.track === NUMBERED ? 0 : M.track + 1); return M.track; };
  // the people whose theme plays: your pick on the start screen, then your side in battle
  M.setFaction = function (f) {
    if (f === M.faction) return;
    M.faction = f;
    if (M.track === PEOPLE && started && WM.Sound.ctx()) begin();
  };
  WM.Music = M;
})();
