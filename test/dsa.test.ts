import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DSA_STORE_KEY, DsaService, KeyValueStore } from '../src/dsa/dsaService';
import { dayKey, emptyProgress, grade, pickNext, recordAnswer, shuffledOrder, streakDays, topicProgress } from '../src/dsa/scheduler';
import { DsaQuestion } from '../src/dsa/types';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime();

function q(id: string, topic: DsaQuestion['topic'], difficulty: 1 | 2 | 3 = 1): DsaQuestion {
  return { id, topic, kind: 'concept', difficulty, prompt: id, correct: 'yes', wrong: ['a', 'b', 'c'], explanation: 'x' };
}

/** Deterministic pseudo-random numbers. */
function seeded(seed = 1): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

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

// ---------- grading ----------

test('grade: intervals grow 1, 3, then by ease; a wrong answer resets and returns soon', () => {
  let c = grade(undefined, true, T0);
  assert.equal(c.intervalDays, 1);
  c = grade(c, true, T0);
  assert.equal(c.intervalDays, 3);
  c = grade(c, true, T0);
  assert.ok(c.intervalDays >= 7, `third interval ${c.intervalDays}`);
  assert.equal(c.reps, 3);
  const w = grade(c, false, T0);
  assert.equal(w.reps, 0);
  assert.equal(w.lapses, 1);
  assert.ok(w.dueAt - T0 <= 15 * 60 * 1000, 'wrong answers come back within 15 minutes');
  assert.ok(w.ease < c.ease);
});

// ---------- picking ----------

test('pickNext: due reviews come before new questions', () => {
  const bank = [q('a', 'arrays'), q('b', 'arrays'), q('c', 'trees')];
  const p = emptyProgress();
  recordAnswer(p, 'a', false, T0); // due again in 10 minutes
  p.recent = [];
  assert.notEqual(pickNext(bank, p, T0 + 60_000, seeded()).id, 'a', 'not due yet');
  assert.equal(pickNext(bank, p, T0 + 11 * 60_000, seeded()).id, 'a', 'due now');
});

test('pickNext: new questions spread across topics, easiest first', () => {
  const bank = [q('a1', 'arrays', 1), q('a2', 'arrays', 3), q('t1', 'trees', 2), q('t2', 'trees', 1)];
  const p = emptyProgress();
  recordAnswer(p, 'a1', true, T0);
  p.recent = [];
  // arrays already has one seen question, so the next new one comes from trees, easiest first.
  assert.equal(pickNext(bank, p, T0, seeded()).id, 't2');
});

test('pickNext: never repeats a recent question when others exist', () => {
  const bank = [q('a', 'arrays'), q('b', 'arrays'), q('c', 'arrays')];
  const p = emptyProgress();
  for (const id of ['a', 'b', 'c']) recordAnswer(p, id, true, T0);
  for (let i = 0; i < 20; i++) {
    const next = pickNext(bank, p, T0 + 30 * DAY, seeded(i + 1));
    assert.notEqual(next.id, p.recent[p.recent.length - 1]);
    recordAnswer(p, next.id, true, T0 + 30 * DAY);
  }
});

test('pickNext: with everything learned, it practises ahead instead of failing', () => {
  const bank = [q('a', 'arrays'), q('b', 'trees')];
  const p = emptyProgress();
  recordAnswer(p, 'a', true, T0);
  recordAnswer(p, 'b', true, T0);
  assert.ok(['a', 'b'].includes(pickNext(bank, p, T0, seeded()).id));
});

test('shuffledOrder is a permutation', () => {
  for (let s = 1; s < 30; s++) {
    assert.deepEqual([...shuffledOrder(4, seeded(s))].sort(), [0, 1, 2, 3]);
  }
});

// ---------- stats ----------

test('streakDays counts consecutive days and survives until you play today', () => {
  const p = emptyProgress();
  recordAnswer(p, 'a', true, T0 - 2 * DAY);
  recordAnswer(p, 'a', true, T0 - DAY);
  assert.equal(streakDays(p, T0), 2, 'not played today yet: streak still alive');
  recordAnswer(p, 'a', false, T0);
  assert.equal(streakDays(p, T0), 3);
  assert.equal(streakDays(p, T0 + 2 * DAY), 0, 'missed a day');
  assert.equal(dayKey(T0), '2026-12-22');
});

test('topicProgress: readiness rises with correct answers in a row', () => {
  const bank = [q('a', 'arrays'), q('b', 'arrays')];
  const p = emptyProgress();
  const arrays = () => topicProgress(bank, p).find((t) => t.topic === 'arrays')!;
  assert.equal(arrays().readiness, 0);
  for (let i = 0; i < 3; i++) recordAnswer(p, 'a', true, T0 + i * DAY);
  assert.equal(arrays().mastered, 1);
  assert.equal(arrays().readiness, 0.5);
  assert.equal(topicProgress(bank, p).length, 1, 'topics without questions are hidden');
});

// ---------- service ----------

test('service: answer flow, persistence and resume', () => {
  const store = new MemoryStore();
  const bank = [q('a', 'arrays'), q('b', 'trees'), q('c', 'graphs')];
  const svc = new DsaService(store, bank, () => T0, seeded(3));
  const v1 = svc.view();
  assert.equal(v1.result, null);
  assert.equal(v1.question.choices.length, 4);
  assert.deepEqual(svc.view().question, v1.question, 'same question until answered');

  // Resuming in a new window shows the same question in the same order.
  const again = new DsaService(store, bank, () => T0, seeded(99)).view();
  assert.deepEqual(again.question, v1.question);

  const right = v1.question.choices.indexOf('yes');
  const answered = svc.answer(v1.question.id, right);
  assert.deepEqual(answered.result?.correctIndex, right);
  assert.equal(answered.today.answered, 1);
  assert.equal(answered.today.correct, 1);
  assert.equal(svc.answer(v1.question.id, 0).today.answered, 1, 'double answers are ignored');

  const v2 = svc.next();
  assert.notEqual(v2.question.id, v1.question.id);
  assert.equal(v2.seen, 1);
  assert.ok(store.data.has(DSA_STORE_KEY));
});

test('service: wrong answer is recorded and skipping does not count', () => {
  const store = new MemoryStore();
  const bank = [q('a', 'arrays'), q('b', 'trees')];
  const svc = new DsaService(store, bank, () => T0, seeded(5));
  const v = svc.view();
  const wrong = v.question.choices.findIndex((c) => c !== 'yes');
  const r = svc.answer(v.question.id, wrong);
  assert.notEqual(r.result?.chosen, r.result?.correctIndex);
  assert.equal(r.today.correct, 0);
  const skipped = svc.next();
  const after = svc.next();
  assert.equal(after.today.answered, 1, 'skip is not an answer');
  assert.notEqual(after.question.id, skipped.question.id);
});

test('service: survives a saved question that no longer exists', () => {
  const store = new MemoryStore();
  const p = emptyProgress();
  p.current = { id: 'removed', order: [0, 1, 2, 3], chosen: null };
  void store.update(DSA_STORE_KEY, p);
  const v = new DsaService(store, [q('a', 'arrays')], () => T0).view();
  assert.equal(v.question.id, 'a');
});
