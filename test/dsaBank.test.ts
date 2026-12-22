// Checks the DSA question bank: format rules always, and answers by running the Python when available.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { DSA_BANK } from '../src/dsa/bank';
import { BLANK, TOPICS } from '../src/dsa/types';

const topicIds = new Set(TOPICS.map((t) => t.id));

function findPython(): string | undefined {
  for (const cmd of ['python3', 'python', 'py']) {
    const r = spawnSync(cmd, ['--version'], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0 && /Python 3/.test(`${r.stdout}${r.stderr}`)) return cmd;
  }
  return undefined;
}

const python = findPython();

function run(src: string): { status: number | null; stdout: string; stderr: string } {
  const r = spawnSync(python!, ['-I', '-c', src], { encoding: 'utf8', timeout: 5000, windowsHide: true });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

test('bank: format rules', () => {
  const ids = new Set<string>();
  for (const q of DSA_BANK) {
    const where = `question ${q.id}`;
    assert.ok(!ids.has(q.id), `${where}: duplicate id`);
    ids.add(q.id);
    assert.ok(topicIds.has(q.topic), `${where}: unknown topic`);
    assert.ok(q.prompt.trim() && q.explanation.trim() && q.correct.trim(), `${where}: empty text`);
    assert.equal(q.wrong.length, 3, `${where}: needs 3 wrong answers`);
    const all = [q.correct, ...q.wrong].map((s) => s.trim());
    assert.equal(new Set(all).size, 4, `${where}: answers must be distinct`);
    if (q.kind === 'fill') {
      assert.equal(q.code?.split(BLANK).length, 2, `${where}: fill code needs exactly one ${BLANK}`);
      assert.ok(q.test?.trim(), `${where}: fill needs a test`);
    } else {
      assert.ok(!q.code?.includes(BLANK), `${where}: only fill questions may contain ${BLANK}`);
    }
    if (q.kind === 'output' || q.kind === 'spotBug') assert.ok(q.code, `${where}: needs code`);
  }
});

test('bank: size and topic coverage', () => {
  assert.ok(DSA_BANK.length >= 100, `expected at least 100 questions, got ${DSA_BANK.length}`);
  for (const t of TOPICS) {
    const n = DSA_BANK.filter((q) => q.topic === t.id).length;
    assert.ok(n >= 8, `${t.name}: only ${n} questions`);
  }
});

test('bank: "what does it print" answers match real Python output', { skip: !python && 'Python 3 not found' }, () => {
  for (const q of DSA_BANK.filter((x) => x.kind === 'output')) {
    const r = run(q.code!);
    assert.equal(r.status, 0, `${q.id}: code failed\n${r.stderr}`);
    const out = r.stdout.replace(/\r\n/g, '\n').trim();
    assert.equal(out, q.correct, `${q.id}: prints ${JSON.stringify(out)}`);
    assert.ok(!q.wrong.includes(out), `${q.id}: a wrong answer matches the output`);
  }
});

test('bank: fill-in-the-blank, correct passes and every wrong answer fails', { skip: !python && 'Python 3 not found' }, () => {
  for (const q of DSA_BANK.filter((x) => x.kind === 'fill')) {
    const withChoice = (choice: string) => `${q.code!.replace(BLANK, choice)}\n\n${q.test}\n`;
    const ok = run(withChoice(q.correct));
    assert.equal(ok.status, 0, `${q.id}: correct answer fails\n${ok.stderr}`);
    for (const w of q.wrong) {
      const bad = run(withChoice(w));
      assert.notEqual(bad.status, 0, `${q.id}: wrong answer "${w}" passes the test`);
    }
  }
});
