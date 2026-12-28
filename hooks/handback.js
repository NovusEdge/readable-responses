#!/usr/bin/env node
// Holds a subagent's report to four closing lines, refusing once. Only an agent
// whose brief names the four labels is held: a refused agent replaces its answer
// with its next one, so an agent that was asked for its own format, such as JSON,
// must never be refused.
//
// Claude Code delivers the report two ways. With the SubagentHandback tool (auto
// mode) it is that call's tool_input.message, and SubagentStop then sees only
// the closing text. Without the tool it is SubagentStop's
// last_assistant_message. A marker file records that the tool was used, so the
// stop that follows is not judged a second time.

const fs = require('fs');
const os = require('os');
const path = require('path');

const LABELS = ['State', 'For you', 'Next', 'File'];

// The brief is the first user entry of the agent's transcript that the harness
// did not add itself. An unreadable transcript counts as not asked.
function askedForEnding(transcript) {
  let entries;
  try {
    entries = fs.readFileSync(transcript, 'utf8').split('\n');
  } catch {
    return false;
  }
  for (const line of entries) {
    if (!line) continue;
    const { type, isMeta, message } = JSON.parse(line);
    if (type !== 'user' || isMeta) continue;
    const { content } = message;
    const brief = typeof content === 'string' ? content : content.map(block => block.text ?? '').join('\n');
    return LABELS.every(label => new RegExp(`\\b${label}:`, 'i').test(brief));
  }
  return false;
}

function problemWith(report = '') {
  const lines = report
    .split('\n')
    .map(line => line.replace(/\*\*/g, '').replace(/^\s*[-*]\s+/, '').trim())
    .filter(line => line && !line.startsWith('```'));
  const ending = lines.slice(-LABELS.length);
  const values = LABELS.map((label, i) => ending[i]?.match(new RegExp(`^${label}:\\s*(\\S.*)$`, 'i'))?.[1]);
  if (values.includes(undefined)) return 'The report does not end on the four lines.';

  const value = values.at(-1).replace(/\.$/, '');
  const link = value.match(/\]\(([^)]+)\)/);
  const file = link ? link[1] : value.replace(/^`|`$/g, '').replace(/\.$/, '');
  if (!path.isAbsolute(file)) return `"File: ${file}" is not an absolute path.`;
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile() || !stat.size) return `"File: ${file}" does not exist or is empty.`;
  return null;
}

const instruction = problem => [
  problem,
  'Your caller receives only your next report, so send your whole previous answer again, then end on exactly these lines, one sentence each:',
  'State: <where the task stands>',
  'For you: <the decision, or "nothing">',
  'Next: <one action>',
  'File: <absolute path of the full report>',
  'If you cannot write the file, send the previous answer again in full, unchanged.',
].join('\n');

function markerFor({ session_id, agent_id }) {
  const dir = process.env.CLAUDE_PLUGIN_DATA || path.join(os.tmpdir(), 'readable-responses');
  return path.join(dir, `handback-${session_id}-${agent_id}`.replace(/[^\w.-]/g, '_'));
}

function beforeHandback(event) {
  if (event.tool_name !== 'SubagentHandback') return null;
  const marker = markerFor(event);
  const isRetry = fs.existsSync(marker);
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, '');
  if (isRetry) return null;

  // PreToolUse gives the session transcript only. The agent's own sits beside it.
  const transcript = path.join(event.transcript_path.replace(/\.jsonl$/, ''), 'subagents', `agent-${event.agent_id}.jsonl`);
  const problem = askedForEnding(transcript) && problemWith(event.tool_input?.message);
  if (!problem) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `${instruction(problem)}\nThen call SubagentHandback again.`,
    },
  };
}

function atStop(event) {
  const marker = markerFor(event);
  if (fs.existsSync(marker)) {
    // Removed so that a resumed agent's next report is judged afresh.
    fs.rmSync(marker);
    return null;
  }
  if (event.stop_hook_active || !askedForEnding(event.agent_transcript_path)) return null;
  const problem = problemWith(event.last_assistant_message);
  return problem ? { decision: 'block', reason: instruction(problem) } : null;
}

function review(event) {
  if (event.hook_event_name === 'PreToolUse') return beforeHandback(event);
  if (event.hook_event_name === 'SubagentStop') return atStop(event);
  return null;
}

try {
  const verdict = review(JSON.parse(fs.readFileSync(0, 'utf8')));
  if (verdict) process.stdout.write(JSON.stringify(verdict) + '\n');
} catch (error) {
  // Exit 1 is a non-blocking hook error: the agent goes on and the failure shows.
  console.error(`hand-back check did not run: ${error.message}`);
  process.exitCode = 1;
}
