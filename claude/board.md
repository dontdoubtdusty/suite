# Big Juicy Suite board

## Doing
## Needs testing
- **Sync on two devices** [Sync]: the rest of the phone checks passed (owner, 2026-12-24). Update the app on every synced device, sign in on two, change something on one and see it on the other. Then change something on one while the other is offline: Settings shows the spare copy and Restore works.

## Up next
- **Ring wedges: drop tap-to-open** [Home]: owner on the phone 2026-12-21: wedges are too small to hit, and tapping a wedge to open its app is not needed. The ring becomes display only; the cards stay the way in. Do not make the wedges bigger.
- **Juicy wordmark yellow faint** [Looks]: yellow letters on the white header; logos are exempt, owner decides.
- **Accessibility from award-winning apps** [Accessibility]: after the Connie cards. Steps for this app: 1 Easier to use panel (set once here, every Big app follows), 4 high contrast, 5 landscape; 7 is already a card here. Plan, heaviest first: GitHub root `claude/kit/mobile/accessibility-plan.md`.
- **Android app with real alarms** [Android]: one Capacitor app with all six apps inside, for alarms that ring on time (owner, 2026-12-30; `claude/decisions.md`). Nothing built or installed yet. In order; each step waits for the one before:
  - [ ] Notifications allowed for every Big app on the phone (root open reminder, 2026-12-30)
  - [ ] The two-device sync test passes (card above)
  - [ ] Bare test app with one alarm, phone locked overnight: does it ring on time? If not, stop here
  - [ ] Pack the Suite, Big Healthy's dose alarms first
  Suggested by Claude, not answered: alarm goes quiet when the dose is ticked, moves with the dose time, has Taken and Snooze buttons; the web versions stay for the PC; data moves over with the one-file backup.
  Open for the owner before the overnight test: should a dose alarm ring until answered, or be a normal notification on time? Claude suggests normal first, then ringing if the dose isn't ticked after about 10 minutes.
  To check: folders side by side in one app should keep the shared saved data (a guess); Capacitor's own plugin says repeating alerts can be late in Doze, so probably a small native part using `setAlarmClock()`; a packed app needs its own updater (Hello Bebe has one); Google's developer verification rules for apps from outside the store (dates differ by source, USB installs stay allowed). A web app can't set Clock app alarms: Chrome only opens parts marked BROWSABLE and the Android source of the Clock app doesn't mark SET_ALARM that way (Samsung's Clock not checked).
## Ideas
