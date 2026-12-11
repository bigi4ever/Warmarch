// Warmarch online server (Cloudflare Worker + Durable Objects).
//
// Rooms with a short code: one player creates a room, a friend joins with the code.
// The server only relays messages between the two players. The game itself runs in
// both browsers in deterministic lockstep (see src/lockstep.js).
//
//   POST /api/rooms                  → { code }               create a room
//   GET  /api/rooms/CODE             → { exists, players }    check a code
//   GET  /api/rooms/CODE/ws?token=&last=   WebSocket          join or rejoin
//   GET  /api/health                 → { ok }
//
// Messages the server itself sends carry sys: 1 and are not counted. Every other
// message is relayed and logged, so a player whose connection drops can rejoin with
// their token and the number of relayed messages they already have (last), and get
// the rest replayed.

const CODE_CHARS = '0123456789'; // a number is easy to read out and type on a phone
const CODE_LEN = 4;
const MAX_MSG = 4096;
const MAX_LOG = 200000;             // messages kept per player for rejoining
const ROOM_IDLE_MS = 30 * 60 * 1000; // an empty room is forgotten after 30 minutes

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
    this.code = null;
    this.slots = [null, null]; // { token, ws, log: [] messages sent TO this player }
    this.lastActive = Date.now();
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
      return Response.json({ exists: live, players: this.slots.filter(Boolean).length });
    }
    // WebSocket join
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.join(server, url.searchParams.get('token'), parseInt(url.searchParams.get('last') || '0', 10) || 0);
    return new Response(null, { status: 101, webSocket: client });
  }

  reset() {
    for (const s of this.slots) if (s && s.ws) try { s.ws.close(1000, 'reset'); } catch (e) { /* gone */ }
    this.slots = [null, null];
  }

  sys(ws, msg) { try { ws.send(JSON.stringify({ sys: 1, ...msg })); } catch (e) { /* closed */ } }

  join(ws, token, last) {
    const now = Date.now();
    if (!this.claimed || now - this.lastActive > ROOM_IDLE_MS) {
      this.sys(ws, { k: 'error', e: 'no-room' }); ws.close(1000, 'no-room'); return;
    }
    let side = this.slots.findIndex((s) => s && token && s.token === token);
    let rejoin = side >= 0;
    if (!rejoin) {
      side = this.slots.findIndex((s) => !s);
      if (side < 0) { this.sys(ws, { k: 'error', e: 'full' }); ws.close(1000, 'full'); return; }
      this.slots[side] = { token: crypto.randomUUID(), ws: null, log: [] };
    }
    const slot = this.slots[side];
    if (slot.ws && slot.ws !== ws) { try { slot.ws.close(1000, 'replaced'); } catch (e) { /* gone */ } }
    slot.ws = ws;
    this.lastActive = now;
    const other = this.slots[1 - side];
    this.sys(ws, { k: 'hello', side, token: slot.token, code: this.code, rejoin, peer: !!(other && other.ws), peerSeen: !!other });
    // replay what was missed while away
    if (rejoin) for (let i = Math.max(0, last); i < slot.log.length; i++) { try { ws.send(slot.log[i]); } catch (e) { break; } }
    if (other && other.ws) this.sys(other.ws, { k: 'peer', on: true, rejoin });

    ws.addEventListener('message', (ev) => {
      if (slot.ws !== ws) return;
      this.lastActive = Date.now();
      const data = typeof ev.data === 'string' ? ev.data : '';
      if (!data || data.length > MAX_MSG) return;
      if (data === '"ping"') { try { ws.send('"pong"'); } catch (e) { /* closed */ } return; }
      const to = this.slots[1 - side];
      if (!to) return; // nobody to talk to yet
      if (to.log.length < MAX_LOG) to.log.push(data);
      if (to.ws) { try { to.ws.send(data); } catch (e) { /* will replay on rejoin */ } }
    });
    const gone = () => {
      if (slot.ws !== ws) return;
      slot.ws = null;
      this.lastActive = Date.now();
      const o = this.slots[1 - side];
      if (o && o.ws) this.sys(o.ws, { k: 'peer', on: false });
    };
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
  }
}
