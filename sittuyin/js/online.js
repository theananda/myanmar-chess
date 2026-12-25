/* Connection to the online game server: one seat in one room, kept across
 * dropped connections and page reloads. No interface code here. */
(function () {
  'use strict';
  const STORE = 'sittuyin-online';
  const PING_EVERY = 20000, ANSWER_WITHIN = 8000;

  function createOnline(url, on) {
    let ws = null, seat = null, finished = false, wanted = false, tries = 0, first = null;
    let retryTimer = 0, pingTimer = 0, deadTimer = 0;
    try { seat = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* storage blocked */ }

    function saveSeat(s) {
      seat = s; finished = false;
      store(s);
    }
    function store(s) {
      try { if (s) localStorage.setItem(STORE, JSON.stringify(s)); else localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    }
    const isOpen = () => !!ws && ws.readyState === WebSocket.OPEN;
    function send(msg) { if (isOpen()) ws.send(JSON.stringify(msg)); return isOpen(); }

    function drop() {
      clearTimeout(retryTimer); clearInterval(pingTimer); clearTimeout(deadTimer);
      deadTimer = 0;
      if (!ws) return;
      const old = ws;
      ws = null;
      old.onopen = old.onmessage = old.onclose = null;
      old.close();
    }
    function check() {
      if (!isOpen() || deadTimer) return;
      send({ t: 'ping' });
      deadTimer = setTimeout(lost, ANSWER_WITHIN);
    }
    function lost() {
      drop();
      if (!wanted) return;
      on.link(false);
      retryTimer = setTimeout(connect, Math.min(1000 * 2 ** tries++, 15000) * (0.75 + Math.random() / 2));
    }
    function connect() {
      drop();
      wanted = true;
      ws = new WebSocket(url);
      deadTimer = setTimeout(lost, 15000);
      ws.onopen = () => {
        clearTimeout(deadTimer); deadTimer = 0; tries = 0;
        pingTimer = setInterval(check, PING_EVERY);
        // The first message is repeated until the server has given us a seat.
        send(first || { t: 'resume', code: seat.code, token: seat.token });
        on.link(true);
      };
      ws.onmessage = e => {
        clearTimeout(deadTimer); deadTimer = 0;
        const msg = JSON.parse(e.data);
        if (msg.t === 'seat') { first = null; saveSeat({ code: msg.code, token: msg.token }); }
        else if (msg.t === 'state') on.state(msg);
        else if (msg.t === 'queued') on.queued();
        else if (msg.t === 'error') {
          const joining = !!first;
          if (joining) close();
          else if (msg.code === 'noroom') { close(); saveSeat(null); }
          on.error(!joining && msg.code === 'noroom' ? 'lost' : msg.code);
        }
      };
      ws.onclose = e => {
        if (e.code === 4001) { close(); on.error('elsewhere'); return; }
        lost();
      };
    }
    function close() { wanted = false; first = null; drop(); }

    const wake = () => {
      if (!wanted || document.visibilityState === 'hidden') return;
      if (isOpen()) check(); else if (!ws) { tries = 0; connect(); }
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);

    return {
      // session: the player's sign-in token, or null for a guest
      create(side, minutes, session) { first = { t: 'create', side, minutes, session }; tries = 0; connect(); },
      join(code, session) { first = { t: 'join', code, session }; tries = 0; connect(); },
      match(session) { first = { t: 'match', session }; tries = 0; connect(); },
      resume() { if (seat && !finished && !wanted) { first = null; tries = 0; connect(); } },
      cancelInvite() { send({ t: 'leave' }); saveSeat(null); close(); },
      // A finished game is not offered again after a reload, but the seat still
      // works while the page is open, so both players can agree on another game.
      setFinished(v) { if (v === finished) return; finished = v; store(v ? null : seat); },
      send, close,
      get connected() { return isOpen(); },
      get active() { return wanted; },
      get seat() { return finished ? null : seat; }
    };
  }
  window.createOnline = createOnline;
})();
