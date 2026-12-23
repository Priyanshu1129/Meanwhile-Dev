import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { addCursorHooks, COPILOT_EVENTS, copilotHookFile, CURSOR_EVENTS, hasCursorHooks, removeCursorHooks } from '../src/bridge/cursorSettings';
import { normalize, parseLine, RawEvent } from '../src/bridge/events';

const CMD = 'node "C:/Users/me/.meanwhile/meanwhile-hook.js" cursor';
const HOOK = path.resolve('hooks/meanwhile-hook.js');

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'meanwhile-agents-'));
}

function runHook(args: string[], payload: unknown, home: string): { status: number | null; stdout: string; lines: string[] } {
  const r = spawnSync(process.execPath, [HOOK, ...args], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    env: { ...process.env, MEANWHILE_HOME: home },
    encoding: 'utf8',
  });
  const file = path.join(home, 'events.jsonl');
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean) : [];
  return { status: r.status, stdout: r.stdout, lines };
}

function raw(over: Partial<RawEvent>): RawEvent {
  return { v: 1, ts: 1, agent: 'copilot', event: 'postToolUse', sessionId: 's', cwd: '/w', tool: null, filePath: null, detail: null, ...over };
}

// ---------- Cursor hooks.json ----------

test('cursor: adding keeps other hooks, sets version, and is idempotent', () => {
  const user = { version: 1, hooks: { afterFileEdit: [{ command: 'prettier --write' }] } };
  const out = addCursorHooks(user, CMD) as any;
  assert.equal(out.version, 1);
  assert.deepEqual(out.hooks.afterFileEdit, [{ command: 'prettier --write' }, { command: CMD }]);
  for (const e of CURSOR_EVENTS) assert.ok(out.hooks[e].some((h: any) => h.command === CMD), e);
  assert.ok(hasCursorHooks(out));
  assert.deepEqual(addCursorHooks(out, CMD), out, 'adding twice changes nothing');
  assert.equal(addCursorHooks({}, CMD).version, 1);
});

test('cursor: removing restores the original file', () => {
  const user = { version: 1, hooks: { stop: [{ command: 'say done' }] }, other: true };
  assert.deepEqual(removeCursorHooks(addCursorHooks(user, CMD)), user);
  assert.ok(!hasCursorHooks(user));
  assert.throws(() => addCursorHooks([], CMD), /not a JSON object/);
});

test('copilot: hook file passes the event name to the script', () => {
  const file = copilotHookFile((e) => `node "x/meanwhile-hook.js" copilot ${e}`) as any;
  assert.equal(file.version, 1);
  assert.deepEqual(Object.keys(file.hooks), COPILOT_EVENTS);
  assert.equal(file.hooks.agentStop[0].command, 'node "x/meanwhile-hook.js" copilot agentStop');
  assert.equal(file.hooks.agentStop[0].type, 'command');
});

// ---------- adapters on real files ----------

test('adapters connect and disconnect each agent in a temporary home', async () => {
  const home = tmp();
  const saved = { ...process.env };
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  process.env.CLAUDE_CONFIG_DIR = path.join(home, '.claude');
  process.env.COPILOT_HOME = path.join(home, '.copilot');
  process.env.MEANWHILE_HOME = path.join(home, '.meanwhile');
  try {
    const { ADAPTERS, cursorHooksPath, copilotHookPath } = await import('../src/bridge/agents');
    fs.mkdirSync(path.dirname(cursorHooksPath()), { recursive: true });
    fs.writeFileSync(cursorHooksPath(), JSON.stringify({ version: 1, hooks: { stop: [{ command: 'mine' }] } }));

    for (const a of ADAPTERS) {
      assert.equal(a.isConnected(), false, a.id);
      a.connect();
      assert.equal(a.isConnected(), true, a.id);
      // Commands are stored inside JSON strings, so the quote after the script path is escaped.
      assert.ok(fs.readFileSync(a.configPath(), 'utf8').includes(`meanwhile-hook.js\\" ${a.id}`), `${a.id} command names the agent`);
    }
    assert.ok(fs.existsSync(`${cursorHooksPath()}.meanwhile-backup`), 'cursor file backed up');

    for (const a of ADAPTERS) {
      assert.equal(a.disconnect(), true, a.id);
      assert.equal(a.isConnected(), false, a.id);
      assert.equal(a.disconnect(), false, `${a.id}: nothing left to remove`);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(cursorHooksPath(), 'utf8')), { version: 1, hooks: { stop: [{ command: 'mine' }] } });
    assert.ok(!fs.existsSync(copilotHookPath()), 'copilot file deleted');
  } finally {
    process.env = saved;
  }
});

// ---------- hook script with each agent's payload ----------

test('hook: Cursor payload is labelled cursor even via Claude hooks, and gets a "continue" reply', () => {
  const home = tmp();
  const r = runHook(['claude'], { hook_event_name: 'beforeSubmitPrompt', conversation_id: 'c1', workspace_roots: ['/w'], prompt: 'secret' }, home);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '{"continue":true}');
  const e = parseLine(r.lines[0])!;
  assert.deepEqual([e.agent, e.event, e.sessionId, e.cwd], ['cursor', 'beforeSubmitPrompt', 'c1', '/w']);
  assert.ok(!r.lines[0].includes('secret'));

  const edit = runHook(['cursor'], { hook_event_name: 'afterFileEdit', conversation_id: 'c1', workspace_roots: ['/w'], file_path: '/w/a.ts', edits: [{ old_string: 'x' }] }, home);
  assert.equal(edit.stdout, '{}');
  assert.equal(normalize(parseLine(edit.lines[1])!)?.kind, 'fileEdited');
});

test('hook: Copilot camelCase payload with the event name as an argument', () => {
  const home = tmp();
  const r = runHook(['copilot', 'postToolUse'], { sessionId: 'p1', cwd: '/w', timestamp: 1, toolName: 'replace_string_in_file', toolArgs: JSON.stringify({ filePath: '/w/b.ts', oldString: 'SECRET' }) }, home);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '', 'Copilot hooks print nothing');
  assert.ok(!r.lines[0].includes('SECRET'));
  const ev = normalize(parseLine(r.lines[0])!)!;
  assert.deepEqual([ev.agent, ev.kind, ev.sessionId, ev.filePath], ['copilot', 'fileEdited', 'p1', '/w/b.ts']);

  const stop = runHook(['copilot', 'agentStop'], { sessionId: 'p1', cwd: '/w', stopReason: 'end_turn' }, home);
  assert.equal(normalize(parseLine(stop.lines[1])!)?.kind, 'done');
});

test('hook: garbage input still exits 0 for every agent', () => {
  for (const agent of ['claude', 'cursor', 'copilot']) {
    assert.equal(runHook([agent], 'not json', tmp()).status, 0, agent);
  }
});

// ---------- normalisation ----------

test('normalize: Copilot events and edit tools', () => {
  assert.equal(normalize(raw({ event: 'userPromptSubmitted' }))?.kind, 'started');
  assert.equal(normalize(raw({ event: 'agentStop' }))?.kind, 'done');
  assert.equal(normalize(raw({ event: 'sessionEnd' }))?.kind, 'done');
  assert.equal(normalize(raw({ event: 'postToolUse', tool: 'create_file', filePath: '/w/c.ts' }))?.kind, 'fileEdited');
  assert.equal(normalize(raw({ event: 'postToolUse', tool: 'read_file', filePath: '/w/c.ts' }))?.kind, 'activity');
  assert.equal(normalize(raw({ event: 'postToolUse', tool: 'edit', filePath: null }))?.kind, 'activity', 'no path, no edit');
  // The broad Copilot tool pattern does not apply to Claude's tool names.
  assert.equal(normalize(raw({ agent: 'claude', event: 'PostToolUse', tool: 'WebFetchCreate', filePath: '/x' }))?.kind, 'activity');
});

test('normalize: Cursor shell and MCP calls count as activity', () => {
  assert.equal(normalize(raw({ agent: 'cursor', event: 'afterShellExecution' }))?.kind, 'activity');
  assert.equal(normalize(raw({ agent: 'cursor', event: 'afterMCPExecution' }))?.kind, 'activity');
});
