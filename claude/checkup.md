# Checkup results

Procedure: root `claude/checkup.md`. Bench: `node suite/claude/bench.js suite` (headless Edge; shared by all Big apps). Save check: `node suite/claude/check-unreadable.js`.

## Baseline (2026-11-29, v0.14.1)
| Number | Value |
|---|---|
| Total size (no .git) | 166 KB |
| index.html | 71 KB, 652 lines |
| Inline script syntax | OK (node --check) |
| Named functions with no callers | 0 |
| Empty catch blocks | 17 |
| fetch calls without a timeout | 2 (sync, update check) |
| Unreferenced files | badge.png |
| TODO/FIXME, console.log, debugger | 0 / 0 / 0 |
| Start-up errors and warnings | 0 (5 runs) |
| Cold first paint / load (ms) | 720 / 441 |
| Warm first paint / load, avg (ms) | 117 (worst 200) / 126 (worst 199) |
| R() redraw avg / p99 / worst (ms, 300 calls) | 1.34 / 2.20 / 2.20 |
| JS heap | 1.2 MB |
| DOM nodes after 60 redraws (counts discarded nodes too) | 41,077 |

Speed measured on the PC in headless Edge with the app's seed data, not a phone and not real data.

## Open list
1. Copied app rules: `dietTarget` matches Big Skinny's `target`. `shinyProg` had drifted: Big Shiny 0.50.0 (a Nov 27 cloud session) keeps a usual day on late tasks (`e.nd`), and the first check compared against a stale local 0.48.0. Fixed in 0.14.3; `node suite/claude/check-shiny-copy.js` guards it. Recheck when an app changes how it counts.
2. `checkUpdates` fetches each app's index.html with no timeout (offline is checked first; a hung fetch only delays the update notice).

## Log
| Date | Version | Parts | Fixed | Worst finding |
|---|---|---|---|---|
| 2026-11-29 | v0.14.1 | bloat, health, speed | 0.14.2 and 0.14.3: Shiny card honours kept usual days (e.nd); card says when it cannot read an app's data (and logs why once); badge.png removed; unreadable save kept | quiet card errors |
