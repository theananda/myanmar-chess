/* Tells the server how often something was used, for the daily totals on the
 * owner's stats page: { "ai.start.easy": 1, "lesson.done.3": 1 }. The message has
 * no account, name or device number in it. Counts wait on the device while it is
 * offline. server/totals.js lists the names. */
(function () {
  'use strict';
  const STORE = 'sittuyin-counts';
  const SEND_EVERY = 60 * 1000, NAMES = 50, MOST = 100; // at most this much in one message, as on the server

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

    async function send() {
      clearTimeout(timer); timer = 0;
      const names = Object.entries(read()).slice(0, NAMES).map(([k, n]) => [k, Math.min(n, MOST)]);
      if (sending || !names.length) return;
      const counts = Object.fromEntries(names);
      sending = true;
      change(counts, -1); // first, so that nothing is counted twice if the app closes now
      try {
        // Without a content type the browser needs no extra request to ask for permission.
        const res = await fetch(url, { method: 'POST', body: JSON.stringify({ counts }), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!res.ok && res.status !== 400) throw new Error(res.status);
        if (Object.keys(read()).length) later();
      } catch (e) { change(counts, 1); } // goes with the next try
      sending = false;
    }
    function add(name) { change({ [name]: 1 }, 1); later(); }
    window.addEventListener('online', later);
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
    later(); // what is left from last time

    return {
      add,
      // Counts a name only the first time since the app was opened.
      once(name) { if (!seen.has(name)) { seen.add(name); add(name); } }
    };
  }
  window.createCounts = createCounts;
})();
