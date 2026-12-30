# Changelog

## [0.7.0] - 2026-12-30

### Added

- `report` skill: the order and parts of a report or hand-back.
- `report-check`, run by a `PostToolUse` hook on report files: heading length, the "For you" section, the first section, figure captions and numbers against named sources.
- Hand-back hook on `SubagentHandback` and `SubagentStop`: an agent whose brief names `State:`, `For you:`, `Next:` and `File:` ends its report on those lines, and is refused once otherwise.
- npm dependencies markdown-it and parse5, which Claude Code installs with the plugin.

### Changed

- The plugin keeps one job: reports and hand-backs.
- The Codex plugin reads `hooks/codex.json`, which registers no hooks. Codex gets the `report` skill only.

### Removed

The checks on the previous reply (paragraph, sentence, list item and block length, buried lead, prose table) now run in [curt](https://github.com/NovusEdge/curt).

- All hosts: the per-prompt guidance block. curt's session-start rules carry one line on reply structure.
- All hosts: the check on the previous reply in this plugin, `limits.json` and the `readable-responses.json` override files. Override files you wrote are no longer read.
- The `de-slopify` skill. It did not move; the closest skill in curt is `anti-slop`.
- Claude Code: the `UserPromptSubmit` hook. Updating the plugin is enough.
- Codex CLI plugin: the `UserPromptSubmit` hook. Updating the plugin is enough.
- Codex CLI installer: `install.py --codex`. The copy it made keeps running until you delete it. Remove the `UserPromptSubmit` entry that names `readable-responses` from `CODEX_HOME/hooks.json` (default `~/.codex`), then delete `CODEX_HOME/readable-responses` and the `CODEX_HOME/skills/de-slopify` link if it points into `CODEX_HOME/readable-responses`.
- Hermes Agent: the whole plugin. Run `hermes plugins remove readable-responses`.

## [0.6.0] - 2026-12-07

### Changed

- The injected guidance asks for substance first and an ending on the last point, with no pivot phrases or recaps, one use per metaphor, and examples only the subject fits.
- de-slopify lists the passage-level patterns from Tahi Gichigi's "12 red flags of AI writing", with its threshold: one or two prove nothing, five or more together usually mean generated text passed on unread.

## [0.5.0] - 2026-10-12

### Added

- Hermes Agent plugin in `.hermes-plugin/`: per-prompt guidance and the previous-reply review through `pre_llm_call`. Install it with `hermes plugins install NovusEdge/readable-responses --enable`.
- `node hooks/check.js --json` for hosts that pass message text instead of a transcript.
- `$HERMES_HOME/readable-responses.json` (default `~/.hermes`) as a limits source.

### Changed

- The guidance asks for connected prose in short answers, and scannable structure past about 150 words and in documents.

### Fixed

- A limits file holding valid JSON that is not an object, such as `null`, no longer breaks the hook; it is skipped.

## [0.4.0] - 2026-10-09

### Added

- Codex plugin manifest at `.codex-plugin/plugin.json`, sharing the skill and `hooks/hooks.json` with the Claude plugin. Installs with `codex plugin add`; `install.py --codex` stays as an alternative, and using both runs the hook twice.
- Description on the Claude marketplace manifest, so `claude plugin validate --strict` passes.

## [0.3.0] - 2026-09-24

### Changed

- Replaced mandatory sentence and paragraph caps with contextual review signals.
- Removed automatic table requirements and instructions to rewrite every future reply.
- Added tone guidance that preserves meaning, evidence, uncertainty, author voice, and the user's requested format. Progress updates can state the next action without inventing a finding.
- Reframed hook findings as passages to inspect. Detection thresholds and configuration precedence remain compatible.

### Added

- Bundled the `de-slopify` editing skill, its review references, and Codex metadata. The skill now ships under the same version as the plugin.
- Codex installation of the bundled skill, preserving existing personal copies and unrelated hooks.
- Regression coverage for advisory notices and skill installation.

### Fixed

- Validate existing Codex hook JSON before replacing installed files.

## [0.2.1] - 2026-09-16

- Removed the duplicate hook declaration from the Claude plugin manifest.

## [0.2.0] - 2026-09-16

- Added checks for the injected rules and support for Codex CLI transcripts and installation.

[0.3.0]: https://github.com/NovusEdge/readable-responses/releases/tag/v0.3.0
[0.2.1]: https://github.com/NovusEdge/readable-responses/releases/tag/v0.2.1
[0.2.0]: https://github.com/NovusEdge/readable-responses/releases/tag/v0.2.0
