import { DsaView } from '../ui/protocol';
import { DSA_BANK } from './bank';
import { DsaProgress, emptyProgress, pickNext, recordAnswer, shuffledOrder, streakDays, topicProgress, dayKey } from './scheduler';
import { DsaQuestion, KIND_LABELS, TOPICS } from './types';

/** The bit of vscode.Memento we use, so the service can be tested without VS Code. */
export interface KeyValueStore {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): Thenable<void> | Promise<void>;
}

export const DSA_STORE_KEY = 'meanwhile.dsa.v1';

const topicName = new Map(TOPICS.map((t) => [t.id, t.name]));

/** Owns DSA quiz progress: which question is on screen, answers, streaks and readiness. */
export class DsaService {
  private progress: DsaProgress;
  private readonly byId: Map<string, DsaQuestion>;

  constructor(
    private readonly store: KeyValueStore,
    private readonly bank: DsaQuestion[] = DSA_BANK,
    private readonly now: () => number = Date.now,
    private readonly rand: () => number = Math.random,
  ) {
    this.byId = new Map(bank.map((q) => [q.id, q]));
    const saved = store.get<DsaProgress>(DSA_STORE_KEY);
    this.progress = saved?.v === 1 ? saved : emptyProgress();
    // Questions can be removed or changed in updates; drop state that no longer fits.
    const cur = this.progress.current;
    if (cur && (!this.byId.has(cur.id) || cur.order.length !== 4)) this.progress.current = null;
  }

  /** The question on screen, picking a new one if needed. */
  view(): DsaView {
    if (!this.progress.current) {
      const q = pickNext(this.bank, this.progress, this.now(), this.rand);
      this.progress.current = { id: q.id, order: shuffledOrder(4, this.rand), chosen: null };
      this.save();
    }
    return this.buildView();
  }

  /** Records an answer for the question on screen. `position` is the index of the button the user clicked. */
  answer(id: string, position: number): DsaView {
    const cur = this.progress.current;
    if (!cur || cur.id !== id || cur.chosen !== null || !(position >= 0 && position < cur.order.length)) {
      return this.view();
    }
    cur.chosen = position;
    recordAnswer(this.progress, id, cur.order[position] === 0, this.now());
    this.save();
    return this.buildView();
  }

  /** Moves on. Skipping an unanswered question does not count against you. */
  next(): DsaView {
    const cur = this.progress.current;
    if (cur && cur.chosen === null) {
      this.progress.recent = [...this.progress.recent.filter((r) => r !== cur.id), cur.id].slice(-20);
    }
    this.progress.current = null;
    return this.view();
  }

  reset(): DsaView {
    this.progress = emptyProgress();
    this.save();
    return this.view();
  }

  private buildView(): DsaView {
    const cur = this.progress.current!;
    const q = this.byId.get(cur.id)!;
    const answers = [q.correct, ...q.wrong];
    const today = this.progress.days[dayKey(this.now())] ?? { answered: 0, correct: 0 };
    return {
      question: {
        id: q.id,
        topicName: topicName.get(q.topic) ?? q.topic,
        kindLabel: KIND_LABELS[q.kind],
        difficulty: q.difficulty,
        prompt: q.prompt,
        code: q.code,
        choices: cur.order.map((i) => answers[i]),
        codeChoices: q.kind === 'fill' || q.kind === 'output',
      },
      result:
        cur.chosen === null
          ? null
          : { chosen: cur.chosen, correctIndex: cur.order.indexOf(0), explanation: q.explanation },
      today: { ...today },
      streak: streakDays(this.progress, this.now()),
      topics: topicProgress(this.bank, this.progress).map(({ name, total, seen, mastered, readiness }) => ({
        name,
        total,
        seen,
        mastered,
        readiness,
      })),
      seen: Object.keys(this.progress.cards).filter((id) => this.byId.has(id)).length,
      total: this.bank.length,
    };
  }

  private save(): void {
    void this.store.update(DSA_STORE_KEY, this.progress);
  }
}
