# Readable Responses

A `report` skill that gives the order and parts of a report, and two Claude Code hooks that hold agents to it. One checks written report files. The other holds subagents to a four-line hand-back.

The guidance added to every prompt and the check on the previous reply moved to [curt](https://github.com/NovusEdge/curt). The `de-slopify` skill and the Hermes Agent plugin were removed from this plugin. See the [changelog](CHANGELOG.md) for what to clean up after an upgrade.

## Install

### Claude Code

```bash
/plugin marketplace add NovusEdge/readable-responses
/plugin install readable-responses@readable-responses
```

Restart Claude Code. Load the skill with `/readable-responses:report`. `/plugin disable readable-responses` turns off the skill and both hooks.

From a checkout, run `./install.py --local`.

The check parses with markdown-it and parse5. Claude Code installs them from `package-lock.json` when it installs or updates the plugin. A plugin loaded from a local folder gets no install, so run `npm ci` in the checkout first.

### Codex CLI

```bash
codex plugin marketplace add NovusEdge/readable-responses
codex plugin add readable-responses@readable-responses
```

Codex gets the skill as `$readable-responses:report`. It gets no hooks, so nothing checks report files or hand-backs there. `hooks/codex.json` is empty to stop Codex from loading the Claude Code hooks.

## Report skill

[skills/report/SKILL.md](skills/report/SKILL.md) covers the order of a results report, a status report and a hand-back, and the parts each one has.

## Hooks

| Event | Script | What it does |
|---|---|---|
| `PostToolUse` on `Write` and `Edit` | `hooks/report-hook.js` | Checks a report file and returns each failure to the agent |
| `PreToolUse` on `SubagentHandback` | `hooks/handback.js` | Denies a hand-back with the wrong ending, once |
| `SubagentStop` | `hooks/handback.js` | Does the same to the last message where that tool was not used |

### Report check

A Markdown or HTML file is a report when its first line (in HTML, the first line after the doctype) is `<!-- report: results -->` or `<!-- report: status -->`. No other file is checked. A report written through a shell command is not checked by the hook. By hand:

```bash
node hooks/report-check.js path/to/report.md
```

It exits 1 on a failure. The rules are in section 6 of the skill, and the thresholds are constants at the top of `hooks/report-check.js`.

### Hand-back

An agent is held only when its brief names all four labels, `State:`, `For you:`, `Next:` and `File:`. Its report must then end on those lines, and the file must exist. The hook refuses any other ending once and lets the second attempt through. An agent asked for anything else is never refused.

## Tests

```bash
npm ci
npm test
```

`tests/report.js` covers the report check and the hand-back hook on invented before-and-after report pairs. `tests/run.js` checks that the Claude and Codex manifests carry the same version. Neither needs a network or an agent session.

## Releases

See [CHANGELOG.md](CHANGELOG.md). A release bumps the version in both `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json`.

## License

MIT. See [LICENSE](LICENSE).
