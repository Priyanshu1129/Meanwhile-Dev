import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { connectClaude, disconnectClaude, isClaudeConnected } from '../src/bridge/claudeAdapter';
import { addMeanwhileHooks, hasMeanwhileHooks, removeMeanwhileHooks } from '../src/bridge/claudeSettings';
import { EventLog } from '../src/bridge/eventLog';
import { AgentEvent, normalize, parseLine, RawEvent } from '../src/bridge/events';
import { isInside } from '../src/bridge/paths';
import { SessionTracker } from '../src/bridge/sessionTracker';

const CMD = 'node "C:/Users/me/.meanwhile/meanwhile-hook.js" claude';

function raw(over: Partial<RawEvent>): RawEvent {
  return { v: 1, ts: 1000, agent: 'claude', event: 'Stop', sessionId: 's1', cwd: '/w', tool: null, filePath: null, detail: null, ...over };
}

function ev(kind: AgentEvent['kind'], ts: number, over: Partial<AgentEvent> = {}): AgentEvent {
  return { ts, agent: 'claude', kind, sessionId: 's1', cwd: '/w', filePath: null, ...over };
}

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'meanwhile-test-'));
}

// ---------- events ----------

test('parseLine accepts hook output and rejects junk', () => {
  assert.equal(parseLine(''), undefined);
  assert.equal(parseLine('not json'), undefined);
  assert.equal(parseLine('{"agent":"claude","event":"Stop"}'), undefined); // no ts
  const r = parseLine('{"v":1,"ts":5,"agent":"claude","event":"Stop","sessionId":"a","cwd":"/x"}');
  assert.equal(r?.event, 'Stop');
  assert.equal(r?.tool, null);
});

test('normalize maps Claude and Cursor events', () => {
  assert.equal(normalize(raw({ event: 'UserPromptSubmit' }))?.kind, 'started');
  assert.equal(normalize(raw({ event: 'Stop' }))?.kind, 'done');
  assert.equal(normalize(raw({ event: 'Notification', detail: 'permission_prompt' }))?.kind, 'needsInput');
  assert.equal(normalize(raw({ event: 'Notification', detail: 'idle_prompt' }))?.kind, 'done');
  assert.equal(normalize(raw({ agent: 'cursor', event: 'beforeSubmitPrompt' }))?.kind, 'started');
  assert.equal(normalize(raw({ agent: 'cursor', event: 'stop' }))?.kind, 'done');
  assert.equal(normalize(raw({ agent: 'unknown' })), undefined);
  assert.equal(normalize(raw({ event: 'SomethingNew' })), undefined);
});

test('normalize only reports edits for edit tools', () => {
  const edit = normalize(raw({ event: 'PostToolUse', tool: 'Edit', filePath: '/w/a.ts' }));
  assert.equal(edit?.kind, 'fileEdited');
  assert.equal(edit?.filePath, '/w/a.ts');
  const read = normalize(raw({ event: 'PostToolUse', tool: 'Read', filePath: '/w/a.ts' }));
  assert.equal(read?.kind, 'activity');
  assert.equal(read?.filePath, null);
});

// ---------- session tracker ----------

test('tracker follows a turn: start, edit, permission, done', () => {
  const t = new SessionTracker(60_000);
  assert.equal(t.summary().state, 'idle');
  t.apply(ev('started', 1000));
  assert.deepEqual([t.summary().state, t.summary().since], ['working', 1000]);
  t.apply(ev('fileEdited', 2000, { filePath: '/w/a.ts' }));
  t.apply(ev('fileEdited', 2500, { filePath: '/w/a.ts' }));
  assert.deepEqual(t.summary().editedFiles, ['/w/a.ts']);
  t.apply(ev('needsInput', 3000));
  assert.equal(t.summary().state, 'needsInput');
  t.apply(ev('activity', 4000));
  assert.equal(t.summary().state, 'working');
  assert.equal(t.summary().since, 1000, 'turn start is kept after approval');
  t.apply(ev('done', 5000));
  assert.equal(t.summary().state, 'idle');
});

test('tracker ignores notifications after the turn ended', () => {
  const t = new SessionTracker(60_000);
  t.apply(ev('started', 1));
  t.apply(ev('done', 2));
  t.apply(ev('needsInput', 3));
  assert.equal(t.summary().state, 'idle');
});

test('tracker prefers a session that needs you over one that is working', () => {
  const t = new SessionTracker(60_000);
  t.apply(ev('started', 1, { sessionId: 'a' }));
  t.apply(ev('started', 2, { sessionId: 'b', agent: 'cursor' }));
  t.apply(ev('needsInput', 3, { sessionId: 'a' }));
  t.apply(ev('activity', 4, { sessionId: 'b', agent: 'cursor' }));
  assert.deepEqual([t.summary().state, t.summary().agent], ['needsInput', 'claude']);
});

test('tracker treats silent sessions as idle', () => {
  const t = new SessionTracker(1000);
  t.apply(ev('started', 0));
  t.expire(500);
  assert.equal(t.summary().state, 'working');
  t.expire(2000);
  assert.equal(t.summary().state, 'idle');
});

// ---------- paths ----------

test('isInside handles Windows casing, backslashes and git-bash paths', () => {
  assert.ok(isInside('C:\\Work\\App\\src', 'c:/work/app', 'win32'));
  assert.ok(isInside('/c/Work/App', 'C:\\Work\\App\\', 'win32'));
  assert.ok(!isInside('C:\\Work\\App2', 'C:\\Work\\App', 'win32'));
  assert.ok(!isInside('/home/a/App', '/home/a/app', 'linux'));
  assert.ok(isInside('/home/a/app/x', '/home/a/app', 'linux'));
});

// ---------- Claude settings merge ----------

test('adding hooks keeps the user settings and hooks intact', () => {
  const user = {
    model: 'opus',
    permissions: { allow: ['Bash(ls)'] },
    hooks: { Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }] },
  };
  const out = addMeanwhileHooks(user, CMD) as any;
  assert.equal(out.model, 'opus');
  assert.deepEqual(out.permissions, user.permissions);
  assert.equal(out.hooks.Stop.length, 2);
  assert.equal(out.hooks.Stop[0].hooks[0].command, 'say done');
  assert.equal(out.hooks.PostToolUse[0].matcher, '*');
  assert.ok(hasMeanwhileHooks(out));
  assert.equal((user.hooks.Stop as unknown[]).length, 1, 'input not mutated');
});

test('adding twice does not duplicate', () => {
  const twice = addMeanwhileHooks(addMeanwhileHooks({}, CMD), CMD) as any;
  assert.equal(twice.hooks.Stop.length, 1);
});

test('removing restores the original settings exactly', () => {
  const user = {
    theme: 'dark',
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }],
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'check.sh' }] }],
    },
  };
  assert.deepEqual(removeMeanwhileHooks(addMeanwhileHooks(user, CMD)), user);
  assert.deepEqual(removeMeanwhileHooks(addMeanwhileHooks({ a: 1 }, CMD)), { a: 1 });
  // A group shared with someone else's hook keeps their hook.
  const shared = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine' }, { type: 'command', command: CMD }] }] } };
  assert.deepEqual(removeMeanwhileHooks(shared), { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine' }] }] } });
});

test('connect/disconnect on a real file with backup, and refusing broken JSON', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify({ model: 'opus' }));
  connectClaude(CMD, file);
  assert.ok(isClaudeConnected(file));
  assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.meanwhile-backup`, 'utf8')), { model: 'opus' });
  assert.ok(disconnectClaude(file));
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { model: 'opus' });
  assert.equal(disconnectClaude(file), false);

  fs.writeFileSync(file, '{ broken');
  assert.throws(() => connectClaude(CMD, file), /left it unchanged/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{ broken');
});

// ---------- hook script + event log, end to end ----------

test('hook script writes a privacy-safe event line that the log reader picks up', async () => {
  const home = tmpDir();
  const script = path.resolve('hooks/meanwhile-hook.js');
  const lines: string[] = [];
  const log = new EventLog(path.join(home, 'events.jsonl'), (l) => lines.push(...l), 50);
  log.start(false);

  const payload = {
    hook_event_name: 'PostToolUse',
    session_id: 'abc',
    cwd: 'C:\\Work\\App',
    tool_name: 'Edit',
    tool_input: { file_path: 'C:\\Work\\App\\src\\a.ts', old_string: 'SECRET', new_string: 'SECRET2' },
    prompt: 'my private prompt',
  };
  const r = spawnSync(process.execPath, [script, 'claude'], {
    input: JSON.stringify(payload),
    env: { ...process.env, MEANWHILE_HOME: home },
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.length, 0, 'hook prints nothing');

  log.read();
  log.stop();
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('SECRET') && !lines[0].includes('private'), 'no code or prompt text recorded');
  const e = normalize(parseLine(lines[0])!);
  assert.deepEqual(
    { kind: e?.kind, sessionId: e?.sessionId, filePath: e?.filePath },
    { kind: 'fileEdited', sessionId: 'abc', filePath: 'C:\\Work\\App\\src\\a.ts' },
  );
});

test('hook script exits cleanly on garbage input', () => {
  const home = tmpDir();
  const r = spawnSync(process.execPath, [path.resolve('hooks/meanwhile-hook.js'), 'claude'], {
    input: 'not json at all',
    env: { ...process.env, MEANWHILE_HOME: home },
  });
  assert.equal(r.status, 0);
});

test('event log handles split writes and truncation', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'events.jsonl');
  const lines: string[] = [];
  const log = new EventLog(file, (l) => lines.push(...l), 10_000);
  log.start(false);
  fs.appendFileSync(file, '{"a":1}\n{"b":');
  log.read();
  assert.deepEqual(lines, ['{"a":1}']);
  fs.appendFileSync(file, '2}\n');
  log.read();
  assert.deepEqual(lines, ['{"a":1}', '{"b":2}']);
  fs.writeFileSync(file, '{"c":3}\n');
  log.read();
  assert.deepEqual(lines, ['{"a":1}', '{"b":2}', '{"c":3}']);
  log.stop();
});
