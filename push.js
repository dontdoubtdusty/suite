// Push notifications: lets a Big app alert you when it is closed.
// The same file is used by Big Healthy, Big Nudgy and Big Juicy Suite. Master copy: claude/kit/mobile/shared/push.js in
// the GitHub root; change it there, then copy it to all three.
//
// How it works
// - This device asks the browser for notification permission, gets a push address (a "token") from Firebase Cloud
//   Messaging, and saves it at users/{uid}/devices/{id}.
// - Whenever the app's data changes it also saves a small plain "schedule" at users/{uid}/notify/{app}
//   (doses and their times, or the reminder digest settings).
// - A Firebase Cloud Function (notify-functions repo) wakes up every minute, reads the schedule and sends the push.
// - sw.js shows the notification, even when the app is closed.
// - The Suite calls Push.keepAlive, so opening the Suite also keeps each app's push address working.
// Needs sync.js to be signed in, because that is how the schedule reaches the server.
//
// Push addresses die without warning: on Android, opening any installed app from this site that Android does not let
// post notifications makes Chrome drop every push address on the site (2026-12-07). The server deletes a dead address
// when Google rejects it; refresh() below notices that and makes a new one.
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';
  const VAPID = '';   // optional: a Web Push key from Firebase console → Project settings → Cloud Messaging. Empty uses Firebase's default key.
  // Firebase web app ID used for push, per Big app. The Big apps share one site, and Firebase keeps one push address per
  // app ID for the whole site; two apps on the same ID cancel each other's address every time one opens. So each app that
  // sends push needs its own ID (Firebase console > Project settings > Your apps). Missing means the sync app's ID.
  const PUSH_APP_ID = { reminders: '1:691629121069:web:5be9a9274bbc7b911022a4' };
  const ls = {
    get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
    del: k => { try { localStorage.removeItem(k) } catch (e) {} }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  let o = null, busy = false, msg = '', timer = 0, lastSent = '';
  const onKey = () => 'push:on:' + o.app;
  const draw = () => { try { o.render() } catch (e) {} };
  // This device's id for one app's push address (one per app, kept in this site's storage)
  const devId = app => { const k = 'push:dev:' + app; let d = ls.get(k); if (!d) { d = Math.random().toString(36).slice(2, 12); ls.set(k, d) } return d };
  // Gives up on a step that has not finished after ms (a Firebase or network call can hang with no error), so the
  // button or the Suite check is not stuck waiting forever
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'timeout' }), ms))]);
  const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch (e) { return 'UTC' } };

  // Why this device can't do it, or '' when it can
  function why() {
    if (window !== window.top) return 'frame';
    if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) return iOS && !installed() ? 'install' : 'unsupported';
    if (iOS && !installed()) return 'install';
    if (Notification.permission == 'denied') return 'blocked';
    if (!location.protocol.startsWith('http')) return 'unsupported';
    return '';
  }
  const enabled = () => !!ls.get(onKey()) && Notification.permission == 'granted';

  // The Firebase app a Big app gets its push address from: its own named copy when it has its own app ID
  function pushApp(A, app) {
    const id = PUSH_APP_ID[app], base = A.getApp();
    if (!id) return base;
    return A.getApps().find(x => x.name == 'push-' + app) || A.initializeApp({ ...base.options, appId: id }, 'push-' + app);
  }
  // This browser's push address for one app, tied to that app's service worker (reg). fresh: throw the current
  // address and browser subscription away first, so Firebase makes a brand-new one.
  async function token(app, reg, fresh) {
    const [A, M] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-messaging.js')]);
    if (!(await M.isSupported())) throw { code: 'unsupported' };
    const m = M.getMessaging(pushApp(A, app)), opts = { serviceWorkerRegistration: reg };
    if (VAPID) opts.vapidKey = VAPID;
    // deleteToken needs the service worker that getToken records; without it Firebase would register its own
    if (fresh) { try { await M.getToken(m, opts); await M.deleteToken(m) } catch (e) { console.warn('push reset failed', e) } }
    return M.getToken(m, opts);
  }
  // Gets this device's push address for one app and saves it where the server looks (users/{uid}/devices/{id}).
  // The server deletes an address Google says is dead. If ours is gone from the server and the browser still hands out
  // the same one, that address is dead: start over with a new one. Saves only when something changed.
  const refresh = (app, reg) => within(refreshNow(app, reg), 20e3);
  async function refreshNow(app, reg) {
    const id = devId(app), tk = 'push:tok:' + app;
    let t = await token(app, reg);
    const doc = await CloudSync.mine.get('devices/' + id);
    if (!doc && t == ls.get(tk)) { console.warn('push address was dropped by the server; making a new one', app); t = await token(app, reg, true) }
    if (!doc || doc.token != t || doc.app != app) await CloudSync.mine.put('devices/' + id, { app, token: t, ua: navigator.userAgent.slice(0, 120) });
    ls.set(tk, t);
    return t;
  }
  // The service worker of another Big app on this site (for the Suite), or null when that app never ran here
  const regOf = app => navigator.serviceWorker.getRegistration(new URL('../' + app + '/', location.href).href).then(r => r || null, () => null);

  async function publishNow() {
    if (!o || !enabled() || !window.CloudSync || !CloudSync.signedIn()) return;
    const s = { tz: tz(), ...o.schedule() }, j = JSON.stringify(s);
    if (j == lastSent) return;
    try { await CloudSync.mine.put('notify/' + o.app, s); lastSent = j } catch (e) { console.warn('push schedule not saved', e) }
  }

  // Suite keep-alive (API.keepAlive): what to check and whom to tell, when it last ran, whether it is running now
  let ka = null, kaLast = 0, kaBusy = false, kaHooked = false, kaTries = 0;
  // Checks every app whose notifications are on here: refreshes its push address, clears the server's "missed" flag
  // once the address works again, and reports each app's state. Runs at most once an hour unless forced.
  async function runKeepAlive() {
    if (!ka || kaBusy || Date.now() - kaLast < 3600e3) return;
    const on = ka.apps.filter(a => ls.get('push:on:' + a.id));
    if (!on.length) return ka.done([]);
    if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) return;
    const out = on.map(a => ({ id: a.id, name: a.name, state: 'ok', missed: null }));
    const all = s => { out.forEach(x => x.state = s); ka.done(out) };
    if (Notification.permission == 'denied') return all('blocked');
    if (Notification.permission != 'granted') return all('off');
    if (!window.CloudSync) return;
    if (!CloudSync.signedIn()) {
      if (CloudSync.pending() && ++kaTries < 6) setTimeout(runKeepAlive, 4000);   // sign-in may still be loading
      else all('signin');
      return;
    }
    kaTries = 0; kaBusy = true; kaLast = Date.now();
    for (const x of out) {
      try {
        const reg = await regOf(x.id);
        if (!reg) continue;   // the app never ran on this device; it sets itself up when opened
        await refresh(x.id, reg);
        const s = await within(CloudSync.mine.get('notify/' + x.id), 20e3);
        if (s && s.missed) { x.missed = s.missed; delete s.missed; delete s.at; await within(CloudSync.mine.put('notify/' + x.id, s), 20e3) }
      } catch (e) { console.warn('push keep-alive failed', x.id, e); x.state = 'fail' }
    }
    kaBusy = false;
    ka.done(out);
  }

  const API = {
    // opts: {app, schedule() -> object saved for the server, render()}
    init(opts) {
      o = opts;
      document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('[data-push]');
        if (!b) return;
        if (b.dataset.push == 'on') API.enable(); else if (b.dataset.push == 'off') API.disable();
      });
      // Once signed in, keep this device's address fresh (browsers rotate them now and then) and the schedule current
      // Runs on open and whenever the app comes back to the front (phones keep it in memory for days, so "open" alone
      // can be rare). A failure is shown, because a silent one means notifications quietly stop.
      let tries = 0, lastGo = 0;
      const warn = t => { msg = t; draw(); if (typeof window.toast == 'function') try { window.toast(t) } catch (e) {} };
      // Says so when notifications were on but have stopped reaching this person: the browser took the permission
      // away, or the server found no device to send to (for example after the phone cleared this site's data)
      const stopped = async () => {
        const w = why();
        if (w && w != 'blocked') return;
        if (ls.get(onKey())) return warn('Notifications stopped: this browser turned them off for the app. Open Settings > Notifications to turn them back on.');
        if (!window.CloudSync) return;
        if (!CloudSync.signedIn()) { if (CloudSync.pending() && ++tries < 6) setTimeout(stopped, 4000); return }
        tries = 0;
        try {
          const s = await CloudSync.mine.get('notify/' + o.app);
          if (s && s.missed) warn('Notifications aren’t reaching you anymore. Open Settings > Notifications and turn them on for this device.');
        } catch (e) {}
      };
      const go = async () => {
        lastGo = Date.now();
        if (!enabled()) return stopped();
        if (!CloudSync.signedIn()) {
          if (++tries < 6) setTimeout(go, 4000);
          else warn('Notifications are paused: you are signed out. Sign in under Sync across devices to get them again.');
          return;
        }
        tries = 0;
        try { await refresh(o.app, await navigator.serviceWorker.ready) }
        catch (e) { console.warn('push refresh failed', e); warn('Couldn’t refresh notifications for this device. Open Settings and turn them off and on again.') }
        publishNow();
      };
      setTimeout(go, 2500);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState == 'visible' && Date.now() - lastGo > 6 * 3600e3) setTimeout(go, 1500);
      });
    },
    // Call after every save of the app's data
    publish() {
      if (!o || !enabled()) return;
      clearTimeout(timer); timer = setTimeout(publishNow, 3000);
    },
    async enable() {
      if (busy) return;
      msg = '';
      if (why()) { msg = 'This device can’t get notifications from here.'; return draw() }
      if (!window.CloudSync || !CloudSync.signedIn()) { msg = 'Sign in under Sync across devices first, so the server knows your schedule.'; return draw() }
      busy = true; draw();
      try {
        const p = await Notification.requestPermission();
        if (p != 'granted') throw { code: 'denied' };
        await refresh(o.app, await navigator.serviceWorker.ready);
        ls.set(onKey(), '1'); lastSent = '';
        await publishNow();
        msg = 'Notifications are on for this device.';
      } catch (e) {
        msg = e && e.code == 'denied' ? 'Notifications were not allowed. You can allow them in your phone’s or browser’s site settings.'
          : 'Couldn’t turn notifications on. Check your connection and try again.';
        console.warn('push enable failed', e);
      }
      busy = false; draw();
    },
    async disable() {
      ls.del(onKey()); ls.del('push:tok:' + o.app); lastSent = '';
      try { if (window.CloudSync && CloudSync.signedIn()) await CloudSync.mine.del('devices/' + devId(o.app)) } catch (e) {}
      msg = 'Notifications are off for this device.'; draw();
    },
    enabled,
    // For Big Juicy Suite: keeps each app's push address working, for every app whose notifications are on on this
    // device. Runs once sync is signed in, then whenever the Suite comes back to the front (at most once an hour) and
    // when called again with force. Ask the browser for permission first with allow() if it was taken away.
    // apps: [{id, name}]. done(list) gets one entry per app that is on: {id, name, state, missed}
    //   state 'ok' working; 'off' the browser needs a tap to allow notifications again; 'blocked' notifications are
    //   blocked in the phone's or browser's settings; 'signin' sync is signed out; 'fail' the address could not be saved.
    //   missed: the date the server last had nowhere to send to, when it was set (cleared here once fixed).
    keepAlive(apps, done, force) {
      ka = { apps, done };
      if (force) kaLast = 0;
      if (!kaHooked) {
        kaHooked = true;
        document.addEventListener('visibilitychange', () => { if (document.visibilityState == 'visible') runKeepAlive() });
      }
      runKeepAlive();
    },
    // Asks the browser to allow notifications again (needs a tap), then checks every app again
    async allow() {
      try { await Notification.requestPermission() } catch (e) {}
      if (ka) API.keepAlive(ka.apps, ka.done, true);
    },
    // The Settings card body. `extra` is the app's own options (shown only while notifications are on).
    view(extra) {
      const w = why(), on = enabled();
      let body;
      if (w == 'frame') body = 'Open Big ' + esc(o.name) + ' on its own (not inside Big Juicy Suite) to turn notifications on.';
      else if (w == 'install') body = 'On iPhone and iPad, notifications only work from the Home Screen app. Tap Share, then <b>Add to Home Screen</b>, open it from there, and come back here.';
      else if (w == 'unsupported') body = 'This browser can’t show notifications from a website.';
      else if (w == 'blocked') body = 'Notifications are blocked for this site. Allow them in your browser’s or phone’s site settings, then come back.';
      else body = on ? 'On for this device.' : 'Off on this device.';
      const btn = w && w != 'blocked' ? '' : on
        ? '<button class="g bd" data-push="off">Turn off on this device</button>'
        : `<button data-push="on"${busy ? ' disabled' : ''}>${busy ? 'Working…' : 'Turn on notifications'}</button>`;
      return `<div class="card"><h2>Notifications</h2><p class="mu" style="margin:0 0 10px">${body}</p>${btn}${on && extra ? extra : ''}${msg ? `<p class="mu" style="margin:10px 0 0">${esc(msg)}</p>` : ''}</div>`;
    }
  };
  window.Push = API;
})();
