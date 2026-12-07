# Checkup results

Procedure: root `claude/checkup.md`. Bench: `node suite/claude/bench.js suite` (headless Edge; shared by all Big apps). Save check: `node suite/claude/check-unreadable.js`.

## Baseline (2026-12-07, v0.15.1; previous run 2026-11-29 in brackets)
| Number | Value |
|---|---|
| Total size (no .git) | 193 KB (166): push.js 15 KB, changelog |
| index.html | 74 KB, 674 lines (71 KB, 652) |
| Inline script syntax | OK (node --check) |
| Named functions with no callers | 0 (0; `uid`, unused since the starter, was missed last run and is now removed) |
| Empty catch blocks (index.html and its .js files) | 23 (17): 7 in push.js, all best-effort |
| fetch calls without a timeout | 2 (2): update check, service worker |
| Unreferenced files | none (badge.png) |
| TODO/FIXME, console.log, debugger | 0 / 0 / 0 |
| Start-up errors and warnings | 0 (5 runs) |
| Cold first paint / load (ms) | 736 / 386 (720 / 441) |
| Warm first paint / load, avg (ms) | 109 (worst 264) / 151 (worst 291) (117 w200 / 126 w199) |
| R() redraw avg / p99 / worst (ms, 300 calls) | 1.41 / 2.20 / 2.30 (1.34 / 2.20 / 2.20); a first run gave worst 5.30, two reruns 2.30 and 2.80 |
| JS heap | 1.3 MB (1.2) |
| DOM nodes after 60 redraws (counts discarded nodes too) | 41,079 (41,077) |

Speed measured on the PC in headless Edge with the app's seed data, not a phone and not real data.

## Open list
1. Copied app rules: `dietTarget` matched Big Skinny's `target` on Nov 29 (not rechecked); `shinyProg` matches Big Shiny (`node suite/claude/check-shiny-copy.js` PASS 2026-12-07). Recheck when an app changes how it counts.
2. `checkUpdates` fetches each app's index.html with no timeout (offline is checked first; a hung fetch only delays the update notice).
3. Notification keep-alive (push.js `runKeepAlive`) has no timeout on its Firebase calls: one that hangs leaves it busy, so it stops checking until the Suite is reopened. Fix: give each app's refresh a 20 s limit and mark it 'fail'. Low; behaviour change, so listed.
4. app-check findings already waiting on the owner (session-log reminder, Nov 29): storage persist, error log, 320 px overflow, small touch targets.

## Log
| Date | Version | Parts | Fixed | Worst finding |
|---|---|---|---|---|
| 2026-11-29 | v0.14.1 | bloat, health, speed | 0.14.2 and 0.14.3: Shiny card honours kept usual days (e.nd); card says when it cannot read an app's data (and logs why once); badge.png removed; unreadable save kept | quiet card errors |
| 2026-12-07 | v0.15.0 | bloat, health, speed | 0.15.1: unused `uid` helper removed | keep-alive can stall on a hung Firebase call (low) |
