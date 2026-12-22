# Checkup results

Procedure: root `claude/checkup.md`. Bench: `node suite/claude/bench.js suite` (headless Edge; shared by all Big apps). Save check: `node suite/claude/check-unreadable.js`.

## Baseline (2026-12-21, v0.26.1; last run 2026-12-07, v0.15.1)
| Number | Value | Last run |
|---|---|---|
| Total size (no .git) | 331 KB: claude 132 (checks), index.html 88 | 193 KB |
| index.html | 88 KB, 788 lines (after the fix below) | 74 KB, 674 lines |
| Inline script syntax | OK (node --check) | OK |
| Named functions with no callers | 1 (`addMonths`, unused since 0.22.0; removed in 0.26.1) | 0 |
| Empty catch blocks (index.html and its .js files) | 34 (index 15, push 7, shared 12) | 23 |
| fetch calls without a timeout | 1: update check (`checkUpdates`); net.js falls back after 1.5 s | 2 |
| Shared files vs kit masters | sync, feedback, guard, push, net identical | not checked |
| Unreferenced files | none | none |
| TODO/FIXME, console.log, debugger | 0 / 0 / 0 | 0 / 0 / 0 |
| Start-up errors and warnings | 1, bench only: a 404 for Big Tidy Home's index.html, which lives in Home Projects and is not served by the local bench (it exists on the live site) | 0 |
| Cold first paint / load (ms), after the fix | 648 / 430 (before: 1,760 / 431) | 736 / 386 |
| Warm first paint / load, avg (ms), after the fix | 114 (worst 208) / 131 (worst 220) | 109 (worst 264) / 151 (worst 291) |
| R() redraw avg / p99 / worst (ms, 300 calls), after the fix | 1.37 / 2.20 / 2.70 (before: 1.39 / 2.20 / 3.00) | 1.41 / 2.20 / 2.30 |
| JS heap | 1.4 MB | 1.3 MB |
| DOM nodes after 60 redraws | 37,690 | 41,079 |
| app-check gate | FAIL on the same local 404 only | new |
| check-checked / quick / rainbow / small | all PASS (small rerun after the fix) | new |
| check-unreadable / check-bad-shape | PASS 7 of 7 / PASS 48 of 48 (rerun after the fix) | PASS |

Speed measured on the PC in headless Edge with the app's seed data, not a phone and not real data. No phone was attached. Feature checks take `<app folder> <empty output folder>`; run without them they stop at once with a "path" error, which is not a failure of the app.

## Open list
1. Copied app rules: the Suite now copies more of the apps' rules (Skinny's `dietTarget` and Suggested target, Healthy's doses, as-needed meds and planned days, Nudgy's repeats for the card buttons). `check-quick.js` and `check-small.js` cover them today; recheck whenever one of those apps changes how it counts.
(Fixed 2026-12-22: bench.js and app-check.js also look in the sibling Home Projects folder (Suite gate PASS, no 404); Big Punchy in bench.js's default list. Tools only, no app version.)
(Fixed 2026-12-22 in 0.26.2: `checkUpdates` gives up on an app's page after 8 s (AbortSignal.timeout). No automated check; a hung site only ever delayed the update notice.)

## Log
| Date | Version | Parts | Fixed | Worst finding |
|---|---|---|---|---|
| 2026-11-29 | v0.14.1 | bloat, health, speed | 0.14.2 and 0.14.3: Shiny card honours kept usual days (e.nd); card says when it cannot read an app's data (and logs why once); badge.png removed; unreadable save kept | quiet card errors |
| 2026-12-07 | v0.15.0 | bloat, health, speed | 0.15.1: unused `uid` helper removed | keep-alive can stall on a hung Firebase call (low) |
| 2026-12-21 | v0.26.0 | bloat, health, speed | 0.26.1: unused `addMonths` helper removed | local bench cannot see Big Tidy Home (tool, not app) |
