// Guard: keeps this app's saved data safe and makes problems on the phone visible.
// Shared by the kit's web apps (master: claude/kit/mobile/shared/guard.js; copy whole, edit only the master).
// - Asks the browser to keep this site's storage (navigator.storage.persist), so it is not cleared when space runs low.
// - Saves through Guard.save(), which reports a full disk instead of failing silently.
// - Keeps the last 50 errors (script errors, failed promises, notes) in localStorage, shown in Settings by Guard.view().
// - Lists the notifications the service worker showed (the kit's sw.js records them), so a missed one can be noticed.
(function () {
  const LOG = 'guard:log', MAX = 50;
  let persisted = null, quota = null;

  // Reads the error log, or an empty list
  const read = () => { try { return JSON.parse(localStorage.getItem(LOG)) || [] } catch (e) { return [] } };
  // Adds one entry to the error log, dropping the oldest past MAX. Never throws.
  function add(kind, msg, where) {
    try {
      const l = read();
      l.push({ t: Date.now(), kind, msg: String(msg || '').slice(0, 300), where: where || '', v: G.version });
      while (l.length > MAX) l.shift();
      localStorage.setItem(LOG, JSON.stringify(l));
    } catch (e) {}
  }
  addEventListener('error', e => add('error', e.message, (e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
  addEventListener('unhandledrejection', e => add('promise', e.reason && (e.reason.message || e.reason.code) || String(e.reason)));

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const when = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  const G = {
    version: '',
    // Asks to keep storage. Chrome and Edge decide silently from how the site is used; Firefox may ask the person,
    // so call it after the first real save, not on first open. Safe to call often.
    async keep() {
      try {
        if (!navigator.storage || !navigator.storage.persist) return persisted = null;
        persisted = await navigator.storage.persisted();
        if (!persisted) persisted = await navigator.storage.persist();
        if (navigator.storage.estimate) { const e = await navigator.storage.estimate(); quota = { used: e.usage, max: e.quota } }
      } catch (e) { add('note', 'storage.persist failed: ' + e.message) }
      return persisted;
    },
    // Reads whether storage is kept, without asking for it (safe on a first open)
    async check() {
      try {
        if (!navigator.storage || !navigator.storage.persisted) return persisted = null;
        persisted = await navigator.storage.persisted();
        if (navigator.storage.estimate) { const e = await navigator.storage.estimate(); quota = { used: e.usage, max: e.quota } }
      } catch (e) {}
      return persisted;
    },
    // Whether storage is kept: true, false, or null when unknown (call check() or keep() first)
    kept: () => persisted,
    // Writes one localStorage key. Returns false and logs it when the browser refuses (usually a full disk).
    save(key, text) {
      try { localStorage.setItem(key, text); return true }
      catch (e) { add('save', (e && e.name) + ': could not save ' + key + ' (' + text.length + ' characters)'); return false }
    },
    note: msg => add('note', msg),
    log: read,
    clear() { try { localStorage.removeItem(LOG) } catch (e) {} },
    // Notifications the service worker showed, newest first: [{t, tag, title}] (empty where there is no kit sw.js)
    async shown() {
      try { const c = await caches.open('guard'); const r = await c.match('./__shown'); return r ? (await r.json()).reverse() : [] } catch (e) { return [] }
    },
    // The Settings card body: storage status and the last few problems
    view() {
      const l = read().slice(-8).reverse();
      const kept = persisted === true ? 'Kept: the browser will not clear it to save space.' : persisted === false ? 'Not kept yet: the browser may clear it when space runs low. Install the app and keep using it, and make backups.' : 'Unknown on this browser.';
      const size = quota ? ` Using ${(quota.used / 1048576).toFixed(1)} MB.` : '';
      const rows = l.length ? '<ul class="guard-log">' + l.map(e => `<li><b>${esc(when(e.t))}</b> ${esc(e.kind)}: ${esc(e.msg)}${e.where ? ' <span class="mu">(' + esc(e.where) + ')</span>' : ''}</li>`).join('') + '</ul>' : '<p class="mu">No problems logged.</p>';
      return `<p>Storage: ${esc(kept + size)}</p>${rows}`;
    }
  };
  window.Guard = G;
})();
