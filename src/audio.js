// Warmarch — sound effects: recorded samples (assets/sfx, from Pixabay) where we have them,
// otherwise synthesised with the Web Audio API.
(function () {
  let ac = null, master = null, noiseBuf = null;
  const last = {};
  const S = { muted: false, volume: 0.55 };
  try { S.muted = localStorage.getItem('wm-muted') === '1'; } catch (e) { /* storage unavailable */ }

  S.init = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = S.muted ? 0 : S.volume;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loadSamples();
  };

  // recorded sounds: each game sound picks one of its takes at random, at a slightly random pitch
  const SAMPLES = {
    sword: { f: ['sword1', 'sword2', 'sword3', 'sword4', 'sword5', 'sword6'], v: 0.32 },
    stab: { f: ['sword2', 'sword3', 'sword5'], v: 0.28, rate: 1.15 },
    axe: { f: ['axe1', 'axe2'], v: 0.36 },
    bow: { f: ['bow1', 'bow2', 'bow3'], v: 0.3, then: ['arrowhit', 0.45, 0.4] },
    fire: { f: ['magic'], v: 0.3 },
    boom: { f: ['boom'], v: 0.55 },
    fireboom: { f: ['boom'], v: 0.45, rate: 1.15 },
    collapse: { f: ['boom'], v: 0.7, rate: 0.7, synth: true },
    wolf: { f: ['wolf'], v: 0.5 },
    horse: { f: ['horse'], v: 0.45 },
    victory: { f: ['victory'], v: 0.75, jitter: 0 },
    defeat: { f: ['defeat'], v: 0.75, jitter: 0 },
  };
  const buf = {};
  let loading = false;
  function loadSamples() {
    if (loading || !ac) return;
    loading = true;
    const names = new Set();
    for (const k in SAMPLES) { for (const f of SAMPLES[k].f) names.add(f); if (SAMPLES[k].then) names.add(SAMPLES[k].then[0]); }
    for (const n of names) {
      fetch('assets/sfx/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((a) => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)))
        .then((b) => { buf[n] = b; }).catch(() => { /* keep the synthesised sound */ });
    }
  }
  function sample(n, t, vol, rate, dest) {
    const b = buf[n];
    if (!b) return false;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
    src.connect(g); g.connect(dest); src.start(t);
    return true;
  }

  // Phones only let sound start from a touch, and suspend it when the app goes to the
  // background. Every touch, click or key wakes the audio again if it is not running.
  function unlock() {
    if (!ac) { S.init(); }
    if (!ac) return;
    if (ac.state !== 'running') ac.resume().catch(() => {});
    if (!S.unlocked) {
      // a silent blip inside the gesture fully unlocks audio on iOS / some Android browsers
      const b = ac.createBuffer(1, 1, 22050), src = ac.createBufferSource();
      src.buffer = b; src.connect(ac.destination); src.start(0);
      S.unlocked = true;
    }
  }
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ac && ac.state !== 'running') ac.resume().catch(() => {});
  });

  S.setMuted = function (m) {
    S.muted = m;
    try { localStorage.setItem('wm-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = m ? 0 : S.volume;
  };

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, f0, f1, t, dur, vol, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, ftype, f0, f1, dest, q) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = q || 1;
    const g = ac.createGain(); env(g, t, 0.004, vol, dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const SFX = {
    sword(t, o) { noise(t, 0.07, 0.25, 'highpass', 3000, 0, o); tone('square', 1800 + Math.random() * 600, 1200, t, 0.09, 0.05, o); },
    stab(t, o) { noise(t, 0.06, 0.25, 'bandpass', 1500, 600, o, 2); },
    axe(t, o) { noise(t, 0.1, 0.35, 'lowpass', 1800, 300, o); tone('triangle', 160, 70, t, 0.12, 0.2, o); },
    bow(t, o) { tone('triangle', 520 + Math.random() * 80, 180, t, 0.12, 0.12, o); noise(t, 0.05, 0.08, 'highpass', 4000, 0, o); },
    fire(t, o) { noise(t, 0.3, 0.2, 'bandpass', 400, 2400, o, 1.5); },
    fireboom(t, o) { noise(t, 0.35, 0.35, 'lowpass', 1600, 200, o); },
    boom(t, o) { noise(t, 0.5, 0.5, 'lowpass', 900, 80, o); tone('sine', 90, 40, t, 0.4, 0.4, o); },
    launch(t, o) { tone('sine', 140, 60, t, 0.2, 0.3, o); noise(t, 0.15, 0.15, 'lowpass', 600, 200, o); },
    screech(t, o) { tone('sawtooth', 1300, 700, t, 0.22, 0.05, o); tone('square', 1700, 900, t + 0.02, 0.18, 0.025, o); },
    zap(t, o) { noise(t, 0.16, 0.5, 'highpass', 5200, 900, o); tone('sawtooth', 1500, 60, t, 0.2, 0.16, o); noise(t + 0.05, 0.9, 0.55, 'lowpass', 900, 60, o); tone('sine', 80, 35, t + 0.05, 0.7, 0.4, o); },
    freeze(t, o) { [2093, 2637, 3136, 3951].forEach((f, i) => tone('sine', f, f * 0.94, t + i * 0.06, 0.5, 0.05, o)); noise(t, 0.6, 0.18, 'highpass', 3000, 7000, o); },
    heal(t, o) { tone('sine', 880, 1320, t, 0.25, 0.06, o); tone('sine', 1320, 1760, t + 0.08, 0.2, 0.04, o); },
    coin(t, o) { tone('square', 988, 0, t, 0.06, 0.04, o); tone('square', 1319, 0, t + 0.06, 0.12, 0.04, o); },
    build(t, o) { [523, 659, 784].forEach((f, i) => tone('triangle', f, 0, t + i * 0.08, 0.25, 0.12, o)); },
    collapse(t, o) { noise(t, 1.1, 0.6, 'lowpass', 700, 60, o); tone('sine', 70, 35, t, 0.8, 0.35, o); },
    horn(t, o) {
      for (const [f, d, s] of [[196, 0.35, 0], [262, 0.6, 0.32]]) {
        const osc = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
        osc.type = 'sawtooth'; osc.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.12, t + s + 0.06);
        g.gain.setValueAtTime(0.12, t + s + d - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + s + d);
        osc.connect(lp); lp.connect(g); g.connect(o); osc.start(t + s); osc.stop(t + s + d + 0.05);
      }
    },
    alarm(t, o) { for (let i = 0; i < 3; i++) tone('square', 740, 0, t + i * 0.18, 0.1, 0.08, o); },
    click(t, o) { tone('triangle', 900, 600, t, 0.04, 0.06, o); },
    place(t, o) { tone('triangle', 300, 200, t, 0.08, 0.15, o); noise(t, 0.05, 0.1, 'lowpass', 1200, 0, o); },
    error(t, o) { tone('square', 200, 150, t, 0.15, 0.06, o); },
    victory(t, o) { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, 0, t + i * 0.16, 0.5, 0.15, o)); },
    defeat(t, o) { [392, 349, 311, 262].forEach((f, i) => tone('triangle', f, 0, t + i * 0.22, 0.6, 0.15, o)); },
  };
  const GAP = { coin: 0.09, sword: 0.07, bow: 0.06, stab: 0.07, axe: 0.08, heal: 0.15, fire: 0.35, screech: 0.3, build: 0.2, wolf: 12, horse: 5, boom: 0.15, fireboom: 0.15 };

  // vol: 0..1 (distance falloff is computed by the caller)
  S.play = function (name, vol) {
    if (!ac || S.muted || !(SFX[name] || SAMPLES[name])) return;
    if (ac.state !== 'running') { ac.resume().catch(() => {}); return; }
    if (vol == null) vol = 1;
    if (vol < 0.05) return;
    const now = ac.currentTime;
    if (last[name] && now - last[name] < (GAP[name] || 0.04)) return;
    last[name] = now;
    const g = ac.createGain(); g.gain.value = vol; g.connect(master);
    const sm = SAMPLES[name];
    let done = false;
    if (sm) {
      const f = sm.f[Math.floor(Math.random() * sm.f.length)], j = sm.jitter == null ? 0.08 : sm.jitter;
      const rate = (sm.rate || 1) * (1 - j + Math.random() * 2 * j);
      done = sample(f, now + 0.005, sm.v, rate, g);
      if (done && sm.then) sample(sm.then[0], now + sm.then[1], sm.then[2] * sm.v, rate, g);
    }
    if (!done || (sm && sm.synth)) SFX[name] && SFX[name](now + 0.005, g);
    setTimeout(() => g.disconnect(), sm && (name === 'victory' || name === 'defeat') ? 14000 : 5000);
  };

  S.state = () => (ac ? ac.state : 'none');
  // used by music.js, which shares the same audio context and master volume
  S.ctx = () => ac;
  S.out = () => master;
  S.noiseBuf = () => noiseBuf;
  WM.Sound = S;
})();
