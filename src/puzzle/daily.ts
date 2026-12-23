// Which puzzle is today's, and how results are scored and shared. Pure: used by the extension and the webview.
import { BitShiftPuzzle, generateBitShift } from './bitShift';
import { seededRandom } from './rng';
import { generateSort, SortPuzzle } from './sortMachine';

export type PuzzleKind = 'bitshift' | 'sort';

export const PUZZLE_INFO: Record<PuzzleKind, { name: string; rules: string }> = {
  bitshift: {
    name: 'Bit Shift',
    rules: 'Turn the current bits into the target using the operations below. Results keep only the shown bits.',
  },
  sort: {
    name: 'Sort Machine',
    rules: 'Sort the bars from short to tall. Click one bar, then another, to reverse everything between them.',
  },
};

/** Daily rotation. New kinds are appended here. */
export const DAILY_ROTATION: PuzzleKind[] = ['bitshift', 'sort'];

/** Puzzle #1 is on this day. */
const LAUNCH = Date.UTC(2026, 11, 22);

/** "2026-12-22" → 1, "2026-12-23" → 2, … */
export function puzzleNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - LAUNCH) / 86_400_000) + 1;
}

export function kindForNumber(n: number): PuzzleKind {
  const len = DAILY_ROTATION.length;
  return DAILY_ROTATION[(((n - 1) % len) + len) % len];
}

export function kindForDay(day: string): PuzzleKind {
  return kindForNumber(puzzleNumber(day));
}

export type PuzzleInstance =
  | { kind: 'bitshift'; seed: string; puzzle: BitShiftPuzzle }
  | { kind: 'sort'; seed: string; puzzle: SortPuzzle };

export function generatePuzzle(kind: PuzzleKind, seed: string): PuzzleInstance {
  const rand = seededRandom(`${kind}:${seed}`);
  return kind === 'bitshift'
    ? { kind, seed, puzzle: generateBitShift(rand) }
    : { kind, seed, puzzle: generateSort(rand) };
}

export function dailyPuzzle(day: string): PuzzleInstance {
  return generatePuzzle(kindForDay(day), `daily:${day}`);
}

/** 3 stars at par, 2 within two moves of par, 1 otherwise. */
export function stars(moves: number, par: number): number {
  return moves <= par ? 3 : moves <= par + 2 ? 2 : 1;
}

export function shareText(opts: { number: number; kind: PuzzleKind; moves: number; par: number; streak: number }): string {
  const { number, kind, moves, par, streak } = opts;
  const squares = '🟩'.repeat(Math.min(moves, par)) + '🟨'.repeat(Math.max(0, moves - par));
  return [
    `Meanwhile Dev #${number} · ${PUZZLE_INFO[kind].name}`,
    `${'⭐'.repeat(stars(moves, par))} ${moves} moves (par ${par})`,
    squares,
    streak > 1 ? `🔥 ${streak}-day streak` : '',
    'https://marketplace.visualstudio.com/items?itemName=priyanshu1129.meanwhile-dev',
  ]
    .filter(Boolean)
    .join('\n');
}
