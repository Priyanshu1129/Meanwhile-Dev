import { DsaQuestion } from '../types';

export const binarySearch: DsaQuestion[] = [
  {
    id: 'bs-classic',
    topic: 'binarySearch',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Classic binary search on a sorted list. What is the loop condition?',
    code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while ____:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`,
    test: `assert search([1, 3, 5, 7], 7) == 3
assert search([1, 3, 5, 7], 1) == 0
assert search([5], 5) == 0
assert search([1, 3], 4) == -1`,
    correct: 'lo <= hi',
    wrong: ['lo < hi', 'lo + 1 < hi', 'lo < len(nums) - 1'],
    explanation: 'hi is inclusive, so a range with one element (lo == hi) still has to be checked. With lo < hi, searching [5] for 5 returns -1.',
  },
  {
    id: 'bs-rotated-min',
    topic: 'binarySearch',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Find the minimum of a sorted array that was rotated (e.g. [4, 5, 6, 7, 0, 1, 2]) in O(log n).',
    correct: 'Binary search: compare nums[mid] with nums[hi] to see which half holds the drop',
    wrong: ['A linear scan for the drop', 'Sort the array again', 'Two pointers moving inward'],
    explanation: 'If nums[mid] > nums[hi], the minimum is to the right of mid; otherwise it is at mid or to its left. Each step halves the range.',
  },
  {
    id: 'bs-koko',
    topic: 'binarySearch',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Koko eats bananas: find the minimum eating speed that finishes all piles within h hours.',
    correct: 'Binary search on the speed, checking whether each speed finishes in time',
    wrong: ['Greedy: always eat the largest pile first', 'Dynamic programming over piles', 'Sort the piles and take the median'],
    explanation: 'If speed s works, every faster speed also works. That monotonic yes/no lets you binary search the answer between 1 and max(piles).',
  },
  {
    id: 'bs-answer-cost',
    topic: 'binarySearch',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Binary search on the answer over the range [1, M], where each feasibility check is O(n). Total time?',
    correct: 'O(n log M)',
    wrong: ['O(M log n)', 'O(n · M)', 'O(log n · log M)'],
    explanation: 'Binary search over M values makes about log M checks, and each check costs O(n).',
  },
  {
    id: 'bs-bisect',
    topic: 'binarySearch',
    kind: 'output',
    difficulty: 2,
    prompt: 'What does this print?',
    code: `import bisect
a = [1, 2, 2, 2, 5]
print(bisect.bisect_left(a, 2), bisect.bisect_right(a, 2), bisect.bisect_left(a, 3))`,
    correct: '1 4 4',
    wrong: ['1 3 4', '2 4 5', '1 4 5'],
    explanation: 'bisect_left gives the first index where 2 could go (before the 2s), bisect_right the index after the last 2. 3 would go before 5, at index 4.',
  },
  {
    id: 'bs-mid-overflow',
    topic: 'binarySearch',
    kind: 'concept',
    difficulty: 1,
    prompt: 'Why do many people write mid = lo + (hi - lo) // 2 instead of (lo + hi) // 2?',
    correct: 'In languages with fixed-size integers (Java, C++), lo + hi can overflow',
    wrong: ['It is faster in Python', 'It rounds up instead of down', 'It prevents infinite loops when lo == hi'],
    explanation: 'Python integers do not overflow, so both are fine there. In Java or C++, lo + hi can exceed the int range for large arrays.',
  },
  {
    id: 'bs-lower-bound-bug',
    topic: 'binarySearch',
    kind: 'spotBug',
    difficulty: 2,
    prompt: 'This should return the index of the first element ≥ target. What is wrong?',
    code: `def first_ge(nums, target):
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < target:
            lo = mid
        else:
            hi = mid
    return lo`,
    correct: 'lo = mid can loop forever; it must be lo = mid + 1',
    wrong: ['hi must start at len(nums) - 1', 'The condition must be lo <= hi', 'hi = mid must be hi = mid - 1'],
    explanation: 'When hi = lo + 1, mid equals lo. If nums[mid] < target, lo stays the same and the loop never ends. nums[mid] is known to be too small, so skip it.',
  },
  {
    id: 'bs-matrix',
    topic: 'binarySearch',
    kind: 'pattern',
    difficulty: 2,
    prompt: "Search a matrix whose rows are sorted and each row starts after the previous row's last value, in O(log(m·n)).",
    correct: 'Binary search it as one sorted list of m·n items, mapping i → (i // n, i % n)',
    wrong: ['BFS from the top-left corner', 'Scan every row', 'Put every value in a hash set first'],
    explanation: 'Read row by row, the matrix is one sorted sequence, so a single binary search takes O(log(m·n)).',
  },
];
