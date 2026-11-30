// Check: when an app's save can't be read, load() keeps a copy under <key>-unreadable before starting fresh.
// Runs each Big app's own load() in a sandbox with a corrupt save and fake seed/migrate functions.
// Usage: node suite/claude/check-unreadable.js [--ref <git-ref>]   (--ref HEAD runs it against the last commit)
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const APPS = ['budget', 'cooking', 'diet', 'reminders', 'cleaning', 'habits', 'suite'];
const ref = process.argv.includes('--ref') ? process.argv[process.argv.indexOf('--ref') + 1] : null;

// Pulls one top-level declaration (from its start to the end of its line) out of the app's code
const grab = (src, start) => { const i = src.indexOf(start); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };

let bad = 0;
for (const app of APPS) {
  const src = ref ? cp.execFileSync('git', ['-C', path.join(ROOT, app), 'show', ref + ':index.html']).toString()
                  : fs.readFileSync(path.join(ROOT, app, 'index.html'), 'utf8');
  const LS = /const LS='([^']+)'/.exec(src)[1], OLD = (/const OLD_LS='([^']+)'/.exec(src) || [])[1];
  const store = { [LS]: '{"broken":' };
  const localStorage = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); } };
  const code = [grab(src, 'function keepUnreadable('), grab(src, 'function load(){')].join('\n');
  const ctx = { localStorage, LS, OLD_LS: OLD, S: undefined, LST: 'x', TM: null,
    seed: () => ({}), fresh() { ctx.S = {}; }, migrate() { if (!ctx.S) ctx.S = {}; } };
  vm.createContext(ctx);
  vm.runInContext(code.replace(/\bS=/g, 'this.S=').replace(/\bS\b(?!=)/g, 'this.S') + '\nload();', ctx);
  const ok = store[LS + '-unreadable'] === '{"broken":';
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${app}: ${ok ? 'unreadable save kept' : 'unreadable save not kept'}`);
}
console.log(bad ? `VERDICT: FAIL (${bad} of ${APPS.length})` : `VERDICT: PASS (${APPS.length} of ${APPS.length})`);
process.exit(bad ? 1 : 0);
