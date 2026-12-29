/* Tells the server how often something was used, for the daily totals on the
 * owner's stats page: { "ai.start.easy": 1, "lesson.done.3": 1 }. The message has
 * no account, name or device number in it. Counts wait on the device while it is
 * offline. server/totals.js lists the names. */
(function () {
  'use strict';
  const STORE = 'sittuyin-counts', SENT = 'sittuyin-counts-sent', DAY = 'sittuyin-counted-day';
  const SEND_EVERY = 60 * 1000, FIRST = 4000, NAMES = 50, MOST = 100; // at most this much in one message, as on the server

  function createCounts(server) {
    const url = server.replace(/^ws/, 'http') + '/count';
    const seen = new Set();
    let timer = 0, sending = false;
    // Always read again, as another tab may have changed it.
    const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } };
    function change(counts, sign) {
      const all = read();
      for (const k in counts) { all[k] = (all[k] || 0) + sign * counts[k]; if (all[k] <= 0) delete all[k]; }
      try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { /* storage blocked: not counted */ }
    }
    const later = () => { if (!timer) timer = setTimeout(send, SEND_EVERY); };
    const wait = ms => new Promise(done => setTimeout(done, ms));

    // The message being sent: { id, counts }. It stays here until the server has answered, as the
    // app may close first, and goes again with the same id, so that the server counts it once.
    // The id is random and new for each message.
    const readSent = () => { try { return JSON.parse(localStorage.getItem(SENT)); } catch (e) { return null; } };
    function next() {
      let sent = readSent();
      if (sent) return sent;
      const names = Object.entries(read()).slice(0, NAMES).map(([k, n]) => [k, Math.min(n, MOST)]);
      if (!names.length) return null;
      sent = { id: Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join(''), counts: Object.fromEntries(names) };
      try { localStorage.setItem(SENT, JSON.stringify(sent)); } catch (e) { return null; }
      change(sent.counts, -1);
      return sent;
    }
    async function send() {
      clearTimeout(timer); timer = 0;
      const sent = !sending && next();
      if (!sent) return;
      sending = true;
      try {
        // Without a content type the browser needs no extra request to ask for permission.
        const res = await fetch(url, { method: 'POST', body: JSON.stringify(sent), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (res.ok || res.status === 400) {
          const now = readSent();
          if (now && now.id === sent.id) localStorage.removeItem(SENT);
        }
        if (Object.keys(read()).length || readSent()) later();
      } catch (e) { /* away: goes with the next try */ }
      sending = false;
    }
    function add(name) { change({ [name]: 1 }, 1); later(); }
    window.addEventListener('online', later);
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
    timer = setTimeout(send, FIRST); // early, as many visits are short; also what is left from last time

    return {
      add,
      // Before leaving the page, as a message sent while it closes can get lost.
      now() { return Promise.race([send(), wait(1500)]); },
      // Counts a name only the first time since the app was opened.
      once(name) { if (!seen.has(name)) { seen.add(name); add(name); } },
      // Counts a name once a day on this device. The day is in Myanmar time, as on the server.
      today(name) {
        const day = new Date(Date.now() + 6.5 * 36e5).toISOString().slice(0, 10);
        try {
          if (localStorage.getItem(DAY) === day) return;
          localStorage.setItem(DAY, day);
        } catch (e) { return; }
        add(name);
      }
    };
  }
  window.createCounts = createCounts;
})();
