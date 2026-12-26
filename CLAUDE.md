# CLAUDE.md

The shared rules in `D:\My Documents\rpret\GitHub\CLAUDE.md` also apply when that folder is present; this file wins where they disagree.

## What this is
Big Juicy Suite, six of the Big apps in frames. One of the Big apps: a single-file web app (`index.html`, no build step, no server), installed as a PWA from GitHub Pages.

## Version
`<span class="ver">` in the app header, `index.html`.

## Project rules
- Every push is a release: GitHub Pages serves it. Check the app before pushing app files.
- `sync.js`, `feedback.js` and the other shared files have masters in the root folder (`claude/kit/mobile/shared/`): say so if one needs a change, because the other Big apps need it too.
- Never change the shape of saved data without a migration.
- It keeps its own copy of some app rules, and is bumped only when its own files change (`claude/versioning.md`).

<!-- BIG APPS SHARED START -->
## The Big apps
One of ten single-file web apps: budget, cooking, diet, reminders, habits and backroom-cleanup (in the Home Projects
folder) are shown together in the suite; cleaning (Big Shiny), timecard-balancer (Big Punchy) and goldie (Big Goldie) are
work apps outside it. Each is `index.html` with no build step and no server, installed as a PWA from GitHub Pages
(`dontdoubtdusty.github.io/<repo>/`), with `sw.js`, `manifest.webmanifest`, `sync.js` and `feedback.js`. Big Bell
(big-bell), a test app for notifications at its own address, shares only `guard.js`, `net.js` and the look.
Little Jar (little-jar), a small personal app, belongs on this list too (owner, 2026-12-26): it has the look, `guard.js`,
`net.js` and `feedback.js`, and is in the Suite's one-file backup, but it has no sync and is not in the Suite.

When the GitHub root (`D:\My Documents\rpret\GitHub`) is present, its `CLAUDE.md` applies too and wins where this
block is silent; the app kit there (`claude/kit/mobile/README.md`) holds the full rules and the check tools. This
block is for a session that has only this repo.

## Rules
- Change only what was asked; list other problems instead of fixing them. Ideas go in `claude/ideas.md`.
- No emojis anywhere (code, comments, UI text, docs). Icons are inline SVG.
- Plain-language comments: one per function or block, saying what it does.
- Versions are `major.minor.patch` (tweak = patch, more = minor, major only when the owner says). Bump the
  `<span class="ver">` in `index.html` with every change. The Suite is bumped only when its own files change.
- `README.md` is for users only.
- Commit and push only when asked. Stage files by name; never `git add -A`, `git add .`, `commit -a`, amend,
  `--no-verify` or `git stash`.
- Every push is a release: GitHub Pages serves it and `sw.js` loads it on the next online open. Check before pushing.

## Shared code
- `sync.js`, `feedback.js`, `guard.js` and `net.js` are the same in every Big app, `push.js` in Big Healthy, Big Nudgy and the
  Suite, and `csv.js` in the apps that export a spreadsheet. The master
  copies live in the GitHub root at `claude/kit/mobile/shared/`. Never edit a copy alone: change the master, copy it
  into every app that has the file, bump each app.
- The Suite keeps its own copies of some app rules for its Home cards (for example `dietTarget` for Big Skinny,
  `habitWeek` for Big Healthy). When an app changes how it counts or shows something, check the Suite's card code.
- A new Big app also goes in the Suite's one-file backup (`ALL_KEYS` in `suite/index.html`); `suite/claude/check-restore.js`
  fails when one is missing.
- One Firebase project, `big-juicy-apps`. Data lives at `users/{uid}/apps/{app}`; the rules are in the
  `notify-functions` folder (`firestore.rules`), not in this repo.

## Saved data
- One localStorage key, a data version and `MIGRATIONS` (one function per format change). An old format is migrated,
  never refused; unreadable data is kept aside, never overwritten.
- Sync is whole-document, newest save wins (`sync.js`). Since 2026-12-13 (owner chose this over per-field merge) the
  losing copy is kept on the device as a spare the person can restore from Settings, and a save is always stamped later
  than the last copy the device saw, so a slow clock does not lose. Two devices editing at once still means one edit
  ends up in a spare, not merged: do not build features that assume they can. `sync-sim.js` must pass.
- Never change the shape of saved data without a migration and a note in the README's data section.
- Restoring a backup keeps the old data until the new data has been upgraded and checked (`VALID`); a broken file is refused.

## Proof
- Find the cause before changing anything. Say which checks ran and what they gave, and what could not be checked.
- With the root present: `node claude/kit/mobile/tools/app-check.js <repo> --gate` before a push; look at the phone
  screenshots it saves. Without it (a cloud session): say the phone check was not run.
- Touch targets at least 48 px, text at least 12 px, every control named, works at 320 px wide.
<!-- BIG APPS SHARED END -->

<!-- CORE RULES START -->
## Core rules
A short copy of the owner's shared rules, for a session that has only this repo. Where the full shared rules are loaded, they win over this block; this project's own rules win over both. Don't edit it here (master: `claude/core-rules.md` in the owner's root folder).
- **Start:** read the last rows of `claude/session-log.md`, plus `claude/decisions.md` and `claude/lessons.md` if they exist. Never re-propose something the decisions list as rejected.
- **Asking:** ask only what changes the result, as multiple choice with the recommended option first. If it is obvious or easy to change later, decide and say what you chose.
- **Scope:** change only what was asked. List other problems instead of fixing them; ideas go in `claude/ideas.md`. Never change a test just to make it pass.
- **Focus:** before starting something new while the current phase is unfinished, say so in one line and ask whether it waits. Push back on a bad or oversized plan before building, not after.
- **Proof:** find the cause before fixing. Look at screenshots of visual changes. Say which checks ran, what they gave, and what could not be checked.
- **Git:** commit and push only when asked, unless this project's rules say otherwise. Stage files by name; never `git add -A`, `git add .`, `git commit -a`, amend, `--no-verify` or `git stash`.
- **Style:** no emojis anywhere (icons are inline SVG). Plain language, and one plain comment per method or block. Don't sugarcoat problems.
- **Versions:** `claude/versioning.md`, `claude/changelog-format.md` and `claude/readme-format.md`.
- **Finish:** say in a few lines what changed, why, and which files. On "wrap up": add a row to `claude/session-log.md`, write down decisions and lessons, and list loose ends.
<!-- CORE RULES END -->
