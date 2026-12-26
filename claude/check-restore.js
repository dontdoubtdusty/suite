// The Suite's two restores (0.26.4+): the every-app-in-one-file backup holds every Big app on this site and Little Jar,
// and puts it back; a broken backup of the Suite's own settings is refused and leaves the settings as they were.
// Run: node suite/claude/check-restore.js
"use strict";
const cp = require("child_process"), fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const APP = path.resolve(__dirname, "..");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".woff2": "font/woff2" };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, n = 0; const ok = (c, m, x) => { n++; console.log((c ? "PASS " : "FAIL ") + m + (c || x === undefined ? "" : "  got " + JSON.stringify(x))); if (!c) fails++; };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = path.join(APP, u === "/" ? "index.html" : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); });

(async () => {
  await new Promise(r => srv.listen(0, r));
  const port = 9400 + Math.floor(Math.random() * 400), prof = fs.mkdtempSync(path.join(os.tmpdir(), "suite-edge-")), url = `http://127.0.0.1:${srv.address().port}/`;
  const ed = cp.spawn(EDGE, ["--headless=new", "--disable-features=msWindowTabManagerPublic", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
  process.on("exit", () => { ed.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
  let t; for (let i = 0; i < 80 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === "page"); } catch {} if (!t) await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(x + "\n" + (r.result.exceptionDetails.exception?.description || "")); return r.result.result.value; };
  const size = w => send("Emulation.setDeviceMetricsOverride", { width: w, height: 915, deviceScaleFactor: 2, mobile: true });
  const load = async () => { await send("Page.navigate", { url }); for (let i = 0; i < 40; i++) { await sleep(250); if (await ev(`document.readyState=='complete'&&typeof S=='object'&&!!S&&!!document.querySelector('#app .card')`).catch(() => false)) break; } await sleep(200); };
  const fresh = async () => { await ev(`S=null;localStorage.clear()`).catch(() => {}); await send("Page.navigate", { url: "about:blank" }); await sleep(150); await send("Storage.clearDataForOrigin", { origin: url.slice(0, -1), storageTypes: "local_storage" }); await load(); };
  // Every Big app that syncs, and Little Jar (owner, 2026-12-26), has a saved-data key; read it from the apps themselves so a new one can't be forgotten
  const roots = [path.resolve(APP, ".."), path.resolve(APP, "../../Home Projects")], keys = [];
  for (const r of roots) for (const d of fs.existsSync(r) ? fs.readdirSync(r) : []) {
    let m, p; try { m = JSON.parse(fs.readFileSync(path.join(r, d, "manifest.webmanifest"), "utf8")); p = fs.readFileSync(path.join(r, d, "index.html"), "utf8"); } catch { continue; }
    const k = (/^Big /.test(m.name || "") && /CloudSync\.init\(/.test(p) || m.name === "Little Jar") && /const (?:LS|KEY) ?= ?'([^']+)'/.exec(p); if (k) keys.push([m.name, k[1]]);
  }
  try {
    await send("Page.enable"); await send("Runtime.enable"); await size(412); await fresh();
    ok(keys.length >= 11, "found the Big apps", keys);
    const listed = await ev("ALL_KEYS.map(x=>x[1])");
    for (const [name, k] of keys) ok(listed.includes(k), name + " is in the one-file backup");
    await ev(`localStorage.setItem('goldie-v1','{"v":2,"mark":"before"}')`);
    const file = await ev("allFile().text");
    await ev(`localStorage.setItem('goldie-v1','{"v":2,"mark":"after"}');sessionStorage.setItem('file',${JSON.stringify(file)});allRestore(allRead(${JSON.stringify(file)}));1`); await sleep(2000);
    ok(/before/.test(await ev("localStorage.getItem('goldie-v1')||''")), "Restore all apps puts Big Goldie's data back");
    ok(/after/.test(await ev("localStorage.getItem('goldie-v1-before-restore')||''")), "and keeps what was there as a spare");
    for (const [what, how] of [["settings that are text", "c.set='x'"], ["an app list that breaks the upgrade", "c.v=0;c.apps=[1];Object.defineProperty(c,'x',{value:1});c.set=[]"]]) {
      const r = await ev(`(async()=>{S.__keep=1;save();flush();const b=localStorage.getItem(LS);let told=0;window.confirm=()=>true;window.alert=()=>{told=1};const c=JSON.parse(JSON.stringify(S));delete c.__keep;${how};importFile({files:[new File([JSON.stringify({app:LS,data:c})],'b.json')],value:'x'});await new Promise(r=>setTimeout(r,600));flush();return {told,same:localStorage.getItem(LS)===b,kept:S.__keep===1}})()`);
      ok(r.told && r.same && r.kept, "a backup with " + what + " is refused and changes nothing", r);
    }
    ok(await ev(`(async()=>{const c=JSON.parse(JSON.stringify(S));c.set.theme='dark';importFile({files:[new File([JSON.stringify({app:LS,data:c})],'b.json')],value:'x'});await new Promise(r=>setTimeout(r,600));return S.set.theme})()`) === "dark", "a good backup still restores");
    ok(!errors.length, "no script errors", errors);
  } catch (e) { ok(false, "ran to the end", e.message.slice(0, 300)); }
  ws.close(); srv.close(); console.log(`Verdict: ${fails ? "FAIL" : "PASS"}, ${n - fails} of ${n} checks passed.`); process.exit(fails ? 1 : 0);
})();
