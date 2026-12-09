// Warmarch — connection to the online server (rooms with a code).
// A thin WebSocket wrapper: joins a room, keeps the connection alive, reconnects on its
// own after a drop and asks the server to replay the messages it missed.
// Works in the browser and in Node 22+ (global WebSocket), so it can be tested headless.
(function () {
  WM.SERVER = 'https://warmarch.liorbig.workers.dev';

  const api = (path) => WM.SERVER + '/api' + path;

  class RoomClient {
    constructor(code, opts) {
      opts = opts || {};
      this.code = code;
      this.token = opts.token || null;
      this.got = 0;               // relayed messages received so far (for replay on rejoin)
      this.side = null;
      this.peer = false;
      this.state = 'idle';        // idle → connecting → open ⇄ reconnecting → closed
      this.ws = null;
      this.retries = 0;
      this.closedByUs = false;
      this.on = { hello: null, peer: null, message: null, state: null, error: null };
    }

    static async create() {
      const r = await fetch(api('/rooms'), { method: 'POST' });
      if (!r.ok) throw new Error('create-failed');
      return (await r.json()).code;
    }

    static async info(code) {
      const r = await fetch(api('/rooms/' + encodeURIComponent(code)));
      if (!r.ok) return { exists: false, players: 0 };
      return r.json();
    }

    emit(name, ...a) { const f = this.on[name]; if (f) try { f(...a); } catch (e) { console.error(e); } }
    setState(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }

    connect() {
      this.closedByUs = false;
      this.setState(this.retries ? 'reconnecting' : 'connecting');
      const q = new URLSearchParams();
      if (this.token) { q.set('token', this.token); q.set('last', String(this.got)); }
      const url = api('/rooms/' + this.code + '/ws').replace(/^http/, 'ws') + '?' + q;
      let ws;
      try { ws = new WebSocket(url); } catch (e) { this.retry(); return; }
      this.ws = ws;
      ws.onopen = () => { this.retries = 0; this.lastPong = Date.now(); this.startPing(); };
      ws.onmessage = (ev) => {
        if (ws !== this.ws) return;
        if (ev.data === '"pong"') { this.lastPong = Date.now(); return; }
        let m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m && m.sys) {
          if (m.k === 'hello') {
            this.side = m.side; this.token = m.token; this.peer = m.peer;
            this.setState('open');
            this.flushQueue(); // turns sent while we were away
            this.emit('hello', m);
          } else if (m.k === 'peer') { this.peer = m.on; this.emit('peer', m.on, m); }
          else if (m.k === 'error') { this.fatal = m.e; this.emit('error', m.e); }
          return;
        }
        this.got++;
        this.emit('message', m);
      };
      ws.onclose = () => {
        if (ws !== this.ws) return;
        this.stopPing();
        if (this.closedByUs || this.fatal) { this.setState('closed'); return; }
        this.retry();
      };
      ws.onerror = () => { /* onclose follows */ };
    }

    // drop the current socket without waiting for its close event (a dead mobile
    // connection can take a long time to report it) and connect again
    reconnectNow() {
      const old = this.ws;
      this.ws = null;
      this.stopPing();
      if (old) try { old.close(); } catch (e) { /* ignore */ }
      this.retry();
    }

    retry() {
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
        if (Date.now() - this.lastPong > 12000) { this.reconnectNow(); return; }
        try { this.ws.send('"ping"'); } catch (e) { /* ignore */ }
      }, 4000);
    }
    stopPing() { clearInterval(this.pingT); }

    send(msg) {
      if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(msg)); return true; }
      // while reconnecting, queue: the lockstep needs every turn to arrive, in order
      (this.queue || (this.queue = [])).push(msg);
      return false;
    }
    flushQueue() {
      if (!this.queue || !this.ws || this.ws.readyState !== 1) return;
      const q = this.queue; this.queue = null;
      for (const m of q) this.ws.send(JSON.stringify(m));
    }

    close() {
      this.closedByUs = true;
      clearTimeout(this.retryT); this.stopPing();
      if (this.ws) try { this.ws.close(1000, 'bye'); } catch (e) { /* ignore */ }
      this.setState('closed');
    }
  }

  WM.RoomClient = RoomClient;
})();
