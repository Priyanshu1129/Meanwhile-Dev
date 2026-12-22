// Spaced repetition for multiple-choice questions (a simplified SM-2). Pure functions, no VS Code.
import { DsaQuestion, TOPICS, TopicId } from './types';

export interface Card {
  reps: number; // correct answers in a row
  lapses: number;
  ease: number;
  intervalDays: number;
  dueAt: number;
  lastAt: number;
  lastCorrect: boolean;
}

export interface CurrentQuestion {
  id: string;
  /** Display order: order[i] is the choice shown at position i (0 = the correct answer). */
  order: number[];
  /** Position the user picked, once answered. */
  chosen: number | null;
}

export interface DsaProgress {
  v: 1;
  cards: Record<string, Card>;
  recent: string[];
  days: Record<string, { answered: number; correct: number }>;
  current: CurrentQuestion | null;
}

const DAY = 24 * 60 * 60 * 1000;
const RETRY_AFTER_WRONG_MS = 10 * 60 * 1000;
const RECENT_LIMIT = 5;
const KEEP_DAYS = 120;

export function emptyProgress(): DsaProgress {
  return { v: 1, cards: {}, recent: [], days: {}, current: null };
}

/** Updates a card after an answer. Wrong answers come back in about 10 minutes. */
export function grade(card: Card | undefined, correct: boolean, now: number): Card {
  const c: Card = card ? { ...card } : { reps: 0, lapses: 0, ease: 2.5, intervalDays: 0, dueAt: now, lastAt: now, lastCorrect: false };
  c.lastAt = now;
  c.lastCorrect = correct;
  if (correct) {
    c.reps += 1;
    c.intervalDays = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.round(c.intervalDays * c.ease);
    c.ease = Math.min(3, c.ease + 0.1);
    c.dueAt = now + c.intervalDays * DAY;
  } else {
    c.reps = 0;
    c.lapses += 1;
    c.intervalDays = 0;
    c.ease = Math.max(1.3, c.ease - 0.2);
    c.dueAt = now + RETRY_AFTER_WRONG_MS;
  }
  return c;
}

/**
 * Picks the next question: overdue reviews first, then new questions spread across topics
 * (easiest first), then the review that is due soonest. Recently shown questions are skipped.
 */
export function pickNext(bank: DsaQuestion[], p: DsaProgress, now: number, rand: () => number = Math.random): DsaQuestion {
  if (bank.length === 0) throw new Error('Question bank is empty.');
  const recent = new Set(p.recent.slice(-Math.min(RECENT_LIMIT, bank.length - 1)));
  const candidates = bank.filter((q) => !recent.has(q.id));

  const due = candidates
    .filter((q) => p.cards[q.id] && p.cards[q.id].dueAt <= now)
    .sort((a, b) => p.cards[a.id].dueAt - p.cards[b.id].dueAt);
  if (due.length) return due[0];

  const unseen = candidates.filter((q) => !p.cards[q.id]);
  if (unseen.length) {
    const seenByTopic = new Map<TopicId, number>();
    for (const q of bank) if (p.cards[q.id]) seenByTopic.set(q.topic, (seenByTopic.get(q.topic) ?? 0) + 1);
    const topics = [...new Set(unseen.map((q) => q.topic))];
    const fewest = Math.min(...topics.map((t) => seenByTopic.get(t) ?? 0));
    const topicPool = topics.filter((t) => (seenByTopic.get(t) ?? 0) === fewest);
    const topic = topicPool[Math.floor(rand() * topicPool.length)];
    const inTopic = unseen.filter((q) => q.topic === topic);
    const easiest = Math.min(...inTopic.map((q) => q.difficulty));
    const pool = inTopic.filter((q) => q.difficulty === easiest);
    return pool[Math.floor(rand() * pool.length)];
  }

  return [...candidates].sort((a, b) => p.cards[a.id].dueAt - p.cards[b.id].dueAt)[0];
}

/** Random display order for the correct answer plus wrong answers. */
export function shuffledOrder(n: number, rand: () => number = Math.random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Local calendar day, e.g. "2026-12-22". */
export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function recordAnswer(p: DsaProgress, id: string, correct: boolean, now: number): void {
  p.cards[id] = grade(p.cards[id], correct, now);
  p.recent = [...p.recent.filter((r) => r !== id), id].slice(-20);
  const key = dayKey(now);
  const day = p.days[key] ?? { answered: 0, correct: 0 };
  day.answered += 1;
  if (correct) day.correct += 1;
  p.days[key] = day;
  const keys = Object.keys(p.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete p.days[k];
}

/** Days in a row with at least one answer, ending today (or yesterday, so the streak isn't lost before you play). */
export function streakDays(p: DsaProgress, now: number): number {
  let t = now;
  if (!p.days[dayKey(t)]?.answered) t -= DAY;
  let streak = 0;
  while (p.days[dayKey(t)]?.answered) {
    streak += 1;
    t -= DAY;
  }
  return streak;
}

export interface TopicProgress {
  topic: TopicId;
  name: string;
  total: number;
  seen: number;
  /** Answered correctly at least 3 times in a row. */
  mastered: number;
  /** 0..1, grows with each correct answer in a row and drops when you get it wrong. */
  readiness: number;
}

export function topicProgress(bank: DsaQuestion[], p: DsaProgress): TopicProgress[] {
  return TOPICS.map(({ id, name }) => {
    const qs = bank.filter((q) => q.topic === id);
    let seen = 0;
    let mastered = 0;
    let score = 0;
    for (const q of qs) {
      const c = p.cards[q.id];
      if (!c) continue;
      seen += 1;
      if (c.reps >= 3) mastered += 1;
      score += Math.min(1, c.reps / 3);
    }
    return { topic: id, name, total: qs.length, seen, mastered, readiness: qs.length ? score / qs.length : 0 };
  }).filter((t) => t.total > 0);
}
