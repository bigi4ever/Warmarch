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
const MIN_RATED_TURNS = 900;         // ≈ 60 s of battle (15 turns a second) before a result is rated
const MIN_RATED_MS = 60 * 1000;      // …and at least this long on the server's own clock
const TURN_MS = 4000 / 60;           // a lockstep turn is 4 ticks of 1/60 s
const REPORT_GRACE_MS = 20 * 1000;   // a lone end report counts once the other player has sent nothing for this long
const PAIR_RATED_PER_DAY = 3;        // rated battles per pair of players per day
const PROVISIONAL_GAMES = 5;         // a new player's first battles don't move the opponent's rating
const CHAT_GAP_MS = 1000;            // quick chat: at most one message a second per player
const validPid = (p) => typeof p === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(p);
const DAILY_KEEP_MS = 7 * 24 * 3600 * 1000; // a day's table is deleted a week later
const DAILY_POSTS_PER_MIN = 10;             // per IP
const DAILY_SETUP_STEPS = 10 * 60 * 60;     // steps allowed before the battle clock starts (10 min)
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
      const r = await env.PLAYERS.get(env.PLAYERS.idFromName('p:' + parts[2])).fetch('https://players/get?pid=' + parts[2]);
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
  // the time must agree with the simulation steps (60 a second). Steps also count the keep
  // placement and countdown before the battle, so they may run up to 10 minutes over.
  // (This stops careless fakes only; a real check would replay the battle.)
  if (!Number.isInteger(b.steps) || b.steps < b.time * 60 - 60 || b.steps > b.time * 60 + DAILY_SETUP_STEPS) return json({ error: 'bad-steps' }, 400);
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
    this.ratings = null;         // [r0, r1], read once per room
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
    this.join(server, q.get('token'), parseInt(q.get('last') || '0', 10) || 0, q.get('own') === '1', q.get('v'), q.get('pid'));
    return new Response(null, { status: 101, webSocket: client });
  }

  sys(ws, msg) { try { ws.send(JSON.stringify({ sys: 1, ...msg })); } catch (e) { /* closed */ } }
  refuse(ws, e) { this.sys(ws, { k: 'error', e }); try { ws.close(1000, e); } catch (x) { /* gone */ } }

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
      if (data === '"ping"') { try { ws.send('"pong"'); } catch (e) { /* closed */ } return; }
      let m = null;
      if (data && data.length <= MAX_MSG) { try { m = JSON.parse(data); } catch (e) { /* dropped below */ } }
      // quick chat is sent outside the client's reliable stream: never counted
      if (m && m.k === 'chat' && !m.sys) { this.chat(side, slot, m, t); return; }
      // every other message counts, even one that is dropped, so the client's re-send
      // after a reconnect (from recv on) lines up exactly
      slot.recv++;
      if (!m || typeof m !== 'object' || typeof m.k !== 'string' || m.sys) return;
      if (m.k === 'turn') {
        if (this.ended) return;
        // turns come one by one (the first a few turns in, after the empty opening turns),
        // and never faster than real time allows: anything else is dropped, not relayed
        const first = slot.lastN < 0 && Number.isInteger(m.n) && m.n >= 0 && m.n <= 8;
        if (!first && m.n !== slot.lastN + 1) return;
        if (this.started && m.n > (t - this.startAt) / TURN_MS * 1.25 + 60) return;
        slot.lastN = m.n;
        slot.lastTurnAt = t;
        if (slot.away) { slot.away = false; const o = this.slots[1 - side]; if (o && o.ws) this.sys(o.ws, { k: 'peer', on: true }); }
      } else if (m.k === 'start' && side === 0 && this.slots[1]) {
        if (!this.started) { this.started = true; this.startAt = t; this.startWatch(); for (const s of this.slots) { s.lastTurnAt = t; s.lastN = -1; } }
      } else if (m.k === 'end') {
        // the battle is over on this screen. It does not stop the relay: only matching
        // reports from both players (or the referee) end it.
        if (this.started && (m.winner === 0 || m.winner === 1)) this.report(side, m.winner);
        return;
      } else if (m.k === 'bye') {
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
      if (o && o.ws && !this.ended) this.sys(o.ws, { k: 'peer', on: false, left: Math.round(GRACE_MS / 1000) });
    };
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
  }

  // quick chat: passed on as a server message (not logged, not replayed), one a second
  chat(side, slot, m, t) {
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 63) return;
    if (t - (slot.chatAt || 0) < CHAT_GAP_MS) return;
    slot.chatAt = t;
    const o = this.slots[1 - side];
    if (o && o.ws) this.sys(o.ws, { k: 'chat', i: m.i });
  }

  // log a message to a player and deliver it. What cannot be logged is not sent either
  // (the client's count must match the log for a rejoin), so a full room is closed.
  deliver(side, data) {
    const to = this.slots[side];
    if (!to) return;
    if (to.log.length >= MAX_LOG || this.bytes + data.length > MAX_ROOM_BYTES) { this.overflow(); return; }
    to.log.push(data); this.bytes += data.length;
    if (to.ws) { try { to.ws.send(data); } catch (e) { /* replayed on rejoin */ } }
  }
  overflow() {
    this.ended = true;
    for (const s of this.slots) if (s && s.ws) this.refuse(s.ws, 'too-big');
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
    // one player reported the end, and the other has sent nothing since for a while (its
    // game ended too, and it closed or never reports): the report decides. Only if the
    // reporter is not holding the other up: a real end stops both at the same turn, while
    // a false report followed by silence leaves the other player ahead, waiting (the
    // referee below then rules the reporter out).
    for (const side of [0, 1]) {
      const w = this.reports[side], r = this.slots[side], o = this.slots[1 - side];
      if (w == null || this.reports[1 - side] != null || !o || !r || r.lastN < o.lastN) continue;
      const quietSince = Math.max(o.lastTurnAt, this.reportAt || 0);
      if (now - quietSince > REPORT_GRACE_MS) { this.ended = true; this.rate(w); return; }
    }
    for (const side of [0, 1]) {
      const s = this.slots[side], o = this.slots[1 - side];
      if (!s || !o || !o.ws) continue; // nobody waiting for them
      let since = 0;
      if (!s.ws) since = s.goneAt;
      // connected but silent (app in the background) while the other player is waiting for
      // them: the one waiting is always ahead (it sent its turns up to where it stopped).
      // When both are silent at the same turn (both phones locked) nobody is blamed.
      else if (now - s.lastTurnAt > SILENT_MS && s.lastN < o.lastN) {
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
    // leaving or vanishing is a loss
    // (also when that player had reported the end while the other was still playing)
    this.rate(1 - side);
  }

  // ---- ratings ---------------------------------------------------------------
  // each player's rating lives in their own object (sharded by player id)
  player(pid) { return this.env.PLAYERS.get(this.env.PLAYERS.idFromName('p:' + pid)); }
  bothPids() { const [a, b] = this.slots; return a && b && validPid(a.pid) && validPid(b.pid) && a.pid !== b.pid ? [a.pid, b.pid] : null; }
  async getRating(pid) { const r = await this.player(pid).fetch('https://players/get?pid=' + pid); return r.json(); }

  // both players see each other's rating once both are in the room (read once, then cached)
  async sendRatings() {
    const pids = this.bothPids();
    if (!pids || !this.env.PLAYERS) return;
    try {
      if (!this.ratings) { const [a, b] = await Promise.all(pids.map((p) => this.getRating(p))); this.ratings = [a.rating, b.rating]; }
      for (const s of this.slots) if (s && s.ws) this.sys(s.ws, { k: 'ratings', r: this.ratings });
    } catch (e) { /* ratings are optional */ }
  }

  // the battle ends when both players report the same winner; a lone report waits (the
  // referee still watches the other player), a mismatch ends it unrated
  report(side, winner) {
    if (this.reports[side] != null) return;
    this.reports[side] = winner;
    this.reportAt = Date.now();
    const [a, b] = this.reports;
    if (a == null || b == null) return;
    this.ended = true;
    if (a === b) this.rate(a); else this.noRating('mismatch');
  }

  noRating(why) {
    if (this.rated) return;
    this.rated = { k: 'rated', none: true, why };
    for (const s of this.slots) if (s && s.ws) this.sys(s.ws, this.rated);
  }

  async rate(winner) {
    if (this.rated || !this.started) return;
    const pids = this.bothPids();
    if (!pids || !this.env.PLAYERS) { this.noRating('no-player'); return; }
    // a short battle (an early quit, or a quick start-and-leave) is never rated
    const turns = Math.min(this.slots[0].lastN, this.slots[1].lastN);
    if (turns < MIN_RATED_TURNS || Date.now() - this.startAt < MIN_RATED_MS) { this.noRating('short'); return; }
    this.rated = { k: 'rated', pending: true };
    try {
      // a few rated battles per pair a day (kept by the player with the smaller id)
      const lo = pids[0] < pids[1] ? pids[0] : pids[1], hi = lo === pids[0] ? pids[1] : pids[0];
      const take = await (await this.player(lo).fetch('https://players/pair', { method: 'POST', body: JSON.stringify({ other: hi, day: new Date().toISOString().slice(0, 10), max: PAIR_RATED_PER_DAY }) })).json();
      if (!take.ok) { this.rated = null; this.noRating('pair-limit'); return; }
      const [pa, pb] = await Promise.all(pids.map((p) => this.getRating(p)));
      const ea = 1 / (1 + Math.pow(10, (pb.rating - pa.rating) / 400));
      let da = Math.round(ELO_K * ((winner === 0 ? 1 : 0) - ea)), db = -da;
      // a new player's first battles count for them, but don't move an established
      // opponent (so farming fresh ids gains nothing); two new players both move
      const newA = pa.games < PROVISIONAL_GAMES, newB = pb.games < PROVISIONAL_GAMES;
      if (newB && !newA) da = 0;
      if (newA && !newB) db = 0;
      const apply = (pid, d, win) => this.player(pid).fetch('https://players/apply', { method: 'POST', body: JSON.stringify({ pid, d, win }) }).then((r) => r.json());
      const [na, nb] = await Promise.all([apply(pids[0], da, winner === 0), apply(pids[1], db, winner === 1)]);
      this.rated = { k: 'rated', winner, r: [na.rating, nb.rating], d: [da, db] };
      for (const s of this.slots) if (s && s.ws) this.sys(s.ws, this.rated);
    } catch (e) { this.rated = null; this.noRating('error'); }
  }
}

// One player's rating, Elo style (start 1000, K = 32): one object per player id. Ratings
// from before the split are read once from the old shared object ('all').
export class Players {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async load(pid, legacy) {
    let p = await this.ctx.storage.get('p:' + pid);
    if (!p && !legacy && this.env && this.env.PLAYERS) {
      try {
        const r = await this.env.PLAYERS.get(this.env.PLAYERS.idFromName('all')).fetch('https://players/get?legacy=1&pid=' + pid);
        const o = await r.json();
        if (o && o.games) p = { r: o.rating, g: o.games, w: o.wins };
      } catch (e) { /* start fresh */ }
    }
    return p || { r: START_RATING, g: 0, w: 0 };
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/get') {
      const pid = url.searchParams.get('pid');
      if (!validPid(pid)) return Response.json({ error: 'bad-player' }, { status: 400 });
      const p = await this.load(pid, url.searchParams.get('legacy') === '1');
      return Response.json({ rating: p.r, games: p.g, wins: p.w });
    }
    if (url.pathname === '/apply' && req.method === 'POST') {
      const { pid, d, win } = await req.json();
      if (!validPid(pid) || !Number.isInteger(d) || Math.abs(d) > ELO_K) return Response.json({ error: 'bad' }, { status: 400 });
      const p = await this.load(pid);
      p.r += d; p.g++; if (win) p.w++;
      await this.ctx.storage.put('p:' + pid, p);
      return Response.json({ rating: p.r, games: p.g, wins: p.w });
    }
    if (url.pathname === '/pair' && req.method === 'POST') {
      const { other, day, max } = await req.json();
      const key = 'pair:' + day + ':' + other;
      // counts from earlier days are no longer needed
      const old = [...(await this.ctx.storage.list({ prefix: 'pair:' })).keys()].filter((k) => !k.startsWith('pair:' + day + ':'));
      if (old.length) await this.ctx.storage.delete(old);
      const n = (await this.ctx.storage.get(key)) || 0;
      if (n >= max) return Response.json({ ok: false, n });
      await this.ctx.storage.put(key, n + 1);
      return Response.json({ ok: true, n: n + 1 });
    }
    return Response.json({ error: 'not-found' }, { status: 404 });
  }
}
