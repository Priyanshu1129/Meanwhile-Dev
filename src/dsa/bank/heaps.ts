import { DsaQuestion } from '../types';

export const heaps: DsaQuestion[] = [
  {
    id: 'hp-kth-stream',
    topic: 'heaps',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Report the k-th largest value of a stream as numbers keep arriving, using O(log k) time per number.',
    correct: 'A min-heap of size k; its top is the answer',
    wrong: ['A max-heap of every number seen', 'Sort all numbers after each arrival', 'Track only the running maximum'],
    explanation: 'The heap keeps the k largest values. A new number replaces the top only if it is bigger. O(log k) per number and O(k) space.',
  },
  {
    id: 'hp-keep-three',
    topic: 'heaps',
    kind: 'output',
    difficulty: 1,
    prompt: 'What does this print?',
    code: `import heapq
h = []
for x in [5, 1, 8, 3, 9, 2]:
    heapq.heappush(h, x)
    if len(h) > 3:
        heapq.heappop(h)
print(sorted(h))`,
    correct: '[5, 8, 9]',
    wrong: ['[1, 2, 3]', '[8, 9]', '[3, 5, 8]'],
    explanation: 'heappop removes the smallest value, so trimming to size 3 keeps the 3 largest values seen.',
  },
  {
    id: 'hp-max-heap',
    topic: 'heaps',
    kind: 'concept',
    difficulty: 1,
    prompt: "Python's heapq is a min-heap. How do you use it as a max-heap of numbers?",
    correct: 'Push negated values and negate them again when popping',
    wrong: ['Call heapq.reverse() once', 'Pass reverse=True to heappush', 'Call heapq.nlargest after every push'],
    explanation: 'The smallest -x belongs to the largest x. For objects, push tuples like (-priority, counter, item); the counter breaks ties so the items themselves are never compared.',
  },
  {
    id: 'hp-heapify',
    topic: 'heaps',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Turning an unsorted list into a heap with heapq.heapify. Time?',
    correct: 'O(n)',
    wrong: ['O(n log n)', 'O(log n)', 'O(n²)'],
    explanation: 'Bottom-up heapify sifts down each node from the last parent (index n // 2 - 1) back to the root. Most nodes sit near the leaves and move only a little, and the total work adds up to O(n). Pushing n items one by one is O(n log n).',
  },
  {
    id: 'hp-median',
    topic: 'heaps',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Find the median of a growing stream of numbers at any time, with O(log n) inserts.',
    correct: 'Two heaps: a max-heap for the lower half and a min-heap for the upper half',
    wrong: ['One min-heap of everything', 'Sort the numbers on every insert', 'A stack of numbers'],
    explanation: 'Keep the halves balanced (sizes differ by at most 1). The median is the top of the larger heap, or the average of both tops. O(log n) insert, O(1) median.',
  },
  {
    id: 'hp-top-k-key',
    topic: 'heaps',
    kind: 'fill',
    difficulty: 2,
    prompt: 'Top k most frequent values. What key goes in the blank?',
    code: `import heapq
from collections import Counter

def top_k(nums, k):
    counts = Counter(nums)
    return heapq.nlargest(k, counts.keys(), key=____)`,
    test: `assert sorted(top_k([1, 1, 1, 2, 2, 3], 2)) == [1, 2]
assert top_k([4, 4, 9, 9, 9, 1], 1) == [9]`,
    correct: 'counts.get',
    wrong: ['len', 'lambda x: x', 'counts.values'],
    explanation: 'nlargest ranks each value by key(value), and counts.get(value) is its frequency. nlargest uses a heap of size k internally: O(n log k).',
  },
  {
    id: 'hp-dijkstra',
    topic: 'heaps',
    kind: 'complexity',
    difficulty: 3,
    prompt: 'Dijkstra with a binary heap on a graph with V vertices and E edges. Time?',
    correct: 'O((V + E) log V)',
    wrong: ['O(V²) always', 'O(E)', 'O(V · E)'],
    explanation: 'Each edge can push one entry into the heap, and each push or pop costs O(log V). O(V²) is the array-based version without a heap; O(V · E) is Bellman-Ford.',
  },
  {
    id: 'hp-task-scheduler',
    topic: 'heaps',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Task scheduler: the same task needs n idle slots between runs. Minimum total time?',
    correct: 'Greedy with a max-heap of remaining counts (or a formula from the most frequent task)',
    wrong: ['Binary search on the answer', 'Union-find on the tasks', 'A sliding window over the tasks'],
    explanation: 'Always run the task with the most remaining work. Shortcut: (max_count - 1) × (n + 1) + (number of tasks with max_count), but at least the total number of tasks.',
  },
];
