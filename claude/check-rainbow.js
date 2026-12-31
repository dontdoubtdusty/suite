// Rainbow check for the Big Juicy Suite 0.24.0+: drives the suite in headless Edge. A v2 save migrates and keeps its own
// app order; a new install lists the apps in rainbow order; Rainbow order sorts Home and Undo puts the old order back.
// (The Cards / Today ring layout switch it used to test is gone in 0.24.0: check-checked.js covers the ring now.)
// Run: node suite/claude/check-rainbow.js <suite folder> <empty output folder>
"use strict";
const cp = require("child_process"), fs = require("fs"), path = require("path"), http = require("http");
const APP = process.argv[2], OUT = process.argv[3];
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", PORT = 9361, WEB = 8807;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const RAINBOW = "cooking,diet,reminders,budget,habits,backroom-cleanup";

// Serve the suite folder over http so localStorage behaves as on the real site
const srv = http.createServer((q, r) => { if (q.url.startsWith("/blank")) { r.writeHead(200, { "Content-Type": "text/html" }); r.end("<p>blank</p>"); return; } const u = decodeURIComponent(q.url.split("?")[0]); const f = path.join(APP, u === "/" ? "index.html" : u); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "text/plain" }); r.end(b); }); }).listen(WEB);

(async () => {
  const prof = fs.mkdtempSync(path.join(path.resolve(OUT), "prof-"));
  const ed = cp.spawn(EDGE, ["--headless=new", "--disable-features=msWindowTabManagerPublic", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "about:blank"]);
  // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
  process.on("exit", () => { ed.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
  let tabs; for (let i = 0; i < 120; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.length) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(x + "\n" + JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 1800, deviceScaleFactor: 1, mobile: true });
  const go = async () => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/index.html` }); await sleep(1200);
    for (let i = 0; i < 20 && !(await ev(`typeof S=='object'&&!!S&&!!document.querySelector('#app .card')`).catch(() => false)); i++) await sleep(250); };
  const put = async save => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/blank` }); await sleep(500); await ev(`localStorage.clear();${save ? `localStorage.setItem('juicy-v1',${JSON.stringify(JSON.stringify(save))})` : ""}`); await go(); };
  const tap = async sel => { await ev(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(250); };
  const order = () => ev(`S.apps.map(x=>x.id).join(',')`);

  // 1. A new install lists the apps in rainbow order, one card each
  await put(null);
  ok((await order()) === RAINBOW, "new install: rainbow order (" + await order() + ")");
  ok((await ev(`document.querySelectorAll('.acard').length`)) === 6, "new install: six cards");

  // 2. A v2 save (0.22.0) migrates to the latest: its own order and hidden app kept
  const mine = ["habits", "budget", "cooking", "diet", "reminders", "backroom-cleanup"];
  const v2 = { v: 2, set: { theme: "light", since: Date.now() }, apps: mine.map((id, i) => ({ id, on: i !== 4 })), done: { d: "", ids: {} } };
  await put(v2);
  const m = await ev(`({v:S.v,home:S.set.home,ord:S.apps.map(x=>x.id).join(','),off:S.apps.filter(x=>!x.on).map(x=>x.id).join(',')})`);
  ok(m.v === 4 && m.home === undefined && m.ord === mine.join(",") && m.off === "reminders", "v2 save migrates: own order and hidden app kept (" + JSON.stringify(m) + ")");

  // 3. Settings > Home has no Layout switch any more
  await tap("button[data-a=gear]");
  ok(!(await ev(`!!document.querySelector('[data-a=homeLayout]')`)), "Settings > Home has no Layout switch");
  await tap("nav button[data-id=home]");

  // 4. Rainbow order sorts Home, keeps which apps are hidden, and Undo puts the old order back
  await tap("button[data-a=gear]");
  await tap("button[data-a=rainbow]");
  ok((await order()) === RAINBOW && (await ev(`S.apps.find(x=>x.id=='reminders').on`)) === false, "Rainbow order sorts and keeps reminders hidden");
  ok((await ev(`document.querySelector('#toast span')?.textContent||''`)) === "Home is in rainbow order", "toast says Home is in rainbow order");
  await tap("#toast button");
  ok((await order()) === mine.join(","), "Undo puts the old order back");
  await sleep(700); await go();
  ok((await order()) === mine.join(","), "the restored order survives a reload");

  console.log(fails ? `RESULT: ${fails} FAILED` : "RESULT: ALL PASS");
  ws.close(); ed.kill(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
