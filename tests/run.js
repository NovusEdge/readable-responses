#!/usr/bin/env node
// A release bumps each host's manifest by hand. A missed one leaves that host on
// the old version.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const read = p => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
const claude = read('.claude-plugin/plugin.json');
const codex = read('.codex-plugin/plugin.json');

assert.strictEqual(codex.version, claude.version, 'codex manifest version differs from the claude manifest');
console.log('manifest versions match');
