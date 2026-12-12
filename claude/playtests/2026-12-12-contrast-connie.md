Contrast Connie | Big Juicy Suite 0.16.0 | keyboard only, deuteranopia and protanopia views, dark and light themes, 320 px | about 8 minutes

How it was run: headless Edge as a phone, Tab / Enter / Escape key events, Chrome's colour-blind emulation, contrast-check.js and app-check.js. Not checked: a real screen reader, the phone's own large-text setting, keyboard use inside an opened app's frame.

## Blockers
None.

## Barriers
1. The "needs a look" dot is colour only, with its meaning in a `title` tooltip (Home, a card's top right). Touch users never see a tooltip, and screen readers may skip an empty `<i>`. Affects screen-reader and colour-blind users. Fix: a short word, or `role="img"` with an `aria-label`.
2. White text on the orange banner: the small date line ("December 12, 2026 · 1 of 6 done") is about 2.6:1 on `#ff7a00`. "All quiet" is large, but still under 3:1. Fix: a darker orange, or dark text on the banner.

## Rough spots
- The Settings and "Done for today" buttons keep the browser's default near-black focus outline, which hardly shows on the dark theme. The cards themselves get a clear coloured border.
- `.tag` / greeting pill: orange on pale orange, 2.19:1 (contrast-check.js).

## What already works
- Cards are real buttons for the keyboard: Tab reaches each card and its "Done for today", Enter opens the app, Escape closes it, and the focus border is clear.
- Colour: in both colour-blind views the app colours merge (Minty, Saucy and Skinny all look yellow), but every card is named, so nothing is lost.
- Reduced motion is honoured. No sound. Fits 320 px. Text is 12 px or more.

CONNIE CAN PLAY
