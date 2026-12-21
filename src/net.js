// Warmarch — connection to the online server (rooms with a code).
// A thin WebSocket wrapper: joins a room, keeps the connection alive, reconnects on its
// own after a drop and asks the server to replay the messages it missed.
// Delivery is reliable across reconnects: every message sent is kept, and when the
// server says hello it also says how many of ours it received (recv); the rest is sent
// again. (A dying mobile socket can look open for seconds and swallow messages.)
// Works in the browser and in Node 22+ (global WebSocket), so it can be tested headless.
(function () {
  WM.SERVER = 'https://warmarch.liorbig.workers.dev';
  // Lockstep needs both players to run exactly the same simulation, so the version is
  // the protocol plus the release label on the start screen (<span class="ver">), which
  // goes up with every release. The server keeps different versions apart, and the room
  // screen asks both players to update.
  const label = typeof document !== 'undefined' && document.querySelector('.ver');
  WM.NET_VERSION = 'p2-' + (label ? label.textContent.trim() : 'dev');

  const api = (path) => WM.SERVER + '/api' + path;

  // a stable random id for this device, so the server can keep a rating for the player
  WM.playerId = (function () {
    const make = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
    if (typeof localStorage === 'undefined') return make();
    try {
      let id = localStorage.getItem('wm-pid');
      if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) { id = make(); localStorage.setItem('wm-pid', id); }
      return id;
    } catch (e) { return make(); }
  })();
  const MAX_OUT = 200000;

  class RoomClient {
    constructor(code, opts) {
      opts = opts || {};
      this.code = code;
      this.token = opts.token || null;
      this.own = !!opts.own;
      this.pid = opts.pid || WM.playerId; // tests give each client its own      // rebuilding after a page reload: ask for our own earlier messages
      this.got = 0;               // relayed messages received so far (for replay on rejoin)
      this.out = [];              // relayed messages we sent (JSON), for re-sending
      this.outBase = 0;           // server-side index of out[0] (non-zero after a page reload)
      this.side = null;
      this.peer = false;
      this.state = 'idle';        // idle → connecting → open ⇄ reconnecting → closed
      this.ws = null;
      this.live = false;          // the server has said hello on the current socket
      this.retries = 0;
      this.closedByUs = false;
      this.on = { hello: null, peer: null, message: null, state: null, error: null, own: null, rating: null, chat: null };
    }

    static async create() {
      const r = await fetch(api('/rooms'), { method: 'POST' });
      if (!r.ok) throw new Error('create-failed');
      return (await r.json()).code;
    }

    // { rating, games, wins } for this device's player
    static async rating(pid) {
      const r = await fetch(api('/players/' + encodeURIComponent(pid || WM.playerId)));
      if (!r.ok) throw new Error('rating-failed');
      return r.json();
    }

    static async info(code) {
      const r = await fetch(api('/rooms/' + encodeURIComponent(code)));
      if (!r.ok) return { exists: false, players: 0, connected: 0 };
      return r.json();
    }

    emit(name, ...a) { const f = this.on[name]; if (f) try { f(...a); } catch (e) { console.error(e); } }
    setState(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }

    connect() {
      if (this.closedByUs) return;
      this.setState(this.retries ? 'reconnecting' : 'connecting');
      const q = new URLSearchParams();
      q.set('v', String(WM.NET_VERSION));
      if (this.pid) q.set('pid', this.pid);
      if (this.token) { q.set('token', this.token); q.set('last', String(this.got)); if (this.own) q.set('own', '1'); }
      const url = api('/rooms/' + this.code + '/ws').replace(/^http/, 'ws') + '?' + q;
      let ws;
      try { ws = new WebSocket(url); } catch (e) { this.retry(); return; }
      this.ws = ws; this.live = false;
      ws.onopen = () => { if (ws !== this.ws) return; this.lastPong = Date.now(); this.startPing(); };
      ws.onmessage = (ev) => {
        if (ws !== this.ws) return;
        this.lastPong = Date.now(); // anything from the server proves the socket is alive
        if (ev.data === '"pong"') return;
        let m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (!m || typeof m !== 'object') return;
        if (m.sys) {
          if (m.k === 'hello') {
            this.retries = 0;
            this.side = m.side; this.token = m.token; this.peer = m.peer;
            if (this.own && m.rejoin && !this.out.length) this.outBase = m.recv || 0;
            this.own = false;
            this.live = true;
            // whatever the server never got (lost on a dying socket, or sent while away)
            for (let i = Math.max(0, (m.recv || 0) - this.outBase); i < this.out.length; i++) ws.send(this.out[i]);
            this.setState('open');
            this.emit('hello', m);
          } else if (m.k === 'own') this.emit('own', Array.isArray(m.list) ? m.list : []);
          else if (m.k === 'peer') { this.peer = m.on; this.emit('peer', m.on, m); }
          else if (m.k === 'error') { this.fatal = m.e; this.emit('error', m.e); }
          else if (m.k === 'ratings' || m.k === 'rated') this.emit('rating', m);
          else if (m.k === 'chat') this.emit('chat', m.i);
          return;
        }
        this.got++;
        this.emit('message', m);
      };
      ws.onclose = () => {
        if (ws !== this.ws) return;
        this.stopPing();
        this.live = false;
        if (this.closedByUs || this.fatal) { this.setState('closed'); return; }
        this.retry();
      };
      ws.onerror = () => { /* onclose follows */ };
    }

    // drop the current socket without waiting for its close event (a dead mobile
    // connection can take a long time to report it) and connect again
    reconnectNow() {
      const old = this.ws;
      this.ws = null; this.live = false;
      this.stopPing();
      if (old) try { old.close(); } catch (e) { /* ignore */ }
      this.retry();
    }

    retry() {
      if (this.closedByUs) return;
      this.retries++;
      this.setState('reconnecting');
      const wait = Math.min(5000, 300 * Math.pow(1.6, this.retries));
      clearTimeout(this.retryT);
      this.retryT = setTimeout(() => this.connect(), wait);
    }

    // keep mobile networks from silently dropping an idle socket, and notice a dead one
    startPing() {
      this.stopPing();
      this.pingT = setInterval(() => {
        if (!this.ws || this.ws.readyState !== 1) return;
        if (Date.now() - this.lastPong > 8000) { this.reconnectNow(); return; }
        try { this.ws.send('"ping"'); } catch (e) { /* ignore */ }
      }, 2500);
    }
    stopPing() { clearInterval(this.pingT); }

    // every message is kept; it goes out now if the server is listening, else on hello
    send(msg) {
      if (this.closedByUs) return false;
      const data = JSON.stringify(msg);
      if (this.out.length < MAX_OUT) this.out.push(data);
      if (this.ws && this.live && this.ws.readyState === 1) { try { this.ws.send(data); return true; } catch (e) { /* re-sent on hello */ } }
      return false;
    }

    // fire and forget, outside the reliable stream (quick chat): lost if the socket is down
    sendVolatile(msg) {
      if (this.ws && this.live && this.ws.readyState === 1) { try { this.ws.send(JSON.stringify(msg)); return true; } catch (e) { /* lost */ } }
      return false;
    }

    close() {
      this.closedByUs = true;
      clearTimeout(this.retryT); this.stopPing();
      const ws = this.ws; this.ws = null; this.live = false;
      if (ws) try { ws.close(1000, 'bye'); } catch (e) { /* ignore */ }
      this.setState('closed');
    }
  }

  WM.RoomClient = RoomClient;
})();
