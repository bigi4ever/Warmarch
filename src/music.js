// Warmarch — background music: four recorded battle tracks (assets/music, from Pixabay).
// The music runs through the game's sound output, so the mute button covers it, and through a
// filter and a gain that open up as the battle heats up.
(function () {
  const TRACKS = [
    { key: 'm_t1', file: 'battle1', gain: 1.15 },
    { key: 'm_t2', file: 'battle2', gain: 0.62 },
    { key: 'm_t3', file: 'battle3', gain: 0.8 },
    { key: 'm_t4', file: 'battle4', gain: 0.8 },
  ];
  // track: 0 = off, 1..4 = that track on repeat, PEOPLE = all four, one after another
  const PEOPLE = TRACKS.length + 1;
  const M = { count: TRACKS.length, PEOPLE, track: PEOPLE, faction: 'kingdom', onChange: null };
  try { const v = localStorage.getItem('wm-music3'); if (v !== null) M.track = Math.max(0, Math.min(PEOPLE, +v || 0)); } catch (e) { /* ignore */ }
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const LEVEL = 0.5 * (TOUCH ? 1.25 : 1); // phones' small speakers lose much of the music

  let ac = null, el = null, bus = null, heatF = null, heatG = null;
  let playing = -1, seq = Math.floor(Math.random() * TRACKS.length), started = false;
  let heat = 0, heatWant = 0, duckTo = 1, duckUntil = 0;
  // calm: the music is softer and a little muffled; a fierce battle opens it up, speeds it up a touch
  // and brings in war drums
  const heatHz = (h) => 2600 + 17400 * h * h;
  const heatGain = (h) => 0.8 + 0.4 * h;
  let drums = null, nextBeat = 0, beatN = 0;
  const BEAT = 60 / 118 / 2; // eighth notes
  const PATTERN = [1, 0, 0.45, 0, 0.8, 0.35, 0.55, 0.3];
  function hit(t, v, low) {
    // a deep skin drum: a falling sine for the body and a short burst of noise for the slap
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(low ? 95 : 150, t); o.frequency.exponentialRampToValueAtTime(low ? 42 : 70, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.5);
    if (!hit.noise) { const n = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); hit.noise = n; }
    const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    ns.buffer = hit.noise; nf.type = 'bandpass'; nf.frequency.value = low ? 900 : 1500; ng.gain.value = v * 0.35;
    ns.connect(nf); nf.connect(ng); ng.connect(drums); ns.start(t);
  }
  function drumTick() {
    const k = Math.max(0, Math.min(1, (heat - 0.3) / 0.5)); // drums from a third of the way up
    if (!drums) { drums = ac.createGain(); drums.gain.value = 0; drums.connect(WM.Sound.out()); }
    drums.gain.setTargetAtTime(playing >= 0 ? 0.55 * k * k * (ac.currentTime < duckUntil ? duckTo : 1) : 0, ac.currentTime, 0.5);
    if (k <= 0 || playing < 0) { nextBeat = 0; return; }
    const now = ac.currentTime;
    if (nextBeat < now) nextBeat = now + 0.05;
    while (nextBeat < now + 0.3) {
      const v = PATTERN[beatN % PATTERN.length];
      if (v) hit(nextBeat, v, beatN % 4 === 0);
      beatN++; nextBeat += BEAT;
    }
  }

  M.key = (i) => (i === PEOPLE ? 'm_people' : i ? TRACKS[i - 1].key : 'm_off');
  M.themeKey = () => TRACKS[playing >= 0 ? playing : seq].key; // the track now playing

  function graph() {
    ac = WM.Sound.ctx();
    if (!ac || !WM.Sound.out()) return false;
    if (el) return true;
    el = new Audio();
    el.preload = 'auto';
    const src = ac.createMediaElementSource(el);
    bus = ac.createGain(); bus.gain.value = 0;
    heatF = ac.createBiquadFilter(); heatF.type = 'lowpass'; heatF.Q.value = 0.5; heatF.frequency.value = heatHz(heat);
    heatG = ac.createGain(); heatG.gain.value = heatGain(heat);
    src.connect(bus); bus.connect(heatF); heatF.connect(heatG); heatG.connect(WM.Sound.out());
    el.addEventListener('ended', () => {
      if (M.track !== PEOPLE) return;
      seq = (seq + 1) % TRACKS.length;
      play(seq);
    });
    return true;
  }
  function level() { return playing >= 0 ? LEVEL * TRACKS[playing].gain * (ac.currentTime < duckUntil ? duckTo : 1) : 0; }
  function play(i) {
    playing = i;
    el.src = 'assets/music/' + TRACKS[i].file + '.mp3';
    el.loop = M.track !== PEOPLE;
    const t = ac.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(level(), t + 1.5);
    el.play().catch(() => { started = false; });
    if (M.onChange) M.onChange();
  }
  function stop() {
    if (!el) return;
    playing = -1;
    const t = ac.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 0.4);
    setTimeout(() => { if (playing < 0) el.pause(); }, 450);
  }
  function begin() {
    if (!graph()) return false;
    if (!M.track) { stop(); return true; }
    const i = M.track === PEOPLE ? seq : M.track - 1;
    if (i !== playing || el.paused) play(i); else el.loop = M.track !== PEOPLE;
    return true;
  }
  function tick() {
    if (!started) { const c = WM.Sound.ctx(); if (c && c.state === 'running') started = begin(); return; }
    if (!el || !ac) return;
    // follow the battle heat slowly, so the music swells and calms over a few seconds
    heat += (heatWant - heat) * (heatWant > heat ? 0.07 : 0.025);
    heatF.frequency.setTargetAtTime(heatHz(heat), ac.currentTime, 0.4);
    heatG.gain.setTargetAtTime(heatGain(heat), ac.currentTime, 0.4);
    const pr = Math.round((1 + 0.05 * heat) * 100) / 100; // a touch faster, at the same pitch
    if (el.preservesPitch !== false && el.playbackRate !== pr) el.playbackRate = pr;
    drumTick();
    if (playing >= 0 && duckUntil && ac.currentTime >= duckUntil) { duckUntil = 0; bus.gain.setTargetAtTime(level(), ac.currentTime, 0.8); }
  }
  setInterval(tick, 120);
  // the app went to the background: pause; back again: carry on
  document.addEventListener('visibilitychange', () => {
    if (!el || playing < 0) return;
    if (document.visibilityState === 'hidden') el.pause(); else el.play().catch(() => {});
  });

  // 0 = calm, 1 = a fierce battle (set by the game a few times a second)
  M.setHeat = function (h) { heatWant = Math.max(0, Math.min(1, h || 0)); };
  M.heat = () => heat;
  // softer music for a while, under the victory or defeat fanfare
  M.duck = function (sec) {
    if (!el || playing < 0) return;
    duckTo = 0.25; duckUntil = ac.currentTime + sec;
    bus.gain.setTargetAtTime(level(), ac.currentTime, 0.3);
  };
  M.set = function (i) {
    M.track = i;
    try { localStorage.setItem('wm-music3', String(i)); } catch (e) { /* ignore */ }
    WM.Sound.init();
    if (WM.Sound.ctx()) started = begin();
  };
  // order of the button: all tracks -> 1 -> 2 -> 3 -> 4 -> off -> all tracks
  M.next = function () { M.set(M.track === PEOPLE ? 1 : M.track === 0 ? PEOPLE : M.track === TRACKS.length ? 0 : M.track + 1); return M.track; };
  M.setFaction = function (f) { M.faction = f; };
  M.position = () => (el && !el.paused ? el.currentTime : -1); // seconds into the track, -1 when silent
  WM.Music = M;
})();
