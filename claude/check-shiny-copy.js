// Check: the Suite's copy of Big Shiny's progress rules (shinyProg) agrees with the app on a kept usual day (e.nd).
// A weekly task done 10 days ago, late, with its usual day kept 3 days from now, is not due in Big Shiny 0.50.0+.
// Usage: node suite/claude/check-shiny-copy.js [--ref <git-ref>]   (--ref HEAD runs it against the last commit)
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const dir = path.resolve(__dirname, '..');
const ref = process.argv.includes('--ref') ? process.argv[process.argv.indexOf('--ref') + 1] : null;
const src = ref ? cp.execFileSync('git', ['-C', dir, 'show', ref + ':index.html']).toString() : fs.readFileSync(path.join(dir, 'index.html'), 'utf8');

// Pulls one top-level declaration out of the Suite's code: from its start to the line where the next declaration begins
const grab = start => { const i = src.indexOf(start); const j = src.slice(i + 1).search(/\r?\n(const |function |\/\/)/); return src.slice(i, i + 1 + j); };
const code = ['const iso=', 'const tdy=', 'const addDays=', 'const addMonths=', 'const dOf=', 'function shinyProg('].map(grab).join('\n');
const ctx = {}; vm.createContext(ctx); vm.runInContext(code + '\nthis.shinyProg=shinyProg;this.addDays=addDays;this.tdy=tdy;', ctx);

const day = 864e5, now = Date.now();
const D = { log: [{ a: 'A', t: 'mop', at: now - 10 * day, nd: ctx.addDays(ctx.tdy(), 3) }] };
const P = { areas: [{ id: 'A', useStd: true, skip: [], sf: { mop: 'weekly' }, ex: [] }], std: [{ id: 'mop' }] };
const r = ctx.shinyProg(D, P);
const ok = r.due === 0;
console.log(`${ok ? 'PASS' : 'FAIL'}  kept usual day 3 days ahead: Suite counts due=${r.due} (Big Shiny says 0)`);
console.log(`VERDICT: ${ok ? 'PASS' : 'FAIL'}`);
process.exit(ok ? 0 : 1);
