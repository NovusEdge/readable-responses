#!/usr/bin/env node
// PostToolUse hook on Write and Edit. A "block" decision hands the reason to the
// model while its turn is still open; the file is already written.

const fs = require('fs');
const { checkReport, formatProblem } = require('./report-check.js');

function review(input) {
  const file = JSON.parse(input).tool_input?.file_path;
  if (!file || !/\.(md|html?)$/i.test(file)) return null;
  const problems = checkReport(file);
  if (!problems?.length) return null;
  return {
    decision: 'block',
    reason: [`report-check failed on ${file}. Fix these before the owner reads it:`, ...problems.map(formatProblem)].join('\n'),
  };
}

try {
  const verdict = review(fs.readFileSync(0, 'utf8'));
  if (verdict) process.stdout.write(JSON.stringify(verdict) + '\n');
} catch (error) {
  // Exit 1 is a non-blocking hook error: work goes on and the failure shows.
  console.error(`report-check did not run: ${error.message}`);
  process.exitCode = 1;
}
