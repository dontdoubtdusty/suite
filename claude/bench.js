// Bench for the Big apps (checkup speed and start-up parts). Serves the GitHub folder locally, opens each app in
// headless Edge over the DevTools protocol and reports start-up errors, load times, memory and render times.
// Run from anywhere:  node "suite/claude/bench.js" [app ...]     (default: all eight)
// Each app is opened RUNS times in a fresh profile: run 1 is cold (no service worker yet), the rest warm.
// Render time = one call of the app's own R() on its default screen with the app's seed data, repeated RENDERS times.
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '../..');
const APPS = process.argv.slice(2).length ? process.argv.slice(2) : ['budget', 'cooking', 'diet', 'reminders', 'cleaning', 'habits', 'timecard-balancer', 'suite'];
const RUNS = 5, RENDERS = 60, PORT = 8765, DBG = 9333;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.jpg': 'image/jpeg' };

// Static file server for the GitHub folder (service workers need http, not file://)
// A file missing here is looked for in the sibling GitHub and Home Projects folders, as on the live site
// (Big Juicy Suite shows Big Tidy Home, which lives in Home Projects)
const ROOTS = [ROOT, ...['GitHub', 'Home Projects'].map(d => path.join(ROOT, '..', d)).filter(d => d !== ROOT && fs.existsSync(d))];
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = ROOTS.map(r => path.join(r, p)).find(x => ROOTS.some(r => x.startsWith(r)) && fs.existsSync(x) && !fs.statSync(x).isDirectory());
  if (!f) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]; };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

// Minimal DevTools protocol client over the built-in WebSocket (Node 22+)
function connect(url) {
  return new Promise((ok, bad) => {
    const ws = new WebSocket(url); let id = 0; const wait = new Map(), handlers = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } else handlers.forEach(h => h(d)); };
    ws.onopen = () => ok({
      send: (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); }),
      on: h => handlers.push(h), close: () => ws.close()
    });
    ws.onerror = bad;
  });
}

async function runOnce(cdp, app) {
  const { result: { targetId } } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId), problems = [];
  cdp.on(d => {
    if (d.sessionId !== sessionId) return;
    if (d.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split('\n')[0]);
    if (d.method === 'Runtime.consoleAPICalled' && /error|warning/.test(d.params.type)) problems.push(d.params.type + ': ' + d.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 160));
    if (d.method === 'Log.entryAdded' && /error|warning/.test(d.params.entry.level)) problems.push('log ' + d.params.entry.level + ': ' + d.params.entry.text.slice(0, 160) + (d.params.entry.url ? ' (' + d.params.entry.url.replace(/^.*\//, '') + ')' : ''));
  });
  await s('Runtime.enable'); await s('Log.enable'); await s('Performance.enable'); await s('Page.enable');
  await s('Page.navigate', { url: `http://localhost:${PORT}/${app}/` });
  await sleep(4000);   // let sync, the service worker and late timers settle
  const ev = async expr => (await s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;
  const t = await ev(`(()=>{const n=performance.getEntriesByType('navigation')[0],f=performance.getEntriesByName('first-contentful-paint')[0];return {dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd,fcp:f?f.startTime:null}})()`);
  const renders = await ev(`(()=>{if(typeof R!=='function')return null;const o=[];for(let i=0;i<${RENDERS};i++){const a=performance.now();R();o.push(performance.now()-a)}return o})()`);
  const m = Object.fromEntries((await s('Performance.getMetrics')).result.metrics.map(x => [x.name, x.value]));
  await cdp.send('Target.closeTarget', { targetId });
  return { ...t, renders, heap: m.JSHeapUsedSize / 1048576, script: m.ScriptDuration * 1000, nodes: m.Nodes, problems };
}

(async () => {
  if (!EDGE) { console.log('Edge not found'); process.exit(1); }
  await new Promise(r => server.listen(PORT, r));
  for (const app of APPS) {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bjbench-'));
    const edge = cp.spawn(EDGE, ['--headless=new', '--disable-features=msWindowTabManagerPublic', `--remote-debugging-port=${DBG}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
    // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
    process.on("exit", () => { edge.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
    let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (e) { } }
    const cdp = await connect(ver.webSocketDebuggerUrl), runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await runOnce(cdp, app));
    cdp.close(); edge.kill(); await sleep(500);
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { }
    const warm = runs.slice(1), all = runs.flatMap(r => r.renders || []);
    const f = n => n == null ? '-' : n.toFixed(0);
    console.log(`\n${app}`);
    console.log(`  cold: FCP ${f(runs[0].fcp)} ms, load ${f(runs[0].load)} ms | warm: FCP avg ${f(avg(warm.map(r => r.fcp)))} worst ${f(Math.max(...warm.map(r => r.fcp)))} ms, load avg ${f(avg(warm.map(r => r.load)))} worst ${f(Math.max(...warm.map(r => r.load)))} ms`);
    console.log(`  render R(): ${all.length ? `avg ${avg(all).toFixed(2)} ms, p99 ${pct(all, 99).toFixed(2)} ms, worst ${Math.max(...all).toFixed(2)} ms (${all.length} calls)` : 'no R()'}`);
    console.log(`  heap ${avg(runs.map(r => r.heap)).toFixed(1)} MB, DOM nodes ${f(avg(runs.map(r => r.nodes)))}, script time to settle ${f(avg(runs.map(r => r.script)))} ms`);
    const probs = [...new Set(runs.flatMap(r => r.problems))];
    console.log(`  start-up errors/warnings: ${probs.length ? '\n    ' + probs.join('\n    ') : 'none'}`);
  }
  server.close();
})();
