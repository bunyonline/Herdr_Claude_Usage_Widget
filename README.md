# Herdr Claude Usage Widget

Buny's note: This is very much vibe coded. I am releasing this since I dont see any further upgrade for this and I have since moved away from herdr. Feel free to f*ck around with this repo. Fix it however you like. I will check on this once in a while.

How much of your Claude limits your agents are using, inside the [Herdr](https://herdr.dev) desktop app.

Based on [cunderw/herdr-claude-usage](https://github.com/cunderw/herdr-claude-usage), cut down to one small widget: a **usage strip** in the sidebar, above Settings, always visible.

- **CONTEXT**: the focused agent's context window, e.g. `325K / 1M`, with a line where the agent should next auto-compact. The line follows `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, `--autocompact`, `modelSettings.<model>.autoCompactWindow` and `autoCompactWindow` (user, project and local settings), else Claude Code's default (400K on 1M models). Claude Code doesn't document the exact trigger; the line sits about 33K below the window, which fits the docs' examples, so treat it as approximate.
- **5-HOUR**, **WEEKLY** and any per-model weekly limit, as bars that shift smoothly from green through yellow to red as they fill. The 5-hour bar shows the time until it resets.
- **Toasts** once when a limit passes 80%, once at 95%, and once when, at the recent pace, a limit will run out within 30 minutes.
- When the sidebar is narrow, the strip drops its heading and shows thin bars with tooltips.

The original's popup, panel, drawer, cost estimates and Interrupt button are gone.

## Install

```sh
git clone https://github.com/bunyonline/Herdr_Claude_Usage_Widget
./Herdr_Claude_Usage_Widget/install.sh --sidebar
```

Then switch to the **my-main** layout (`cmd-shift-L`) to see the strip. Leave out `--sidebar` to install only the mod, and show it from your own layout with a block whose content is `{ "mod": "claude-usage", "props": { "view": "strip" } }`.

The sidebar pieces are copies of Herdr's own `main` layout and `workspace-chrome` mod (from Herdr 0.1.18), in `herdr/`. Herdr resets edits to its shipped files, which is why they're installed under new names. After a Herdr update changes those originals, the copies may need refreshing.

`install.sh` copies the mod into `~/.config/herdr-app/mods/claude-usage`, because a symlinked mod folder doesn't draw its icons. Run it again after pulling.

If your Claude Code folder isn't `~/.claude` (or `$CLAUDE_CONFIG_DIR`), write `~/.config/herdr-app/claude-usage.json`:

```json
{ "claude_dir": "~/somewhere/.claude" }
```

## What it touches

- **Reads** Claude Code's files: the transcript of each Claude Code agent running in Herdr (`~/.claude/projects/**/<session>.jsonl`, for its context size), `~/.claude/sessions/<pid>.json` (which session each running Claude Code is in) and Claude Code's settings files (for the auto-compact window). It reads only the bytes added since it last looked.
- **Runs** `sh`, `find`, `wc`, `tail`, `head` and `awk` (through its own `scan.sh` and `scan.awk`), `cat` for its cache, `ls` when an agent's session can't be found from its process, and `ps` to read an agent's auto-compact setting from its environment.
- **Writes** one file, `~/.config/herdr-app/claude-usage.cache.json`: how far it has read each live agent's transcript and its last context size, so a restart doesn't read them again. Delete it any time.
- **Reads your Claude Code sign-in** to ask for your limits: on macOS with `security find-generic-password -s "Claude Code-credentials"` (the Keychain may ask you to allow this once), elsewhere from `~/.claude/.credentials.json`. The token is sent only to `api.anthropic.com` and is never stored, shown or logged. It never refreshes the token; Claude Code does that.
- **Fetches** `https://api.anthropic.com/api/oauth/usage` at most once every 2 minutes (every 5 minutes after an error; it answers HTTP 429 when asked too often). It is not a documented public API, so it may change or stop answering. Without a sign-in, the limit bars are left out and CONTEXT still works.

[RECIPE.md](RECIPE.md) has the full brief. Icons are from [Lucide](https://lucide.dev) (ISC).
