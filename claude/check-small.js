// Catch Up in Big Juicy Suite 0.26.0+: S24 one backup for every Big app (download, read, restore with spare copies and sync
// stamps), the Nudgy card following S13 (more repeats), the Healthy card following S6 (as-needed meds) and S7 (planned days, times a week), S2 snapshot.
// Run: node suite/claude/check-small.js <suite folder> <empty output folder for screenshots>
"use strict";
const cp = require("child_process"), fs = require("fs"), path = require("path"), http = require("http");
const APP = process.argv[2], OUT = process.argv[3];
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", PORT = 9365, WEB = 8811;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

// Serve the app folder over http so localStorage behaves as on the real site
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = path.join(APP, u === "/" ? "index.html" : u); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); });

(async () => {
  await new Promise(r => srv.listen(WEB, r));
  fs.mkdirSync(OUT, { recursive: true });
  const prof = fs.mkdtempSync(path.join(OUT, "prof-"));
  const ed = cp.spawn(EDGE, ["--headless=new", "--disable-features=msWindowTabManagerPublic", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "about:blank"]);
  // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
  process.on("exit", () => { ed.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
  let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.length) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(x + "\n" + JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
  const size = async w => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: 1800, deviceScaleFactor: 1, mobile: true }); await sleep(300); };
  const card = t => `[...document.querySelectorAll('#app .card')].find(c=>c.querySelector('h2,h3')?.textContent.startsWith(${JSON.stringify(t)}))`;
  // Screenshot of one card, found by its heading
  const shot = async (t, name) => { const b = await ev(`(()=>{const c=${card(t)};if(!c)return null;scrollTo(0,0);const r=c.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}})()`);
    if (!b) { ok(false, "card for screenshot: " + t); return; }
    const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: Math.max(0, b.x - 8), y: b.y - 8, width: b.w + 16, height: b.h + 16, scale: 2 } }); fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(r.result.data, "base64")); };
  const open = async () => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/index.html` }); await sleep(1200);
    for (let i = 0; i < 20 && !(await ev(`typeof S=='object'&&!!S&&!!document.querySelector('#app .card')`).catch(() => false)); i++) await sleep(250); };
  await send("Page.enable"); await send("Runtime.enable"); await size(412);
  await open();
  await ev(`S.set.theme='light';S.set.welcome=0;save();R()`);

  // S7 / S6 copies of Big Healthy's rules
  const hw = await ev(`(()=>{const t=tdy(),dow=new Date(t+'T00:00').getDay(),a=n=>addDays(t,-n);
   const every=habitWeek({days:[t,a(1)],since:a(30)}),plan=habitWeek({days:[t],since:a(30),on:[dow,(dow+3)%7]}),week=habitWeek({days:[t],since:a(30),per:3});
   return [every.n,every.of,plan.n,plan.of,plan.plan,week.n,week.of,week.week]})()`);
  ok(hw.join() === "2,7,1,2,true,1,3,1", "habitWeek: every day 2 of 7; two weekdays 1 of 2 planned; 3 a week 1 of 3: " + hw);
  const hcard = await ev(`(()=>{const D={meds:[{id:'m1',n:'Vit D',times:['00:00']},{id:'m2',n:'Ibuprofen',times:['00:01'],prn:1}],taken:{},habits:[{n:'Run',days:[tdy()],since:addDays(tdy(),-30),per:3}],set:{water:8},water:{}};return JSON.stringify(SNAP.habits(D))})()`).catch(e => "ERR " + e.message.slice(0, 200));
  ok(!/Ibuprofen/.test(hcard) && /Vit D/.test(hcard) && /1 of 3 this week/.test(hcard), "Healthy card: no as-needed med; Run says 1 of 3 this week: " + hcard.slice(0, 300));

  // S24: one file for every app
  await ev(`(()=>{localStorage.setItem('budget-v1',JSON.stringify({v:8,checks:[1]}));localStorage.setItem('habits-v1',JSON.stringify({v:9,meds:[]}));localStorage.setItem('cleaning-v1',JSON.stringify({v:3,areas:[]}));localStorage.removeItem('saucy-v1')})()`);
  const f = await ev(`(()=>{flush();const f=allFile();return {n:f.count,name:f.name,j:JSON.parse(f.text)}})()`);
  ok(f.j.app === "big-apps-all" && f.j.apps["budget-v1"] && f.j.apps["cleaning-v1"] && f.j.apps["juicy-v1"] && !("saucy-v1" in f.j.apps), "the file holds every app with data here (Shiny and the Suite too), none without: " + Object.keys(f.j.apps));
  ok(/^big-apps-all-backup-\d{4}-\d\d-\d\d_\d\d-\d\d\.json$/.test(f.name), "file name: " + f.name);
  const text = JSON.stringify(f.j);
  ok((await ev(`allRead('{"app":"budget-v1","data":{}}')`)) === null, "a one-app backup is not taken as an all-apps file");
  ok((await ev(`allRead(${JSON.stringify(JSON.stringify({ app: "big-apps-all", apps: { "budget-v1": "not json", "habits-v1": "[1]", "boxy-v1": "{\"v\":1}" } }))}).map(x=>x[1]).join()`)) === "boxy-v1", "broken or wrong-shaped app data in a file is skipped");
  // Change two apps, then restore the file
  await ev(`localStorage.setItem('budget-v1',JSON.stringify({v:8,checks:[1,2,3]}));localStorage.setItem('cleaning-v1',JSON.stringify({v:3,areas:['new']}))`);
  await ev(`(()=>{const L=allRead(${JSON.stringify(text)});setTimeout(()=>allRestore(L),50);return L.length})()`);
  await sleep(1500);
  for (let i = 0; i < 20 && !(await ev(`typeof S=='object'&&!!S`).catch(() => false)); i++) await sleep(250);
  const after = await ev(`({b:localStorage.getItem('budget-v1'),c:localStorage.getItem('cleaning-v1'),bb:localStorage.getItem('budget-v1-before-restore'),cl:JSON.parse(localStorage.getItem('budget-v1:cloud')||'{}'),toast:document.querySelector('#toast span')?.textContent||''})`);
  ok(after.b === JSON.stringify({ v: 8, checks: [1] }) && after.c === JSON.stringify({ v: 3, areas: [] }), "restore puts back every app's data from the file");
  ok(after.bb === JSON.stringify({ v: 8, checks: [1, 2, 3] }), "what was there is kept as budget-v1-before-restore");
  ok(after.cl.dirty === true && after.cl.at > Date.now() - 60000, "each restored app's sync record is stamped, so it uploads the restored copy");
  ok(/Restored 4 apps/.test(after.toast), "after the reload: Restored 4 apps: " + after.toast);
  await ev(`T='more';R()`);
  await size(320); await shot("Every app in one file", "all-apps-320"); await size(412);
  ok(await ev(`/Saucy, Skinny, Nudgy, Minty, Healthy, Tidy Home, Shiny, Punchy, Goldie, Little Jar, Juicy Suite/.test(document.getElementById('app').textContent)`), "the card names every app");

  // Big Nudgy's new repeats (S13): the Done button on its card
  const nn = await ev(`(()=>{const t=tdy(),d=x=>Math.round((new Date(x+'T00:00')-new Date(t+'T00:00'))/864e5),w=new Date(t+'T00:00').getDay();return [d(nudgyNext({rep:'day'})),d(nudgyNext({rep:'days',n:5})),d(nudgyNext({rep:'wdays',wd:[(w+2)%7]})),d(nudgyNext({rep:'week'}))]})()`);
  ok(nn.join() === "1,5,2,7", "Nudgy repeats: daily 1, every 5 days 5, a weekday two days on 2, weekly 7: " + nn);
  ok((await ev(`QUICK.reminders({items:[{id:'a',t:'Plants',rep:'days',n:3,due:''},{id:'b',t:'Odd',rep:'yearly',due:''}]}).map(x=>x[2]).join()`)) === "Done: Plants", "the card offers Done for a new repeat, not for one it doesn't know");

  // S2 snapshot of Home
  await ev(`T='home';R()`); await sleep(900);
  ok(await ev(`(()=>{const q=JSON.parse(localStorage.getItem('juicy-v1-snap')||'null');return !!q&&q.v==document.querySelector('.ver').textContent&&!!q.h.app})()`), "Home snapshot saved with this version");

  await size(320);
  for (const t of ["home", "more"]) { await ev(`T='${t}';R()`); await sleep(100);
    const w = await ev(`document.documentElement.scrollWidth`); ok(w <= 320, `${t}: no sideways scroll at 320 px (${w})`); }

  ws.close(); ed.kill(); srv.close();
  console.log(fails ? `Verdict: FAIL (${fails})` : "Verdict: ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("Verdict: FAIL " + e.message); process.exit(1); });
