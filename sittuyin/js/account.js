/* Player account: Google Sign-In, nickname, XP, sign-out and deletion.
 * Google's script is loaded only when a player opens the sign-in screen. */
(function () {
  'use strict';
  const STORE = 'sittuyin-account';

  function createAccount(server, onChange) {
    const base = server.replace(/^ws/, 'http');
    let token = null, player = null, google = null, script = null;
    try { token = localStorage.getItem(STORE); } catch (e) { /* storage blocked */ }

    function setToken(v) {
      token = v;
      try { if (v) localStorage.setItem(STORE, v); else localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    }
    // Rejects with an error code: "network", or the one the server gave.
    async function call(method, path, body) {
      let res, data;
      try {
        res = await fetch(base + path, {
          method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
          headers: Object.assign({}, token && { authorization: 'Bearer ' + token }, body && { 'content-type': 'application/json' }),
          body: body && JSON.stringify(body)
        });
        data = await res.json();
      } catch (e) { throw new Error('network'); }
      if (res.ok) return data;
      if (res.status === 401 && data.error === 'signin') { setToken(null); player = null; onChange(); }
      throw new Error(data.error);
    }

    async function refresh() {
      const asked = token, data = await call('GET', '/info');
      if (asked !== token) return; // signed in or out meanwhile
      google = data.google; player = data.player;
      if (token && !player) setToken(null);
      onChange();
    }
    function loadGoogle() {
      if (!script) script = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = 'https://accounts.google.com/gsi/client';
        el.async = true;
        el.onload = resolve;
        el.onerror = () => { script = null; el.remove(); reject(new Error('network')); };
        document.head.appendChild(el);
      });
      return script;
    }

    return {
      refresh,
      // Draws Google's button in host; done(errorCode or null) is called after an attempt.
      async showButton(host, lang, done) {
        await loadGoogle();
        window.google.accounts.id.initialize({
          client_id: google, ux_mode: 'popup', use_fedcm_for_button: true,
          callback: async res => {
            try {
              const data = await call('POST', '/signin', { credential: res.credential });
              setToken(data.token); player = data.player;
              onChange(); done(null);
            } catch (e) { done(e.message); }
          }
        });
        host.textContent = '';
        window.google.accounts.id.renderButton(host, { theme: 'filled_black', shape: 'pill', size: 'large', text: 'signin_with', locale: lang, width: 280 });
      },
      async rename(name) { player = (await call('PATCH', '/account', { name })).player; onChange(); },
      sync(body) { return call('POST', '/sync', body); },
      games(ids) { return call('POST', '/games', { ids }); },
      async signOut() { await call('POST', '/signout'); this.forget(); },
      async remove() { await call('DELETE', '/account'); this.forget(); },
      forget() {
        setToken(null); player = null;
        if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect();
        onChange();
      },
      get available() { return !!google; },
      get player() { return player; },
      get signedIn() { return !!token; }, // also while the server cannot be reached
      get token() { return player ? token : null; }
    };
  }
  window.createAccount = createAccount;
})();
