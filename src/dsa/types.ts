export type TopicId =
  | 'arrays'
  | 'twoPointers'
  | 'slidingWindow'
  | 'stack'
  | 'binarySearch'
  | 'linkedList'
  | 'trees'
  | 'heaps'
  | 'graphs'
  | 'backtracking'
  | 'dp'
  | 'greedy';

export const TOPICS: { id: TopicId; name: string }[] = [
  { id: 'arrays', name: 'Arrays & hashing' },
  { id: 'twoPointers', name: 'Two pointers' },
  { id: 'slidingWindow', name: 'Sliding window' },
  { id: 'stack', name: 'Stacks & queues' },
  { id: 'binarySearch', name: 'Binary search' },
  { id: 'linkedList', name: 'Linked lists' },
  { id: 'trees', name: 'Trees' },
  { id: 'heaps', name: 'Heaps' },
  { id: 'graphs', name: 'Graphs' },
  { id: 'backtracking', name: 'Backtracking' },
  { id: 'dp', name: 'Dynamic programming' },
  { id: 'greedy', name: 'Greedy & intervals' },
];

export type QuestionKind = 'pattern' | 'complexity' | 'output' | 'fill' | 'spotBug' | 'concept';

export const KIND_LABELS: Record<QuestionKind, string> = {
  pattern: 'Which approach?',
  complexity: 'Complexity',
  output: 'What does it print?',
  fill: 'Fill in the blank',
  spotBug: 'Spot the bug',
  concept: 'Concept',
};

/**
 * One multiple-choice question. Code is Python.
 *
 * Checked by test/dsaBank.test.ts:
 * - kind "output": running `code` must print exactly `correct`.
 * - kind "fill": `code` contains ____ ; with `correct` in its place `test` must pass,
 *   and with each wrong answer in its place `test` must fail.
 */
export interface DsaQuestion {
  id: string;
  topic: TopicId;
  kind: QuestionKind;
  difficulty: 1 | 2 | 3;
  prompt: string;
  code?: string;
  correct: string;
  wrong: [string, string, string];
  explanation: string;
  /** Python asserts for kind "fill". */
  test?: string;
}

export const BLANK = '____';
