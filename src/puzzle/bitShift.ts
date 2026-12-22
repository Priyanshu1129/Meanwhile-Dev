// Bit Shift: turn the start number into the target using a few bitwise operations, in as few moves as possible.
import { pick, randInt } from './rng';

export type BitOpKind = 'shl' | 'shr' | 'rotl' | 'not' | 'inc' | 'xor' | 'and' | 'or';

export interface BitOp {
  kind: BitOpKind;
  /** Operand for xor / and / or. */
  mask?: number;
}

export interface BitShiftPuzzle {
  width: number;
  start: number;
  target: number;
  ops: BitOp[];
  /** Fewest moves possible (exact, from breadth-first search). */
  par: number;
}

export function bitString(x: number, width: number): string {
  return x.toString(2).padStart(width, '0');
}

export function opLabel(op: BitOp, width: number): string {
  switch (op.kind) {
    case 'shl':
      return '<< 1';
    case 'shr':
      return '>> 1';
    case 'rotl':
      return 'rotate left';
    case 'not':
      return '~ (flip all)';
    case 'inc':
      return '+ 1';
    case 'xor':
      return `^ ${bitString(op.mask!, width)}`;
    case 'and':
      return `& ${bitString(op.mask!, width)}`;
    case 'or':
      return `| ${bitString(op.mask!, width)}`;
  }
}

/** Applies one operation. Results stay inside `width` bits (overflow is dropped). */
export function applyBitOp(op: BitOp, x: number, width: number): number {
  const all = (1 << width) - 1;
  switch (op.kind) {
    case 'shl':
      return (x << 1) & all;
    case 'shr':
      return x >>> 1;
    case 'rotl':
      return ((x << 1) | (x >>> (width - 1))) & all;
    case 'not':
      return ~x & all;
    case 'inc':
      return (x + 1) & all;
    case 'xor':
      return (x ^ op.mask!) & all;
    case 'and':
      return x & op.mask!;
    case 'or':
      return (x | op.mask!) & all;
  }
}

/** Shortest number of moves from `start` to every reachable value. */
export function bitDistances(start: number, ops: BitOp[], width: number): Map<number, number> {
  const dist = new Map<number, number>([[start, 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i];
    for (const op of ops) {
      const y = applyBitOp(op, x, width);
      if (!dist.has(y)) {
        dist.set(y, dist.get(x)! + 1);
        queue.push(y);
      }
    }
  }
  return dist;
}

/** Mask with between 2 and width-1 bits set, so it is never trivial. */
function randomMask(rand: () => number, width: number): number {
  const all = (1 << width) - 1;
  for (;;) {
    const m = randInt(rand, 1, all - 1);
    let bits = 0;
    for (let v = m; v; v >>= 1) bits += v & 1;
    if (bits >= 2 && bits <= width - 1) return m;
  }
}

const SHIFTS: BitOpKind[] = ['shl', 'shr', 'rotl'];
const EXTRAS: BitOpKind[] = ['not', 'inc', 'and', 'or', 'shl', 'shr'];

/** Builds a puzzle with 4 operations and a par between 4 and 6 moves. */
export function generateBitShift(rand: () => number, width = 5): BitShiftPuzzle {
  for (let attempt = 0; attempt < 200; attempt++) {
    const kinds: BitOpKind[] = [pick(rand, SHIFTS), 'xor'];
    while (kinds.length < 4) {
      const k = pick(rand, EXTRAS);
      if (!kinds.includes(k)) kinds.push(k);
    }
    const ops: BitOp[] = kinds.map((kind) =>
      kind === 'xor' || kind === 'and' || kind === 'or' ? { kind, mask: randomMask(rand, width) } : { kind },
    );
    // Shuffle so button order does not give hints.
    for (let i = ops.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ops[i], ops[j]] = [ops[j], ops[i]];
    }
    const start = randInt(rand, 1, (1 << width) - 2);
    const dist = bitDistances(start, ops, width);
    const wantPar = randInt(rand, 4, 6);
    for (const par of [wantPar, 5, 4, 6]) {
      const targets = [...dist].filter(([, d]) => d === par).map(([x]) => x);
      if (targets.length) return { width, start, target: pick(rand, targets), ops, par };
    }
  }
  throw new Error('Could not generate a Bit Shift puzzle.');
}
