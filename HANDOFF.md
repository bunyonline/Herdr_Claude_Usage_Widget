# Handoff: Herdr Claude Usage Widget

As of 2026-12-01. Everything below is committed and pushed.

## Where things are

- **Repo:** https://github.com/bunyonline/Herdr_Claude_Usage_Widget, branch `main`. The last code change is `2a8bf8a`.
  - It is a fork of `cunderw/herdr-claude-usage` and keeps that history and MIT license.
  - Local checkout: `~/code/herdr-claude-usage`. The `origin` remote is the repo above; `upstream` is cunderw's original.
- **Running copy:** Herdr loads everything from `~/.config/herdr-app` (see the table), not from the repo. After any edit, run `./install.sh --sidebar`; mods hot-reload.
- **Figma design:** file "Claude Usage Panel", key `9ZXRby59nk6uN5ij4TAdHt`, frame "Herdr sidebar — current". This is the user's original strip design.

| Piece | Repo path | Installed to |
|---|---|---|
| Usage mod: popup, panel, strip, data collector | `mods/claude-usage/` | `~/.config/herdr-app/mods/claude-usage/` |
| Sidebar layout with the strip block above Settings | `herdr/layouts/my-main.json` | `~/.config/herdr-app/layouts/my-main.json` (the active layout) |
| Footer with the "Claude usage" toggle button | `herdr/mods/my-workspace-chrome/` | `~/.config/herdr-app/mods/my-workspace-chrome/` |
| Keybindings (`ctrl-b u` popup, `ctrl-b y` panel) | `keys.json` | merged into `~/.config/herdr-app/keys.json`; the original is in `keys.json.bak` |

## What the widget does

- **Strip** (`view.js` → `strip()`, block `claude-usage-strip`, 128px):
  - A heading with the Claude icon and the text "CLAUDE USAGE".
  - **CONTEXT bar:** stays blue. The value is the focused agent's context, else the agent that replied last. It is read from the transcripts.
  - **Line on the CONTEXT bar:** the point where the next auto-compaction should happen.
  - **Limit bars:** 5-HOUR, WEEKLY and any per-model weekly limit (e.g. FABLE). They are green below 50%, yellow from 50% and red from 80%.
  - **5-HOUR countdown:** the time until reset, shown left of the percentage.
  - **Font:** GohuFont 14 Nerd Font when it is installed.
  - **Narrow sidebar** (under 160px): thin bars with tooltips and no heading.
- **Panel** (`ctrl-b y`, and the sidebar button): shows agents and limits, with no costs. The `ctrl-b u` popup keeps all the cost figures.
- **Sidebar button:**
  - `toggleUsage()` in `my-workspace-chrome/main.js` opens the panel as a 400×560 popup, just right of the sidebar at y=50.
  - A second click closes it. This uses the shared key `claude-usage.button`, plus a 400ms guard against a click that closes and then reopens it.
- **Compaction point:**
  - Computed by `compactPoint()` in `data.js`. It takes the window from, highest first: `CLAUDE_CODE_AUTO_COMPACT_WINDOW` from the agent's process (`ps eww`), `--autocompact`, `modelSettings.<model>.autoCompactWindow`, then `autoCompactWindow`. Settings files count local over project over user.
  - Without any of those, it uses Claude Code's default: 400K on 1M models, otherwise the model's window.
  - The line sits 33K below that window. `autoCompactEnabled: false` or `DISABLE_AUTO_COMPACT` removes the line.
  - The user's Opus 5.5 setting is 600K, so the line sits at about 567K.

## Things to know before changing anything

- **Never edit Herdr's shipped files** (`layouts/main.json`, `mods/workspace-chrome`): Herdr resets them. That is why the clones `my-main` and `my-workspace-chrome` exist. They were cloned from Herdr 0.1.18 and won't get Herdr's updates.
- **Copy config edits back into the repo.** If you edit the layout or the button mod under `~/.config/herdr-app`, copy them back into `herdr/` before committing.
- **Expect a gap of up to ~100s after a reload.** Reinstalling strands the old collector, whose lease (`owner`/`beat` in shared key `claude-usage`) must go stale before a new one takes over. Until then, values like context or compaction may be missing or out of date. You can check `~/.config/herdr-app/shared.json`.
- **Useful CLI commands:**
  - `herdr-app status`: the errors list should be empty.
  - `herdr-app shot <file>.png`: a full-window screenshot. The sidebar strip is at roughly x 3150–3620 and y 0–260 of a 4092px-wide shot, so crop that region with `sips`.
  - `herdr-app check <mod dir>`.
- **The transcript cache** (`~/.config/herdr-app/claude-usage.cache.json`) is at version 2 and stores each transcript's latest context size. Bump the version if you change what it stores.

## Open questions and unverified items

- **The compaction margin is a guess.** The 33K is inferred from the two examples in the docs (400K → ~367K and 1M → ~967K); no formula is documented.
- **One real compaction disagrees.** This session auto-compacted at 328,689 tokens with the 600K setting already in place, where about 567K was expected. Older compactions were at 630K, 310K and 224K. The cause is unknown; `preTokens` may be counted differently. Tell the user before relying on the line.
- **Yellow and red haven't been seen on screen.** Usage was low (about 7% for 5-hour, 11% weekly), so only green has rendered. The thresholds are in `limitColor()` in `view.js`.
- **Possible next step:** the user was offered, and hasn't taken up, a count of compactions per agent in the panel (e.g. "compacted 1×, last at 329K"), read from `compact_boundary` entries in the transcripts.
