// Warmarch online server (Cloudflare Worker + Durable Objects).
//
// Rooms with a short code: one player creates a room, a friend joins with the code.
// The server only relays messages between the two players. The game itself runs in
// both browsers in deterministic lockstep (see src/lockstep.js).
//
//   POST /api/rooms                  → { code }                       create a room
//   GET  /api/rooms/CODE             → { exists, players, connected } check a code
//   GET  /api/rooms/CODE/ws?v=&token=&last=&own=   WebSocket          join or rejoin
//   GET  /api/players/PID            → { rating, games, wins }      a player's rating
//   GET  /api/health                 → { ok }
//   GET  /daily?d=YYYY-MM-DD         → { top: [{ name, time, pid }…20], n }   daily challenge table
//   POST /daily { d, pid, name, time, steps, sum } → { rank, top }        a win time (best per player)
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
const START_RATING = 1000, ELO_K = 32;
const SOLO_REPORT_MS = 20 * 1000;    // only one player reported the result: trust it after this long
const validPid = (p) => typeof p === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(p);
const DAILY_KEEP_MS = 7 * 24 * 3600 * 1000; // a day's table is deleted a week later
const DAILY_POSTS_PER_MIN = 10;             // per IP
const dayStr = (t) => new Date(t).toISOString().slice(0, 10);
// a display name: trimmed, no control or format characters, at most 16 characters
const cleanName = (n) => [...String(n == null ? '' : n).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, 16).join('').trim();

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

    if (parts[0] === 'daily' && parts.length === 1) return daily(req, env, url);

    if (parts[0] !== 'api') return json({ ok: true, name: 'warmarch' });
    if (parts[1] === 'health') return json({ ok: true });
    if (parts[1] === 'players' && parts.length === 3) {
      if (!validPid(parts[2])) return json({ error: 'bad-player' }, 400);
      const r = await env.PLAYERS.get(env.PLAYERS.idFromName('all')).fetch('https://players/get?pid=' + parts[2]);
      return json(await r.json());
    }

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

// ---- daily challenge: one table per day, each player's best win time -----------
async function daily(req, env, url) {
  const now = Date.now(), today = dayStr(now), yesterday = dayStr(now - 86400000);
  if (req.method === 'GET') {
    const d = url.searchParams.get('d') || today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return json({ error: 'bad-day' }, 400);
    const r = await env.DAILY.get(env.DAILY.idFromName('daily-' + d)).fetch('https://daily/top');
    return json(await r.json());
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let b;
  try { b = await req.json(); } catch (e) { return json({ error: 'bad-json' }, 400); }
  if (!b || typeof b !== 'object') return json({ error: 'bad-json' }, 400);
  const name = cleanName(b.name);
  if (b.d !== today && b.d !== yesterday) return json({ error: 'bad-day' }, 400);
  if (!validPid(b.pid)) return json({ error: 'bad-player' }, 400);
  if (typeof b.time !== 'number' || !Number.isFinite(b.time) || b.time < 20 || b.time > 3600) return json({ error: 'bad-time' }, 400);
  if (!name) return json({ error: 'bad-name' }, 400);
  const entry = { pid: b.pid, name, time: Math.round(b.time * 10) / 10,
    steps: Number.isInteger(b.steps) ? b.steps : null, sum: Number.isInteger(b.sum) ? b.sum : null };
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
  const r = await env.DAILY.get(env.DAILY.idFromName('daily-' + b.d)).fetch('https://daily/post', { method: 'POST', body: JSON.stringify({ entry, ip }) });
  return json(await r.json(), r.status);
}

// One day's table. Small: one entry per player, sorted in memory.
export class Daily {
  constructor(ctx) { this.ctx = ctx; this.best = null; this.posts = new Map(); }
  async load() {
    if (this.best) return;
    this.best = new Map();
    const all = await this.ctx.storage.list({ prefix: 'b:' });
    for (const [, v] of all) this.best.set(v.pid, v);
  }
  sorted() { return [...this.best.values()].sort((a, b) => a.time - b.time || a.at - b.at); }
  top() { return this.sorted().slice(0, 20).map((e) => ({ name: e.name, time: e.time, pid: e.pid })); }
  async fetch(req) {
    const url = new URL(req.url);
    await this.load();
    if (url.pathname === '/top') return Response.json({ top: this.top(), n: this.best.size });
    if (url.pathname === '/post' && req.method === 'POST') {
      const { entry, ip } = await req.json();
      const now = Date.now();
      // rate limit per IP: a few posts a minute
      const times = (this.posts.get(ip) || []).filter((t) => now - t < 60000);
      if (times.length >= DAILY_POSTS_PER_MIN) return Response.json({ error: 'slow-down' }, { status: 429 });
      times.push(now); this.posts.set(ip, times);
      const old = this.best.get(entry.pid);
      if (!old || entry.time < old.time) {
        const e = { ...entry, at: now };
        this.best.set(e.pid, e);
        await this.ctx.storage.put('b:' + e.pid, e);
      } else if (old.name !== entry.name) { old.name = entry.name; await this.ctx.storage.put('b:' + old.pid, old); }
      // the table is forgotten a week after its first entry
      if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + DAILY_KEEP_MS);
      const rank = this.sorted().findIndex((e) => e.pid === entry.pid) + 1;
      return Response.json({ rank, top: this.top(), n: this.best.size });
    }
    return Response.json({ error: 'not-found' }, { status: 404 });
  }
  async alarm() { await this.ctx.storage.deleteAll(); this.best = new Map(); }
}

// One room: up to two players, plus everything they sent each other.
export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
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
    this.reports = [null, null]; // who each player says won
    this.rated = null;           // the rating result, once decided
    clearInterval(this.watchT); this.watchT = null;
    clearTimeout(this.soloT); this.soloT = null;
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
    this.join(server, q.get('token'), parseInt(q.get('last') || '0', 10) || 0, q.get('own') === '1', q.get('v'), q.get('pid'));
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

  join(ws, token, last, own, version, pid) {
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
    if (validPid(pid) && !this.started) slot.pid = pid;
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
    this.sendRatings();
    if (this.rated) this.sys(ws, this.rated);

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
      } else if (m.k === 'end') {
        // the battle is over on this screen; the winner each player reports decides the rating
        this.ended = true;
        if (this.started && (m.winner === 0 || m.winner === 1)) this.report(side, m.winner);
        return;
      } else if (m.k === 'chat') {
        // quick chat: passed on as a server message, never logged or counted, so an old
        // phrase is not replayed after a reconnect and the replay count stays exact
        slot.recv--; // not part of the logged stream
        if (!Number.isInteger(m.i) || m.i < 0 || m.i > 63) return;
        const o = this.slots[1 - side];
        if (o && o.ws) this.sys(o.ws, { k: 'chat', i: m.i });
        return;
      }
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
    this.rate(1 - side); // leaving or vanishing counts as a loss
  }

  // ---- ratings ---------------------------------------------------------------
  players() { return this.env.PLAYERS.get(this.env.PLAYERS.idFromName('all')); }
  bothPids() { const [a, b] = this.slots; return a && b && validPid(a.pid) && validPid(b.pid) && a.pid !== b.pid ? [a.pid, b.pid] : null; }

  // both players see each other's rating once both are in the room
  async sendRatings() {
    const pids = this.bothPids();
    if (!pids || !this.env.PLAYERS) return;
    try {
      const r = await this.players().fetch('https://players/pair?a=' + pids[0] + '&b=' + pids[1]);
      const d = await r.json();
      for (const s of this.slots) if (s && s.ws) this.sys(s.ws, { k: 'ratings', r: d.r });
    } catch (e) { /* ratings are optional */ }
  }

  report(side, winner) {
    if (this.rated) return;
    this.reports[side] = winner;
    const [a, b] = this.reports;
    if (a != null && b != null) { clearTimeout(this.soloT); if (a === b) this.rate(a); else this.rated = { k: 'rated', none: true }; return; }
    // the other player may have closed the game already: one report is trusted after a while
    if (!this.soloT) this.soloT = setTimeout(() => { const w = this.reports[0] != null ? this.reports[0] : this.reports[1]; if (w != null) this.rate(w); }, SOLO_REPORT_MS);
  }

  async rate(winner) {
    if (this.rated || !this.started) return;
    this.rated = { k: 'rated', pending: true };
    clearTimeout(this.soloT);
    const pids = this.bothPids();
    if (!pids || !this.env.PLAYERS) { this.rated = { k: 'rated', none: true }; return; }
    try {
      const r = await this.players().fetch('https://players/result', { method: 'POST', body: JSON.stringify({ a: pids[0], b: pids[1], winner }) });
      const d = await r.json();
      this.rated = { k: 'rated', winner, r: d.r, d: d.d };
      for (const s of this.slots) if (s && s.ws) this.sys(s.ws, this.rated);
    } catch (e) { this.rated = { k: 'rated', none: true }; }
  }
}

// Every player's rating, Elo style (start 1000, K = 32). One object for all players:
// a handful of reads and writes per battle.
export class Players {
  constructor(ctx) { this.ctx = ctx; }
  async load(pid) { return (await this.ctx.storage.get('p:' + pid)) || { r: START_RATING, g: 0, w: 0 }; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/get') {
      const pid = url.searchParams.get('pid');
      if (!validPid(pid)) return Response.json({ error: 'bad-player' }, { status: 400 });
      const p = await this.load(pid);
      return Response.json({ rating: p.r, games: p.g, wins: p.w });
    }
    if (url.pathname === '/pair') {
      const a = await this.load(url.searchParams.get('a')), b = await this.load(url.searchParams.get('b'));
      return Response.json({ r: [a.r, b.r] });
    }
    if (url.pathname === '/result' && req.method === 'POST') {
      const { a, b, winner } = await req.json();
      if (!validPid(a) || !validPid(b) || a === b || (winner !== 0 && winner !== 1)) return Response.json({ error: 'bad' }, { status: 400 });
      const pa = await this.load(a), pb = await this.load(b);
      const ea = 1 / (1 + Math.pow(10, (pb.r - pa.r) / 400));
      const sa = winner === 0 ? 1 : 0;
      const da = Math.round(ELO_K * (sa - ea)), db = -da;
      pa.r += da; pb.r += db; pa.g++; pb.g++;
      if (winner === 0) pa.w++; else pb.w++;
      await this.ctx.storage.put({ ['p:' + a]: pa, ['p:' + b]: pb });
      return Response.json({ r: [pa.r, pb.r], d: [da, db] });
    }
    return Response.json({ error: 'not-found' }, { status: 404 });
  }
}
