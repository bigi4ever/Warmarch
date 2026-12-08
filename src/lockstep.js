// Warmarch — deterministic lockstep for online battles.
//
// Both clients run the same simulation. Only player commands travel over the network.
// Time is cut into turns of TURN_TICKS simulation ticks. A command issued while turn T
// runs is scheduled for turn T + DELAY, and its batch is sent right away. A client may
// only simulate turn T once it holds both players' batches for T (an empty batch means
// "nothing this turn"). Both clients then apply the same commands at the same tick, in
// side order, and stay identical. Every HASH_EVERY turns each client attaches a
// checksum of its state, so a desync is spotted at once.
//
// Runs unchanged in Node (tests) and in the browser. The transport is anything with
// send(msg); incoming messages are handed to receive(msg).
(function () {
  const STEP = 1 / 60;

  class Lockstep {
    constructor(opts) {
      this.game = opts.game;
      this.side = opts.side;                 // which side this client controls
      this.send = opts.send;                 // (msg) => void
      this.turnTicks = opts.turnTicks || 4;  // 4 ticks = 67 ms per turn
      this.delay = opts.delay || 3;          // 3 turns = 200 ms input delay
      this.hashEvery = opts.hashEvery || 15; // a checksum every second
      this.onTick = opts.onTick || null;     // (game) => void, after each simulation tick
      this.onDesync = opts.onDesync || null; // (turn, mine, theirs) => void
      this.onCommand = opts.onCommand || null; // (side, cmd, result) => void, after a command is applied
      this.turn = 0;                         // next turn to simulate
      this.inbox = [new Map(), new Map()];   // side -> turn -> commands
      this.outbox = [];                      // local commands waiting for the next batch
      this.myHash = new Map();
      this.theirHash = new Map();
      this.acc = 0;
      this.stall = 0;                        // seconds spent waiting for the other player
      this.desynced = false;
      this.log = [];                         // [turn, side, cmd] for replays and debugging
      // the first DELAY turns are empty for both players
      for (let n = 0; n < this.delay; n++) { this.inbox[0].set(n, []); this.inbox[1].set(n, []); }
      this.sent = this.delay - 1;
      this.started = false;
    }

    get turnTime() { return this.turnTicks * STEP; }

    // the local player acts: the command joins the next batch
    local(cmd) { this.outbox.push(cmd); }

    receive(msg) {
      if (!msg || msg.k !== 'turn') return;
      const other = 1 - this.side;
      if (!this.inbox[other].has(msg.n)) this.inbox[other].set(msg.n, msg.c || []);
      if (msg.h) { this.theirHash.set(msg.h[0], msg.h[1]); this.checkHash(msg.h[0]); }
    }

    checkHash(n) {
      const a = this.myHash.get(n), b = this.theirHash.get(n);
      if (a == null || b == null) return;
      this.myHash.delete(n); this.theirHash.delete(n);
      if (a !== b && !this.desynced) { this.desynced = true; if (this.onDesync) this.onDesync(n, a, b); }
    }

    // send our batch for turn n (once): the commands collected so far
    flush(n) {
      if (n <= this.sent) return;
      for (let m = this.sent + 1; m <= n; m++) {
        const c = m === n ? this.outbox.splice(0) : [];
        const msg = { k: 'turn', n: m, c };
        const h = this.pendingHash;
        if (h && m === n) { msg.h = h; this.pendingHash = null; }
        this.inbox[this.side].set(m, c);
        this.send(msg);
      }
      this.sent = n;
    }

    ready() { return this.inbox[0].has(this.turn) && this.inbox[1].has(this.turn); }

    // simulate one turn (only when ready)
    runTurn() {
      const T = this.turn, g = this.game;
      if (T % this.hashEvery === 0) {
        const h = WM.checksum(g);
        this.myHash.set(T, h);
        this.pendingHash = [T, h];
        this.checkHash(T);
      }
      for (const side of [0, 1]) {
        const cmds = this.inbox[side].get(T);
        this.inbox[side].delete(T);
        for (const cmd of cmds) {
          const r = g.command(side, cmd);
          this.log.push([T, side, cmd]);
          if (this.onCommand) this.onCommand(side, cmd, r);
        }
      }
      for (let i = 0; i < this.turnTicks; i++) {
        g.update(STEP);
        if (this.onTick) this.onTick(g);
      }
      this.turn++;
    }

    // call every frame with the real elapsed time; returns the number of turns simulated
    step(dt) {
      if (!this.started) { this.started = true; this.flush(this.delay); }
      if (this.game.over) return 0;
      // a stalled client builds up time and catches up afterwards (capped)
      this.acc = Math.min(this.acc + dt, 0.5);
      let ran = 0;
      while (this.acc >= this.turnTime && !this.game.over) {
        if (!this.ready()) { this.stall = ran ? 0 : this.stall + dt; return ran; }
        this.runTurn();
        this.acc -= this.turnTime;
        this.flush(this.turn + this.delay); // the batch for DELAY turns ahead
        ran++;
      }
      if (ran) this.stall = 0;
      return ran;
    }

    // truly held up by the other player (not just a frame or two of clock drift):
    // the UI shows "waiting for opponent…"
    get waiting() { return this.stall > 0.4; }
  }

  // An in-memory relay for tests and the local demo: ordered delivery with latency and
  // jitter, driven by a clock you advance yourself.
  class LocalRelay {
    constructor(opts) {
      opts = opts || {};
      this.latency = opts.latency || 0;   // seconds, one way
      this.jitter = opts.jitter || 0;
      this.rand = opts.rand || Math.random;
      this.now = 0;
      this.queue = [];
      this.last = [0, 0];
      this.ends = [null, null];
      this.dropped = false;
    }
    endpoint(side) {
      return {
        send: (msg) => {
          if (this.dropped) return;
          const at = Math.max(this.last[side], this.now + this.latency + this.rand() * this.jitter);
          this.last[side] = at;
          // JSON round trip, exactly like a real socket
          this.queue.push({ at, to: 1 - side, data: JSON.stringify(msg) });
        },
        bind: (fn) => { this.ends[side] = fn; },
      };
    }
    advance(dt) {
      this.now += dt;
      this.queue.sort((a, b) => a.at - b.at);
      while (this.queue.length && this.queue[0].at <= this.now) {
        const m = this.queue.shift();
        if (this.ends[m.to]) this.ends[m.to](JSON.parse(m.data));
      }
    }
  }

  WM.Lockstep = Lockstep;
  WM.LocalRelay = LocalRelay;
  WM.LOCKSTEP_STEP = STEP;
})();
