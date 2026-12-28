# Readable Responses

Readability guidance and the `de-slopify` editing skill. The hook flags passages worth checking; the skill helps revise prose while preserving meaning, useful detail, and the author's voice.

Works with Claude Code, Codex CLI, and Hermes Agent.

## Quickstart

### Claude Code

```bash
/plugin marketplace add NovusEdge/readable-responses
/plugin install readable-responses@readable-responses
```

Restart Claude Code. Use `/readable-responses:de-slopify` to review or edit text. Turn the plugin off with `/plugin disable readable-responses`.

Or from a checkout: `./install.py --local`.

### Codex CLI, as a plugin

From the Nimble Fox team marketplace, which is private to the `nimble-fox-ai` organization:

```bash
codex plugin marketplace add nimble-fox-ai/agent-plugins
codex plugin add readable-responses@nimble-fox
```

Or straight from this repository, whose `.codex-plugin/plugin.json` is the Codex manifest:

```bash
codex plugin marketplace add NovusEdge/readable-responses
codex plugin add readable-responses@readable-responses
```

Codex does not trust a plugin's hooks on install. Review and trust the `UserPromptSubmit` hook with `/hooks` in the CLI, or Codex skips it. The skill is available at once as `$readable-responses:de-slopify`.

What carries over:

| Part | Claude Code | Codex plugin |
|---|---|---|
| `skills/de-slopify` | yes | yes, same files, no copy |
| `hooks/hooks.json` | yes | no; Codex reads `hooks/codex.json`, which holds the `UserPromptSubmit` hook only and uses `CLAUDE_PLUGIN_ROOT` |
| `skills/report` | yes | yes, without the check or its hooks |
| `hooks/inject.js` | raw stdout | raw stdout, which Codex adds as developer context |
| agents, commands | none shipped | none shipped |

The plugin and `./install.py --codex` do not combine. The plugin replaces the installer: with both, the hook runs twice and the skill appears twice. If you move to the plugin, remove the installer's `UserPromptSubmit` entry from `CODEX_HOME/hooks.json` and its `CODEX_HOME/skills/de-slopify` link. The installer stays for Codex setups that cannot use plugin marketplaces.

The plugin reads limits from `CODEX_HOME/readable-responses.json` like the installer does. Codex's newer portable `plugin.json` (with `$schema`) is not used: codex-cli 0.153.4 loaded its skills but not its hooks.

### Codex CLI, with the installer

The installer copies the hook and bundled skill under `CODEX_HOME/readable-responses` and registers the hook:

```bash
git clone https://github.com/NovusEdge/readable-responses
./readable-responses/install.py --codex
```

`CODEX_HOME` defaults to `~/.codex`. Restart Codex and use `$de-slopify` to review or edit text. Remove this plugin's `UserPromptSubmit` entry from `CODEX_HOME/hooks.json` to disable the hook; the skill remains available independently.

The installer exposes the bundled skill through `CODEX_HOME/skills/de-slopify`. An existing personal skill there or in `~/.agents/skills` is preserved, and the installer prints the bundled copy's path for comparison. Later installs update a link managed by this installer.

The installer preserves every other hook in that file. Running it twice replaces the entry rather than adding a second one.

`install.py` needs Python 3 and the standard library only. The hook itself runs on Node.

### Hermes Agent

```bash
hermes plugins install NovusEdge/readable-responses --enable
```

The plugin runs `hooks/check.js` with `node`, from `PATH` or the copy Hermes installs in `~/.hermes/node`. Restart open Hermes sessions after installing. Turn the plugin off with `hermes plugins disable readable-responses`.

## What it does

On Claude Code and Codex, a `UserPromptSubmit` hook reads the transcript. On Hermes, a `pre_llm_call` hook takes the previous reply from the conversation history and passes it to `check.js --json`. Either way the checker takes the last assistant turn, strips code and quotes from it, and measures six things:

| Signal | Default threshold |
|------|---------------|
| wall of text | paragraph over 70 words |
| long sentence | sentence over 35 words |
| long list item | bullet or numbered item over 70 words |
| unbroken block | more than 6 prose lines with no break |
| buried lead | first sentence opens with an intent or setup phrase |
| prose table | 3 or more consecutive `Label: value` lines outside a list |

These are review thresholds, not output limits. A progress update can trigger the opener check, and a long sentence may be necessary to retain a condition. Findings quote the passage and its measured shape:

```
READABILITY REVIEW for your previous message:
  long sentence - 68 words (over 35) - "The deployment pipeline currently builds the container image on every push..."
```

The accompanying guidance asks the agent to inspect the passage in context and change only what improves clarity. It does not require a rewrite, a shorter answer, or a response to the notice. The user's requested format takes precedence.

`prose table` catches the hand-rolled shape only, three or more labelled lines in a row. A comparison spread across flowing sentences goes unreported. That miss is deliberate, because the broader heuristic fires on ordinary prose.

## Writing guidance and de-slopify

Lead with the answer when it is known; a progress update can state the next action. Short answers are connected prose. A reply past about 150 words, or any document, gets scannable structure: one idea per paragraph, headers for sections, lists for parallel items or steps, and tables when shared fields help a comparison.

When editing, preserve facts, qualifications, examples, opinions, jokes, and rhythm. Remove empty promotion, staged revelations, honesty narration, and repeated conclusions while keeping real corrections and the evidence behind them. Do not invent experiences or stronger claims to make text sound more natural.

The bundled [de-slopify skill](skills/de-slopify/SKILL.md) adds guidance for technical documentation, blogs, and portfolio pages. Ask for a review to get findings or a rewrite to change the text. It ships under this plugin's release version, with no separate version counter.

## Reports and hand-backs

Claude Code only. The [report skill](skills/report/SKILL.md) gives the order and parts of a report. Two hooks hold agents to it.

**Report check.** A Markdown or HTML file is a report when its first line (in HTML, the first line after the doctype) is `<!-- report: results -->` or `<!-- report: status -->`. No other file is checked. After a Write or Edit of a report, the hook returns each failure to the agent. A report written through a shell command is not checked. By hand:

```bash
node hooks/report-check.js path/to/report.md
```

It exits 1 on a failure. The rules are in section 6 of the skill, and the thresholds are constants at the top of `hooks/report-check.js`.

**Hand-back.** An agent is held only when its brief names all four labels, `State:`, `For you:`, `Next:` and `File:`. Its report must then end on those lines, and the file must exist. The hook refuses any other ending once and lets the second attempt through. It reads `SubagentHandback` calls where Claude Code provides that tool, and the last message otherwise. An agent asked for anything else is never refused.

Turning the plugin off turns both hooks off.

The check parses with markdown-it and parse5. Claude Code installs them from `package-lock.json` when it installs or updates the plugin. A plugin loaded from a local folder gets no install, so run `npm ci` in the checkout first.

## Tuning

`limits.json` ships the defaults. Override them per project or per user:

| File | Scope |
|------|-------|
| `.readable-responses.json` in `CLAUDE_PROJECT_DIR`, or the current directory | this repository |
| `$HERMES_HOME/readable-responses.json` (default `~/.hermes`) | Hermes user settings |
| `~/.claude/readable-responses.json` | every project, Claude Code |
| `CODEX_HOME/readable-responses.json` | Codex user settings |
| `limits.json` in the plugin | the shipped defaults |

The project file wins, followed by Hermes user settings, Claude user settings, Codex user settings, and the defaults. A file may set one key and inherit the rest:

```json
{ "paragraphWords": 50 }
```

`maxReported` caps how many findings one report lists.

Editing `limits.json` in an installed plugin does not survive an update, because the plugin lives in the marketplace cache. A malformed override is ignored and the defaults apply, since a config error must never block a prompt.

The injected guidance quotes the resolved numbers used by the checker. Changing a threshold changes when a passage is flagged; it does not set a mandatory length for future replies.

## How the hosts differ

The checker is shared. Only the edges differ:

| | Claude Code | Codex CLI | Hermes Agent |
|---|---|---|---|
| config | plugin `hooks.json` | `~/.codex/hooks.json` | `.hermes-plugin/plugin.yaml` |
| hook | `UserPromptSubmit` | `UserPromptSubmit` | `pre_llm_call` |
| hook output | raw stdout | `hookSpecificOutput.additionalContext` JSON | `{"context": …}` from Python |
| previous reply | transcript `message.content[].text` | transcript `payload.content[].output_text` | `conversation_history`, passed to `check.js --json` |

`hooks/inject.js` takes `--codex` to switch the output format. The flag is explicit because the two hosts send overlapping stdin fields, so sniffing the payload would guess. The Hermes plugin does not use `inject.js`. It calls `check.js --json` from `.hermes-plugin/`.

## It composes with curt

The detector checks shape. [Curt](https://github.com/NovusEdge/curt) supplies additional prose and code lint signals; Readable Responses does not duplicate its word patterns. Both tools give contextual guidance rather than treating a lint match as proof of bad writing.

Run both. When curt is installed, this plugin reuses its `lastTurn` and `prosify` exports instead of parsing the transcript itself. Curt reads the Claude Code schema only, so a Codex rollout falls through to the built-in reader.

On Hermes, `check.js --json` receives message text, so curt's transcript reader is never used. If curt is installed under `~/.claude/plugins/marketplaces/curt` or `~/.hermes/plugins/curt`, the `--json` path reuses its `prosify` export.

## Why no PostToolUse tier

Curt registers `PostToolUse` to catch bad prose mid-turn, next to the tool result. That tier is wrong for a shape checker.

The message that carries the prose arrives after the last tool call. `PostToolUse` sees only the short preambles between tools, where a 70-word paragraph is rare. The tier would cost session state for deduplication and report almost nothing.

## Tests

```bash
npm test
```

This runs the three suites: `tests/run.js`, `tests/report.js` and the Hermes one. Run `npm ci` once first.

`tests/report.js` covers the report check and the hand-back hook, on invented before-and-after report pairs.

No network and no agent session. The suite writes synthetic transcript JSONL in both schemas, runs the hook as a subprocess, and asserts its output.

It covers the detectors, advisory output, config precedence, the `--codex` envelope, repeated installation, bundled skill discovery, and preservation of personal skills and other hooks.

The failure cases are a missing `transcript_path`, malformed stdin, a malformed config file, and a message that is all code fences.

`HOME` points at an empty directory for most cases, which forces the built-in transcript reader. One case runs against the real `HOME` and skips when curt is absent.

The Hermes plugin has its own suite:

```bash
python3 .hermes-plugin/test_plugin.py
```

It also needs no network or agent session: it runs node against the real `check.js` and loads the plugin the way Hermes does.

## Releases

See [CHANGELOG.md](CHANGELOG.md). Tags and GitHub releases version the hook and bundled skill together. `.hermes-plugin/plugin.yaml` carries its own `version`, which must be bumped with each release alongside the CHANGELOG.

## License

MIT. See [LICENSE](LICENSE).
