import { DsaQuestion } from '../types';

export const backtracking: DsaQuestion[] = [
  {
    id: 'bt-subset-count',
    topic: 'backtracking',
    kind: 'complexity',
    difficulty: 1,
    prompt: 'How many subsets does a set of n distinct elements have?',
    correct: '2^n',
    wrong: ['n!', 'n²', '2n'],
    explanation: 'Each element is either in or out: 2 choices, n times. Generating them all costs O(n · 2^n), since copying each subset can take O(n).',
  },
  {
    id: 'bt-permutations',
    topic: 'backtracking',
    kind: 'fill',
    difficulty: 2,
    prompt: 'Generate all permutations. What goes in the blank?',
    code: `def permutations(nums):
    out = []
    def go(path, used):
        if len(path) == len(nums):
            out.append(path[:])
            return
        for i, x in enumerate(nums):
            if used[i]:
                continue
            used[i] = True
            path.append(x)
            go(path, used)
            path.pop()
            ____
    go([], [False] * len(nums))
    return out`,
    test: `assert sorted(permutations([1, 2, 3])) == [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]
assert permutations([7]) == [[7]]`,
    correct: 'used[i] = False',
    wrong: ['used[i] = True', 'path.clear()', 'return'],
    explanation: 'Backtracking undoes every change after the recursive call. path.pop() undoes the append, and used[i] = False makes x available again for other positions.',
  },
  {
    id: 'bt-copy-path',
    topic: 'backtracking',
    kind: 'concept',
    difficulty: 1,
    prompt: 'Why does out.append(path) (instead of out.append(path[:])) give wrong results in backtracking?',
    correct: 'Every entry is the same list object, which is empty once backtracking finishes',
    wrong: ['append is too slow for large inputs', 'path[:] sorts the list', 'Python does not allow nested lists'],
    explanation: 'path is changed in place by append and pop. Storing it stores a reference, so all results end up showing its final state. Copy it when you record a result.',
  },
  {
    id: 'bt-n-queens',
    topic: 'backtracking',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'N-Queens: placing queens row by row, how do you check the diagonals in O(1)?',
    correct: 'Keep sets of used (row - col) and (row + col) values',
    wrong: ['Scan the whole board for each placement', 'Sort the queens by column', 'Binary search over placed queens'],
    explanation: 'All cells on one "\\" diagonal share row - col, and all cells on one "/" diagonal share row + col. Together with a set of used columns, each check is O(1).',
  },
  {
    id: 'bt-subsets-trace',
    topic: 'backtracking',
    kind: 'output',
    difficulty: 2,
    prompt: 'What does this print?',
    code: `res = []
def go(start, path):
    res.append(path[:])
    for i in range(start, 3):
        path.append(i)
        go(i + 1, path)
        path.pop()
go(0, [])
print(len(res), res[3])`,
    correct: '8 [0, 1, 2]',
    wrong: ['8 [1]', '7 [0, 1, 2]', '8 [0, 2]'],
    explanation: 'This generates all 2³ = 8 subsets in depth-first order: [], [0], [0, 1], [0, 1, 2], [0, 2], [1], [1, 2], [2]. Index 3 is [0, 1, 2].',
  },
  {
    id: 'bt-combination-sum',
    topic: 'backtracking',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Combination sum: numbers can be reused. How do you avoid returning both [2, 3] and [3, 2]?',
    correct: 'Pass a start index and only pick numbers from that index onward',
    wrong: ['Greedy: take the largest number first', 'BFS by remaining sum', 'Shuffle the input before searching'],
    explanation: 'Each combination is then built in index order, so it appears once. Recursing with i (not i + 1) allows reusing the same number.',
  },
  {
    id: 'bt-perm-cost',
    topic: 'backtracking',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Generating all permutations of n distinct elements. Time?',
    correct: 'O(n · n!)',
    wrong: ['O(2^n)', 'O(n²)', 'O(n! / n)'],
    explanation: 'There are n! permutations and copying each one costs O(n).',
  },
  {
    id: 'bt-pruning',
    topic: 'backtracking',
    kind: 'concept',
    difficulty: 1,
    prompt: 'What does "pruning" mean in backtracking?',
    correct: 'Stopping a branch early when it cannot lead to a valid answer',
    wrong: ['Removing duplicates from the input', 'Sorting the output', 'Memoizing every call'],
    explanation: 'Example: in combination sum with sorted numbers, stop the loop once a number exceeds the remaining target. The worst case is the same, but real runs get much faster.',
  },
];
