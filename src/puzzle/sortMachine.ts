// Sort Machine: sort the bars by reversing segments, in as few moves as possible.
import { randInt } from './rng';

export interface SortPuzzle {
  start: number[];
  /** Fewest reversals needed (exact, from breadth-first search). */
  par: number;
}

/** Returns a copy of `a` with a[i..j] (inclusive) reversed. */
export function reverseSegment(a: readonly number[], i: number, j: number): number[] {
  const lo = Math.min(i, j);
  const hi = Math.max(i, j);
  const out = a.slice();
  for (let l = lo, r = hi; l < r; l++, r--) [out[l], out[r]] = [out[r], out[l]];
  return out;
}

export function isSorted(a: readonly number[]): boolean {
  for (let i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false;
  return true;
}

const cache = new Map<number, Map<string, number>>();

/**
 * Reversal distance of every permutation of 1..n to sorted order.
 * A reversal undoes itself, so searching outward from the sorted order gives every distance at once.
 */
export function reversalDistances(n: number): Map<string, number> {
  const hit = cache.get(n);
  if (hit) return hit;
  const sorted = Array.from({ length: n }, (_, i) => i + 1);
  const dist = new Map<string, number>([[sorted.join(','), 0]]);
  const queue = [sorted];
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q];
    const d = dist.get(cur.join(','))!;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const next = reverseSegment(cur, i, j);
        const key = next.join(',');
        if (!dist.has(key)) {
          dist.set(key, d + 1);
          queue.push(next);
        }
      }
    }
  }
  cache.set(n, dist);
  return dist;
}

/** Builds a puzzle of n bars whose par is 4 or 5 reversals. */
export function generateSort(rand: () => number, n = 7): SortPuzzle {
  const dist = reversalDistances(n);
  const par = randInt(rand, 4, 5);
  const candidates = [...dist].filter(([, d]) => d === par).map(([k]) => k);
  const key = candidates[Math.floor(rand() * candidates.length)];
  return { start: key.split(',').map(Number), par };
}
