# Big Juicy Suite board

## Doing
## Needs testing
- **Do it from the card, 0.25.0** [Catch Up M7]: built 2026-12-21, not pushed (push with Big Healthy 0.21.0 and Big Nudgy 0.17.0, which reload when the Suite changes their data). On the phone, Home: the Healthy card has Took for a dose that's due and + Glass of water; the Nudgy card has Done per reminder. Tap each, check Undo, then open the app and see the change (also with that app left open in the background). The Skinny card uses a suggested target once you take one in Big Skinny 0.53.0. Check: `node suite/claude/check-quick.js <GitHub folder> <empty folder>`.
- **Connie fixes, 0.24.1** [Accessibility]: on the phone, a card that needs a look shows "Needs a look today" under its name, next to the dot. The Tags card needed no change: the live check measures every tag above 4.5:1 in both themes since 0.23.1 (contrast-check still guesses 4.02:1 for the "Not yet" tag because it does not know the card is white).
- **Checked today, 0.24.0** [Home]: on the phone: open an app from a card and from a ring wedge, then Back: its wedge fills and its card says Checked. Wedges easy enough to hit? Tomorrow it all starts faint again. Owner, phone, 2026-12-21: card and wedge both fill and say Checked (passed); still to see: faint again tomorrow.
- **Contrast fixes, 0.23.1** [Accessibility]: on the phone in light and dark: Done for today on every card, Sign in to sync, the banner date, Your apps and the day chip; with a keyboard, the ring on buttons and app cards. a11y-check CLEAN (was 9 text, 2 focus kinds). Owner, phone, 2026-12-21: all readable in light and dark (passed); keyboard ring not checked yet.
## Up next
- **Ring wedges: drop tap-to-open** [Home]: owner on the phone 2026-12-21: wedges are too small to hit, and tapping a wedge to open its app is not needed. The ring becomes display only; the cards stay the way in. Do not make the wedges bigger.
- **Juicy wordmark yellow faint** [Looks]: yellow letters on the white header; logos are exempt, owner decides.
- **Accessibility from award-winning apps** [Accessibility]: after the Connie cards. Steps for this app: 1 Easier to use panel (set once here, every Big app follows), 4 high contrast, 5 landscape; 7 is already a card here. Plan, heaviest first: GitHub root `claude/kit/mobile/accessibility-plan.md`.
- **Catch Up App Upgrade Plan** [Upgrade]: the owner approves or rejects each line, then the approved ones get built heaviest first. Lines for this app: shared L1 S1 S2 T1 T2 T3; own M7 do it from the card, M8 one quick-add box, S24 back up every app in one file, S25 preload apps. Plan and decisions: GitHub root `claude/kit/mobile/catch-up-app-upgrade-plan.md`. Remove this card when the plan is archived.
## Ideas
