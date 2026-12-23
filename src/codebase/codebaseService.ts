// Codebase quiz: writes questions about files the agent edited, keeps a queue, and serves them one at a time.
// VS Code access is injected (CodebaseDeps) so the logic can be tested on its own.
import * as crypto from 'crypto';
import type { KeyValueStore } from '../dsa/dsaService';
import { dayKey, shuffledOrder } from '../dsa/scheduler';
import { CodebaseView } from '../ui/protocol';
import { buildPrompt, parseQuestions, snippet, trimForPrompt } from './aiQuestions';
import { structureQuestions } from './structureQuiz';
import { CodeQuestion, FileSymbols } from './types';

export const CODEBASE_STORE_KEY = 'meanwhile.codebase.v1';
const MAX_QUEUE = 40;
const MAX_FILES_PER_RUN = 2;
const HOUR = 60 * 60 * 1000;

export interface AiSource {
  label: string;
  complete(prompt: string): Promise<string>;
}

export interface CodebaseDeps {
  store: KeyValueStore;
  /** File contents by workspace-relative path, or undefined if unreadable. */
  readFile(file: string): Promise<string | undefined>;
  /** The AI to use right now, or undefined for no-AI questions only. */
  pickAi(): Promise<AiSource | undefined>;
  structureIndex(focus: string[]): Promise<FileSymbols[]>;
  maxAutoRunsPerHour(): number;
  log(msg: string): void;
  now?: () => number;
  rand?: () => number;
}

interface State {
  v: 1;
  queue: CodeQuestion[];
  current: { q: CodeQuestion; order: number[]; chosen: number | null } | null;
  days: Record<string, { answered: number; correct: number }>;
}

export function hashContent(s: string): string {
  return crypto.createHash('sha1').update(s.replace(/\r\n/g, '\n')).digest('hex');
}

export class CodebaseService {
  private s: State;
  private busy = false;
  private pending = new Set<string>();
  private pendingAuto = true;
  private status: CodebaseView['status'] = 'idle';
  private message: string | null = null;
  private autoRuns: number[] = [];
  private readonly now: () => number;
  private readonly rand: () => number;

  constructor(
    private readonly deps: CodebaseDeps,
    private readonly onChange: () => void,
    private readonly hasWorkspace: () => boolean = () => true,
  ) {
    const saved = deps.store.get<State>(CODEBASE_STORE_KEY);
    this.s = saved?.v === 1 ? saved : { v: 1, queue: [], current: null, days: {} };
    this.now = deps.now ?? Date.now;
    this.rand = deps.rand ?? Math.random;
  }

  isBusy(): boolean {
    return this.busy;
  }

  /**
   * Writes questions for these files. `auto` runs (after an agent turn) are rate limited;
   * runs the user asked for are not.
   */
  async generate(files: string[], auto: boolean): Promise<void> {
    const unique = [...new Set(files)].slice(-MAX_FILES_PER_RUN);
    if (!unique.length) return;
    if (this.busy) {
      unique.forEach((f) => this.pending.add(f));
      this.pendingAuto = this.pendingAuto && auto;
      return;
    }
    if (auto) {
      const t = this.now();
      this.autoRuns = this.autoRuns.filter((x) => t - x < HOUR);
      if (this.autoRuns.length >= this.deps.maxAutoRunsPerHour()) {
        this.deps.log('Codebase quiz: hourly limit reached, skipping automatic generation.');
        return;
      }
      this.autoRuns.push(t);
    }

    this.busy = true;
    this.status = 'generating';
    this.message = null;
    this.onChange();
    let made = 0;
    let failure: string | null = null;
    try {
      const contents = new Map<string, string>();
      for (const f of unique) {
        const c = await this.deps.readFile(f);
        if (c !== undefined && c.trim()) contents.set(f, c);
      }
      const ai = contents.size ? await this.deps.pickAi() : undefined;
      const needStructure: string[] = [];
      for (const [file, content] of contents) {
        if (!ai) {
          needStructure.push(file);
          continue;
        }
        try {
          const reply = await ai.complete(buildPrompt(file, content));
          const parsed = parseQuestions(reply, trimForPrompt(content).lineCount);
          for (const p of parsed) {
            made += this.add({
              file,
              lines: p.lines,
              prompt: p.prompt,
              code: p.showSnippet && p.lines ? snippet(content, p.lines) : null,
              correct: p.correct,
              wrong: p.wrong,
              explanation: p.explanation,
              source: ai.label,
              fileHash: hashContent(content),
            });
          }
          if (!parsed.length) {
            this.deps.log(`Codebase quiz: ${ai.label} returned no usable questions for ${file}.`);
            needStructure.push(file);
          }
        } catch (e) {
          failure = `${ai.label} could not write questions (${e instanceof Error ? e.message : String(e)}).`;
          this.deps.log(`Codebase quiz: ${failure}`);
          needStructure.push(file);
        }
      }
      if (needStructure.length) {
        const index = await this.deps.structureIndex(needStructure);
        for (const q of structureQuestions(index, needStructure, this.rand)) {
          const content = contents.get(q.file) ?? (await this.deps.readFile(q.file));
          if (!content) continue;
          made += this.add({
            file: q.file,
            lines: [q.line, q.line],
            prompt: q.prompt,
            code: null,
            correct: q.correct,
            wrong: q.wrong,
            explanation: q.explanation,
            source: 'code structure',
            fileHash: hashContent(content),
          });
        }
      }
      if (made) {
        this.status = 'idle';
        this.message = failure ? `${failure} Using questions built from your code's structure instead.` : null;
      } else {
        this.status = failure ? 'error' : 'idle';
        this.message = failure ?? (contents.size ? 'No questions could be made from these files yet.' : 'Nothing to read in these files.');
      }
      this.save();
    } finally {
      this.busy = false;
      this.onChange();
    }
    if (this.pending.size) {
      const next = [...this.pending];
      const auto2 = this.pendingAuto;
      this.pending.clear();
      this.pendingAuto = true;
      await this.generate(next, auto2);
    }
  }

  /** Adds a question unless an identical one is queued; returns 1 if added. */
  private add(q: Omit<CodeQuestion, 'id' | 'createdAt'>): number {
    const dup = this.s.queue.some((x) => x.file === q.file && x.prompt === q.prompt);
    if (dup || (this.s.current?.q.file === q.file && this.s.current.q.prompt === q.prompt)) return 0;
    const id = `${this.now().toString(36)}-${Math.floor(this.rand() * 1e9).toString(36)}`;
    this.s.queue.push({ ...q, id, createdAt: this.now() });
    if (this.s.queue.length > MAX_QUEUE) this.s.queue.splice(0, this.s.queue.length - MAX_QUEUE);
    return 1;
  }

  async view(): Promise<CodebaseView> {
    const cur = this.s.current;
    if (cur && cur.chosen === null && (await this.isStale(cur.q))) this.s.current = null;
    if (!this.s.current) await this.advance();
    return this.build();
  }

  async answer(id: string, position: number): Promise<CodebaseView> {
    const cur = this.s.current;
    if (cur && cur.q.id === id && cur.chosen === null && position >= 0 && position < cur.order.length) {
      cur.chosen = position;
      const day = this.s.days[dayKey(this.now())] ?? { answered: 0, correct: 0 };
      day.answered += 1;
      if (cur.order[position] === 0) day.correct += 1;
      this.s.days[dayKey(this.now())] = day;
      const keys = Object.keys(this.s.days).sort();
      for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete this.s.days[k];
      this.save();
    }
    return this.build();
  }

  async next(): Promise<CodebaseView> {
    this.s.current = null;
    return this.view();
  }

  /** Drops a question the user marked as bad. */
  async report(id: string): Promise<CodebaseView> {
    if (this.s.current?.q.id === id) {
      this.deps.log(`Codebase quiz: user reported a bad question from ${this.s.current.q.source}: ${this.s.current.q.prompt}`);
      this.s.current = null;
    }
    this.s.queue = this.s.queue.filter((q) => q.id !== id);
    return this.view();
  }

  private async isStale(q: CodeQuestion): Promise<boolean> {
    const content = await this.deps.readFile(q.file);
    return content === undefined || hashContent(content) !== q.fileHash;
  }

  /** Serves the newest question whose file has not changed since it was written. */
  private async advance(): Promise<void> {
    while (this.s.queue.length) {
      const q = this.s.queue.pop()!;
      if (!(await this.isStale(q))) {
        this.s.current = { q, order: shuffledOrder(4, this.rand), chosen: null };
        break;
      }
    }
    this.save();
  }

  private build(): CodebaseView {
    const cur = this.s.current;
    const today = this.s.days[dayKey(this.now())] ?? { answered: 0, correct: 0 };
    const answers = cur ? [cur.q.correct, ...cur.q.wrong] : [];
    return {
      question: cur
        ? {
            id: cur.q.id,
            file: cur.q.file,
            line: cur.q.lines?.[0] ?? null,
            prompt: cur.q.prompt,
            code: cur.q.code,
            choices: cur.order.map((i) => answers[i]),
            codeChoices: cur.q.source === 'code structure',
            source: cur.q.source,
          }
        : null,
      result:
        cur && cur.chosen !== null
          ? { chosen: cur.chosen, correctIndex: cur.order.indexOf(0), explanation: cur.q.explanation }
          : null,
      status: this.status,
      message: this.message,
      queued: this.s.queue.length,
      today: { ...today },
      hasWorkspace: this.hasWorkspace(),
    };
  }

  private save(): void {
    void this.deps.store.update(CODEBASE_STORE_KEY, this.s);
  }
}
