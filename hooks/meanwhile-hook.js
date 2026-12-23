#!/usr/bin/env node
// Meanwhile hook: records AI agent lifecycle events for the Meanwhile VS Code extension.
//
// Usage (from an agent's hook config):  node "<path>/meanwhile-hook.js" <agent>
// The agent passes a JSON payload on stdin. We append one small line to
// ~/.meanwhile/events.jsonl and exit.
//
// Rules: never block or break the agent. Always exit 0, print nothing,
// and never record prompt text or file contents.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// Meanwhile itself runs `claude -p` to write codebase questions; those runs must not show up as agent activity.
if (process.env.MEANWHILE_INTERNAL === '1') process.exit(0);

const agent = process.argv[2] || 'unknown';
const chunks = [];
let size = 0;
let finished = false;

function finish() {
  if (finished) return;
  finished = true;
  try {
    record(Buffer.concat(chunks).toString('utf8'));
  } catch (_) {
    // Swallow everything: the agent must never see an error from us.
  }
  process.exit(0);
}

function pick(obj, keys) {
  for (const k of keys) {
    if (obj && typeof obj[k] === 'string' && obj[k]) return obj[k];
  }
  return null;
}

function record(text) {
  let p = {};
  try {
    p = JSON.parse(text) || {};
  } catch (_) {
    p = {};
  }
  const toolInput = (p.tool_input && typeof p.tool_input === 'object') ? p.tool_input : {};
  const roots = Array.isArray(p.workspace_roots) ? p.workspace_roots : [];
  const rec = {
    v: 1,
    ts: Date.now(),
    agent,
    event: pick(p, ['hook_event_name', 'hookEventName']) || 'unknown',
    sessionId: pick(p, ['session_id', 'conversation_id', 'sessionId']),
    cwd: pick(p, ['cwd']) || (typeof roots[0] === 'string' ? roots[0] : null) || process.cwd(),
    tool: pick(p, ['tool_name', 'toolName']),
    filePath: pick(toolInput, ['file_path', 'notebook_path']) || pick(p, ['file_path']),
    detail: pick(p, ['notification_type']),
  };
  const dir = process.env.MEANWHILE_HOME || path.join(os.homedir(), '.meanwhile');
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'events.jsonl'), JSON.stringify(rec) + '\n');
}

process.stdin.on('data', (c) => {
  if (size < 1_000_000) {
    chunks.push(c);
    size += c.length;
  }
});
process.stdin.on('end', finish);
process.stdin.on('error', finish);
// Safety net: never hang the agent if stdin is never closed.
setTimeout(finish, 2000).unref();
