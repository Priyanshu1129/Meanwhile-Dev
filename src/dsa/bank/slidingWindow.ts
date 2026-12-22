import { DsaQuestion } from '../types';

export const slidingWindow: DsaQuestion[] = [
  {
    id: 'sw-longest-unique',
    topic: 'slidingWindow',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Length of the longest substring without repeating characters, in O(n).',
    correct: 'Sliding window with a set (or a last-seen index map)',
    wrong: ['Sort the string first', 'Dynamic programming over all substrings', 'Binary search on the answer with a stack'],
    explanation: 'Grow the window to the right; when a character repeats, move the left edge past its previous position. Each character enters and leaves once: O(n).',
  },
  {
    id: 'sw-fixed-k',
    topic: 'slidingWindow',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Maximum sum of any k consecutive numbers. What goes in the blank?',
    code: `def max_sum_k(nums, k):
    window = sum(nums[:k])
    best = window
    for i in range(k, len(nums)):
        window += ____
        best = max(best, window)
    return best`,
    test: `assert max_sum_k([2, 1, 5, 1, 3, 2], 3) == 9
assert max_sum_k([1, 2, 3], 3) == 6
assert max_sum_k([5, -10, 1, 1], 2) == 2`,
    correct: 'nums[i] - nums[i - k]',
    wrong: ['nums[i] - nums[i - k + 1]', 'nums[i]', 'nums[i - k] - nums[i]'],
    explanation: 'Sliding by one adds the new right value nums[i] and drops the value that just left, nums[i - k]. O(n) instead of O(n·k).',
  },
  {
    id: 'sw-amortized',
    topic: 'slidingWindow',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'A variable-size window where the left edge only moves forward: each element enters and leaves at most once. Total time?',
    correct: 'O(n)',
    wrong: ['O(n²)', 'O(n log n)', 'O(n·k)'],
    explanation: 'Even with a while loop inside the for loop, the left pointer moves at most n times in total, so the work is at most 2n steps (amortized analysis).',
  },
  {
    id: 'sw-min-len-sum',
    topic: 'slidingWindow',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Shortest subarray with sum ≥ target, where all numbers are positive.',
    correct: 'Expand right; while the sum ≥ target, record the length and shrink from the left',
    wrong: ['Prefix sums plus a hash map of exact sums', 'Sort and take the largest numbers', 'Greedy: start from the largest number and grow toward the larger neighbour'],
    explanation: 'With only positive numbers, growing the window raises the sum and shrinking lowers it, so the window logic is safe. Sorting breaks contiguity.',
  },
  {
    id: 'sw-negatives',
    topic: 'slidingWindow',
    kind: 'concept',
    difficulty: 3,
    prompt: 'Why does the expand/shrink window fail for "count subarrays with sum exactly k" when numbers can be negative?',
    correct: 'Shrinking no longer always lowers the sum, so you cannot tell which edge to move',
    wrong: ['Negative numbers cannot be stored in a window', 'The window would need O(n²) memory', 'It works fine with negative numbers'],
    explanation: 'The window relies on monotonic sums. With negatives, use prefix sums and a hash map of how often each prefix sum has appeared: O(n).',
  },
  {
    id: 'sw-trace-left',
    topic: 'slidingWindow',
    kind: 'output',
    difficulty: 2,
    prompt: 'What does this print?',
    code: `s = "abcabcbb"
seen = {}
left = best = 0
for right, ch in enumerate(s):
    if ch in seen and seen[ch] >= left:
        left = seen[ch] + 1
    seen[ch] = right
    best = max(best, right - left + 1)
print(best, left)`,
    correct: '3 7',
    wrong: ['3 5', '4 7', '3 6'],
    explanation: 'The best window is "abc" (length 3). At the end the last two b\'s force left past index 6, so left = 7.',
  },
  {
    id: 'sw-window-max',
    topic: 'slidingWindow',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Maximum of every window of size k, in O(n) total.',
    correct: 'A deque of indices whose values are kept in decreasing order',
    wrong: ['A max-heap without removing old values', 'Sort each window', 'Two pointers from both ends'],
    explanation: 'Pop smaller values from the back before pushing (they can never be a max again) and drop the front when it leaves the window. Each index is pushed and popped once.',
  },
  {
    id: 'sw-k-distinct-bug',
    topic: 'slidingWindow',
    kind: 'spotBug',
    difficulty: 2,
    prompt: 'Longest substring with at most k distinct characters. What is wrong?',
    code: `def longest_k_distinct(s, k):
    count = {}
    left = best = 0
    for right, ch in enumerate(s):
        count[ch] = count.get(ch, 0) + 1
        while len(count) > k:
            count[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best`,
    correct: 'Characters whose count drops to 0 are never removed, so len(count) never shrinks',
    wrong: ['The while should be an if', 'best should be updated before counting s[right]', 'left should start at 1'],
    explanation: 'len(count) counts keys, including ones with a count of 0. Delete a key when its count hits 0; otherwise left keeps moving past right and the code crashes (KeyError or IndexError).',
  },
];
