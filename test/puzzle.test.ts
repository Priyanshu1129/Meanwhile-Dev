import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { KeyValueStore } from '../src/dsa/dsaService';
import { dayKey } from '../src/dsa/scheduler';
import { applyBitOp, BitOp, bitDistances, bitString } from '../src/puzzle/bitShift';
import { dailyPuzzle, generatePuzzle, kindForDay, puzzleNumber, shareText, stars } from '../src/puzzle/daily';
import { PuzzleService } from '../src/puzzle/puzzleService';
import { seededRandom } from '../src/puzzle/rng';
import { isSorted, reversalDistances, reverseSegment } from '../src/puzzle/sortMachine';
import { liveMoves, replay, RESET, UNDO } from '../src/webview/puzzle';

const DAY = 86_400_000;
const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime();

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

function nextDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => dayKey(T0 + i * DAY));
}

/** Independent check: does any sequence of fewer than `par` ops reach the target? */
function reachableWithin(start: number, target: number, ops: BitOp[], width: number, depth: number): boolean {
  if (start === target) return true;
  if (depth === 0) return false;
  return ops.some((op) => reachableWithin(applyBitOp(op, start, width), target, ops, width, depth - 1));
}

// ---------- basics ----------

test('seeded random is deterministic', () => {
  const a = seededRandom('x');
  const b = seededRandom('x');
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  assert.notEqual(seededRandom('x')(), seededRandom('y')());
});

test('bit operations stay within the width', () => {
  const w = 5;
  assert.equal(bitString(5, w), '00101');
  assert.equal(applyBitOp({ kind: 'shl' }, 0b10110, w), 0b01100);
  assert.equal(applyBitOp({ kind: 'shr' }, 0b10110, w), 0b01011);
  assert.equal(applyBitOp({ kind: 'rotl' }, 0b10110, w), 0b01101);
  assert.equal(applyBitOp({ kind: 'not' }, 0b10110, w), 0b01001);
  assert.equal(applyBitOp({ kind: 'inc' }, 0b11111, w), 0);
  assert.equal(applyBitOp({ kind: 'xor', mask: 0b01100 }, 0b10110, w), 0b11010);
  assert.equal(applyBitOp({ kind: 'and', mask: 0b01100 }, 0b10110, w), 0b00100);
  assert.equal(applyBitOp({ kind: 'or', mask: 0b01100 }, 0b10110, w), 0b11110);
});

test('reversal distances are right for small cases', () => {
  const d3 = reversalDistances(3);
  assert.equal(d3.size, 6);
  assert.equal(d3.get('1,2,3'), 0);
  assert.equal(d3.get('3,2,1'), 1);
  assert.equal(d3.get('2,1,3'), 1);
  assert.equal(d3.get('2,3,1'), 2);
  assert.equal(reversalDistances(7).size, 5040);
  assert.deepEqual(reverseSegment([1, 2, 3, 4, 5], 3, 1), [1, 4, 3, 2, 5]);
  assert.ok(isSorted([1, 2, 3]) && !isSorted([2, 1]));
});

// ---------- daily puzzles ----------

test('puzzle numbers and daily rotation', () => {
  assert.equal(puzzleNumber('2026-12-22'), 1);
  assert.equal(puzzleNumber('2027-01-01'), 11);
  assert.equal(puzzleNumber('2027-03-14'), 83, 'no DST drift');
  assert.equal(kindForDay('2026-12-22'), 'bitshift');
  assert.equal(kindForDay('2026-12-23'), 'sort');
  assert.equal(kindForDay('2026-12-24'), 'bitshift');
});

test('the same day always gives the same puzzle', () => {
  assert.deepEqual(dailyPuzzle('2027-02-01'), dailyPuzzle('2027-02-01'));
  assert.notDeepEqual(dailyPuzzle('2027-02-01').puzzle, dailyPuzzle('2027-02-03').puzzle);
});

test('two years of daily puzzles are valid, with exact par', () => {
  const started = Date.now();
  for (const day of nextDays(730)) {
    const inst = dailyPuzzle(day);
    if (inst.kind === 'bitshift') {
      const p = inst.puzzle;
      assert.equal(p.ops.length, 4, day);
      assert.equal(new Set(p.ops.map((o) => o.kind)).size, 4, `${day}: duplicate op kinds`);
      assert.notEqual(p.start, p.target, day);
      assert.ok(p.par >= 4 && p.par <= 6, `${day}: par ${p.par}`);
      assert.equal(bitDistances(p.start, p.ops, p.width).get(p.target), p.par, day);
    } else {
      const p = inst.puzzle;
      assert.ok(!isSorted(p.start), day);
      assert.ok(p.par >= 4 && p.par <= 5, `${day}: par ${p.par}`);
      assert.equal(reversalDistances(7).get(p.start.join(',')), p.par, day);
    }
  }
  assert.ok(Date.now() - started < 20_000, 'generation is fast');
});

test('brute force confirms Bit Shift par is the true minimum', () => {
  for (const day of nextDays(60)) {
    const inst = dailyPuzzle(day);
    if (inst.kind !== 'bitshift') continue;
    const p = inst.puzzle;
    assert.ok(!reachableWithin(p.start, p.target, p.ops, p.width, p.par - 1), `${day}: solvable below par`);
    assert.ok(reachableWithin(p.start, p.target, p.ops, p.width, p.par), `${day}: not solvable at par`);
  }
});

test('practice puzzles generate for random seeds', () => {
  for (let i = 0; i < 50; i++) {
    assert.ok(generatePuzzle('bitshift', `p${i}`).puzzle.par >= 4);
    assert.ok(generatePuzzle('sort', `p${i}`).puzzle.par >= 4);
  }
});

// ---------- scoring ----------

test('stars and share text', () => {
  assert.equal(stars(4, 4), 3);
  assert.equal(stars(6, 4), 2);
  assert.equal(stars(7, 4), 1);
  const text = shareText({ number: 12, kind: 'sort', moves: 6, par: 4, streak: 3 });
  assert.match(text, /^Meanwhile Dev #12 · Sort Machine\n⭐⭐ 6 moves \(par 4\)\n🟩🟩🟩🟩🟨🟨\n🔥 3-day streak\n/);
});

test('replay: every move counts, undo and reset only change the board', () => {
  const inst = generatePuzzle('sort', 'replay');
  const start = inst.puzzle.start as number[];
  const g = { instance: inst, log: [(0 << 4) | 6, UNDO, (1 << 4) | 2] };
  const b = replay(g);
  assert.equal(b.spent, 2);
  assert.deepEqual(b.bars, reverseSegment(start, 1, 2));
  assert.equal(liveMoves(g.log), 1);
  g.log.push(RESET);
  assert.deepEqual(replay(g).bars, start);
  assert.equal(replay(g).spent, 2);
  assert.equal(liveMoves(g.log), 0);
});

test('replay detects a solved Bit Shift board', () => {
  // Find a real solution path by BFS and play it.
  const inst = generatePuzzle('bitshift', 'solve-me');
  if (inst.kind !== 'bitshift') throw new Error('expected bitshift');
  const p = inst.puzzle;
  const prev = new Map<number, [number, number]>();
  const queue = [p.start];
  const seen = new Set([p.start]);
  for (let i = 0; i < queue.length; i++) {
    p.ops.forEach((op, k) => {
      const y = applyBitOp(op, queue[i], p.width);
      if (!seen.has(y)) {
        seen.add(y);
        prev.set(y, [queue[i], k]);
        queue.push(y);
      }
    });
  }
  const path: number[] = [];
  for (let x = p.target; x !== p.start; x = prev.get(x)![0]) path.unshift(prev.get(x)![1]);
  const b = replay({ instance: inst, log: path });
  assert.ok(b.solved);
  assert.equal(b.spent, p.par);
});

// ---------- service ----------

test('service: saves progress, records a solve once, with par from the seed', () => {
  const store = new MemoryStore();
  let now = T0;
  const svc = new PuzzleService(store, () => now);
  const v = svc.view();
  assert.equal(v.number, 1);
  assert.equal(v.kind, 'bitshift');
  svc.saveMoves(v.day, [0, 1]);
  assert.deepEqual(new PuzzleService(store, () => now).view().savedMoves, [0, 1], 'restored after reload');

  const solved = svc.markSolved(v.day, 7);
  assert.deepEqual(solved.solved, { moves: 7, par: dailyPuzzle(v.day).puzzle.par });
  assert.deepEqual(solved.savedMoves, []);
  assert.equal(svc.markSolved(v.day, 3).solved?.moves, 7, 'first solve counts');
  assert.equal(svc.markSolved('2020-01-01', 3).solvedTotal, 1, 'other days are ignored');
  assert.equal(solved.streak, 1);

  now += DAY;
  assert.equal(svc.view().streak, 1, 'streak alive until you play today');
  assert.equal(svc.view().kind, 'sort');
  svc.markSolved(svc.today(), 5);
  assert.equal(svc.view().streak, 2);
  now += 2 * DAY;
  assert.equal(svc.view().streak, 0, 'missed a day');
});
