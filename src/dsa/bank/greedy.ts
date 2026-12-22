import { DsaQuestion } from '../types';

export const greedy: DsaQuestion[] = [
  {
    id: 'gd-merge-intervals',
    topic: 'greedy',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Merge all overlapping intervals.',
    correct: 'Sort by start, then extend the last merged interval whenever the next one overlaps it',
    wrong: ['Sort by length', 'Use a stack without sorting', 'Binary search for each interval'],
    explanation: 'After sorting by start, an interval can only overlap the last merged one. O(n log n) for the sort, then one pass.',
  },
  {
    id: 'gd-merge-fill',
    topic: 'greedy',
    kind: 'fill',
    difficulty: 2,
    prompt: 'Merge overlapping intervals. What goes in the blank?',
    code: `def merge(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:
            ____
        else:
            out.append([start, end])
    return out`,
    test: `assert merge([[1, 3], [2, 6], [8, 10], [15, 18]]) == [[1, 6], [8, 10], [15, 18]]
assert merge([[1, 10], [2, 3]]) == [[1, 10]]
assert merge([[1, 4], [4, 5]]) == [[1, 5]]`,
    correct: 'out[-1][1] = max(out[-1][1], end)',
    wrong: ['out[-1][1] = end', 'out[-1][0] = start', 'out.append([start, end])'],
    explanation: 'The next interval may sit completely inside the last one ([1, 10] and [2, 3]), so take the max of the two ends rather than the new end.',
  },
  {
    id: 'gd-activity',
    topic: 'greedy',
    kind: 'concept',
    difficulty: 2,
    prompt: 'Maximum number of non-overlapping meetings. Which greedy rule is optimal?',
    correct: 'Always pick the meeting that ends earliest',
    wrong: ['Pick the shortest meeting', 'Pick the meeting that starts earliest', 'Pick the meeting with the fewest overlaps'],
    explanation: 'Ending earliest leaves the most room for the rest (an exchange argument proves it). Starting earliest fails when one long meeting covers many short ones, and shortest-first and fewest-overlaps both have counterexamples.',
  },
  {
    id: 'gd-jump-game',
    topic: 'greedy',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Jump game: nums[i] is your maximum jump from index i. Can you reach the last index?',
    correct: 'Scan once, tracking the farthest index reachable so far',
    wrong: ['BFS over every possible jump is the only correct way', 'Sort the array first', 'Binary search on the answer'],
    explanation: 'If the scan reaches an index i > reach, that index is unreachable, so return False. Otherwise update reach = max(reach, i + nums[i]). O(n), O(1) space.',
  },
  {
    id: 'gd-meeting-rooms',
    topic: 'greedy',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Meeting rooms II (minimum rooms) by sorting by start and keeping a min-heap of end times. Time?',
    correct: 'O(n log n)',
    wrong: ['O(n)', 'O(n²)', 'O(log n)'],
    explanation: 'Sorting is O(n log n) and each meeting does at most one push and one pop on the heap, O(log n) each. The final heap size is the answer.',
  },
  {
    id: 'gd-erase-overlap',
    topic: 'greedy',
    kind: 'output',
    difficulty: 2,
    prompt: 'Minimum intervals to remove so the rest do not overlap. What does this print?',
    code: `intervals = [[1, 2], [2, 3], [3, 4], [1, 3]]
intervals.sort(key=lambda x: x[1])
removed, end = 0, float("-inf")
for s, e in intervals:
    if s >= end:
        end = e
    else:
        removed += 1
print(removed)`,
    correct: '1',
    wrong: ['0', '2', '3'],
    explanation: 'Sorted by end: [1, 2], [2, 3], [1, 3], [3, 4]. Only [1, 3] overlaps the chosen ones. Touching endpoints like [1, 2] and [2, 3] do not count as overlapping here.',
  },
  {
    id: 'gd-gas-station',
    topic: 'greedy',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Gas station: find the starting station for a full loop (one exists if total gas ≥ total cost). How do you find it in O(n)?',
    correct: 'Scan once; whenever the running tank goes negative, restart from the next station',
    wrong: ['Try every station as the start', 'Sort the stations by gas', 'Binary search on the start'],
    explanation: 'If you run dry going from a to b, no station between a and b can be the start either, so jump past b. Trying every start is O(n²).',
  },
  {
    id: 'gd-arrows',
    topic: 'greedy',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Minimum arrows to burst balloons given as [start, end] intervals (one arrow bursts all balloons it passes through).',
    correct: 'Sort by end; shoot at the first end and skip every balloon that arrow hits',
    wrong: ['Count the maximum number of overlapping balloons with a heap', 'One arrow per balloon', 'Dynamic programming over all subsets'],
    explanation: 'Shooting at the earliest end hits as many balloons as possible while still bursting the first one. The maximum overlap is the meeting rooms answer, which is a different question.',
  },
];
