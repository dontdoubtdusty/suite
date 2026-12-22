// Check: when the snooze server never answers, pressing Snooze on a notification must still end in the
// "Couldn't snooze" notice (so the reminder or dose isn't lost), within 15 seconds. Loads each app's sw.js in a
// fake service worker whose fetch hangs until it is cancelled. Without a time limit on the request it waits forever.
// Usage: node suite/claude/check-snooze-timeout.js [app ...]   (default: the Big apps with a Snooze button)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '../..');
const APPS = process.argv.slice(2).length ? process.argv.slice(2) : ['reminders', 'habits'];

// Press Snooze in one app's service worker and report what happened
function run(app) {
  const handlers = {}, shown = [];
  const self = {
    addEventListener: (t, f) => handlers[t] = f, skipWaiting() {},
    registration: { showNotification: (title, o) => { shown.push((o && o.body) || title); return Promise.resolve(); } },
  };
  const ctx = {
    self, importScripts() {}, clients: { matchAll: async () => [], openWindow: async () => {} }, caches: {},
    console, setTimeout, clearTimeout, Promise, JSON, AbortSignal, URL,
    // The snooze server never answers; a cancel (abort signal) ends the request like a real fetch
    fetch: (u, o = {}) => new Promise((_, rej) => { if (o.signal) o.signal.addEventListener('abort', () => rej(new Error('aborted'))); }),
  };
  ctx.registration = self.registration; ctx.addEventListener = self.addEventListener;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, app, 'sw.js'), 'utf8'), ctx);
  const d = { uid: 'u', key: 'k1', tok: 't', body: 'Take a walk' };
  const data = app === 'habits' ? { p: d, d: '2026-12-22' } : { d };
  let waited;
  handlers.notificationclick({ action: 'snooze', notification: { data, close() {} }, waitUntil: p => waited = p });
  const t0 = Date.now();
  return Promise.race([waited.then(() => 'done'), new Promise(r => setTimeout(() => r('still waiting'), 15000))]).then(x => {
    const ok = x === 'done' && shown.some(s => /Couldn.t snooze/.test(s));
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${app}: snooze server silent -> ${x} after ${((Date.now() - t0) / 1000).toFixed(1)} s${ok ? ', "Couldn\'t snooze" shown' : ''}`);
    return ok;
  });
}

Promise.all(APPS.map(run)).then(r => {
  const n = r.filter(Boolean).length;
  console.log(`VERDICT: ${n === r.length ? 'PASS' : 'FAIL'} (${n} of ${r.length})`);
  process.exit(n === r.length ? 0 : 1);
});
