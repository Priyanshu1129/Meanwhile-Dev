import type { KeyValueStore } from '../dsa/dsaService';
import { dayKey } from '../dsa/scheduler';
import { PuzzleView } from '../ui/protocol';
import { dailyPuzzle, kindForDay, puzzleNumber, PuzzleKind } from './daily';

export const PUZZLE_STORE_KEY = 'meanwhile.puzzle.v1';

interface SolvedDay {
  kind: PuzzleKind;
  moves: number;
  par: number;
}

interface PuzzleProgress {
  v: 1;
  solved: Record<string, SolvedDay>;
  /** Moves made so far on today's unsolved puzzle, so a reload keeps your place. */
  inProgress: { day: string; moves: number[] } | null;
}

const DAY_MS = 86_400_000;
const KEEP_DAYS = 400;

/** Owns the daily puzzle: which one is today's, saved moves, results and the streak. */
export class PuzzleService {
  private p: PuzzleProgress;

  constructor(
    private readonly store: KeyValueStore,
    private readonly now: () => number = Date.now,
  ) {
    const saved = store.get<PuzzleProgress>(PUZZLE_STORE_KEY);
    this.p = saved?.v === 1 ? saved : { v: 1, solved: {}, inProgress: null };
  }

  today(): string {
    return dayKey(this.now());
  }

  view(): PuzzleView {
    const day = this.today();
    const solved = this.p.solved[day] ?? null;
    return {
      day,
      number: puzzleNumber(day),
      kind: kindForDay(day),
      savedMoves: !solved && this.p.inProgress?.day === day ? this.p.inProgress.moves : [],
      solved: solved ? { moves: solved.moves, par: solved.par } : null,
      streak: this.streak(),
      solvedTotal: Object.keys(this.p.solved).length,
    };
  }

  saveMoves(day: string, moves: number[]): void {
    if (day !== this.today() || this.p.solved[day]) return;
    this.p.inProgress = { day, moves: moves.slice(0, 500) };
    this.save();
  }

  markSolved(day: string, moves: number): PuzzleView {
    // Only today's puzzle counts, and only the first solve. Par comes from the seed, not from the webview.
    if (day === this.today() && !this.p.solved[day] && Number.isInteger(moves) && moves > 0) {
      this.p.solved[day] = { kind: kindForDay(day), moves, par: dailyPuzzle(day).puzzle.par };
      this.p.inProgress = null;
      const days = Object.keys(this.p.solved).sort();
      for (const d of days.slice(0, Math.max(0, days.length - KEEP_DAYS))) delete this.p.solved[d];
      this.save();
    }
    return this.view();
  }

  /** Days in a row with a solved puzzle, ending today (or yesterday, so it stays alive until you play). */
  streak(): number {
    let t = this.now();
    if (!this.p.solved[dayKey(t)]) t -= DAY_MS;
    let n = 0;
    while (this.p.solved[dayKey(t)]) {
      n += 1;
      t -= DAY_MS;
    }
    return n;
  }

  private save(): void {
    void this.store.update(PUZZLE_STORE_KEY, this.p);
  }
}
