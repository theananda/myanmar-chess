/* Keeps a signed-in player's lessons, puzzles and past games the same on the
 * account and on this device. The device's own copy always works by itself;
 * what is new is sent when the account can be reached.
 *
 * Each past game has a mark "sync": none yet = waiting to be sent, "yes" = in
 * the account, "no" = the account did not keep it, so it stays here only.
 * A game marked "yes" that the account no longer has was removed on another
 * device, or was one too many, and goes from here too. */
(function () {
  'use strict';
  const STORE = 'sittuyin-sync';
  const BATCH = 20; // games in one message
  const AGAIN = 60 * 1000; // coming back to the app looks for news at most this often

  // data.get() gives { lessons, puzzles, past }; data.set() stores and shows them.
  function createSync(account, data) {
    // owner: the account this device last synced with; lessons and puzzles: what that
    // account had then; clear and removed: games to take out of it at the next chance.
    const fresh = () => ({ owner: null, lessons: [], puzzles: [], clear: false, removed: [] });
    let state = fresh(), edits = 0, timer = 0, running = null, last = 0, seen = null;
    try { state = Object.assign(state, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* storage blocked */ }
    const store = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ } };
    const without = (list, gone) => { const g = new Set(gone); return list.filter(x => !g.has(x)); };

    // Another player signed in: what belongs to the earlier account leaves this device
    // (that account still has it), and what was done since then goes to the new one.
    function changeOwner() {
      const d = data.get();
      data.set({
        lessons: without(d.lessons, state.lessons), puzzles: without(d.puzzles, state.puzzles),
        past: d.past.filter(h => h.sync !== 'yes').map(h => Object.assign({}, h, { sync: undefined }))
      });
      state = fresh(); store();
    }

    async function run() {
      for (let more = true; more;) {
        const token = account.token, before = edits, d = data.get();
        if (!token) return;
        const sent = d.past.filter(h => !h.sync).slice(0, BATCH), sentIds = new Set(sent.map(h => h.id));
        let got;
        try {
          got = await account.sync({
            owner: state.owner, lessons: d.lessons, puzzles: d.puzzles, games: sent,
            have: d.past.filter(h => h.sync === 'yes' || sentIds.has(h.id)).map(h => h.id), removed: state.removed, clear: state.clear
          });
        } catch (e) {
          if (e.message !== 'otherplayer' || account.token !== token || !state.owner) throw e;
          changeOwner(); continue;
        }
        if (account.token !== token) return; // signed out meanwhile
        if (edits !== before) continue; // something changed here meanwhile: send it all again
        const ids = new Set(got.ids), here = new Set(d.past.map(h => h.id));
        const past = d.past.filter(h => h.sync !== 'yes' || ids.has(h.id))
          .map(h => (sentIds.has(h.id) ? Object.assign({}, h, { sync: ids.has(h.id) ? 'yes' : 'no' }) : h))
          .concat(got.games.filter(g => !here.has(g.id)).map(g => Object.assign(g, { sync: 'yes' })));
        state = { owner: got.owner, lessons: got.lessons, puzzles: got.puzzles, clear: false, removed: [] };
        store();
        data.set({ lessons: [...new Set([...d.lessons, ...got.lessons])], puzzles: [...new Set([...d.puzzles, ...got.puzzles])], past });
        last = Date.now();
        more = data.get().past.some(h => !h.sync);
      }
    }
    // Failures are quiet: everything is still on the device and goes with the next try.
    function now() {
      clearTimeout(timer); timer = 0;
      if (!running) running = run().catch(() => {}).finally(() => { running = null; });
      return running;
    }
    function changed() { edits++; clearTimeout(timer); timer = setTimeout(now, 1500); }

    function lookAgain() {
      if (!account.signedIn || Date.now() - last < AGAIN) return;
      if (account.token) now(); else account.refresh().catch(() => { /* still away */ }); // success leads to accountChanged
    }
    window.addEventListener('online', lookAgain);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) lookAgain(); else if (timer) now(); });

    return {
      now, changed,
      removed(id) { if (account.signedIn) { state.removed = [...state.removed, id].slice(-1000); store(); } changed(); },
      cleared() { if (account.signedIn) { state.clear = true; state.removed = []; store(); } changed(); },
      accountChanged() { const t = account.token; if (t && t !== seen) now(); seen = t; },
      // The account is deleted. What is on this device stays and belongs to nobody.
      forget() {
        const d = data.get();
        state = fresh(); store();
        data.set({ lessons: d.lessons, puzzles: d.puzzles, past: d.past.map(h => Object.assign({}, h, { sync: undefined })) });
      }
    };
  }
  window.createSync = createSync;
})();
