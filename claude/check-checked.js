// Checked today check for the Big Juicy Suite 0.24.0+: drives the suite in headless Edge. A v3 save (done marks, ring
// layout) migrates to v4 with neither; Home has the Today ring in the banner and no Done for today buttons; tapping a
// wedge opens that app and checks it; an app whose saved data changed today counts as checked, yesterday's doesn't;
// yesterday's opens are forgotten; with every app checked the banner says so once. Saves screenshots, light and dark.
// Run: node suite/claude/check-checked.js <suite folder> <empty output folder>
"use strict";
const cp = require("child_process"), fs = require("fs"), path = require("path"), http = require("http");
const APP = process.argv[2], OUT = process.argv[3];
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", PORT = 9362, WEB = 8808;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const IDS = ["cooking", "diet", "reminders", "budget", "habits", "backroom-cleanup"];
const KEYS = { cooking: "saucy-v1", diet: "calorie-v1", reminders: "tidy-v1", budget: "budget-v1", habits: "habits-v1", "backroom-cleanup": "boxy-v1" };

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
  await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 1500, deviceScaleFactor: 1, mobile: true });
  const go = async () => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/index.html` }); await sleep(1200);
    for (let i = 0; i < 20 && !(await ev(`typeof S=='object'&&!!S&&!!document.querySelector('#app .card')`).catch(() => false)); i++) await sleep(250); };
  // Starts from a clean browser with the suite save and any app data given ({localStorage key: value})
  const put = async (save, extra = {}) => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/blank` }); await sleep(500);
    await ev(`localStorage.clear();${save ? `localStorage.setItem('juicy-v1',${JSON.stringify(JSON.stringify(save))});` : ""}${Object.entries(extra).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(JSON.stringify(v))});`).join("")}`); await go(); };
  const home = () => ev(`({wedges:document.querySelectorAll('.pcb .rng [data-a=openApp]').length,faint:document.querySelectorAll('.pcb .rng [fill-opacity]').length,
    chips:[...document.querySelectorAll('.acard')].filter(c=>c.querySelector('.cchk')).map(c=>c.dataset.id).join(','),
    line:document.querySelector('.pcb .rct')?.textContent||'',big:document.querySelector('.pcb .rtx b')?.textContent,
    done:document.querySelectorAll('.cmp,.cdone,.drow').length,label:document.querySelector('.pcb .rng')?.getAttribute('aria-label')})`);
  const shot = async name => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, "base64")); };
  const yday = Date.now() - 864e5 * 1.5;

  // 1. A v3 save (0.23.x) with a done mark and the ring layout migrates to v4 without either
  const v3 = { v: 3, set: { theme: "light", since: Date.now(), home: "ring" }, apps: IDS.map(id => ({ id, on: true })), done: { d: new Date().toISOString().slice(0, 10), ids: { budget: Date.now() } } };
  await put(v3);
  const m = await ev(`({v:S.v,home:S.set.home,done:S.done,chk:!!S.chk})`);
  ok(m.v === 4 && m.home === undefined && m.done === undefined && m.chk, "v3 save migrates to v4: no done marks, no layout (" + JSON.stringify(m) + ")");
  let h = await home();
  ok(h.wedges === 6 && h.faint === 6 && h.chips === "" && h.done === 0, "Home: ring with six faint wedges, no chips, no Done for today (" + JSON.stringify(h) + ")");
  ok(h.line === "0 of 6 checked today" && h.label === "Today ring: 0 of 6 apps checked today", "banner and ring label count 0 of 6 checked");
  ok((await ev(`document.querySelectorAll('.acard').length`)) === 6, "all six cards still show");

  // 2. Tapping a wedge opens that app and checks it; after closing, its card has the chip and its wedge is full
  await ev(`document.querySelector('.pcb .rng [data-id=habits]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(300);
  ok((await ev(`VW`)) === "habits" && (await ev(`!!document.querySelector('#vw iframe')`)), "tapping the Healthy wedge opens Big Healthy");
  ok(!!(await ev(`S.chk.ids.habits`)), "opening it records it as checked today");
  await ev(`closeApp()`); await sleep(300);
  h = await home();
  ok(h.chips === "habits" && h.faint === 5 && h.line.endsWith("1 of 6 checked today"), "Healthy card has the chip, its wedge is full, 1 of 6 (" + JSON.stringify(h) + ")");
  await sleep(700); await go();
  ok((await home()).chips === "habits", "the check survives a reload");

  // 3. Opening from a card checks it too
  await ev(`document.querySelector('.acard[data-id=cooking]').click()`); await sleep(300); await ev(`closeApp()`); await sleep(300);
  ok((await home()).chips === "cooking,habits", "opening Saucy from its card checks it");

  // 4. Saved data that changed today counts as checked; changed yesterday doesn't; yesterday's opens are forgotten
  const base = { v: 4, set: { theme: "light", since: Date.now() }, apps: IDS.map(id => ({ id, on: true })), chk: { d: "2000-01-01", ids: { habits: 1 } } };
  await put(base, { "budget-v1": { cats: [] }, "budget-v1:cloud": { at: Date.now(), uid: "x" }, "calorie-v1": { days: {} }, "calorie-v1:cloud": { at: yday, uid: "x" } });
  h = await home();
  ok(h.chips === "budget", "Minty changed today is checked; Skinny changed yesterday and Healthy opened on an old day are not (" + h.chips + ")");

  // 5. A hidden app has no wedge
  await put({ ...base, apps: IDS.map(id => ({ id, on: id !== "reminders" })) });
  h = await home();
  ok(h.wedges === 5 && h.line.endsWith("0 of 5 checked today"), "hiding Nudgy leaves five wedges, 0 of 5");

  // 6. Every app checked: the banner says it once (nothing needs a look with empty data)
  const all = {}; IDS.forEach(i => all[i] = Date.now());
  await put({ ...base, chk: { d: "", ids: {} } }); await ev(`S.chk={d:tdy(),ids:${JSON.stringify(all)}};R()`);
  h = await home();
  ok(h.big === "All checked today" && !/checked/.test(h.line) && h.faint === 0 && (await ev(`document.querySelector('.pcb').classList.contains('alldone')`)), "all checked: 'All checked today' once, graphite banner (" + JSON.stringify(h) + ")");

  // 7. Screenshots: two apps checked, light and dark
  await put(base); await ev(`S.chk={d:tdy(),ids:{cooking:1,habits:1}};R()`); await sleep(200); await shot("checked-light.png");
  await ev(`S.set.theme='dark';R()`); await sleep(300); await shot("checked-dark.png");

  console.log(fails ? `RESULT: ${fails} FAILED` : "RESULT: ALL PASS");
  ws.close(); ed.kill(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
