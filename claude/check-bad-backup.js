// Check: restoring a backup that turns out to be broken must leave the app's own data as it was. Each app gets a
// backup file that passes its first look (the right main list is there) but is broken further in; the import must fail
// with its message, and the save and the data on screen must be unchanged. Old code replaced the data before checking it.
// Usage: node suite/claude/check-bad-backup.js [app ...]
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '../..');
const APPS = process.argv.slice(2).length ? process.argv.slice(2) : ['budget', 'cooking', 'reminders', 'cleaning', 'habits', 'timecard-balancer'];
const PORT = 8767, DBG = 9335;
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

// How each app's broken backup is made from its own data (c is a copy of S): a part every screen needs is wrong,
// or an old version number makes the migrations run over an entry that is not an object.
// Big Skinny is left out: its parseBk rebuilds every backup into a clean shape before restoring, so none gets through.
const BREAK = {
  budget: 'c.logs=5', cooking: 'c.pantry=5', cleaning: 'c.log=5',
  habits: 'c.v=0;c.meds=[null]', reminders: 'c.v=0;c.items=[5]', 'timecard-balancer': 'c.weeks=5'
};

(async () => {
  if (!EDGE) { console.log('Edge not found'); process.exit(1); }
  await new Promise(r => server.listen(PORT, r));
  let bad = 0, n = 0;
  for (const app of APPS) {
    if (!BREAK[app]) continue; n++;
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bjbak-'));
    const edge = cp.spawn(EDGE, ['--headless=new', '--disable-features=msWindowTabManagerPublic', `--remote-debugging-port=${DBG}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
    // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
    process.on("exit", () => { edge.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
    let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (e) { } }
    const cdp = await connect(ver.webSocketDebuggerUrl);
    let why = '';
    try {
      const A = await open(cdp, app);
      // Mark the data, save it, then import the broken file the way the file picker would hand it over
      const r = await A(`(async()=>{S.__keep=1;typeof flush=='function'?(save(),flush()):save();const before=localStorage.getItem(LS);
        window.confirm=()=>true;window.alert=()=>{};window.ask=(a,b,c,f)=>f();
        const c=JSON.parse(JSON.stringify(S));delete c.__keep;${BREAK[app]};
        const el={files:[new File([JSON.stringify({app:LS,data:c})],'bad.json',{type:'application/json'})],value:'x'};
        try{(typeof importFile=='function'?importFile:x=>ACT.importFile({},x))(el)}catch(e){}
        await new Promise(r=>setTimeout(r,1200));
        return {same:localStorage.getItem(LS)===before,kept:S&&S.__keep===1,valid:typeof VALID!='function'||!!VALID(S)}})()`);
      if (typeof r === 'string') why = r;
      else if (!r.same) why = 'the save was replaced by the broken backup';
      else if (!r.kept) why = 'the data on screen was replaced by the broken backup';
      else if (!r.valid) why = 'the data on screen is no longer valid';
    } catch (e) { why = 'check failed to run: ' + e.message; }
    cdp.close(); edge.kill(); await sleep(500);
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { }
    if (why) bad++;
    console.log(`${why ? 'FAIL' : 'PASS'}  ${app}${why ? ': ' + why : ': own data kept'}`);
  }
  server.close();
  console.log(bad ? `VERDICT: FAIL (${bad} of ${n})` : `VERDICT: PASS (${n} of ${n})`);
  process.exit(bad ? 1 : 0);
})();
