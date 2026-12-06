# Claude usage

A strip of bars in Herdr's sidebar, just above Settings: how full the current agent's context is, and how much of the account's 5-hour and weekly Claude limits is used. Toasts warn at 80% and 95% of a limit, and when a limit will run out within 30 minutes.

## What you see

- **The strip**: a 128px block in the sidebar, on `chrome`, 12px side padding, 8px top, 10px bottom, 8px between rows. Its colors are fixed, not the theme's (the user's own Figma design, "Claude Usage Panel").
  - A 14px heading: Claude's program icon (Lucide `sparkle` in `ansi3` when Herdr has none) and "CLAUDE USAGE" in 10px white.
  - One 16px bar per row, with 8px corners on a `#696969` track. The label is on the left and the value on the right, both 10px white, 6px in from the ends. Text is in GohuFont 14 Nerd Font (or its Mono) when installed, else the UI font.
  - **CONTEXT**, filled in `#0087cb`: the focused agent's context, else the agent that replied last, as "325K / 1M". A 2px `#ffffffd9` line marks where it should next auto-compact.
  - **5-HOUR**, **WEEKLY**, then any per-model weekly limit by its model's name ("FABLE"), each with its percentage. The 5-hour bar also shows the time until it resets ("1h 33m"), in white at 70%, left of the percentage.
  - Limit bar color follows the percentage smoothly: green `#1f9d55` up to 35%, blending to yellow `#d4a106` at 60% and red `#d63c3c` at 85% and above.
- **Narrow sidebar** (under 160px wide): no heading, 10px side padding, 6px bars with no text. Each bar's tooltip says what it shows ("5-hour 42% · resets in 1h 33m", "context 325K / 1M · compacts near 567K").
- No limit bars without account limits (not signed in, sign-in expired, or the endpoint failing); CONTEXT stays.

## How it behaves

- Bar fills slide to a new width over 450ms, ease-out (`transition("width")`). The fill is never narrower than the bar is tall, so a small value still shows a round end. Nothing else animates and there is no redraw timer.
- Numbers refresh every 20 seconds: a listing of the live agents' transcripts, then only the bytes written since the last look. The account limits refresh every 2 minutes, or every 5 minutes after an error (the endpoint answers HTTP 429 when asked too often) or with an expired sign-in.
- When a limit passes 80%, and again at 95%, a toast says "Claude 5-hour limit at 86%" and when it resets (warning, then error level, 10 seconds). Each fires once per reset period and not again after a restart.
- **Forecast toast**: each fetch of the limits adds a (time, percent) sample, kept 3 hours in the shared state. The rate is the least-squares slope over the last 30 minutes for the 5-hour limit (at least 6 samples spanning 15 minutes) and the last 3 hours for weekly limits (6 samples over 45 minutes). A limit whose reset time moves, or whose percentage falls by 10 points or more, starts its samples over. When the slope says a limit runs out within 30 minutes, before its reset, a toast says "Claude 5-hour limit runs out around 5:24 pm" (warning, 12 seconds), once per reset period.

## Built from

- One mod, `mods/claude-usage/`, shown by a block in the `my-main` layout (`herdr/layouts/my-main.json`, id `claude-usage-strip`, `props { view: "strip" }`). `mod.json`: `place: "none"`, so nothing docks into a layout by itself.
- `main.js` draws `strip()` and runs a `Collector`. `data.js` collects, `forecast.js` keeps the limit samples and works out the forecast, `view.js` draws, `scan.sh` and `scan.awk` read transcripts.
- **One collector.** Copies of a mod share no module state, so every copy runs a `Collector`, but only the one holding the lease in shared `"claude-usage"` (`owner`, `beat`) works; the others draw from that shared value. A copy takes over a lease whose holder hasn't written for 100 seconds, and a closing copy (`close()`) hands it back at once. The collector writes only when something changed, or every 45 seconds to keep the lease, because each `setShared` redraws every mod in the window.
- **Agent to session.** For each agent in `agents()` with `app === "claude-code"` (or `program.key === "claude"`) and a local address, its terminal in `terminals()` gives `foreground.pid`, the running Claude Code. Claude Code writes `~/.claude/sessions/<pid>.json` with its `sessionId`, read with `readTextFile`. While Claude Code runs a tool the foreground can be the tool, so the last answer is kept. With no sessions file, the newest `*.jsonl` in the agent's project folder is used (`ls -t`; the folder is the cwd with every non-alphanumeric character as `-`).
- **Transcripts.** `scan.sh list <projects> <session ids…>` runs `find … -name '*.jsonl' ( -path */<id>.jsonl -o … ) -exec wc -c {} +`. `scan.sh read scan.awk <path> <offset> <size> …` pipes `tail -c +offset+1 | head -c size-offset` into `LC_ALL=C awk`, which prints `id model timestamp input output cache_read cache_write_5m cache_write_1h speed` per assistant line that has a usage object, and `#used <bytes>` counting only whole lines, so a line still being written is read next time. The collector keeps per transcript: the offset, the last model, and the context after the latest reply (input + cache read + cache writes + output). Up to 150 MB or 80 files go in one `exec`.
- **Context window**: 200K for Haiku 4.5 and older models, 1M otherwise, or the context itself if that's larger.
- **Compaction line** (`compactPoint()` in `data.js`): the auto-compact window from, highest first, `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in the agent's process environment (`ps eww`), `--autocompact`, `modelSettings.<model>.autoCompactWindow`, then `autoCompactWindow` (settings files: local over project over user). Without any of those, Claude Code's default: 400K on 1M models, otherwise the model's window. The line sits 33K below that window. `autoCompactEnabled: false`, `DISABLE_AUTO_COMPACT` or `DISABLE_COMPACT` removes it.
- **Cache.** That per-transcript state is saved to `claude-usage.cache.json` in the Herdr home (`{v: 3, root, files: {path: {o, m, c}}}`) at most every 2 minutes, and by a copy that closes while collecting. It's read back with `exec("cat")` (no 1 MiB limit) and written with `writeTextFile` against the text last read; if another copy wrote in between, it rereads and writes again. A cache for another Claude folder, or of another version, is ignored. Demo mode uses no cache.
- **Limits.** The sign-in is Claude Code's: on macOS `security find-generic-password -s "Claude Code-credentials" -w`, else `<claude dir>/.credentials.json`, both JSON with `claudeAiOauth.{accessToken, expiresAt, subscriptionType, rateLimitTier}`. `fetch("https://api.anthropic.com/api/oauth/usage", {headers: {Authorization: "Bearer …", "anthropic-beta": "oauth-2025-04-20"}})` returns `five_hour` and `seven_day` (`utilization`, `resets_at`), optional `seven_day_opus` / `seven_day_sonnet`, and `limits[]`, whose `weekly_scoped` entries name a model (`scope.model.display_name`, e.g. "Fable").
- Config, optional, `claude-usage.json` in the Herdr home: `{ "claude_dir": "~/.claude" }` (default `$CLAUDE_CONFIG_DIR`, else `~/.claude`), or `{ "demo": "<folder>" }` to show made-up data from `demo/make-demo.py`: agents.json, quota.json (with `demo_samples`, earlier fetches as `[minutes ago, percent]`, which the real response doesn't have) and transcripts.
- Herdr functions: `agents`, `terminals`, `focused`, `layout`, `fonts`, `theme`, `shared`, `setShared`, `notify`, `exec`, `readTextFile`, `writeTextFile`, `home`, `appHome`, `window`, and `fetch`.

## Watch out

- **Install by copying.** A symlinked mod folder loads its JavaScript but draws no icons. `install.sh` copies the files. The scripts are found at `<Herdr home>/mods/claude-usage/`, the `MOD` constant in `data.js`: rename both together.
- Transcripts are large (tens of MB for a long session). Never read them whole on every refresh, and not with `readTextFile` (1 MiB limit). Reading from a byte offset with `tail -c` keeps a refresh to milliseconds; the first read of a session reads it once.
- The usage on a line is the last `"usage":{` on it: it comes after the message content, and quotes inside content strings are escaped. Check `"type":"assistant"`; other line types carry no usage.
- The usage endpoint is not a documented API. Its shape has changed before and may again; anything missing is left out rather than shown as 0. Never refresh the OAuth token yourself: that rotates Claude Code's refresh token. An expired token waits for Claude Code to renew it.
- On macOS the first `security` call from Herdr may ask to allow Keychain access.
- `resets_at` has six fractional digits; trim to three before `new Date()`. There is no `Intl`: numbers are formatted by hand.
- `resets_at` comes back slightly different on every call (other microseconds, and sometimes just under the minute). Compare reset times rounded to the nearest minute (`resetKey`), or every fetch looks like a new window and the 80%/95% toasts would repeat.
- The quota's percentages are whole numbers and change in steps, so the forecast waits for 15 minutes (5-hour) or 45 minutes (weekly) of samples before it can warn.
- Background color can't be animated (`transition` takes only opacity, width, height, left and top), which is why bar colors follow the percentage instead of fading.
- Claude Code doesn't document the exact auto-compact trigger. The 33K margin fits the docs' two examples (400K → ~367K, 1M → ~967K); treat the line as approximate.
- A hot reload (saving a file, `install.sh`) doesn't call `close()`, so the old copy's lease looks alive and numbers stop for up to 100 seconds until a copy takes it over.
- A view that throws while drawing shows Herdr's "This view could not be rendered" box, but `herdr-app status` still lists no errors. Look at a `herdr-app shot` after every change.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/claude-usage` passes and `herdr-app status` shows no errors.
- The strip shows CONTEXT for the focused Claude Code agent, matching the latest assistant line of its `<id>.jsonl` (input + cache read + cache writes + output), and the account's limits as Claude Code's `/usage` reports them.
- With `{ "demo": … }` from `demo/make-demo.py`: the 5-hour bar is red at 86%, Weekly is green at 41%, Fable weekly is red at 96%; three toasts appear once (80%, 95%, runs out soon).
- Narrowing the sidebar under 160px turns the strip into thin bars whose tooltips carry the values.
