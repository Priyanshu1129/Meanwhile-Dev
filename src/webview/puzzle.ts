// Daily puzzle and practice mode, rendered inside the sidebar webview.
import { applyBitOp, bitDistances, bitString, opLabel } from '../puzzle/bitShift';
import { generatePuzzle, kindForNumber, PUZZLE_INFO, PuzzleInstance, PuzzleKind, shareText, stars } from '../puzzle/daily';
import { isSorted, reverseSegment } from '../puzzle/sortMachine';
import type { FromWebview, PuzzleView } from '../ui/protocol';

/** Action log entries: >= 0 is a move, UNDO undoes the last move, RESET clears the board. */
export const UNDO = -1;
export const RESET = -2;

export interface Game {
  instance: PuzzleInstance;
  log: number[];
}

interface Board {
  /** Bit Shift: current value. */
  value: number;
  /** Sort Machine: current order. */
  bars: number[];
  /** Every move made, including undone ones. This is the score. */
  spent: number;
  solved: boolean;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function replay(g: Game): Board {
  const inst = g.instance;
  const stack: number[] = [];
  let spent = 0;
  for (const a of g.log) {
    if (a === UNDO) stack.pop();
    else if (a === RESET) stack.length = 0;
    else {
      stack.push(a);
      spent += 1;
    }
  }
  if (inst.kind === 'bitshift') {
    const p = inst.puzzle;
    let value = p.start;
    for (const m of stack) value = applyBitOp(p.ops[m], value, p.width);
    return { value, bars: [], spent, solved: value === p.target };
  }
  let bars = inst.puzzle.start.slice();
  for (const m of stack) bars = reverseSegment(bars, m >> 4, m & 15);
  return { value: 0, bars, spent, solved: isSorted(bars) };
}

export function liveMoves(log: number[]): number {
  let n = 0;
  for (const a of log) n = a === UNDO ? Math.max(0, n - 1) : a === RESET ? 0 : n + 1;
  return n;
}

export class PuzzleUI {
  private view: PuzzleView | null = null;
  private daily: Game | null = null;
  private practice: Game | null = null;
  private mode: 'daily' | 'practice' = 'daily';
  private selected: number | null = null;
  private hover: number | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly post: (m: FromWebview) => void,
    private readonly isActive: () => boolean,
  ) {}

  setView(v: PuzzleView): void {
    const newDay = !this.view || this.view.day !== v.day;
    this.view = v;
    if (newDay || !this.daily) {
      this.daily = { instance: generatePuzzle(v.kind, `daily:${v.day}`), log: v.savedMoves.slice() };
      this.selected = null;
    }
    if (this.isActive()) this.render();
  }

  private game(): Game | null {
    return this.mode === 'practice' ? this.practice : this.daily;
  }

  render(): void {
    const v = this.view;
    const g = this.game();
    if (!v || !g) {
      this.root.innerHTML = '<p class="muted">Loading…</p>';
      return;
    }
    const inst = g.instance;
    const info = PUZZLE_INFO[inst.kind];
    const dailySolved = this.mode === 'daily' && v.solved;
    const board = dailySolved ? this.solvedBoard(inst) : replay(g);
    const par = inst.puzzle.par;

    const title =
      this.mode === 'daily'
        ? `Puzzle #${v.number} · ${info.name}`
        : `Practice · ${info.name}`;
    const streak = this.mode === 'daily' && v.streak ? `<span class="muted">${v.streak}-day streak</span>` : '';

    let footer: string;
    if (dailySolved) {
      footer = this.resultCard(v.solved!.moves, v.solved!.par, true);
    } else if (board.solved) {
      footer = this.resultCard(board.spent, par, this.mode === 'daily');
    } else {
      const stuck = inst.kind === 'bitshift' && !bitDistances(board.value, inst.puzzle.ops, inst.puzzle.width).has(inst.puzzle.target);
      footer = `
        ${stuck ? '<p class="stuck">The target can no longer be reached from here. Undo or reset.</p>' : ''}
        <div class="pz-status">
          <span>Moves <strong>${board.spent}</strong> · Par ${par}</span>
          <span class="pz-actions">
            <button class="secondary" data-pz="undo" ${liveMoves(g.log) ? '' : 'disabled'}>Undo</button>
            <button class="secondary" data-pz="reset" ${liveMoves(g.log) ? '' : 'disabled'}>Reset</button>
          </span>
        </div>
        <p class="muted small">Every move counts, including undone ones.</p>`;
    }

    const switcher =
      this.mode === 'practice'
        ? `<div class="pz-modes"><button class="link" data-pz="daily">← Back to today's puzzle</button>
           <span><button class="link" data-pz="new-bitshift">New Bit Shift</button> ·
           <button class="link" data-pz="new-sort">New Sort Machine</button></span></div>`
        : `<div class="pz-modes"><span class="muted small">${v.solvedTotal} solved so far</span>
           <span><button class="link" data-pz="new-bitshift">Practice</button></span></div>`;

    this.root.innerHTML = `
      <section class="puzzle">
        <div class="pz-head"><strong>${title}</strong>${streak}</div>
        <p class="muted small">${esc(info.rules)}</p>
        ${inst.kind === 'bitshift' ? this.bitBoard(inst, board, !!dailySolved || board.solved) : this.sortBoard(board, !!dailySolved || board.solved)}
        ${footer}
      </section>
      ${switcher}`;
    this.root.querySelectorAll<HTMLElement>('[data-h]').forEach((el) => {
      el.style.height = `${el.dataset.h}px`;
    });
  }

  private solvedBoard(inst: PuzzleInstance): Board {
    return inst.kind === 'bitshift'
      ? { value: inst.puzzle.target, bars: [], spent: 0, solved: true }
      : { value: 0, bars: inst.puzzle.start.slice().sort((a, b) => a - b), spent: 0, solved: true };
  }

  private bitBoard(inst: Extract<PuzzleInstance, { kind: 'bitshift' }>, b: Board, done: boolean): string {
    const p = inst.puzzle;
    const cur = bitString(b.value, p.width);
    const tgt = bitString(p.target, p.width);
    const cells = (bits: string, compare?: string) =>
      [...bits]
        .map((c, i) => `<span class="bit ${c === '1' ? 'on' : ''} ${compare && compare[i] === c ? 'match' : ''}">${c}</span>`)
        .join('');
    const ops = p.ops
      .map((op, i) => `<button class="op" data-op="${i}" ${done ? 'disabled' : ''}><span class="key">${i + 1}</span>${esc(opLabel(op, p.width))}</button>`)
      .join('');
    return `
      <div class="bits-row"><span class="lbl">Now</span><span class="bits">${cells(cur, tgt)}</span><span class="dec">${b.value}</span></div>
      <div class="bits-row"><span class="lbl">Target</span><span class="bits">${cells(tgt)}</span><span class="dec">${p.target}</span></div>
      <div class="ops">${ops}</div>`;
  }

  private sortBoard(b: Board, done: boolean): string {
    const lo = this.selected !== null && this.hover !== null ? Math.min(this.selected, this.hover) : -1;
    const hi = this.selected !== null && this.hover !== null ? Math.max(this.selected, this.hover) : -1;
    const bars = b.bars
      .map((v, i) => {
        const cls = ['bar', i === this.selected ? 'sel' : '', i >= lo && i <= hi ? 'range' : '', done ? 'done' : ''].join(' ');
        return `<button class="${cls}" data-bar="${i}" data-h="${18 + v * 14}" ${done ? 'disabled' : ''}><span>${v}</span></button>`;
      })
      .join('');
    const hint = done
      ? ''
      : this.selected === null
        ? 'Click the first bar of the segment to reverse.'
        : 'Now click the last bar (or the same bar to cancel).';
    return `<div class="bars">${bars}</div><p class="muted small center">${hint}</p>`;
  }

  private resultCard(moves: number, par: number, daily: boolean): string {
    const v = this.view!;
    const nextKind = PUZZLE_INFO[kindForNumber(v.number + 1)].name;
    const s = stars(moves, par);
    const verdict = moves <= par ? 'Perfect: you matched par!' : moves <= par + 2 ? 'Nicely done.' : 'Solved!';
    return `
      <div class="result">
        <div class="stars">${'★'.repeat(s)}<span class="dim-star">${'★'.repeat(3 - s)}</span></div>
        <strong>${verdict}</strong>
        <p>${moves} moves · par ${par}</p>
        ${daily ? `<button data-pz="share">Copy result</button><p class="muted small">Puzzle #${v.number + 1} (${nextKind}) arrives tomorrow.</p>` : ''}
        <button class="link" data-pz="${this.game()!.instance.kind === 'bitshift' ? 'new-bitshift' : 'new-sort'}">${daily ? 'Play a practice puzzle' : 'Another one'}</button>
      </div>`;
  }

  // ---------- input ----------

  /** Returns true if the click was handled. */
  handleClick(el: HTMLElement): boolean {
    const g = this.game();
    if (el.dataset.op !== undefined) {
      this.move(Number(el.dataset.op));
      return true;
    }
    if (el.dataset.bar !== undefined && g?.instance.kind === 'sort') {
      const i = Number(el.dataset.bar);
      if (this.selected === null) this.selected = i;
      else if (this.selected === i) this.selected = null;
      else {
        const [a, b] = [Math.min(this.selected, i), Math.max(this.selected, i)];
        this.selected = null;
        this.hover = null;
        this.move((a << 4) | b);
        return true;
      }
      this.render();
      return true;
    }
    switch (el.dataset.pz) {
      case 'undo':
        this.act(UNDO);
        return true;
      case 'reset':
        this.act(RESET);
        return true;
      case 'daily':
        this.mode = 'daily';
        this.selected = null;
        this.render();
        return true;
      case 'new-bitshift':
      case 'new-sort':
        this.startPractice(el.dataset.pz === 'new-bitshift' ? 'bitshift' : 'sort');
        return true;
      case 'share':
        if (this.view?.solved) {
          this.post({
            type: 'copy',
            text: shareText({
              number: this.view.number,
              kind: this.view.kind,
              moves: this.view.solved.moves,
              par: this.view.solved.par,
              streak: this.view.streak,
            }),
          });
        }
        return true;
    }
    return false;
  }

  handleHover(el: HTMLElement | null): void {
    const i = el?.dataset.bar !== undefined ? Number(el.dataset.bar) : null;
    if (this.selected === null || i === this.hover) return;
    this.hover = i;
    this.render();
  }

  handleKey(e: KeyboardEvent): boolean {
    const g = this.game();
    if (!g || g.instance.kind !== 'bitshift') return false;
    if (/^[1-4]$/.test(e.key)) {
      this.move(Number(e.key) - 1);
      return true;
    }
    if (e.key === 'u') {
      this.act(UNDO);
      return true;
    }
    return false;
  }

  private startPractice(kind: PuzzleKind): void {
    this.mode = 'practice';
    this.selected = null;
    this.practice = { instance: generatePuzzle(kind, `practice:${Date.now()}:${Math.random()}`), log: [] };
    this.render();
  }

  private move(m: number): void {
    const g = this.game();
    if (!g || (this.mode === 'daily' && this.view?.solved) || replay(g).solved) return;
    if (g.instance.kind === 'bitshift' && !(m >= 0 && m < g.instance.puzzle.ops.length)) return;
    this.act(m);
  }

  private act(a: number): void {
    const g = this.game();
    if (!g || (this.mode === 'daily' && this.view?.solved)) return;
    if ((a === UNDO || a === RESET) && liveMoves(g.log) === 0) return;
    g.log.push(a);
    const b = replay(g);
    if (this.mode === 'daily' && this.view) {
      if (b.solved) this.post({ type: 'puzzleSolved', day: this.view.day, moves: b.spent });
      else this.post({ type: 'puzzleMoves', day: this.view.day, moves: g.log });
    }
    this.render();
  }
}
