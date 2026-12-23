#!/usr/bin/env node
// Meanwhile hook: records AI agent lifecycle events for the Meanwhile VS Code extension.
//
// Usage (from an agent's hook config):  node "<path>/meanwhile-hook.js" <agent>
// where <agent> is claude, cursor or copilot. The agent passes a JSON payload on stdin.
// We append one small line to ~/.meanwhile/events.jsonl and exit.
//
// Rules: never block or break the agent. Always exit 0, never record prompt text or
// file contents, and print nothing except the minimal "carry on" reply some agents expect.
'use strict';

// Meanwhile itself runs `claude -p` to write codebase questions; those runs must not show up as agent activity.
if (process.env.MEANWHILE_INTERNAL === '1') process.exit(0);

const fs = require('fs');
const os = require('os');
const path = require('path');

const chunks = [];
let size = 0;
let finished = false;

function pick(obj, keys) {
  for (const k of keys) {
    if (obj && typeof obj[k] === 'string' && obj[k]) return obj[k];
  }
  return null;
}

function parse(text) {
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? v : {};
  } catch (_) {
    return {};
  }
}

/** Cursor can also run Claude Code's hooks; its payload gives it away. */
function looksLikeCursor(p) {
  return typeof p.cursor_version === 'string' || (typeof p.conversation_id === 'string' && Array.isArray(p.workspace_roots));
}

function record(p, agent, event) {
  // Tool arguments: Claude Code sends tool_input (object); Copilot sends toolArgs (object or JSON string).
  let args = p.tool_input || p.toolArgs || p.tool_args || {};
  if (typeof args === 'string') args = parse(args);
  const roots = Array.isArray(p.workspace_roots) ? p.workspace_roots : [];
  const rec = {
    v: 1,
    ts: Date.now(),
    agent,
    event,
    sessionId: pick(p, ['session_id', 'sessionId', 'conversation_id']),
    cwd: pick(p, ['cwd']) || (typeof roots[0] === 'string' ? roots[0] : null) || process.cwd(),
    tool: pick(p, ['tool_name', 'toolName']),
    filePath: pick(args, ['file_path', 'filePath', 'path', 'notebook_path']) || pick(p, ['file_path']),
    detail: pick(p, ['notification_type']),
  };
  const dir = process.env.MEANWHILE_HOME || path.join(os.homedir(), '.meanwhile');
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'events.jsonl'), JSON.stringify(rec) + '\n');
}

function finish() {
  if (finished) return;
  finished = true;
  let agent = process.argv[2] || 'unknown';
  let event = 'unknown';
  try {
    const p = parse(Buffer.concat(chunks).toString('utf8'));
    if (looksLikeCursor(p)) agent = 'cursor';
    event = pick(p, ['hook_event_name', 'hookEventName']) || process.argv[3] || 'unknown';
    record(p, agent, event);
  } catch (_) {
    // Swallow everything: the agent must never see an error from us.
  }
  // Cursor may read a reply from some hooks; an explicit "carry on" is always safe.
  if (agent === 'cursor') {
    try {
      process.stdout.write(event === 'beforeSubmitPrompt' ? '{"continue":true}' : '{}');
    } catch (_) {
      // ignore
    }
  }
  process.exitCode = 0;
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
setTimeout(() => {
  finish();
  process.exit(0);
}, 2000).unref();
