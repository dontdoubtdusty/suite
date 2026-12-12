Chaos Chick | Big Juicy Suite 0.16.0 | Home cards, Done for today, opening apps, saved data (its own and the other apps') | about 10 minutes

How it was run: headless Edge as a phone, real touch events, error log and guard.js log read after every step. Not tried: clock changes past midnight (the daily reset), two copies open at once, rotating, locking, the notification renewal.

## Breaks, worst first
1. Stuck: a Suite save that says it is the current version but is missing parts makes Home blank until the data is cleared. `Cannot read properties of undefined (reading 'filter')`. A save that is just a number or a string does the same (`reading 'theme'`). guard.js logged it.
   Repeat: with the Suite closed, set `juicy-v1` to `{"v":1}` (or `5`, `"text"`), open it. 5 of 5 shapes.
   Likelihood: low. Backup import checks the shape, but opening the app doesn't. Fix: check the shape in `load()` and keep a bad save aside, as Big Healthy should.

## What held up
- Other apps' broken saves never break Home. Tried: garbage text in Healthy, Tidy, Skinny and Minty, a Healthy save missing parts, a Tidy list that isn't a list, a Skinny save from a future version. 7 of 7 render.
- Tapping every "Done for today" twice, then Undo: counts stay right (6 done, then 5 of 6).
- Opening and closing apps 100 ms apart, through "< Suite" and through Back: the right app opens each time.
- Unreadable Suite text is kept aside and the Suite starts fresh.
- No other script errors in the run.

CHAOS FAIL
