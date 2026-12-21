# Next session plan

**Status 2026-12-20:** steps 1 and 2 are done. Big Tidy Home 0.3.0 is pushed and live. The color build is in all eight apps and every check passes, but it is not committed. Next session: the owner looks at the apps, says commit and push (one commit per repo, files named), then step 3, the Android widgets plan.

Written 2026-12-20. Nothing below is built yet (owner: "don't build anything yet"). Decisions behind it are in
`decisions.md` (2026-12-20 entries); mockups in `color-choices.html` (picks) and `color-bible.html` (before and after).

## 1. Big Tidy Home 0.3.0: commit and push (first thing)
In `D:\My Documents\rpret\Home Projects\backroom-cleanup`: stage its own files by name, commit, push. Then check the
live page title says Big Tidy Home (Pages served 0.2.1 as "Big Boxy Cleanup" on 2026-12-20).

## 2. The color build
Start with a color bible: `claude/kit/app/templates/color-bible.md` filled in for the Big apps, kept as one shared file
in `claude/kit/mobile/` (each app's CLAUDE.md block can point to it). Then build from it.

| Hue | App | Change |
|---|---|---|
| R | Big Saucy | keep; wordmark stays red |
| O | Big Skinny | fully orange (drops the yellow centre) |
| Y | Big Nudgy | violet to yellow; dark text on yellow, dark amber for yellow-ish text and links |
| G | Big Minty | keep; wordmark stays green |
| B | Big Healthy | pink to blue; check the coffee and Life Savers card colors next to it |
| V | Big Tidy Home | teal to violet |

- Every wordmark gradient stays within its own hue.
- "Done" is graphite in every app (was green `--ac`), so green means only Minty.
- Suite: Stainless steel neutral (light and dark values in `color-choices.html`, NEU[0]); wheel with six wedges in
  rainbow order and a steel ring; rainbow wordmark and active tab. `APPS` in rainbow order for new installs (Saucy,
  Skinny, Nudgy, Minty, Healthy, Tidy Home); existing orders kept; a "Rainbow order" button under Settings > Home.
- Suite Home: add the Today ring as a layout to switch to under Settings > Home (wheel fills a wedge per app done
  today, short rows below). Cards stay the default until the owner picks.
- Big Shiny (outside the Suite): stainless steel colors only, flat, no sheen or gradient on buttons. Logo is the
  work-app outline style in steel gray.
- Work apps from now on use the outline logo (the color bible says so).
- Per app: `index.html` (logo SVG, `--brand`, wordmark, tints, light and dark), manifest and `theme-color`, icons
  (192, 512, apple-touch, maskable), one minor version each, changelog and log rows.

## 3. After the color build
- Android widgets plan (root board Ideas card): three widgets on the Ese-25 phone (Big apps launcher, Big Juicy Suite,
  Big Shiny Rounds); stand-ins in `Home Projects\phone-ese-25\claude\plan.md`, Phase 5. Start by checking what a PWA
  can do on Android today. They should use the new colors.
- Contrast Connie: wait until she can be part of designing the new colors; don't run her or put her 2026-12-20
  findings (old colors) on the boards before then.
