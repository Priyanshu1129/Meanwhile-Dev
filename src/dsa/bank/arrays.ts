import { DsaQuestion } from '../types';

export const arrays: DsaQuestion[] = [
  {
    id: 'arr-two-sum',
    topic: 'arrays',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Unsorted array, find the indices of two numbers that add up to a target. Best approach?',
    correct: 'One pass with a hash map of value → index',
    wrong: ['Sort, then binary search for each number', 'Two nested loops over all pairs', 'Sliding window'],
    explanation:
      'For each x, check whether target - x is already in the map, then store x. O(n) time, O(n) space. Sorting costs O(n log n) and loses the original indices unless you sort (value, index) pairs; nested loops are O(n²).',
  },
  {
    id: 'arr-dup-set',
    topic: 'arrays',
    kind: 'complexity',
    difficulty: 1,
    prompt: 'You check whether an array has duplicates by adding each value to a set. Time and extra space?',
    correct: 'O(n) time, O(n) space',
    wrong: ['O(n log n) time, O(1) space', 'O(n²) time, O(1) space', 'O(n) time, O(1) space'],
    explanation: "Each set insert and lookup is O(1) on average, and the set can hold up to n values. Sorting first gives O(n log n) time and can use O(1) extra space with an in-place sort such as heapsort (Python's sort may use up to O(n)).",
  },
  {
    id: 'arr-counter-tie',
    topic: 'arrays',
    kind: 'output',
    difficulty: 2,
    prompt: 'What does this print?',
    code: `from collections import Counter
c = Counter("mississippi")
print(c.most_common(1)[0])`,
    correct: "('i', 4)",
    wrong: ["('s', 4)", "('p', 2)", "('m', 1)"],
    explanation: "'i' and 's' both appear 4 times. most_common keeps ties in first-seen order, and 'i' appears before 's'.",
  },
  {
    id: 'arr-prefix-sum',
    topic: 'arrays',
    kind: 'fill',
    difficulty: 2,
    prompt: 'Answer range-sum queries in O(1) each. What goes in the blank?',
    code: `def range_sums(nums, queries):
    prefix = [0]
    for x in nums:
        prefix.append(prefix[-1] + x)
    # sum of nums[l..r], inclusive
    return [____ for l, r in queries]`,
    test: `assert range_sums([1, 2, 3, 4], [(0, 3), (1, 2), (0, 0)]) == [10, 5, 1]
assert range_sums([5, -2, 7], [(1, 1), (0, 2)]) == [-2, 10]`,
    correct: 'prefix[r + 1] - prefix[l]',
    wrong: ['prefix[r] - prefix[l]', 'prefix[r] - prefix[l - 1]', 'prefix[r + 1] - prefix[l + 1]'],
    explanation: 'prefix[i] is the sum of the first i numbers, so nums[l..r] = prefix[r + 1] - prefix[l]. The leading 0 avoids a special case for l = 0.',
  },
  {
    id: 'arr-hash-worst',
    topic: 'arrays',
    kind: 'concept',
    difficulty: 2,
    prompt: 'Why can a hash map lookup degrade to O(n) in the worst case?',
    correct: 'Many keys collide into the same buckets',
    wrong: ['The map re-sorts its keys on every insert', 'String keys are always slow', 'Maps with more than 1,000 keys switch to a list'],
    explanation: 'Lookups are O(1) on average because keys spread across buckets. If many keys hash to the same place, a lookup has to walk all of them.',
  },
  {
    id: 'arr-anagram-key',
    topic: 'arrays',
    kind: 'pattern',
    difficulty: 1,
    prompt: "Group words that are anagrams (e.g. 'eat', 'tea', 'ate'). Which hash map key works?",
    correct: "The word's sorted letters (or a 26-letter count tuple)",
    wrong: ["The word's length", 'The first letter', "The sum of the letters' character codes"],
    explanation: "Anagrams share exactly the same sorted letters. Length and first letter group non-anagrams together, and code sums collide too: 'ad' and 'bc' both sum to 197.",
  },
  {
    id: 'arr-kadane-bug',
    topic: 'arrays',
    kind: 'spotBug',
    difficulty: 2,
    prompt: 'This should return the largest sum of a contiguous subarray. What is wrong?',
    code: `def max_subarray(nums):
    best = 0
    cur = 0
    for x in nums:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best`,
    correct: 'best starts at 0, so an all-negative array returns 0 instead of its largest value',
    wrong: ['cur must be reset to 0 whenever it goes negative', 'max(x, cur + x) should be min(x, cur + x)', 'The loop must start at index 1'],
    explanation: 'Kadane\'s algorithm is right, but the answer must be a real subarray. For [-3, -1] it should be -1. Start best at nums[0] or float("-inf").',
  },
  {
    id: 'arr-topk-bucket',
    topic: 'arrays',
    kind: 'complexity',
    difficulty: 3,
    prompt: 'Top k most frequent elements using bucket sort by frequency (bucket i holds values seen i times). Time?',
    correct: 'O(n)',
    wrong: ['O(n log n)', 'O(n log k)', 'O(k log n)'],
    explanation: 'Counting is O(n), frequencies range from 1 to n so there are n + 1 buckets, and scanning them from the top is O(n). The heap approach is O(n log k).',
  },
  {
    id: 'arr-xor-single',
    topic: 'arrays',
    kind: 'output',
    difficulty: 1,
    prompt: 'Every number appears twice except one. What does this print?',
    code: `x = 0
for n in [4, 1, 2, 1, 2]:
    x ^= n
print(x)`,
    correct: '4',
    wrong: ['0', '1', '2'],
    explanation: 'a ^ a = 0 and a ^ 0 = a, and XOR order does not matter, so the pairs cancel and the single number is left. O(n) time, O(1) space.',
  },
  {
    id: 'arr-product-except-self',
    topic: 'arrays',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Product of array except self, without using division. Best approach?',
    correct: 'Multiply prefix products from the left by suffix products from the right',
    wrong: ['Multiply everything, then divide by each element', 'Nested loops for every index', 'Sort first, then multiply neighbours'],
    explanation: 'answer[i] = (product of everything left of i) × (product of everything right of i). Two passes, O(n) time, O(1) extra space besides the output. Division is not allowed and breaks on zeros.',
  },
];
