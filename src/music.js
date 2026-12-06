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
      const g = gainTo(out), fl = lp(900, g);
      const end = envHold(g, t, 0.7, dur, vol, 1.2);
      osc('sawtooth', f, t, end, fl, -9); osc('sawtooth', f, t, end, fl, 9);
    },
    bass(out, t, dur, f, vol) {
      const g = gainTo(out), fl = lp(520, g);
      const end = envHold(g, t, 0.01, dur * 0.85, vol, 0.08);
      osc('triangle', f, t, end, g); osc('sawtooth', f, t, end, fl);
    },
    drone(out, t, dur, f, vol) {
      const g = gainTo(out);
      const end = envHold(g, t, 1.2, dur, vol, 1.5);
      osc('sine', f, t, end, g); osc('triangle', f * 2, t, end, gainTo(g));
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
  }
  const DRUM = {
    kick(out, t, v) { thump(out, t, 120, 42, 0.32, 0.55 * v); },
    timpani(out, t, v) { thump(out, t, 95, 70, 0.7, 0.45 * v); noiseHit(out, t, 0.08, 0.06 * v, 'lowpass', 600); },
    snare(out, t, v) { noiseHit(out, t, 0.14, 0.22 * v, 'bandpass', 1800, 0.8); thump(out, t, 230, 150, 0.08, 0.12 * v); },
    hat(out, t, v) { noiseHit(out, t, 0.04, 0.07 * v, 'highpass', 7000); },
    tom(out, t, v) { thump(out, t, 170, 90, 0.25, 0.35 * v); },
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
        if (which === '5') { m = low(notes[2]); if (m < low(notes[0])) m += 12; }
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
    return { dt: def.dt, len, steps, gain: def.gain || 1 };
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
  ];

  // ---------- player ----------
  const M = { count: DEFS.length, track: 1 };
  try { const v = localStorage.getItem('wm-music'); if (v !== null) M.track = Math.max(0, Math.min(DEFS.length, +v || 0)); } catch (e) { /* ignore */ }
  const built = [];
  let cur = null, bus = null, idx = 0, next = 0;

  M.key = (i) => (i ? DEFS[i - 1].key : 'm_off');

  function stopBus() {
    if (!bus) return;
    const old = bus, t = ac.currentTime;
    old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + 0.5);
    setTimeout(() => old.disconnect(), 4000);
    bus = null;
  }
  function begin() {
    ac = WM.Sound.ctx();
    if (!ac || !WM.Sound.out()) return false;
    stopBus(); cur = null;
    if (!M.track) return true;
    if (!built[M.track]) built[M.track] = build(DEFS[M.track - 1]);
    cur = built[M.track];
    bus = ac.createGain();
    bus.gain.setValueAtTime(0, ac.currentTime); bus.gain.linearRampToValueAtTime(0.5 * cur.gain, ac.currentTime + 1);
    bus.connect(WM.Sound.out());
    idx = 0; next = ac.currentTime + 0.1;
    return true;
  }
  let started = false;
  function tick() {
    if (!started) { if (WM.Sound.ctx()) started = begin(); else return; }
    if (!cur || !ac || ac.state !== 'running' || document.visibilityState === 'hidden') return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05; // fell behind (tab was hidden)
    while (next < ac.currentTime + 0.25) {
      for (const fn of cur.steps[idx]) fn(bus, next);
      next += cur.dt; idx = (idx + 1) % cur.len;
    }
  }
  setInterval(tick, 60);

  M.set = function (i) {
    M.track = i;
    try { localStorage.setItem('wm-music', String(i)); } catch (e) { /* ignore */ }
    WM.Sound.init();
    if (WM.Sound.ctx()) started = begin();
  };
  M.next = function () { M.set((M.track + 1) % (DEFS.length + 1)); return M.track; };
  WM.Music = M;
})();
