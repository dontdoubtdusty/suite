// Check: a save that parses but has the wrong shape (missing parts at the current version, a number, a string, a list)
// must not leave the app blank. Opens each app in headless Edge with such a save and passes when the app starts
// without a script error. Also says whether the bad save was kept under <key>-unreadable (Big Nudgy repairs instead).
// Each app's own fresh save, reopened, must load without being set aside.
// Usage: node suite/claude/check-bad-shape.js [app ...]   (default: every Big app)
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const ROOT = path.resolve(__dirname, "../..");
const apps = process.argv.slice(2).length ? process.argv.slice(2) : ["budget", "cooking", "diet", "reminders", "cleaning", "habits", "suite"];
const SHAPES = ['{"v":1}', '{"v":2}', '{"v":1,"set":{"theme":"dark"}}', "5", '"text"', "[]"];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Serves the GitHub root so each app loads its own files
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/__blank") { r.writeHead(200, { "Content-Type": "text/html" }); return r.end("<!doctype html><title>blank</title>"); }
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" }[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(8794);

const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "badshape-"));
const edge = cp.spawn(EDGE, ["--headless=new", "--disable-features=msWindowTabManagerPublic", "--remote-debugging-port=9343", "--user-data-dir=" + prof, "--no-first-run", "about:blank"]);
// Deletes the throwaway browser profile however the script ends; retries because Edge holds its files for a moment after it closes
process.on("exit", () => { edge.kill(); for (let i = 0; i < 40 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); } } });

(async () => {
  let v; for (let i = 0; i < 60 && !v; i++) { await sleep(250); try { v = await (await fetch("http://127.0.0.1:9343/json/version")).json(); } catch (e) {} }
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); }
    else if (d.method === "Runtime.exceptionThrown") errors.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split("\n")[0]); };
  const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
  const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  const ev = async e => (await s("Runtime.evaluate", { expression: e, returnByValue: true })).result.result?.value;
  await s("Runtime.enable");
  let bad = 0, runs = 0;
  for (const app of apps) {
    const key = /const LS='([^']+)'/.exec(fs.readFileSync(path.join(ROOT, app, "index.html"), "utf8"))[1];
    for (const shape of SHAPES) {
      runs++;
      // Write the bad save with the app closed, so the app can't save over it on the way out
      await s("Page.navigate", { url: "http://localhost:8794/__blank" }); await sleep(400);
      await s("Storage.clearDataForOrigin", { origin: "http://localhost:8794", storageTypes: "all" });
      await ev(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(shape)})`);
      errors.length = 0;
      await s("Page.navigate", { url: `http://localhost:8794/${app}/` }); await sleep(2000);
      const kept = await ev(`localStorage.getItem(${JSON.stringify(key + "-unreadable")})`);
      const ok = !errors.length;
      if (!ok) bad++;
      console.log(`${ok ? "PASS" : "FAIL"}  ${app} ${shape.padEnd(32)} ${errors.length ? "error: " + errors[0].slice(0, 90) : ""}${kept === shape ? "(kept aside)" : ""}`);
    }
    // A good save must load as it is: the app's own fresh save, reopened, must not be set aside as the wrong shape
    runs++;
    await s("Page.navigate", { url: "http://localhost:8794/__blank" }); await sleep(400);
    await s("Storage.clearDataForOrigin", { origin: "http://localhost:8794", storageTypes: "all" });
    errors.length = 0;
    await s("Page.navigate", { url: `http://localhost:8794/${app}/` }); await sleep(2000);
    await s("Page.navigate", { url: "http://localhost:8794/__blank" }); await sleep(400);
    const good = await ev(`localStorage.getItem(${JSON.stringify(key)})`);
    await s("Page.navigate", { url: `http://localhost:8794/${app}/` }); await sleep(2000);
    const setAside = await ev(`localStorage.getItem(${JSON.stringify(key + "-unreadable")})`);
    // An app that saves nothing until it is used (Big Nudgy) has no fresh save to test
    if (!good && !errors.length) { runs--; console.log(`SKIP  ${app} ${"its own fresh save".padEnd(32)} saves nothing until used`); continue; }
    const gok = !!good && !setAside && !errors.length;
    if (!gok) bad++;
    console.log(`${gok ? "PASS" : "FAIL"}  ${app} ${"its own fresh save".padEnd(32)} ${!good ? "nothing was saved" : setAside ? "a good save was set aside" : errors.length ? "error: " + errors[0].slice(0, 90) : ""}`);
  }
  console.log(bad ? `VERDICT: FAIL (${bad} of ${runs})` : `VERDICT: PASS (${runs} of ${runs})`);
  ws.close(); edge.kill(); server.close(); process.exit(bad ? 1 : 0);
})();
