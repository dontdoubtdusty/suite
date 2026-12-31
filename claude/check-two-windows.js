// Check: an app open in two windows (the installed app and a tab, or the app inside Big Juicy Suite) must not lose
// one window's change when the other saves. Opens each Big app twice in headless Edge (same profile, so the same
// localStorage), makes a change in window B, then a change in window A, and reads the save: both changes must be in it.
// Without a 'storage' listener window A still holds its older copy and writes it over B's change.
// Usage: node suite/claude/check-two-windows.js [app ...]   (default: every Big app with its own save)
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '../..');
const APPS = process.argv.slice(2).length ? process.argv.slice(2) : ['budget', 'cooking', 'diet', 'reminders', 'cleaning', 'habits', 'timecard-balancer'];
const PORT = 8766, DBG = 9334;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

// Static file server for the GitHub folder
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Minimal DevTools protocol client over the built-in WebSocket (Node 22+)
function connect(url) {
  return new Promise((ok, bad) => {
    const ws = new WebSocket(url); let id = 0; const wait = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    ws.onopen = () => ok({ send: (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); }), close: () => ws.close() });
    ws.onerror = bad;
  });
}

// Opens the app in a new window; returns a function that runs an expression in it
async function open(cdp, app) {
  const { result: { targetId } } = await cdp.send('Target.createTarget', { url: `http://localhost:${PORT}/${app}/` });
  const { result: { sessionId } } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const run = async expr => { const r = (await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId)).result; return r.exceptionDetails ? 'ERROR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0] : r.result.value; };
  // Wait until the app has started (its data is loaded), up to 20 seconds, then a moment more for late start-up work
  for (let i = 0; i < 40 && await run(`typeof S!='undefined'&&!!S&&document.readyState=='complete'`) !== true; i++) await sleep(500);
  await sleep(1500);
  return run;
}

// Saves the window's data now: through flush() where the app waits before writing, save() where it writes at once
const SAVE = `(typeof flush=='function'?(save(),flush()):save())`;

(async () => {
  if (!EDGE) { console.log('Edge not found'); process.exit(1); }
  await new Promise(r => server.listen(PORT, r));
  let bad = 0;
  for (const app of APPS) {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bj2win-'));
    const edge = cp.spawn(EDGE, ['--headless=new', '--disable-features=msWindowTabManagerPublic', `--remote-debugging-port=${DBG}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
    // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
    process.on("exit", () => { edge.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
    let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (e) { } }
    const cdp = await connect(ver.webSocketDebuggerUrl);
    let why = '';
    try {
      const A = await open(cdp, app);
      await A(`(S.__twoWinStart=1,${SAVE},1)`);          // make sure a save exists before window B opens
      const B = await open(cdp, app);
      const b = await B(`(S.__twoWinB=1,${SAVE},1)`);    // the change made in the other window
      if (b !== 1) why = 'window B could not save: ' + b;
      await sleep(800);                                  // let the storage event reach window A
      const a = await A(`(S.__twoWinA=1,${SAVE},1)`);    // a later change in this window
      if (a !== 1) why = why || 'window A could not save: ' + a;
      const saved = await A(`(()=>{const j=JSON.parse(localStorage.getItem(LS));return {a:j.__twoWinA===1,b:j.__twoWinB===1}})()`);
      if (!why && !saved.b) why = "window B's change was overwritten by window A's older copy";
      if (!why && !saved.a) why = "window A's own change is missing";
    } catch (e) { why = 'check failed to run: ' + e.message; }
    cdp.close(); edge.kill(); await sleep(500);
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { }
    if (why) bad++;
    console.log(`${why ? 'FAIL' : 'PASS'}  ${app}${why ? ': ' + why : ': both windows\' changes kept'}`);
  }
  server.close();
  console.log(bad ? `VERDICT: FAIL (${bad} of ${APPS.length})` : `VERDICT: PASS (${APPS.length} of ${APPS.length})`);
  process.exit(bad ? 1 : 0);
})();
