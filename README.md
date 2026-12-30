# Readable Responses

A `report` skill that gives the order and parts of a report, and two Claude Code hooks that hold agents to it. One checks written report files. The other holds subagents to a four-line hand-back.

The checks on the previous reply (paragraph, sentence, list item and block length, buried lead, prose table) now run in [curt](https://github.com/NovusEdge/curt). The per-prompt guidance block is removed, and curt's session-start rules carry one line on reply structure. The `de-slopify` skill and the Hermes Agent plugin were removed from this plugin. `de-slopify` did not move; the closest skill in curt is `anti-slop`. See the [changelog](CHANGELOG.md) for what to clean up after an upgrade.

## Install

### Claude Code

```bash
/plugin marketplace add NovusEdge/readable-responses
/plugin install readable-responses@readable-responses
```

Restart Claude Code. Load the skill with `/readable-responses:report`. `/plugin disable readable-responses` turns off the skill and both hooks.

From a checkout, run `npm ci`, then `./install.py --local`.

The check parses with markdown-it and parse5. Claude Code installs them from `package-lock.json` when it installs or updates the plugin. It does not do so for a local checkout.

### Codex CLI

```bash
codex plugin marketplace add NovusEdge/readable-responses
codex plugin add readable-responses@readable-responses
```

Codex gets the skill as `$readable-responses:report`. It gets no hooks, so nothing checks report files or hand-backs there. `hooks/codex.json` registers no hooks, which stops Codex from loading the Claude Code hooks. The check command in section 6 of the skill needs Claude Code.

## Report skill

[skills/report/SKILL.md](skills/report/SKILL.md) covers the order of a results report, a status report and a hand-back, and the parts each one has.

## Hooks

| Event | Script | What it does |
|---|---|---|
| `PostToolUse` on `Write` and `Edit` | `hooks/report-hook.js` | Checks a report file and returns each failure to the agent |
| `PreToolUse` on `SubagentHandback` | `hooks/handback.js` | Denies a hand-back with the wrong ending, once |
| `SubagentStop` | `hooks/handback.js` | Checks the agent's last message when it did not use `SubagentHandback` |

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
