// Warmarch online server (Cloudflare Worker + Durable Objects).
//
// Rooms with a short code: one player creates a room, a friend joins with the code.
// The server only relays messages between the two players. The game itself runs in
// both browsers in deterministic lockstep (see src/lockstep.js).
//
//   POST /api/rooms                  → { code }                       create a room
//   GET  /api/rooms/CODE             → { exists, players, connected } check a code
//   GET  /api/rooms/CODE/ws?v=&token=&last=&own=   WebSocket          join or rejoin
//   GET  /api/health                 → { ok }
//
// Messages the server itself sends carry sys: 1 and are not counted. Every other
// message is relayed and logged, so a player whose connection drops can rejoin with
// their token and the number of relayed messages they already have (last), and get
// the rest replayed. hello also says how many of the player's own messages arrived
// (recv), so the client re-sends any that were lost on a dying socket. own=1 (after
// a page reload) also returns the player's own earlier messages, to rebuild the game.
//
// Once the battle has started the server is the referee for absence: a player who is
// disconnected, or connected but sending no turns, for GRACE_MS while the other is
// there gets an 'abandon' message logged to both players, which ends the battle the
// same way on both screens (also for someone who comes back later).

const CODE_CHARS = '0123456789'; // a number is easy to read out and type on a phone
const CODE_LEN = 4;
const MAX_MSG = 4096;
const MAX_LOG = 200000;              // messages kept per player for rejoining
const MAX_ROOM_BYTES = 8 * 1024 * 1024; // everything logged in one room
const ROOM_IDLE_MS = 30 * 60 * 1000; // an empty room is forgotten after 30 minutes
const GRACE_MS = 60 * 1000;          // a player gone (or frozen) this long loses the battle
const SILENT_MS = 6 * 1000;          // connected but sending no turns this long counts as gone
const RATE_BURST = 200, RATE_PER_S = 60; // per socket: a lockstep client sends ~15 messages a second

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

function randomCode() {
  const b = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  let s = '';
  for (const x of b) s += CODE_CHARS[x % CODE_CHARS.length];
  return s;
}
const validCode = (c) => typeof c === 'string' && c.length === CODE_LEN && [...c].every((ch) => CODE_CHARS.includes(ch));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const parts = url.pathname.split('/').filter(Boolean); // api, rooms, CODE, ws

    if (parts[0] !== 'api') return json({ ok: true, name: 'warmarch' });
    if (parts[1] === 'health') return json({ ok: true });

    if (parts[1] === 'rooms') {
      if (req.method === 'POST' && parts.length === 2) {
        // pick a free code (10,000 codes; rooms are freed after 30 idle minutes)
        for (let i = 0; i < 20; i++) {
          const code = randomCode();
          const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
          const r = await stub.fetch('https://room/claim?code=' + code, { method: 'POST' });
          if (r.ok) return json({ code });
        }
        return json({ error: 'busy' }, 503);
      }
      const code = parts[2] || '';
      if (!validCode(code)) return json({ error: 'bad-code' }, 400);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      if (parts[3] === 'ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected-websocket' }, 426);
        return stub.fetch(req);
      }
      const r = await stub.fetch('https://room/info');
      return json(await r.json());
    }
    return json({ error: 'not-found' }, 404);
  },
};

// One room: up to two players, plus everything they sent each other.
export class Room {
  constructor(ctx) {
    this.ctx = ctx;
    this.claimed = false;
    this.reset();
    this.lastActive = Date.now();
  }

  reset() {
    for (const s of this.slots || []) if (s && s.ws) try { s.ws.close(1000, 'reset'); } catch (e) { /* gone */ }
    // slot: { token, ws, log: [] messages sent TO this player, recv, lastN, lastTurnAt, goneAt, bucket, bucketAt }
    this.slots = [null, null];
    this.code = null;
    this.version = null;
    this.started = false;
    this.ended = false;
    this.bytes = 0;
    clearInterval(this.watchT); this.watchT = null;
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/claim') {
      if (this.claimed && Date.now() - this.lastActive < ROOM_IDLE_MS) return new Response('taken', { status: 409 });
      this.reset();
      this.claimed = true;
      this.code = url.searchParams.get('code');
      this.lastActive = Date.now();
      return new Response('ok');
    }
    if (url.pathname === '/info') {
      const live = this.claimed && Date.now() - this.lastActive < ROOM_IDLE_MS;
      return Response.json({ exists: live, players: this.slots.filter(Boolean).length, connected: this.slots.filter((s) => s && s.ws).length, started: this.started });
    }
    // WebSocket join
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const q = url.searchParams;
    this.join(server, q.get('token'), parseInt(q.get('last') || '0', 10) || 0, q.get('own') === '1', q.get('v'));
    return new Response(null, { status: 101, webSocket: client });
  }

  sys(ws, msg) { try { ws.send(JSON.stringify({ sys: 1, ...msg })); } catch (e) { /* closed */ } }
  refuse(ws, e) { this.sys(ws, { k: 'error', e }); try { ws.close(1000, e); } catch (x) { /* gone */ } }

  // log a message to a player and deliver it if they are connected
  deliver(side, data) {
    const to = this.slots[side];
    if (!to) return;
    if (to.log.length < MAX_LOG && this.bytes < MAX_ROOM_BYTES) { to.log.push(data); this.bytes += data.length; }
    if (to.ws) { try { to.ws.send(data); } catch (e) { /* replayed on rejoin */ } }
  }

  join(ws, token, last, own, version) {
    const now = Date.now();
    if (!this.claimed || now - this.lastActive > ROOM_IDLE_MS) return this.refuse(ws, 'no-room');
    // both players must run the same version of the game (lockstep needs identical code)
    if (this.version == null || !this.slots.some(Boolean)) this.version = version;
    else if (version !== this.version) return this.refuse(ws, 'version');
    let side = this.slots.findIndex((s) => s && token && s.token === token);
    const rejoin = side >= 0;
    if (!rejoin) {
      if (this.started) return this.refuse(ws, 'full'); // a battle in progress takes no newcomers
      side = this.slots.findIndex((s) => !s);
      if (side < 0) return this.refuse(ws, 'full');
      this.slots[side] = { token: crypto.randomUUID(), ws: null, log: [], recv: 0, lastN: -1, lastTurnAt: now, goneAt: 0 };
    }
    const slot = this.slots[side];
    if (slot.ws && slot.ws !== ws) { const old = slot.ws; slot.ws = null; try { old.close(1000, 'replaced'); } catch (e) { /* gone */ } }
    slot.ws = ws;
    slot.goneAt = 0; slot.lastTurnAt = now; slot.away = false;
    slot.bucket = RATE_BURST; slot.bucketAt = now;
    this.lastActive = now;
    const other = this.slots[1 - side];
    // after a page reload: the player's own earlier messages (= what the other player was
    // sent), before hello, so the client has them all when it rebuilds the battle
    if (rejoin && own && other) {
      const mine = other.log;
      for (let i = 0; i < mine.length; i += 400) this.sys(ws, { k: 'own', list: mine.slice(i, i + 400) });
    }
    this.sys(ws, { k: 'hello', side, token: slot.token, code: this.code, rejoin, recv: slot.recv, started: this.started, peer: !!(other && other.ws) });
    if (rejoin) {
      // replay what was missed while away
      for (let i = Math.max(0, last); i < slot.log.length; i++) { try { ws.send(slot.log[i]); } catch (e) { break; } }
    }
    if (other && other.ws) this.sys(other.ws, { k: 'peer', on: true, rejoin });

    ws.addEventListener('message', (ev) => {
      if (slot.ws !== ws) return;
      const t = Date.now();
      this.lastActive = t;
      // rate limit: a token bucket per socket
      slot.bucket = Math.min(RATE_BURST, slot.bucket + ((t - slot.bucketAt) / 1000) * RATE_PER_S); slot.bucketAt = t;
      if (--slot.bucket < 0) { this.refuse(ws, 'flood'); return; }
      const data = typeof ev.data === 'string' ? ev.data : '';
      if (!data || data.length > MAX_MSG) return;
      if (data === '"ping"') { try { ws.send('"pong"'); } catch (e) { /* closed */ } return; }
      let m;
      try { m = JSON.parse(data); } catch (e) { return; }
      if (!m || typeof m !== 'object' || typeof m.k !== 'string' || m.sys) return;
      if (this.bytes >= MAX_ROOM_BYTES) { this.refuse(ws, 'too-big'); return; }
      slot.recv++;
      if (m.k === 'turn') {
        if (this.ended) return;
        if (Number.isInteger(m.n) && m.n > slot.lastN) slot.lastN = m.n;
        slot.lastTurnAt = t;
        if (slot.away) { slot.away = false; const o = this.slots[1 - side]; if (o && o.ws) this.sys(o.ws, { k: 'peer', on: true }); }
      } else if (m.k === 'start' && side === 0 && this.slots[1]) {
        this.started = true; this.startWatch();
        for (const s of this.slots) { s.lastTurnAt = t; s.lastN = -1; }
      } else if (m.k === 'end') { this.ended = true; return; }
      else if (m.k === 'bye') {
        if (this.started && !this.ended) { this.abandon(side, 'left'); return; }
        if (!this.started) { this.leave(side); return; }
      }
      this.deliver(1 - side, data);
    });
    const gone = () => {
      if (slot.ws !== ws) return;
      slot.ws = null;
      slot.goneAt = Date.now();
      this.lastActive = Date.now();
      // before the battle a seat is freed at once, so the code still works for a new try
      if (!this.started && this.slots[side] === slot) { this.leave(side); return; }
      const o = this.slots[1 - side];
      if (o && o.ws) this.sys(o.ws, { k: 'peer', on: false, left: Math.round(GRACE_MS / 1000) });
    };
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
  }

  // a player leaves the room before the battle: free the seat
  leave(side) {
    const s = this.slots[side];
    if (!s) return;
    this.slots[side] = null;
    const ws = s.ws; s.ws = null;
    if (ws) try { ws.close(1000, 'bye'); } catch (e) { /* gone */ }
    const o = this.slots[1 - side];
    if (o && o.ws) this.sys(o.ws, { k: 'peer', on: false, left: 0, bye: true });
  }

  // the referee: who has been gone (or frozen) too long while the other player waits
  startWatch() {
    if (this.watchT) return;
    this.watchT = setInterval(() => this.watch(), 2000);
  }
  watch() {
    if (!this.started || this.ended) { clearInterval(this.watchT); this.watchT = null; return; }
    const now = Date.now();
    for (const side of [0, 1]) {
      const s = this.slots[side], o = this.slots[1 - side];
      if (!s || !o || !o.ws) continue; // nobody waiting for them
      let since = 0;
      if (!s.ws) since = s.goneAt;
      // connected but silent (app in the background), while the other player is not behind
      else if (now - s.lastTurnAt > SILENT_MS && s.lastN <= o.lastN) {
        since = s.lastTurnAt;
        if (!s.away) { s.away = true; this.sys(o.ws, { k: 'peer', on: false, away: true, left: Math.max(0, Math.round((GRACE_MS - (now - since)) / 1000)) }); }
      }
      if (since && now - since > GRACE_MS) { this.abandon(side, s.ws ? 'away' : 'gone'); return; }
    }
  }

  // logged to both players, so the battle ends the same way for both, even on a late return
  abandon(side, why) {
    if (this.ended) return;
    this.ended = true;
    const s = this.slots[side];
    const data = JSON.stringify({ k: 'abandon', side, n: s ? s.lastN + 1 : 0, why });
    this.deliver(0, data); this.deliver(1, data);
  }
}
