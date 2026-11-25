# Terminal Apprentice: handover notes

Kralnu Games tutorial game that teaches beginners Claude Code. Started 22 Nov 2026.

## Where it lives
- Repo: kralnu90/terminal-apprentice- (moved here from a folder in grand-compendium on 22 Nov 2026). GitHub Pages from `main`, root.
- Not linked from the hub yet. Add a hub card and news post once Pages is live.

## Current state: v1.2.0 (25 Nov 2026)
- 1.2.0: four stages. Lesson content now lives in `lessons.js` (loaded before the main script): `LESSONS` (Apprentice), `JOURNEY` (tier j), `CRAFT` (tier c, Craftsman = intermediate), `MASTER` (tier m, Master = advanced), plus `CHEATS`, `CHEATS_J`, `CHEATS_C`, `CHEATS_M`. Each tier array is pushed onto LESSONS, so indexes stay stable for saves (append new lessons at the END of a tier array only if it's the last tier; otherwise indexes shift and a half-finished lesson in `S.cur` would point elsewhere).
- `TIER_ORDER = ['a','j','c','m']` and `TIERS` (name, level, icon, colour, certificate text) in index.html. `stageOpen(t)` = previous tier all starred. Each stage recolours the UI through `--accent`.
- Pixel UI: fonts self-hosted in `fonts/` (OFL). `.px` (panel) and `.pb` (pressable button) draw pixel borders with four offset box-shadows. Screens: menu → stages (Choose your path) → map (winding lesson path, SVG dashed line drawn from node positions) → play → done. Lumen is a 16×16 pixel sprite (`BOT` rows, `botSVG(mood)`, happy/sad) that hops or shakes on answers. `burst()` makes pixel confetti (off when Animations = Reduced). Streak counter: first-try answers in a row, rising pitch on the correct sound.
- Save migration from 1.1.0: `tab` → `stage`, `certDate` → `certDates.a`, `jUnlocked` → `seen.j`. New: `seen` holds which stage-unlock messages were shown.
- Docs rechecked 25 Nov 2026. Fixes to older lessons: Apprentice permissions lesson now explains Manual vs auto mode (auto is the default starting mode in recent versions); Shift+Tab tip uses "accept edits"; plan approval options are "Yes, and use auto mode / Yes, manually approve edits / No, keep planning"; images are pasted with Ctrl+V (drag-and-drop is only documented for VS Code); the Esc Esc answer explains the rewind menu.
- 1.1.0: Journeyman stage. `JOURNEY` array (after `LESSONS`) is pushed onto LESSONS with `tier:'j'`, so indexes stay global and old saves still work. `tierOf/inTier/allDone(t)/tierStars(t)`. The first Journeyman lesson unlocks when every Apprentice lesson has a star; after that it's sequential as before. Lessons screen has an Apprentice/Journeyman tab (`S.tab`). Certificates per tier (`TIERS`, `S.certDates`, migrated from the old `S.certDate`). Cheat sheet has two sections (`CHEATS`, `CHEATS_J`; Journeyman stays locked until unlocked). Lessons can carry their own `learned` text.
- New step types: `order` (items listed in the correct order and shuffled on screen; a wrong Check keeps the correct prefix, costs a mistake, optional `tip`) and `spot` (`lines`, `bad` index, `why`, optional per-line `notes`).
- Pick options can use `backticks` for code; otherwise /commands and @files are auto-wrapped.
- 1.0.0: Apprentice stage, eight lessons.
- Single `index.html` with no build step and no external files (no CDN, fonts or audio files).
- `LESSONS` array holds all content. Step types: `say`, `pick`, `keys`, `type`, `order`, `spot`. `term` lines play when a step starts, `after` lines once it's solved, `clear:true` wipes the terminal. Line kinds: sh, you, cl, tool, act, add, del, dim, ok, warn, box, ask, mode, out.
- Stars: 0 mistakes = 3, 1-2 = 2, else 1. Best score kept.
- Save: localStorage `ta_save_v1` = {stars, cur:{l,s,mistakes}, name, certDates, tab, jUnlocked, settings}.
- Kralnu Standard items, review form ("Terminal Apprentice x.y.z") and synthesised audio as in 1.0.0.

## Content accuracy
Journeyman content was checked against code.claude.com/docs on 22 Nov 2026. Points worth rechecking each update: custom commands are merged into skills (.claude/commands still works); `/agents` no longer has a wizard (ask Claude, or edit .claude/agents/); only `ultrathink` is an official thinking keyword; `claude --worktree <name>` makes .claude/worktrees/<name>; `/review` is an alias of `/code-review`; Esc Esc opens rewind only when the prompt is empty; checkpoints don't track files changed only by shell commands.
Apprentice lessons cover stable Claude Code basics: `claude`, `claude -c`, `/exit`, `/help`, `/clear`, `/compact`, `/init`, CLAUDE.md, `@` mentions, `!` bash mode, Shift+Tab mode cycling (normal / auto-accept edits / plan), Esc to interrupt, Esc Esc to go back, and permission prompts. Install steps are left out on purpose because they change often. Recheck against the official docs when updating.

## Ideas for later
- A free-play sandbox terminal
- A daily quiz question
- Recheck the Craftsman and Master facts on every update: effort levels, mode names, plugin commands, the action version and the SDK package names change fastest
- A free-play sandbox terminal that answers common commands
- A daily quiz question

## Release checklist
Bump `VERSION` in index.html and `version.json`, add a `CHANGELOG` entry, bump `CACHE` in sw.js, update the hub, update this file.
