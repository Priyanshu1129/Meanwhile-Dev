import { DsaQuestion } from '../types';

export const twoPointers: DsaQuestion[] = [
  {
    id: 'tp-sorted-pair',
    topic: 'twoPointers',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Sorted array: find two numbers that add up to a target, in O(n) time and O(1) extra space.',
    correct: 'Two pointers from both ends, moving one inward based on the sum',
    wrong: ['A hash set of seen values', 'Binary search for every element', 'A sliding window of fixed size'],
    explanation: 'Sum too small → move the left pointer right; too big → move the right pointer left. O(n) time, O(1) space. A hash set needs O(n) space, and binary search for each element uses O(1) space but costs O(n log n).',
  },
  {
    id: 'tp-palindrome',
    topic: 'twoPointers',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Check whether a string is a palindrome, ignoring non-alphanumeric characters and case.',
    code: `def is_palindrome(s):
    l, r = 0, len(s) - 1
    while l < r:
        if not s[l].isalnum():
            l += 1
        elif not s[r].isalnum():
            r -= 1
        elif s[l].lower() != s[r].lower():
            return False
        else:
            ____
    return True`,
    test: `assert is_palindrome("A man, a plan, a canal: Panama")
assert is_palindrome("aba")
assert not is_palindrome("race a car")
assert not is_palindrome("abca")`,
    correct: 'l, r = l + 1, r - 1',
    wrong: ['l += 1', 'r -= 1', 'return True'],
    explanation: 'When both ends match, move both pointers inward. Moving only one compares the wrong pair, and returning early ignores the middle.',
  },
  {
    id: 'tp-3sum',
    topic: 'twoPointers',
    kind: 'complexity',
    difficulty: 2,
    prompt: '3Sum (all unique triplets summing to 0) by sorting, then running two pointers for each element. Time?',
    correct: 'O(n²)',
    wrong: ['O(n log n)', 'O(n³)', 'O(n)'],
    explanation: 'Sorting is O(n log n). Then, for each of n elements, a two-pointer scan is O(n). The O(n²) part dominates.',
  },
  {
    id: 'tp-container',
    topic: 'twoPointers',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Container with most water: with pointers at both ends, which pointer do you move after computing the area?',
    correct: 'The one at the shorter line',
    wrong: ['The one at the taller line', 'Both pointers at once', 'Always the left one'],
    explanation: 'The area is limited by the shorter line. Moving the taller one can only shrink the width without raising that limit, so it never helps.',
  },
  {
    id: 'tp-move-zeros',
    topic: 'twoPointers',
    kind: 'output',
    difficulty: 1,
    prompt: 'What does this print?',
    code: `nums = [0, 1, 0, 3, 12]
w = 0
for r in range(len(nums)):
    if nums[r] != 0:
        nums[w], nums[r] = nums[r], nums[w]
        w += 1
print(nums)`,
    correct: '[1, 3, 12, 0, 0]',
    wrong: ['[0, 0, 1, 3, 12]', '[1, 3, 0, 0, 12]', '[12, 3, 1, 0, 0]'],
    explanation: 'w marks where the next non-zero goes. Swapping keeps the non-zeros in their original order and pushes zeros to the end, in place.',
  },
  {
    id: 'tp-merge-sorted',
    topic: 'twoPointers',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Merge two sorted arrays into one sorted array. Best approach?',
    correct: 'One pointer per array, always taking the smaller current value',
    wrong: ['Concatenate, then sort', 'Insert each value into the result with binary search', 'Count values in a hash map'],
    explanation: 'Each step outputs one value, so it is O(n + m). Concatenating and sorting is O((n + m) log(n + m)). This is the merge step of merge sort.',
  },
  {
    id: 'tp-dedupe-bug',
    topic: 'twoPointers',
    kind: 'spotBug',
    difficulty: 2,
    prompt: 'Remove duplicates in place from a sorted list and return the new length k. What is wrong?',
    code: `def remove_duplicates(nums):
    k = 1
    for i in range(1, len(nums)):
        if nums[i] != nums[i - 1]:
            nums[k] = nums[i]
            k += 1
    return k`,
    correct: 'It returns 1 for an empty list instead of 0',
    wrong: ['It overwrites values it still needs to compare', 'It should compare nums[i] with nums[k] + 1', 'The loop must start at index 0'],
    explanation: 'The logic is right: k only trails i, and nums[i - 1] still holds a valid comparison value. Only the empty input breaks it. Add: if not nums: return 0.',
  },
  {
    id: 'tp-rain-space',
    topic: 'twoPointers',
    kind: 'complexity',
    difficulty: 3,
    prompt: 'Trapping rain water with the two-pointer approach. Extra space?',
    correct: 'O(1)',
    wrong: ['O(n)', 'O(log n)', 'O(n²)'],
    explanation: 'You keep only left_max and right_max and move the side with the smaller max. The prefix-max/suffix-max array version uses O(n).',
  },
];
