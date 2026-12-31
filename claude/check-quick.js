// Do it from the card in Big Juicy Suite 0.25.0+ (Catch Up M7), with Big Healthy 0.21.0+ and Big Nudgy 0.17.0+:
// drives the real apps in headless Edge, all served from one site like GitHub Pages. The Healthy card offers the doses
// due now and a glass of water, the Nudgy card a Done per reminder showing (not for a repeat the suite doesn't know);
// each tap changes the app's data the way the app does (pills count down, weekly comes back in 7 days, a one-off goes)
// and stamps the app's sync record like sync.js does; Undo puts it back; no buttons over a newer synced copy; an app
// left open in another tab picks the change up and its next save keeps it; the card still opens its app; fits 320px.
// Run: node suite/claude/check-quick.js <GitHub folder holding suite, habits and reminders> <empty output folder>
"use strict";
const cp = require("child_process"), fs = require("fs"), path = require("path"), http = require("http"), vm = require("vm");
const ROOT = process.argv[2], OUT = process.argv[3];
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", PORT = 9364, WEB = 8810;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
let fails = 0; const ok = (c, m, x) => { console.log((c ? "PASS " : "FAIL ") + m + (c || x === undefined ? "" : "  got " + JSON.stringify(x))); if (!c) fails++; };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html"; const f = path.join(ROOT, u); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "text/plain" }); r.end(b); }); }).listen(WEB);

// The suite's copy of sync.js's fingerprint must match the real one, or the apps would see a stamp that doesn't fit
{
  const a = /const hash = s => \{[^\n]*\};/.exec(fs.readFileSync(path.join(ROOT, "suite", "sync.js"), "utf8"));
  const b = /const syncHash=s=>\{[^\n]*?\};/.exec(fs.readFileSync(path.join(ROOT, "suite", "index.html"), "utf8"));
  const c1 = {}, c2 = {}; vm.runInNewContext(a[0] + ";this.f=hash", c1); vm.runInNewContext(b[0] + ";this.f=syncHash", c2);
  const sample = JSON.stringify({ x: "Pills left \u00bd", n: [1, 2, 3] });
  ok(c1.f(sample) === c2.f(sample), "the suite's sync fingerprint is the same as sync.js's");
}

(async () => {
  const prof = fs.mkdtempSync(path.join(path.resolve(OUT), "prof-"));
  const ed = cp.spawn(EDGE, ["--headless=new", "--disable-features=msWindowTabManagerPublic", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "about:blank"]);
  // Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
  process.on("exit", () => { ed.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });
  let tabs; for (let i = 0; i < 120; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.length) break; } catch (e) {} await sleep(250); }
  // One DevTools connection per tab
  async function conn(wsUrl) {
    const ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(x + "\n" + JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
    await send("Page.enable"); await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 1500, deviceScaleFactor: 1, mobile: true });
    const go = async p => { await send("Page.navigate", { url: `http://127.0.0.1:${WEB}/${p}` }); await sleep(1200);
      for (let i = 0; i < 30 && !(await ev(`typeof S=='object'&&!!S&&!!document.querySelector('#app')`).catch(() => false)); i++) await sleep(250); };
    return { ws, send, ev, go };
  }
  const A = await conn(tabs.find(t => t.type === "page").webSocketDebuggerUrl);
  const ev = A.ev;

  // Set up: Healthy with a dose due (00:00, 10 pills) and one not yet (23:59), water on, signed-in sync record;
  // Nudgy with a one-off, a weekly, a repeat the suite doesn't know, and a weekly that is waiting
  await A.go("habits/index.html");
  await ev(`S.meds=[{id:'m1',n:'Vit D',dose:'1',times:['00:00'],left:10,per:1},{id:'m2',n:'Iron',dose:'',times:['23:59']}];S.taken={};S.water={};S.set.show={water:1,coffee:0,candy:0};flush()`);
  await A.go("reminders/index.html");
  // 'yearly' stands for a repeat the suite doesn't know ('day' became a real one in Big Nudgy 0.19.0)
  await ev(`S.items=[{id:'a',t:'Call Mom',rep:'',due:''},{id:'b',t:'Trash',rep:'week',due:''},{id:'c',t:'Odd',rep:'yearly',due:''},{id:'d',t:'Later',rep:'week',due:addDays(tdy(),3)}];save()`);
  const oddRep = await ev(`S.items.find(x=>x.id=='c').rep`);
  await ev(`localStorage.setItem('habits-v1:cloud',JSON.stringify({uid:'U1',at:Date.now()+5000,hash:'old',dirty:false,base:1}))`);
  await A.go("suite/index.html"); await ev(`S.set.theme='light';S.set.welcome=0;R()`); await sleep(300);

  const card = id => `document.querySelector('.acard[data-id="${id}"]')`;
  const btns = id => ev(`[...${card(id)}.querySelectorAll('.qb')].map(b=>b.textContent.replace(/\\s+/g,' ').trim())`);
  let hb = await btns("habits"), rb = await btns("reminders");
  console.log("  healthy:", JSON.stringify(hb), " nudgy:", JSON.stringify(rb));
  ok(hb.length === 2 && /^Took Vit D/.test(hb[0]) && /\+ Glass of water/.test(hb[1]), "Healthy card: the due dose and water, not the 23:59 dose");
  ok(rb.join("|") === (oddRep === "yearly" ? "Done: Call Mom|Done: Trash" : "Done: Call Mom|Done: Trash|Done: Odd"), "Nudgy card: Done for the ones showing, none for a repeat the suite doesn't know (stored rep: " + oddRep + ")", rb);
  const sem = await ev(`(()=>{const c=${card("habits")};return {role:c.getAttribute('role'),open:c.querySelector('h3 button.aopen')?.getAttribute('aria-label')||'',qb:[...c.querySelectorAll('.qb')].every(b=>b.tagName=='BUTTON')}})()`);
  ok(!sem.role && /^Open Big Healthy/.test(sem.open) && sem.qb, "the card is not a button itself: its name is the Open button and the others are real buttons", sem);

  // Healthy open in a second tab, like an app left running in the background
  const nt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?http://127.0.0.1:${WEB}/habits/index.html`, { method: "PUT" })).json();
  const B = await conn(nt.webSocketDebuggerUrl); await sleep(1500);
  for (let i = 0; i < 30 && !(await B.ev(`typeof S=='object'&&!!S`).catch(() => false)); i++) await sleep(250);

  // Took
  const m0 = JSON.parse(await ev(`localStorage.getItem('habits-v1:cloud')`));
  await ev(`[...${card("habits")}.querySelectorAll('.qb')][0].click()`); await sleep(400);
  const H = JSON.parse(await ev(`localStorage.getItem('habits-v1')`)), day = await ev(`tdy()`);
  ok(!!(H.taken[day] || {})["m1@00:00"] && H.meds[0].left === 9 && H.meds[1].left == null, "Took: the dose is logged and the pills count down (10 to 9)");
  const m1 = JSON.parse(await ev(`localStorage.getItem('habits-v1:cloud')`));
  ok(m1.uid === "U1" && m1.dirty === true && m1.at > m0.at && m1.hash === (await ev(`syncHash(localStorage.getItem('habits-v1'))`)), "the sync record is stamped like a save in the app (newer, dirty, its fingerprint)", m1);
  ok(/^Logged Vit D/.test(await ev(`document.getElementById('toast').textContent`)) && (await ev(`chkIds().habits>0`)), "a toast with Undo, and Healthy counts as checked today");
  hb = await btns("habits");
  ok(hb.length === 1 && /Glass/.test(hb[0]), "the dose button is gone once taken");
  ok(!!(await B.ev(`!!(S.taken[tdy()]||{})['m1@00:00']`)), "Healthy open in another tab picked the change up");
  await B.ev(`S.water[tdy()]=3;flush()`); await sleep(200);
  const H2 = JSON.parse(await ev(`localStorage.getItem('habits-v1')`));
  ok(!!(H2.taken[day] || {})["m1@00:00"] && H2.water[day] === 3, "and its next save keeps the dose taken in the suite");

  // Undo on Took, after the other tab saved water meanwhile: only the dose is undone
  await ev(`document.querySelector('#toast button')?.click()`); await sleep(300);
  const H3 = JSON.parse(await ev(`localStorage.getItem('habits-v1')`));
  ok(!(H3.taken[day] || {})["m1@00:00"] && H3.meds[0].left === 10 && H3.water[day] === 3, "Undo un-logs the dose and puts the pill back, and keeps the water the other tab saved meanwhile", { t: H3.taken, left: H3.meds[0].left, w: H3.water });
  ok((await btns("habits")).length === 2, "the dose button is back after Undo");
  // Water, and its Undo
  await ev(`[...${card("habits")}.querySelectorAll('.qb')].find(b=>/Glass/.test(b.textContent)).click()`); await sleep(300);
  ok(JSON.parse(await ev(`localStorage.getItem('habits-v1')`)).water[day] === 4, "+ Glass of water adds one (3 to 4)");
  await ev(`document.querySelector('#toast button')?.click()`); await sleep(300);
  ok(JSON.parse(await ev(`localStorage.getItem('habits-v1')`)).water[day] === 3, "Undo takes the glass back");

  // Nudgy, also open in the other tab
  await B.go("reminders/index.html");
  await ev(`R()`); await sleep(200);
  await ev(`[...${card("reminders")}.querySelectorAll('.qb')].find(b=>/Trash/.test(b.textContent)).click()`); await sleep(300);
  await ev(`[...${card("reminders")}.querySelectorAll('.qb')].find(b=>/Call Mom/.test(b.textContent)).click()`); await sleep(300);
  const N = JSON.parse(await ev(`localStorage.getItem('tidy-v1')`)), wk = await ev(`addDays(tdy(),7)`);
  ok(!N.items.some(x => x.id === "a") && N.items.find(x => x.id === "b").due === wk, "Done: the one-off goes, the weekly comes back in 7 days");
  ok((await B.ev(`S.items.map(x=>x.id).join()`)) === N.items.map(x => x.id).join(), "Nudgy open in another tab picked the change up");
  await B.ev(`S.items.find(x=>x.id=='d').t='Later on';save()`); await sleep(200);
  const N2 = JSON.parse(await ev(`localStorage.getItem('tidy-v1')`));
  ok(!N2.items.some(x => x.id === "a") && N2.items.find(x => x.id === "b").due === wk && N2.items.find(x => x.id === "d").t === "Later on", "and its next save keeps both Dones");
  await ev(`document.querySelector('#toast button')?.click()`); await sleep(300);
  const N3 = JSON.parse(await ev(`localStorage.getItem('tidy-v1')`));
  ok(N3.items[0].id === "a" && N3.items.find(x => x.id === "d").t === "Later on", "Undo puts Call Mom back in its place and keeps the other tab's edit", N3.items.map(x => x.id + ":" + x.t));

  // A newer synced copy: no buttons (the suite never writes over what it can't see)
  await ev(`CLOUD.habits={at:Date.now()+9e9,d:JSON.parse(localStorage.getItem('habits-v1'))};R()`); await sleep(200);
  ok((await ev(`dataOf(appOf('habits')).cloud`)) === true && (await btns("habits")).length === 0, "showing the synced copy: no buttons");
  await ev(`delete CLOUD.habits;R()`);

  // The card still opens its app: a tap on the card body and the Open button
  await ev(`${card("habits")}.querySelector('.big').click()`); await sleep(500);
  ok((await ev(`VW`)) === "habits", "a tap on the card opens Big Healthy");
  await ev(`closeApp()`); await sleep(300);
  await ev(`${card("reminders")}.querySelector('.aopen').click()`); await sleep(500);
  ok((await ev(`VW`)) === "reminders", "the Open button opens Big Nudgy");
  await ev(`closeApp()`); await sleep(300);

  // 320px and screenshots
  const shot = async (name, sel) => { const b = await ev(`(()=>{const c=${sel};c.scrollIntoView();const r=c.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}})()`);
    const r = await A.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 8), width: b.w + 16, height: b.h + 16, scale: 2 } }); fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(r.result.data, "base64")); };
  await ev(`localStorage.setItem('habits-v1',JSON.stringify({...JSON.parse(localStorage.getItem('habits-v1')),taken:{}}));R()`); await sleep(200);
  await shot("1-healthy", card("habits")); await shot("2-nudgy", card("reminders"));
  await A.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 1500, deviceScaleFactor: 1, mobile: true }); await ev(`R()`); await sleep(300);
  const f = await ev(`(()=>{const q=[...document.querySelectorAll('.qb')].map(b=>b.getBoundingClientRect());return {sw:document.documentElement.scrollWidth,right:Math.max(...q.map(x=>x.right)),minH:Math.min(...q.map(x=>x.height)),open:Math.min(...[...document.querySelectorAll('.aopen')].map(b=>b.getBoundingClientRect().height))}})()`);
  console.log("  320:", JSON.stringify(f));
  ok(f.sw <= 320 && f.right <= 320 && f.minH >= 48 && f.open >= 48, "fits 320px; buttons and Open 48 px tall");
  await shot("3-healthy-320", card("habits"));
  await A.send("Emulation.setDeviceMetricsOverride", { width: 412, height: 1500, deviceScaleFactor: 1, mobile: true }); await ev(`S.set.theme='dark';R()`); await sleep(300);
  await shot("4-healthy-dark", card("habits"));

  console.log(fails ? `RESULT: ${fails} FAILED` : "RESULT: ALL PASS");
  A.ws.close(); B.ws.close(); ed.kill(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
