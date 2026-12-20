Contrast Connie | Big Juicy Suite 0.23.0 (color build, not committed) | Home and Apps in light and dark, keyboard focus, deuteranopia and protanopia, after the move to the color bible | about 15 minutes

How it was run:
- `app-check.js suite`, plain and with `--vision deuteranopia` / `--vision protanopia`.
- `a11y-check.js suite --skip Add`, on a first run. It covers both bottom tabs in light and dark, text against every gradient stop, and 25 Tab stops per tab with the focus mark measured.
- `contrast-check.js` on the CSS.
- Every close-up was looked at before this was written.

app-check says FAIL with one blocking error: a 404 on `index.html`. That is this PC's test setup, not the app. The Suite checks each app's page for a new version. Big Tidy Home now lives in Home Projects, not next door, so locally its page is missing. The check is wrapped in try/catch and skips quietly. On the live site it finds the page.

## Blockers
None.

## Barriers
1. **The "Done for today" buttons use each app's Main as text on its tint.**
   - Light: orange 2.42:1, yellow 1.86:1, green 2.74:1, red 3.62:1, blue 4.15:1.
   - Dark: violet 2.34:1, blue 2.87:1, red 3.33:1. Green passes at 4.35:1 only as large text.
   The text is 15 px bold, so it needs 4.5. The bible says text in a hue uses Ink (light) or Soft (dark), and done uses graphite.
   - Smallest fix: Ink text in light mode and Soft in dark, or graphite for every app's done button.
2. **Dark steel: white on `#6b7a8c`, 4.39:1.** This covers "Sign in to sync" and the banner's small date line.
3. **Steel text in dark mode.** The "Sunday" chip is 3.94:1. The "Your apps" heading is 3.39:1 (20 px semi-bold).
4. **Focus in dark mode.**
   - Buttons keep the browser's near-black ring, 1.1 to 1.28:1, on 19 controls. This was a rough spot on 2026-12-12; there are more of them now.
   - The app cards mark focus with a 1 px border in their hue. For Nudgy (2.55:1), Tidy Home (2.79:1) and Saucy (2.93:1) that border falls under 3:1.
   - In light mode the cards' marks pass.

## Rough spots
- The "no" tag is 4.02:1. The dark tag is 3.41:1 (contrast-check).
- In the header, the "Juicy" wordmark runs through the rainbow. Its yellow letters are faint on white. Logos are exempt from the contrast rules, so this is a looks question.

## Still there from 2026-12-12 (not re-run this time)
- The "needs a look" dot is color only, explained in a tooltip.

## What already works for her
- The orange banner from 2026-12-12 is now steel and passes in light mode. "All quiet" passes in both themes.
- Each app card is named and carries its own logo, so the color-blind views lose nothing.

## Not checked
- a real phone
- Android's font size setting
- TalkBack
- focus after a redraw
- the Today ring layout
- opening an app inside the Suite

CONNIE CAN PLAY
