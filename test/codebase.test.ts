import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildPrompt, parseQuestions, snippet, trimForPrompt } from '../src/codebase/aiQuestions';
import { AiSource, CodebaseDeps, CodebaseService, hashContent } from '../src/codebase/codebaseService';
import { structureQuestions } from '../src/codebase/structureQuiz';
import { FileSymbols } from '../src/codebase/types';
import type { KeyValueStore } from '../src/dsa/dsaService';

class MemoryStore implements KeyValueStore {
  data = new Map<string, unknown>();
  get<T>(key: string): T | undefined {
    return structuredClone(this.data.get(key)) as T | undefined;
  }
  update(key: string, value: unknown): Promise<void> {
    this.data.set(key, structuredClone(value));
    return Promise.resolve();
  }
}

function seeded(seed = 7): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const FILE = `export function total(items) {
  let sum = 0;
  for (const i of items) {
    if (i.qty <= 0) continue;
    sum += i.price * i.qty;
  }
  return sum;
}`;

const GOOD_REPLY = `Sure! Here you go:
\`\`\`json
{"questions":[
  {"question":"What does \`total\` do with items whose qty is 0?","lines":[4,4],"showSnippet":false,
   "correct":"Skips them","wrong":["Throws an error","Counts them at price","Stops the loop"],"explanation":"Line 4 continues past them."},
  {"question":"What does \`total\` return for an empty list?","lines":[1,8],"showSnippet":true,
   "correct":"0","wrong":["undefined","null","NaN"],"explanation":"sum starts at 0."},
  {"question":"broken","correct":"a","wrong":["b","c"]},
  {"question":"dup answers","lines":[1,2],"correct":"same","wrong":["same","x","y"]}
]}
\`\`\``;

// ---------- prompt and parsing ----------

test('prompt numbers lines and flags truncation', () => {
  const p = buildPrompt('src/cart.ts', FILE);
  assert.match(p, /File: src\/cart\.ts\n/);
  assert.match(p, /\n {3}4\| {5}if \(i\.qty <= 0\) continue;\n/);
  const big = Array.from({ length: 900 }, (_, i) => `line ${i}`).join('\n');
  assert.match(buildPrompt('big.ts', big), /only the first part is shown/);
  assert.equal(trimForPrompt(big).lineCount, 400);
});

test('parseQuestions keeps valid questions and drops broken ones', () => {
  const qs = parseQuestions(GOOD_REPLY, 8);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].correct, 'Skips them');
  assert.deepEqual(qs[0].lines, [4, 4]);
  assert.equal(qs[0].showSnippet, false);
  assert.equal(qs[1].showSnippet, true);
  assert.deepEqual(parseQuestions('no json here', 8), []);
  assert.deepEqual(parseQuestions('{"questions": "nope"}', 8), []);
});

test('parseQuestions clamps line ranges and refuses long snippets', () => {
  const reply = JSON.stringify({
    questions: [
      { question: 'q1', lines: [50, 2], showSnippet: true, correct: 'a', wrong: ['b', 'c', 'd'], explanation: '' },
      { question: 'q2', lines: [1, 40], showSnippet: true, correct: 'a', wrong: ['b', 'c', 'd'], explanation: '' },
    ],
  });
  const [q1, q2] = parseQuestions(reply, 30);
  assert.deepEqual(q1.lines, [2, 30]);
  assert.equal(q1.showSnippet, false, '29 lines is too long to show');
  assert.equal(q2.showSnippet, false);
  assert.equal(snippet(FILE, [1, 2]), 'export function total(items) {\n  let sum = 0;');
});

// ---------- no-AI questions ----------

const INDEX: FileSymbols[] = [
  {
    file: 'src/cart.ts',
    symbols: [
      { name: 'Cart', kind: 'class', container: null, line: 3 },
      { name: 'addItem', kind: 'method', container: 'Cart', line: 5 },
      { name: 'checkout', kind: 'method', container: 'Cart', line: 9, calls: ['chargeCard', 'sendReceipt'] },
      { name: 'totalPrice', kind: 'function', container: null, line: 20, calls: ['roundMoney'] },
    ],
  },
  { file: 'src/pay.ts', symbols: [{ name: 'chargeCard', kind: 'function', container: null, line: 1 }, { name: 'refund', kind: 'function', container: null, line: 9 }] },
  { file: 'src/mail.ts', symbols: [{ name: 'sendReceipt', kind: 'function', container: null, line: 1 }, { name: 'Mailer', kind: 'class', container: null, line: 5 }, { name: 'queueMail', kind: 'method', container: 'Mailer', line: 6 }] },
  { file: 'src/util.ts', symbols: [{ name: 'roundMoney', kind: 'function', container: null, line: 1 }, { name: 'slugify', kind: 'function', container: null, line: 4 }, { name: 'retryLater', kind: 'function', container: null, line: 8 }] },
  { file: 'src/user.ts', symbols: [{ name: 'User', kind: 'class', container: null, line: 1 }, { name: 'rename', kind: 'method', container: 'User', line: 2 }, { name: 'deactivate', kind: 'method', container: 'User', line: 4 }, { name: 'loadUser', kind: 'function', container: null, line: 9 }] },
];

test('structure questions have exactly one right answer', () => {
  for (let seed = 1; seed < 40; seed++) {
    const qs = structureQuestions(INDEX, ['src/cart.ts'], seeded(seed), 4);
    assert.ok(qs.length >= 3, `seed ${seed}: only ${qs.length} questions`);
    for (const q of qs) {
      assert.equal(new Set([q.correct, ...q.wrong]).size, 4, q.prompt);
      const cart = INDEX[0].symbols;
      if (q.prompt.startsWith('Which file defines')) {
        assert.equal(q.correct, 'src/cart.ts');
        const name = /`(.+)`/.exec(q.prompt)![1];
        for (const w of q.wrong) assert.ok(!INDEX.find((f) => f.file === w)!.symbols.some((s) => s.name === name));
      } else if (q.prompt.startsWith('Which of these is a method of')) {
        const own = cart.filter((s) => s.container === 'Cart').map((s) => s.name);
        assert.ok(own.includes(q.correct));
        for (const w of q.wrong) assert.ok(!own.includes(w), `${w} is a Cart method`);
      } else if (q.prompt.includes('call directly')) {
        const caller = cart.find((s) => q.prompt.includes(`\`${s.name}\``))!;
        assert.ok(caller.calls!.includes(q.correct));
        for (const w of q.wrong) assert.ok(!caller.calls!.includes(w) && w !== caller.name);
      } else if (q.prompt.startsWith('Which of these is defined in')) {
        const here = cart.map((s) => s.name);
        assert.ok(here.includes(q.correct));
        for (const w of q.wrong) assert.ok(!here.includes(w));
      } else {
        assert.fail(`unexpected question: ${q.prompt}`);
      }
    }
  }
});

test('structure questions need enough of a codebase for wrong answers', () => {
  assert.deepEqual(structureQuestions(INDEX.slice(0, 1), ['src/cart.ts'], seeded()), []);
});

// ---------- service ----------

function makeDeps(files: Record<string, string>, ai: AiSource | undefined, over: Partial<CodebaseDeps> = {}): CodebaseDeps & { logs: string[] } {
  const logs: string[] = [];
  return {
    store: new MemoryStore(),
    readFile: async (f) => files[f],
    pickAi: async () => ai,
    structureIndex: async () => INDEX,
    maxAutoRunsPerHour: () => 6,
    log: (m) => logs.push(m),
    rand: seeded(3),
    now: () => 1_000_000,
    logs,
    ...over,
  };
}

test('service: AI questions are queued, served newest first and answered', async () => {
  const files = { 'src/cart.ts': FILE };
  let prompts = 0;
  const ai: AiSource = { label: 'Test AI', complete: async () => (prompts++, GOOD_REPLY) };
  let changes = 0;
  const svc = new CodebaseService(makeDeps(files, ai), () => changes++);
  assert.equal((await svc.view()).question, null);
  await svc.generate(['src/cart.ts'], true);
  assert.equal(prompts, 1);
  assert.ok(changes >= 2, 'reports "generating" then the result');
  const v = await svc.view();
  assert.equal(v.question?.source, 'Test AI');
  assert.equal(v.question?.prompt, 'What does `total` return for an empty list?', 'newest question first');
  assert.ok(v.question?.code?.startsWith('export function total'), 'snippet shown when allowed');
  assert.equal(v.queued, 1);
  const right = v.question!.choices.indexOf('0');
  const a = await svc.answer(v.question!.id, right);
  assert.equal(a.result?.correctIndex, right);
  assert.deepEqual(a.today, { answered: 1, correct: 1 });
  assert.equal((await svc.next()).question?.prompt, 'What does `total` do with items whose qty is 0?');
});

test('service: questions about a file that changed are dropped as stale', async () => {
  const files: Record<string, string> = { 'src/cart.ts': FILE };
  const svc = new CodebaseService(makeDeps(files, { label: 'AI', complete: async () => GOOD_REPLY }), () => {});
  await svc.generate(['src/cart.ts'], false);
  files['src/cart.ts'] = FILE.replace('<= 0', '< 0');
  const v = await svc.view();
  assert.equal(v.question, null);
  assert.equal(v.queued, 0);
});

test('service: falls back to no-AI questions when the AI fails, and says so', async () => {
  const files = Object.fromEntries(INDEX.map((f) => [f.file, `// ${f.file}`]));
  const deps = makeDeps(files, { label: 'Flaky AI', complete: async () => Promise.reject(new Error('offline')) });
  const svc = new CodebaseService(deps, () => {});
  await svc.generate(['src/cart.ts'], false);
  const v = await svc.view();
  assert.equal(v.question?.source, 'code structure');
  assert.equal(v.question?.codeChoices, true);
  assert.match(v.message ?? '', /Flaky AI could not write questions \(offline\)/);
  assert.ok(deps.logs.some((l) => l.includes('offline')));
});

test('service: no AI at all still produces questions', async () => {
  const files = Object.fromEntries(INDEX.map((f) => [f.file, `// ${f.file}`]));
  const svc = new CodebaseService(makeDeps(files, undefined), () => {});
  await svc.generate(['src/cart.ts'], true);
  assert.ok((await svc.view()).queued >= 2);
});

test('service: automatic runs are rate limited, manual runs are not', async () => {
  let calls = 0;
  const deps = makeDeps({ 'a.ts': 'x' }, { label: 'AI', complete: async () => (calls++, '{}') }, { maxAutoRunsPerHour: () => 2 });
  const svc = new CodebaseService(deps, () => {});
  for (let i = 0; i < 4; i++) await svc.generate(['a.ts'], true);
  assert.equal(calls, 2);
  await svc.generate(['a.ts'], false);
  assert.equal(calls, 3);
});

test('service: a reported question is removed', async () => {
  const svc = new CodebaseService(makeDeps({ 'src/cart.ts': FILE }, { label: 'AI', complete: async () => GOOD_REPLY }), () => {});
  await svc.generate(['src/cart.ts'], false);
  const first = await svc.view();
  const after = await svc.report(first.question!.id);
  assert.notEqual(after.question?.id, first.question!.id);
  assert.equal(after.queued, 0);
});

test('service: state survives a reload', async () => {
  const deps = makeDeps({ 'src/cart.ts': FILE }, { label: 'AI', complete: async () => GOOD_REPLY });
  const svc = new CodebaseService(deps, () => {});
  await svc.generate(['src/cart.ts'], false);
  const v1 = await svc.view();
  const v2 = await new CodebaseService(deps, () => {}).view();
  assert.deepEqual(v2.question, v1.question);
  assert.equal(hashContent('a\r\nb'), hashContent('a\nb'), 'line endings do not make questions stale');
});

// ---------- hook ----------

test('hook ignores Meanwhile\'s own claude -p runs', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'meanwhile-test-'));
  const r = spawnSync(process.execPath, [path.resolve('hooks/meanwhile-hook.js'), 'claude'], {
    input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 'x' }),
    env: { ...process.env, MEANWHILE_HOME: home, MEANWHILE_INTERNAL: '1' },
  });
  assert.equal(r.status, 0);
  assert.ok(!fs.existsSync(path.join(home, 'events.jsonl')));
});
