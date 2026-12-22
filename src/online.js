// Warmarch — online battles with a friend (room number), screens and session.
// Flow: "Battle a friend" → create a room (get a number to send) or type a friend's
// number → both players in the room → the room creator starts → deterministic
// lockstep battle (src/lockstep.js) relayed by the server (src/net.js, server/).
// Builds its own screen and styles, so the shared page needs only a script tag.
(function () {
  if (!WM.RoomClient || !WM.Lockstep || !WM.startGame) return; // an old cached page: no online play

  WM.addStrings && WM.addStrings({
    en: {
      friendBtn: '⚔ Battle a friend', onTitle: 'Battle a friend', onCreate: 'Create a room', onJoin: 'Join',
      onOr: 'or join a friend’s room', onCodePh: 'Room no.', onBack: 'Back', onYourCode: 'Room number',
      onShare: 'Send to a friend', onShareText: 'Join my battle in Spawn To Glory! Room {code}: {url}', onCopied: 'Link copied — paste it to your friend',
      onWaitFriend: 'Waiting for your friend to join…', onFriendHere: 'Your opponent is here · {fac}',
      onStart: 'Start the battle', onWaitHost: 'Waiting for the room creator to start…', onConnecting: 'Connecting…',
      onNoRoom: 'No room with that number', onFull: 'That room is full', onNetErr: 'Can’t reach the server. Check your internet connection.',
      onFriendLeft: 'Your opponent left the room', onWaitingOpp: 'Waiting for opponent…', onReconnecting: 'Connection lost · reconnecting…',
      onOppGone: 'Opponent disconnected · waiting {n} s', oppLeft: 'Your opponent left the battle', onDesync: 'The battle went out of sync — sorry! Please start a new one.',
      onEnterCode: 'Enter a 4-digit room number', onYourPeople: 'Your people', onYouVs: 'You: {me} · Opponent: {them}',
      onPeerJoined: 'Your opponent joined the room',
      onVersion: 'You and your friend have different versions of the game. Both of you: close the game completely and open it again.',
      onOppAway: 'Opponent not responding · waiting {n} s', onYouAway: 'You were away too long and lost the battle',
      onRejoining: 'Returning to your battle…', onRejoinFail: 'Your online battle has ended', onFlood: 'Connection closed by the server',
      onMyRating: 'Your rating: {r}', onRecord: '{w} wins in {g} battles', onRatings: 'You {me} · Opponent {them}',
      onRated: 'Rating {r} ({d})', onRatedNone: 'Rating unchanged',
      onRatedShort: 'Too short to count for the rating', onRatedLimit: 'Rating: only 3 battles a day count against the same player',
      chatBtn: 'Quick chat', chatYou: 'You', chatThem: 'Opponent',
      chat_gg: 'Well played!', chat_again: 'Another battle?', chat_nice: 'Nice!', chat_oops: 'Oops!',
      chat_hi: 'Hi!', chat_luck: 'Good luck!', chat_wait: 'One moment…', chat_wow: 'Wow!',
    },
    he: {
      friendBtn: '⚔ קרב עם חבר', onTitle: 'קרב עם חבר', onCreate: 'צור חדר', onJoin: 'הצטרף',
      onOr: 'או הצטרפו לחדר של חבר', onCodePh: 'מספר חדר', onBack: 'חזרה', onYourCode: 'מספר החדר',
      onShare: 'שלח לחבר', onShareText: 'בוא לקרב איתי ב-Spawn To Glory! חדר {code}: {url}', onCopied: 'הקישור הועתק – הדביקו אותו לחבר',
      onWaitFriend: 'ממתין שהחבר יצטרף...', onFriendHere: 'היריב בחדר · {fac}',
      onStart: 'התחל את הקרב', onWaitHost: 'ממתין שיוצר החדר יתחיל...', onConnecting: 'מתחבר...',
      onNoRoom: 'אין חדר עם המספר הזה', onFull: 'החדר מלא', onNetErr: 'אין חיבור לשרת. בדקו את החיבור לאינטרנט.',
      onFriendLeft: 'היריב יצא מהחדר', onWaitingOpp: 'ממתין ליריב...', onReconnecting: 'החיבור נותק · מתחבר מחדש...',
      onOppGone: 'היריב התנתק · ממתין עוד {n} שנ׳', oppLeft: 'היריב עזב את הקרב', onDesync: 'הקרב יצא מסנכרון – סליחה! התחילו קרב חדש.',
      onEnterCode: 'הכניסו מספר חדר בן 4 ספרות', onYourPeople: 'העם שלך', onYouVs: 'אתם: {me} · היריב: {them}',
      onPeerJoined: 'היריב הצטרף לחדר',
      onVersion: 'לך ולחבר יש גרסאות שונות של המשחק. שניכם: סגרו את המשחק לגמרי ופתחו אותו מחדש.',
      onOppAway: 'היריב לא מגיב · ממתין עוד {n} שנ׳', onYouAway: 'נעדרת יותר מדי זמן והפסדת בקרב',
      onRejoining: 'חוזרים לקרב שלך...', onRejoinFail: 'הקרב המקוון שלך הסתיים', onFlood: 'השרת סגר את החיבור',
      onMyRating: 'הדירוג שלך: {r}', onRecord: '{w} ניצחונות ב-{g} קרבות', onRatings: 'אתם {me} · היריב {them}',
      onRated: 'דירוג {r} ({d})', onRatedNone: 'הדירוג לא השתנה',
      onRatedShort: 'קרב קצר מדי בשביל הדירוג', onRatedLimit: 'דירוג: רק 3 קרבות ביום נגד אותו שחקן נספרים',
      chatBtn: 'צ׳אט מהיר', chatYou: 'אתם', chatThem: 'היריב',
      chat_gg: 'שיחקת טוב!', chat_again: 'עוד קרב?', chat_nice: 'יפה!', chat_oops: 'אופס!',
      chat_hi: 'היי!', chat_luck: 'בהצלחה!', chat_wait: 'רגע אחד...', chat_wow: 'וואו!',
    },
  });

  // The server is the referee for absence (server/worker.js): it says how long the
  // opponent has left ('peer' with left: n) and ends the battle with an 'abandon' message.
  const SAVE_KEY = 'wm-online';

  // ---- styles and markup ----------------------------------------------------
  const css = document.createElement('style');
  css.textContent = `
    .on-start-row { display: flex; gap: 10px; justify-content: center; align-items: center; flex-wrap: wrap; }
    #app:has(#onlineScreen:not(.hidden)) .hud, #app:has(#onlineScreen:not(.hidden)) .dock { visibility: hidden; }
    .on-code-row { display: flex; gap: 14px; justify-content: center; align-items: center; flex-wrap: wrap; }
    #onlineScreen .card-pop { width: min(440px, 100%); }
    #onlineScreen h1 { font-size: clamp(26px, 5vw, 38px); }
    .on-row { display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap; margin: 10px 0; }
    .on-or { margin: 12px 0 2px; opacity: 0.75; font-size: 14px; }
    #onCode { width: 6.2em; font: 800 26px/1 "Alegreya Sans", Assistant, sans-serif; letter-spacing: 0.18em; text-align: center; direction: ltr;
      padding: 8px 6px; border: 3px solid #a58a5c; border-radius: 10px; background: #fffaf0; color: #2a1d14; }
    .on-code { font: 900 54px/1 Cinzel, serif; letter-spacing: 0.12em; color: #5a1f14; direction: ltr; margin: 4px 0 6px; user-select: all; }
    .on-status { min-height: 1.3em; margin: 8px 0; font-weight: 700; }
    .on-status.err { color: #a02816; }
    .on-fac { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
    .on-fac .btn { padding: 6px 12px; }
    .on-small { font-size: 13px; opacity: 0.75; margin: 4px 0 0; }
    #netBanner { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 4; pointer-events: none;
      background: rgba(20,12,6,0.82); color: #ffd76a; border: 2px solid #8b6a3a; border-radius: 10px; padding: 6px 14px; font-weight: 800; white-space: nowrap; }
    #netBanner.hidden { display: none; }
    body.wm-right .panel { left: 8px; right: auto; }
    @media (max-height: 420px) {
      #onlineScreen .card-pop { padding: 10px 16px; }
      #onlineScreen h1 { font-size: 24px; margin-bottom: 2px; }
      .on-code { font-size: 40px; }
      .on-row { margin: 6px 0; }
      #onCode { font-size: 22px; padding: 5px; }
    }`;
  document.head.appendChild(css);

  const stage = document.getElementById('stage');
  const startBtn = document.getElementById('startBtn');
  const friendBtn = document.createElement('button');
  friendBtn.className = 'btn soft'; friendBtn.id = 'friendBtn'; friendBtn.dataset.t = 'friendBtn';
  // side by side with "March to war", so the start card stays short on a phone
  const startRow = document.createElement('div');
  startRow.className = 'on-start-row';
  startBtn.insertAdjacentElement('beforebegin', startRow);
  startRow.appendChild(startBtn); startRow.appendChild(friendBtn);

  const scr = document.createElement('div');
  scr.className = 'overlay hidden'; scr.id = 'onlineScreen';
  scr.innerHTML = '<div class="card-pop"><h1 data-t="onTitle"></h1><div id="onBody"></div></div>';
  stage.appendChild(scr);
  const body = scr.querySelector('#onBody');

  const banner = document.createElement('div');
  banner.id = 'netBanner'; banner.className = 'hidden';
  stage.appendChild(banner);

  // ---- quick chat: a few emoji and ready phrases, shown to the other player as a bubble.
  // It goes around the lockstep (never a command, never in the checksum).
  // The list is indexed by position: only add to its end, so old and new phones agree.
  const CHAT = ['👍', '😂', '😮', '😡', '🔥', '👋', 'chat_gg', 'chat_again', 'chat_nice', 'chat_oops', 'chat_hi', 'chat_luck', 'chat_wait', 'chat_wow'];
  const chatText = (i) => { const c = CHAT[i]; return c == null ? null : c.startsWith('chat_') ? WM.t(c) : c; };
  const CHAT_GAP = 2000; // ms between two messages of yours
  const chatBtn = document.createElement('button');
  chatBtn.id = 'chatBtn'; chatBtn.className = 'hidden'; chatBtn.textContent = '💬';
  const chatMenu = document.createElement('div');
  chatMenu.id = 'chatMenu'; chatMenu.className = 'hidden';
  const chatBubble = document.createElement('div');
  chatBubble.id = 'chatBubble'; chatBubble.className = 'hidden';
  stage.appendChild(chatBtn); stage.appendChild(chatMenu); stage.appendChild(chatBubble);
  let chatLast = 0, bubbleT = 0;
  // two rows: the emoji, then the phrases (scrolling sideways when they don't fit)
  function renderChatMenu() {
    const btn = (c, i) => `<button data-chat="${i}" class="${c.startsWith('chat_') ? 'phrase' : 'emoji'}">${esc(chatText(i))}</button>`;
    chatMenu.innerHTML = `<div class="chat-emoji">${CHAT.map((c, i) => (c.startsWith('chat_') ? '' : btn(c, i))).join('')}</div>` +
      `<div class="chat-phrases">${CHAT.map((c, i) => (c.startsWith('chat_') ? btn(c, i) : '')).join('')}</div>`;
  }
  function showBubble(who, i) {
    const text = chatText(i);
    if (text == null) return;
    chatBubble.innerHTML = `<b>${esc(WM.t(who === 'me' ? 'chatYou' : 'chatThem'))}</b> ${esc(text)}`;
    chatBubble.classList.toggle('mine', who === 'me');
    chatBubble.classList.remove('hidden');
    clearTimeout(bubbleT); bubbleT = setTimeout(() => chatBubble.classList.add('hidden'), 3200);
  }
  function setChat(on) {
    chatBtn.classList.toggle('hidden', !on); chatBtn.title = WM.t('chatBtn');
    if (!on) { chatMenu.classList.add('hidden'); chatBubble.classList.add('hidden'); }
  }
  chatBtn.setAttribute('aria-label', 'chat');
  chatBtn.addEventListener('click', () => {
    WM.Sound.play('click');
    if (chatMenu.classList.contains('hidden')) { renderChatMenu(); chatMenu.classList.remove('hidden'); } else chatMenu.classList.add('hidden');
  });
  // a tap anywhere else (the map, a building, the panel) closes the menu
  document.addEventListener('pointerdown', (e) => {
    if (!chatMenu.classList.contains('hidden') && !chatMenu.contains(e.target) && e.target !== chatBtn) chatMenu.classList.add('hidden');
  }, true);
  chatMenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-chat]'); if (!b) return;
    chatMenu.classList.add('hidden');
    const now = Date.now();
    if (!session || now - chatLast < CHAT_GAP) return; // at most one every 2 s
    chatLast = now;
    const i = +b.dataset.chat;
    session.net.sendVolatile({ k: 'chat', i });
    showBubble('me', i);
  });

  // ---- state -------------------------------------------------------------------
  let net = null, view = 'menu', status = '', statusErr = false, peerFac = null, session = null;
  let busy = false, gen = 0; // gen: a newer action cancels an older one still waiting for the server
  let myRating = null, roomRatings = null; // { rating, games, wins } from the server; [r0, r1] in the room
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const facOk = (f) => typeof f === 'string' && WM.FACTIONS[f] ? f : null;
  const toast = (msg, warn) => {
    const t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show'); t.classList.toggle('warn', !!warn);
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
  };
  const setStatus = (key, err, vars) => { status = key ? WM.t(key, vars) : ''; statusErr = !!err; render(); };
  const errKey = (e) => ({ full: 'onFull', 'no-room': 'onNoRoom', version: 'onVersion', flood: 'onFlood', 'too-big': 'onFlood' })[e] || 'onNetErr';

  // a running battle survives a page reload: what is needed to rejoin it
  const save = (d) => { try { if (d) sessionStorage.setItem(SAVE_KEY, JSON.stringify(d)); else sessionStorage.removeItem(SAVE_KEY); } catch (e) { /* storage off */ } };
  const loadSaved = () => { try { return JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } };

  function facRow() {
    return `<div class="on-small">${WM.t('onYourPeople')}</div><div class="on-fac">${WM.FACTION_ORDER.map((f) =>
      `<button class="btn${f === WM.playerFaction ? ' on' : ''}" data-of="${f}">${esc(WM.fName(f))}</button>`).join('')}</div>`;
  }

  function render() {
    let h = '';
    if (view === 'menu') {
      h = `<div class="on-row"><button class="btn big" data-a="create" ${busy ? 'disabled' : ''}>${WM.t('onCreate')}</button></div>
        <div class="on-or">${WM.t('onOr')}</div>
        <div class="on-row"><input id="onCode" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="${WM.t('onCodePh')}">
        <button class="btn" data-a="join" ${busy ? 'disabled' : ''}>${WM.t('onJoin')}</button></div>`;
      if (myRating) h += `<div class="on-rating">${esc(WM.t('onMyRating', { r: myRating.rating }))}${myRating.games ? ' · ' + esc(WM.t('onRecord', { w: myRating.wins, g: myRating.games })) : ''}</div>`;
    } else if (view === 'room') {
      const host = net && net.side === 0;
      if (net && net.code) {
        h += `<div class="on-small">${WM.t('onYourCode')}</div><div class="on-code-row"><div class="on-code">${esc(net.code)}</div>`;
        if (host && !net.peer) h += `<button class="btn" data-a="share">${WM.t('onShare')}</button>`;
        h += '</div>';
      }
      h += facRow();
      if (roomRatings && net && net.peer) h += `<div class="on-rating">${esc(WM.t('onRatings', { me: roomRatings[net.side], them: roomRatings[1 - net.side] }))}</div>`;
      if (host && net.peer) h += `<div class="on-row"><button class="btn big" data-a="start" ${peerFac ? '' : 'disabled'}>${WM.t('onStart')}</button></div>`;
    }
    h += `<div class="on-status${statusErr ? ' err' : ''}">${esc(status)}</div>`;
    h += `<button class="btn sm corner" data-a="back">${WM.t('onBack')}</button>`;
    const typed = document.getElementById('onCode');
    const keep = typed ? typed.value : null;
    body.innerHTML = h;
    const inp = document.getElementById('onCode');
    if (inp && keep != null) inp.value = keep;
  }

  function show() {
    document.getElementById('startScreen').classList.add('hidden');
    scr.classList.remove('hidden');
    WM.applyLang();
  }
  function loadRating() {
    WM.RoomClient.rating().then((r) => { myRating = r; if (!scr.classList.contains('hidden')) render(); }).catch(() => { /* offline: no rating line */ });
  }
  function open(code) {
    view = 'menu'; busy = false; setStatus('');
    show();
    render();
    loadRating();
    if (code) { const inp = document.getElementById('onCode'); if (inp) inp.value = code; join(code); }
  }
  // leave the room screen (or the room); the server frees our seat on 'bye'
  function dropNet() {
    gen++; busy = false;
    if (net && !session) { net.send({ k: 'bye' }); const n = net; setTimeout(() => n.close(), 300); }
    if (!session) net = null;
    peerFac = null;
  }
  function close() {
    dropNet();
    scr.classList.add('hidden');
    document.getElementById('startScreen').classList.remove('hidden');
  }

  // ---- room ------------------------------------------------------------------
  function connect(code) {
    if (net && !session) { const old = net; net = null; old.close(); }
    const my = net = new WM.RoomClient(code);
    peerFac = null;
    my.on.hello = (m) => {
      if (session || net !== my) return;
      busy = false;
      view = 'room';
      setStatus(m.side === 0 ? (m.peer ? '' : 'onWaitFriend') : 'onWaitHost');
      if (m.peer) sendPick();
    };
    my.on.peer = (on, m) => {
      if (session) { if (session.net === my) session.peerChanged(on, m); return; }
      if (net !== my) return;
      if (on) { sendPick(); WM.Sound.play('click'); toast(WM.t('onPeerJoined')); }
      else { peerFac = null; setStatus('onFriendLeft', true); }
      render();
    };
    my.on.error = (e) => {
      if (session || net !== my) return;
      busy = false;
      view = 'menu';
      net = null;
      setStatus(errKey(e), true);
    };
    my.on.message = (m) => {
      if (session) { if (session.net === my) session.message(m); return; }
      if (net !== my) return;
      if (m.k === 'pick') {
        if (m.v !== WM.NET_VERSION) { peerFac = null; setStatus('onVersion', true); return; }
        peerFac = facOk(m.fac);
        setStatus(my.side === 0 ? 'onFriendHere' : 'onWaitHost', false, { fac: WM.fName(peerFac || 'kingdom') });
      } else if (m.k === 'start' && my.side === 1) {
        if (m.v !== WM.NET_VERSION) { setStatus('onVersion', true); return; }
        const f = [facOk(m.f && m.f[0]) || 'kingdom', facOk(m.f && m.f[1]) || WM.playerFaction];
        begin((m.seed >>> 0), f);
      }
    };
    my.on.state = (st) => { if (!session && net === my && st === 'reconnecting' && my.retries > 3) setStatus('onNetErr', true); };
    wire(my);
    roomRatings = null;
    my.connect();
  }
  // ratings and quick chat, for a room connection
  function wire(my) {
    my.on.rating = (m) => {
      if (m.k === 'ratings' && Array.isArray(m.r)) { roomRatings = m.r; if (!session && net === my) render(); }
      else if (m.k === 'rated') showRated(m, my.side);
    };
    my.on.chat = (i) => {
      // not while a reloaded battle is still catching up, and not after it ended
      // (after the battle it still works, until the connection closes: "Well played!")
      if (!session || session.net !== my || !session.ls || session.done) return;
      showBubble('them', i); WM.Sound.play('click');
    };
  }
  // the end screen gets the rating change
  function showRated(m, side) {
    if (m.pending) return;
    let el = document.getElementById('endRating');
    if (!el) {
      el = document.createElement('p'); el.id = 'endRating'; el.className = 'end-rating';
      const sub = document.getElementById('endSub');
      if (sub) sub.insertAdjacentElement('afterend', el); else return;
    }
    if (m.none || !Array.isArray(m.r)) { el.textContent = WM.t(m.why === 'short' ? 'onRatedShort' : m.why === 'pair-limit' ? 'onRatedLimit' : 'onRatedNone'); el.className = 'end-rating'; }
    else {
      const d = m.d[side];
      const iso = (x) => '\u2066' + x + '\u2069'; // numbers keep their direction inside Hebrew text
      el.textContent = WM.t('onRated', { r: iso(m.r[side]), d: iso((d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d)) });
      el.className = 'end-rating ' + (d > 0 ? 'up' : d < 0 ? 'down' : '');
      if (myRating) myRating.rating = m.r[side];
    }
    el.hidden = false;
    if (session && session.net) session.rated = true;
  }

  function sendPick() { if (net) net.send({ k: 'pick', fac: WM.playerFaction, v: WM.NET_VERSION }); }

  async function create() {
    if (busy) return;
    busy = true; setStatus('onConnecting');
    const g = ++gen;
    try {
      const code = await WM.RoomClient.create();
      if (g !== gen) return; // left the screen meanwhile
      connect(code);
    } catch (e) { if (g === gen) { busy = false; setStatus('onNetErr', true); } }
  }
  async function join(code) {
    if (busy) return;
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 4) { setStatus('onEnterCode', true); return; }
    busy = true; setStatus('onConnecting');
    const g = ++gen;
    try {
      const info = await WM.RoomClient.info(code);
      if (g !== gen) return;
      if (!info.exists) { busy = false; setStatus('onNoRoom', true); return; }
      if (info.started || info.players >= 2) { busy = false; setStatus('onFull', true); return; }
      connect(code);
    } catch (e) { if (g === gen) { busy = false; setStatus('onNetErr', true); } }
  }
  async function share() {
    const url = location.origin + location.pathname + '?room=' + net.code;
    const text = WM.t('onShareText', { code: net.code, url });
    try {
      if (navigator.share) { await navigator.share({ title: 'Spawn To Glory', text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast(WM.t('onCopied')); }
    catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); }
  }

  body.addEventListener('click', (e) => {
    const of = e.target.closest('[data-of]');
    if (of) {
      const b = document.querySelector('#fac [data-f="' + of.dataset.of + '"]');
      if (b) b.click(); else WM.playerFaction = of.dataset.of; // reuses the start screen's own choice
      sendPick(); render(); return;
    }
    const a = e.target.closest('[data-a]');
    if (!a || a.disabled) return;
    WM.Sound.init(); WM.Sound.play('click');
    const act = a.dataset.a;
    if (act === 'create') create();
    else if (act === 'join') join((document.getElementById('onCode') || {}).value);
    else if (act === 'share') share();
    else if (act === 'back') { if (view === 'room') { dropNet(); open(); } else close(); }
    else if (act === 'start' && net && net.side === 0 && net.peer && peerFac) {
      const seed = WM.newSeed(), f = [WM.playerFaction, peerFac];
      net.send({ k: 'start', seed, f, v: WM.NET_VERSION });
      begin(seed, f);
    }
  });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'onCode') join(e.target.value); });
  friendBtn.addEventListener('click', () => { WM.Sound.init(); WM.Sound.play('click'); open(); });

  // ---- the battle ----------------------------------------------------------------
  function begin(seed, factions, resume) {
    const side = net.side;
    scr.classList.add('hidden');
    session = new Session(net, side, resume);
    const old = document.getElementById('endRating'); if (old) old.hidden = true;
    setChat(true);
    save({ code: net.code, token: net.token, side, seed, factions, v: WM.NET_VERSION, at: Date.now() });
    WM.startGame({ factions, seed, me: side, online: session });
    if (!resume) toast(WM.t('onYouVs', { me: WM.fName(factions[side]), them: WM.fName(factions[1 - side]) }));
  }

  class Session {
    constructor(conn, side, resume) {
      this.net = conn; this.side = side;
      this.ls = null; this.early = []; this.own = resume ? resume.own : []; this.pendingLocal = [];
      this.peerOn = true; this.peerLeft = 0; this.peerAt = 0; this.peerAway = false;
      this.ended = false; this.done = false;
    }
    init() {
      const g = WM.game;
      this.ls = new WM.Lockstep({
        game: g, side: this.side,
        send: (m) => this.net.send(m),
        onCommand: (side, cmd, r) => { if (side === this.side && WM.afterCommand) WM.afterCommand(cmd, r); },
        onDesync: (n, a, b) => { console.warn('desync at turn', n, a, b); toast(WM.t('onDesync'), true); },
      });
      // after a reload: our own batches first (they bound what the other player can have sent)
      if (this.own.length) this.ls.restoreOwn(this.own);
      for (const m of this.early) this.message(m);
      for (const c of this.pendingLocal) this.ls.local(c);
      this.own = []; this.early = []; this.pendingLocal = [];
      WM.lockstep = this.ls; // for debugging
    }
    message(m) {
      if (!this.ls) { if (m.k === 'turn' || m.k === 'abandon') this.early.push(m); return; }
      if (m.k === 'turn') this.ls.receive(m);
      else if (m.k === 'abandon') {
        // the server's ruling: that player was gone too long (or left)
        this.ls.abandon(m.side, m.n);
        if (m.side === this.side) this.youAway = true;
      }
    }
    local(cmd) { if (this.ls) this.ls.local(cmd); else this.pendingLocal.push(cmd); }
    peerChanged(on, m) {
      this.peerOn = on;
      this.peerAway = !on && !!(m && m.away);
      this.peerLeft = !on && m && Number.isFinite(m.left) ? m.left : 60;
      this.peerAt = performance.now();
    }
    step(dt) {
      if (!this.ls) this.init();
      const g = this.ls.game;
      if (!g.over) this.ls.step(dt);
      if (g.over && !this.ended) {
        this.ended = true;
        save(null);
        this.net.send({ k: 'end', winner: g.over.winner });
        if (this.youAway) setTimeout(() => { const el = document.getElementById('endSub'); if (el) el.textContent = WM.t('onYouAway'); }, 60);
        // keep the connection a while for the rating result (and a last "Well played!")
        const t0 = Date.now(), wait = () => { if (this.rated || Date.now() - t0 > 25000) this.finish(); else setTimeout(wait, 500); };
        setTimeout(wait, 3000);
      }
      this.banner();
    }
    banner() {
      let msg = '';
      if (!this.ended) {
        const left = Math.max(0, Math.ceil(this.peerLeft - (performance.now() - this.peerAt) / 1000));
        if (this.net.state === 'reconnecting') msg = WM.t('onReconnecting');
        else if (this.ls && this.ls.turn < this.ls.sent - this.ls.delay - 6) msg = WM.t('onRejoining');
        else if (!this.peerOn) msg = WM.t(this.peerAway ? 'onOppAway' : 'onOppGone', { n: left });
        else if (this.ls && this.ls.waiting) msg = WM.t('onWaitingOpp');
      }
      if (banner.textContent !== msg) banner.textContent = msg;
      banner.classList.toggle('hidden', !msg);
    }
    // leaving mid-battle: the quit travels as a normal command, so both screens end the
    // same way; 'bye' also tells the server, which rules the battle abandoned if the
    // quit never arrives
    leave() {
      if (this.done) return;
      if (!this.ls && WM.game) this.init();
      if (this.ls && !this.ls.game.over) {
        this.ls.local({ t: 'quit' });
        this.ls.flush(this.ls.sent + 1);
      }
      this.net.send({ k: 'bye' });
      save(null);
      // give a reconnecting socket a moment to deliver the quit
      const conn = this.net, t0 = Date.now();
      const tryClose = () => { if (conn.live || Date.now() - t0 > 4000) setTimeout(() => conn.close(), 400); else setTimeout(tryClose, 200); };
      this.finish(-1);
      tryClose();
    }
    finish(delay) {
      if (this.done) return;
      this.done = true;
      if (session === this) session = null;
      banner.classList.add('hidden');
      setChat(false);
      const conn = this.net;
      if (delay !== -1) setTimeout(() => conn.close(), delay || 0);
      if (net === conn) net = null;
    }
  }

  // ---- rejoining a battle after a page reload ------------------------------------
  function rejoin(d) {
    const my = net = new WM.RoomClient(d.code, { token: d.token, own: true });
    const own = []; // our own earlier messages: the server sends them just before hello
    show(); view = 'wait'; setStatus('onRejoining');
    const fail = (key) => { save(null); my.close(); if (net === my) net = null; view = 'menu'; setStatus(key, true); };
    my.on.own = (list) => { for (const x of list) own.push(x); };
    my.on.hello = (m) => {
      if (session) return;
      if (!m.rejoin || m.side !== d.side) { fail('onRejoinFail'); return; }
      begin(d.seed, d.factions, { own });
    };
    my.on.peer = (on, m) => { if (session && session.net === my) session.peerChanged(on, m); };
    my.on.message = (m) => { if (session && session.net === my) session.message(m); };
    my.on.error = (e) => { if (!session) fail(e === 'no-room' || e === 'full' ? 'onRejoinFail' : errKey(e)); };
    wire(my);
    my.connect();
  }

  // a shared link (?room=1234) opens the room screen and joins at once
  const shared = new URLSearchParams(location.search).get('room');
  const saved = loadSaved();
  if (saved && saved.v === WM.NET_VERSION && Date.now() - saved.at < 3 * 3600 * 1000 && /^\d{4}$/.test(saved.code) && saved.token) {
    setTimeout(() => rejoin(saved), 0);
  } else {
    save(null);
    if (shared && /^\d{4}$/.test(shared)) {
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
      setTimeout(() => open(shared), 0);
    }
  }

  const prevLang = WM.onLang;
  WM.onLang = function () { if (prevLang) prevLang(); if (!scr.classList.contains('hidden')) render(); };
  WM.applyLang();
  WM.online = { open, get session() { return session; } };
})();
