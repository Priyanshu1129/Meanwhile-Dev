import { DsaQuestion } from '../types';

export const dp: DsaQuestion[] = [
  {
    id: 'dp-stairs',
    topic: 'dp',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Climbing stairs (1 or 2 steps at a time): number of ways to reach step n, in O(1) space.',
    code: `def climb(n):
    a, b = 1, 1  # ways to reach step 0 and step 1
    for _ in range(n - 1):
        a, b = ____
    return b`,
    test: `assert climb(1) == 1
assert climb(2) == 2
assert climb(3) == 3
assert climb(5) == 8`,
    correct: 'b, a + b',
    wrong: ['a + b, b', 'b, a * b', 'a, a + b'],
    explanation: 'ways(i) = ways(i - 1) + ways(i - 2), the Fibonacci recurrence. Keep only the last two values and shift them forward.',
  },
  {
    id: 'dp-house-robber',
    topic: 'dp',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'House robber: maximum total from houses in a row, never taking two neighbours.',
    correct: 'DP: best[i] = max(best[i - 1], best[i - 2] + nums[i])',
    wrong: ['Greedy: take every other house', 'Sort and take the biggest values', 'A sliding window of size 2'],
    explanation: 'At each house you either skip it or take it plus the best up to two houses back. Every other house fails for [2, 1, 1, 9], where the best is 2 + 9 = 11.',
  },
  {
    id: 'dp-lcs-cost',
    topic: 'dp',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Longest common subsequence of strings of length m and n, with a 2D table. Time?',
    correct: 'O(m · n)',
    wrong: ['O(m + n)', 'O(2^(m + n))', 'O(m · n · log n)'],
    explanation: 'The table has (m + 1)(n + 1) cells and each is filled in O(1). Without memoization the recursion is exponential.',
  },
  {
    id: 'dp-properties',
    topic: 'dp',
    kind: 'concept',
    difficulty: 1,
    prompt: 'Which two properties make a problem a good fit for dynamic programming?',
    correct: 'Overlapping subproblems and optimal substructure',
    wrong: ['Sorted input and unique values', 'A greedy choice and no recursion', 'Small input and integer values only'],
    explanation: 'Overlapping subproblems mean caching saves repeated work. Optimal substructure means the best answer can be built from the best answers to smaller parts.',
  },
  {
    id: 'dp-coin-change',
    topic: 'dp',
    kind: 'output',
    difficulty: 2,
    prompt: 'Minimum number of coins. What does this print?',
    code: `coins = [1, 3, 4]
amount = 6
dp = [0] + [float("inf")] * amount
for a in range(1, amount + 1):
    for c in coins:
        if c <= a:
            dp[a] = min(dp[a], dp[a - c] + 1)
print(dp[amount])`,
    correct: '2',
    wrong: ['3', '4', '6'],
    explanation: '6 = 3 + 3. Greedy (largest coin first) would pick 4 + 1 + 1, which is 3 coins. That is why coin change needs DP.',
  },
  {
    id: 'dp-lis-nlogn',
    topic: 'dp',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Length of the longest increasing subsequence, in O(n log n).',
    correct: 'Keep the smallest tail for each length and binary search where each number goes',
    wrong: ['Sort the array and compare with the original', 'A sliding window of increasing runs', 'A monotonic stack alone'],
    explanation: 'tails[k] is the smallest possible last value of an increasing subsequence of length k + 1. Each number replaces the first tail ≥ it (bisect_left) or extends the list.',
  },
  {
    id: 'dp-memo-bug',
    topic: 'dp',
    kind: 'spotBug',
    difficulty: 1,
    prompt: 'This memoized Fibonacci is still slow for n = 40. Why?',
    code: `def fib(n, memo={}):
    if n <= 1:
        return n
    if n in memo:
        return memo[n]
    return fib(n - 1) + fib(n - 2)`,
    correct: 'It never stores results in memo, so it is still exponential',
    wrong: ['The shared default memo={} gives wrong answers', 'The base case must be n == 0 only', 'fib(n - 2) must be fib(n - 1)'],
    explanation: 'Save the result before returning: memo[n] = fib(n - 1) + fib(n - 2). The shared default dict is a real Python gotcha, but here it would not give wrong answers.',
  },
  {
    id: 'dp-knapsack-direction',
    topic: 'dp',
    kind: 'concept',
    difficulty: 3,
    prompt: '0/1 knapsack with a 1D array dp[capacity]. Which way do you loop over capacity for each item?',
    correct: 'From high to low, so each item is used at most once',
    wrong: ['From low to high', 'Either direction works', 'Low to high, then high to low'],
    explanation: 'Going high to low, dp[c - w] still holds the value from before this item. Going low to high lets an item be reused, which solves the unbounded knapsack instead.',
  },
  {
    id: 'dp-edit-distance',
    topic: 'dp',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Edit distance: minimum inserts, deletes and replacements to turn one word into another.',
    correct: '2D DP over prefixes: dp[i][j] from insert, delete or replace',
    wrong: ['Greedy: match characters left to right', 'Sort both words and compare', 'A sliding window over both words'],
    explanation: 'If the characters match, dp[i][j] = dp[i - 1][j - 1]; otherwise it is 1 + the min of the three neighbours. O(m · n) time.',
  },
  {
    id: 'dp-word-break',
    topic: 'dp',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Word break: can a string be split into words from a dictionary?',
    correct: 'DP over prefixes: ok[i] is true if some ok[j] is true and s[j:i] is a word',
    wrong: ['Greedy: always take the longest matching word', 'Two pointers from both ends', 'A heap of words by length'],
    explanation: 'Greedy fails for "abcd" with words {"ab", "abc", "cd"}: taking "abc" leaves "d", but "ab" + "cd" works.',
  },
];
