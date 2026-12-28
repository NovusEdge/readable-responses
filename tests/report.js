#!/usr/bin/env node
// The report fixtures are invented before-and-after report pairs. Hooks are run
// through the commands and matchers in hooks.json, on stdin input in the shape
// of the Claude Code hooks reference.

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { checkReport } = require(path.join(ROOT, 'hooks', 'report-check.js'));
const FIXTURES = path.join(__dirname, 'fixtures');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'report-check-test-'));
const { hooks: HOOKS } = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks', 'hooks.json'), 'utf8'));

let failures = 0;

function assert(name, condition, detail) {
  if (condition) {
    console.log(`  ok   ${name}`);
    return;
  }
  failures++;
  console.log(`  FAIL ${name}`);
  if (detail) console.log(`       ${detail}`);
}

const reportPath = name => path.join(FIXTURES, 'report', name);
const rulesFor = file => checkReport(file)?.map(p => p.rule) ?? null;

function assertRules(name, file, expected) {
  const actual = rulesFor(file);
  assert(name, JSON.stringify(actual) === JSON.stringify(expected), JSON.stringify(checkReport(file)));
}

// A copy of a fixture with one change, beside the source file it names.
function variant(fixture, name, from, to) {
  const text = fs.readFileSync(reportPath(fixture), 'utf8');
  if (!text.match(from)) throw new Error(`${fixture} has nothing matching ${from}`);
  fs.copyFileSync(reportPath('status-source.md'), path.join(TMP, 'status-source.md'));
  const file = path.join(TMP, name);
  fs.writeFileSync(file, text.replace(from, to));
  return file;
}

// Runs every command hooks.json registers for the fixture's event, as Claude
// Code would, and returns the one verdict.
function hook(fixture, change) {
  const event = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'hooks', fixture), 'utf8'));
  change(event);
  const commands = (HOOKS[event.hook_event_name] ?? [])
    .filter(group => !group.matcher || new RegExp(`^(?:${group.matcher})$`).test(event.tool_name))
    .flatMap(group => group.hooks.map(h => h.command));
  if (!commands.length) throw new Error(`no hook is registered for ${fixture}`);
  const verdicts = commands.map(command => {
    const run = spawnSync('sh', ['-c', command], {
      input: JSON.stringify(event),
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PLUGIN_DATA: path.join(TMP, 'data') },
    });
    if (run.status !== 0) throw new Error(run.stderr);
    return run.stdout ? JSON.parse(run.stdout) : null;
  });
  return verdicts.find(Boolean) ?? null;
}

console.log('report-check');

assertRules('rebuilt results page passes', reportPath('results-textbook.html'), []);
assertRules('log-form results page fails', reportPath('results-original.html'), ['heading-length', 'for-you-missing', 'first-section']);
assertRules('rebuilt status page passes, numbers checked against its source', reportPath('status-owner.html'), []);
assertRules('log-form status page fails', reportPath('status-original.html'), ['heading-clause', 'heading-length', 'for-you-missing']);
assertRules('markdown report fails on its one sentence heading', reportPath('results-textbook.md'), ['heading-clause']);
assertRules(
  'markdown report passes with the heading cut to a label',
  variant('results-textbook.md', 'label.md', '5. Ovens differ too, with one caution', '5. Ovens differ'),
  []
);
assertRules(
  'a status page read as a results report has "For you" in the wrong place',
  variant('status-owner.html', 'kind.html', 'report: status', 'report: results'),
  ['for-you-place']
);
assertRules(
  'a marker after the doctype is found',
  variant('status-original.html', 'doctype.html', /^(.*report.*\n)(<!DOCTYPE html>)/i, '$2\n$1'),
  ['heading-clause', 'heading-length', 'for-you-missing']
);
assertRules(
  'a figure that loses its caption fails',
  variant('status-owner.html', 'caption.html', /<figcaption>.*?<\/figcaption>/s, ''),
  ['figure-caption']
);
assertRules(
  'a contents list does not move "For you"',
  variant('status-owner.html', 'nav.html', '<main class="page">', '<main class="page"><nav><h2>On this page</h2></nav>'),
  []
);
assertRules(
  'list items are counted as separate words',
  variant('status-owner.html', 'items.html', '<div class="note">', `<ul>${'<li>word</li>'.repeat(61)}</ul><div class="note">`),
  ['first-section']
);
assertRules(
  'prose before the first section of a status report counts',
  variant('status-owner.html', 'opening.html', '<p class="meta">', `<p>${'word '.repeat(61)}</p><p class="meta">`),
  ['first-section']
);

// Each sentence is added to the page whose source holds 18452, 0.9364, 4.2,
// 840, 1900, 76, 135, 400, 1450, 317 and 2093.
const NUMBER_CASES = [
  ['a multiplier on a sourced number passes', '4.2x faster', []],
  ['a number split by markup passes', '18,<b>452</b> records', []],
  ['a percentage of a sourced fraction passes', '93.64% of records', []],
  ['dates, times, versions and references pass', 'On 2027-04-19 at 16:45, 26 and 27 April 2027, May 3, 2027, release 2.14.1, PR #7788', []],
  ['an unsourced number with a unit fails', '999ms', ['999ms']],
  ['an unsourced size fails', '77GB', ['77GB']],
  ['an unsourced decimal is reported whole', '31.5x', ['31.5x']],
];
for (const [name, sentence, refused] of NUMBER_CASES) {
  const file = variant('status-owner.html', 'number.html', '<h2>6. Reference</h2>', `<h2>6. Reference</h2><p>${sentence}</p>`);
  const shown = checkReport(file).map(p => p.where.split(' under ')[0]);
  assert(name, JSON.stringify(shown) === JSON.stringify(refused), JSON.stringify(checkReport(file)));
}

{
  const run = spawnSync('node', [path.join(ROOT, 'hooks', 'report-check.js'), reportPath('results-original.html')], { encoding: 'utf8' });
  assert('the command exits 1 and prints one line per failure', run.status === 1 && run.stdout.trim().split('\n').length === 3, `${run.status} ${run.stdout}${run.stderr}`);
}

{
  const write = file => hook('post-tool-use-write.json', e => {
    e.tool_input.file_path = file;
    e.tool_response.filePath = file;
  });
  const verdict = write(reportPath('results-textbook.md'));
  assert('writing a failing report blocks with the failure', verdict?.decision === 'block' && verdict.reason.includes('heading-clause'), JSON.stringify(verdict));

  const notes = path.join(TMP, 'notes.md');
  fs.writeFileSync(notes, '# Notes\n\nThe marker is:\n\n```\n<!-- report: results -->\n```\n\n## A heading that is a whole sentence, with a clause\n');
  assert('a notes file that only quotes the marker is left alone', write(notes) === null);
}

const report = path.join(TMP, 'report.md');
fs.writeFileSync(report, 'findings\n');
const ENDING = `State: The check is built.\nFor you: nothing\nNext: Review the pull request.\nFile: ${report}`;
const GOOD = `Done.\n\n\`\`\`\n${ENDING}\n\`\`\``;
const BAD = `${ENDING}\nLet me know if you want more.`;
const ASKING = 'Audit the logs. End on four lines: State:, For you:, Next:, File:.';

// The agent's transcript, where Claude Code puts it, opening on the brief.
const SESSION = path.join(TMP, 'session.jsonl');
const AGENT = path.join(TMP, 'session', 'subagents', 'agent-def456.jsonl');
fs.mkdirSync(path.dirname(AGENT), { recursive: true });
function brief(text) {
  const entries = [
    { type: 'user', message: { role: 'user', content: text } },
    { type: 'user', isMeta: true, message: { role: 'user', content: 'State: For you: Next: File:' } },
  ];
  fs.writeFileSync(AGENT, entries.map(e => JSON.stringify(e)).join('\n') + '\n');
}

const stop = (message, change = {}) =>
  hook('subagent-stop.json', e => Object.assign(e, { transcript_path: SESSION, agent_transcript_path: AGENT, last_assistant_message: message }, change));
const handback = message =>
  hook('pre-tool-use-handback.json', e => Object.assign(e, { transcript_path: SESSION, tool_input: { message } }));

brief('Return the findings as a JSON array.');
assert('an agent asked for another format keeps its answer', stop('[{"file":"a.js","line":3}]') === null);
assert('and so does its SubagentHandback', handback('[{"file":"a.js","line":3}]') === null);
stop('Report sent.');

brief(ASKING);
assert('a hand-back ending on the four lines stops', stop(GOOD) === null);
assert(
  'bold, bulleted, linked and capitalised lines are accepted',
  stop(`- **State:** built.\n- **For You:** nothing\n- Next: review.\n- File: [report](${report}).`) === null
);
{
  const first = stop(BAD);
  assert('text after the four lines is refused', first?.decision === 'block' && first.reason.includes('File: <absolute path'), JSON.stringify(first));
  assert('the second stop passes', stop(BAD, { stop_hook_active: true }) === null);
}
{
  const verdict = stop(GOOD.replace(report, path.join(TMP, 'absent.md')));
  assert('a report file that does not exist is refused', verdict?.reason.includes('does not exist'), JSON.stringify(verdict));
}
{
  const first = handback(BAD);
  assert('a bad SubagentHandback is denied', first?.hookSpecificOutput.permissionDecision === 'deny', JSON.stringify(first));
  assert('the retry is let through', handback(BAD) === null);
  assert('closing text after a hand-back is not judged', stop('Report sent.') === null);
}
{
  assert('a good SubagentHandback is let through', handback(GOOD) === null);
  assert('its closing text is not judged', stop('Report sent.') === null);
  const resumed = handback(BAD);
  assert('a resumed agent is judged afresh', resumed?.hookSpecificOutput.permissionDecision === 'deny', JSON.stringify(resumed));
}

fs.rmSync(TMP, { recursive: true, force: true });

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
