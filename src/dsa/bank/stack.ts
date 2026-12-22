import { DsaQuestion } from '../types';

export const stack: DsaQuestion[] = [
  {
    id: 'st-brackets',
    topic: 'stack',
    kind: 'pattern',
    difficulty: 1,
    prompt: "Check whether brackets like '([]{})' are balanced.",
    correct: 'A stack: push openers, pop and compare on each closer',
    wrong: ['Count openers and closers of each type', 'A queue of characters', 'Two pointers from both ends'],
    explanation: "Counting fails for '([)]': the counts match but the nesting is wrong. A stack checks that each closer matches the most recent unmatched opener.",
  },
  {
    id: 'st-daily-temps',
    topic: 'stack',
    kind: 'pattern',
    difficulty: 2,
    prompt: "For each day's temperature, find how many days until a warmer one, in O(n).",
    correct: 'A monotonic decreasing stack of indices',
    wrong: ['A min-heap of temperatures', 'A sliding window', 'Binary search on each day'],
    explanation: 'Keep unanswered days on the stack. A warmer day pops every cooler day off the top of the stack and answers them. Each index is pushed and popped once: O(n). A min-heap also works, but in O(n log n).',
  },
  {
    id: 'st-rpn',
    topic: 'stack',
    kind: 'output',
    difficulty: 1,
    prompt: 'Evaluate reverse Polish notation. What does this print?',
    code: `stack = []
for tok in "2 3 + 4 *".split():
    if tok in "+-*":
        b, a = stack.pop(), stack.pop()
        stack.append(a + b if tok == "+" else a - b if tok == "-" else a * b)
    else:
        stack.append(int(tok))
print(stack)`,
    correct: '[20]',
    wrong: ['[14]', '20', '[5, 4]'],
    explanation: '2 3 + gives 5, then 5 4 * gives 20. It prints the list, so the output is [20]. Note the pop order: the first pop is the right operand.',
  },
  {
    id: 'st-next-greater',
    topic: 'stack',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Next greater element for every item using a monotonic stack. Time?',
    correct: 'O(n): each index is pushed and popped at most once',
    wrong: ['O(n²) because of the inner while loop', 'O(n log n)', 'O(n) only if the array is sorted'],
    explanation: 'The inner while loop looks quadratic, but across the whole run there are at most n pops in total.',
  },
  {
    id: 'st-two-stack-queue',
    topic: 'stack',
    kind: 'concept',
    difficulty: 2,
    prompt: "A queue built from two stacks ('in' and 'out'; refill 'out' only when it is empty). Amortized cost of dequeue?",
    correct: "O(1): each element moves from 'in' to 'out' at most once",
    wrong: ['O(n) every time', 'O(log n)', 'O(1) only while the queue has fewer than 2 items'],
    explanation: 'A single dequeue can cost O(n) when it refills, but every element is moved only once in its lifetime, so the average per operation is O(1).',
  },
  {
    id: 'st-min-stack',
    topic: 'stack',
    kind: 'fill',
    difficulty: 2,
    prompt: 'A stack that returns its minimum in O(1). What goes in the blank?',
    code: `class MinStack:
    def __init__(self):
        self.items = []  # pairs of (value, min so far)

    def push(self, x):
        current_min = x if not self.items else ____
        self.items.append((x, current_min))

    def pop(self):
        self.items.pop()

    def get_min(self):
        return self.items[-1][1]`,
    test: `s = MinStack()
s.push(5); s.push(3); s.push(7)
assert s.get_min() == 3
s.push(2)
assert s.get_min() == 2
s.pop(); s.pop()
assert s.get_min() == 3
s.pop()
assert s.get_min() == 5
t = MinStack()
t.push(5); t.push(1); t.push(9); t.push(8)
assert t.get_min() == 1`,
    correct: 'min(x, self.items[-1][1])',
    wrong: ['min(x, self.items[-1][0])', 'self.items[-1][1]', 'max(x, self.items[-1][1])'],
    explanation: 'Each entry stores the minimum of everything at or below it, so popping restores the previous minimum for free. Comparing with the previous value (index 0) instead of the previous minimum loses older minimums.',
  },
  {
    id: 'st-histogram',
    topic: 'stack',
    kind: 'pattern',
    difficulty: 3,
    prompt: 'Largest rectangle in a histogram, in O(n).',
    correct: 'A monotonic increasing stack of bar indices',
    wrong: ['Two pointers from both ends', 'Prefix sums of heights', 'Greedy: always extend from the tallest bar'],
    explanation: 'When a shorter bar arrives, each taller bar popped from the stack has found its right boundary; the new stack top is its left boundary. Width × height gives its best rectangle.',
  },
  {
    id: 'st-deque',
    topic: 'stack',
    kind: 'concept',
    difficulty: 1,
    prompt: 'For a BFS queue in Python, why use collections.deque instead of list.pop(0)?',
    correct: 'deque.popleft() is O(1); list.pop(0) shifts every element, O(n)',
    wrong: ['Lists cannot hold tuples', 'deque keeps its items sorted', 'list.pop(0) removes the last element'],
    explanation: 'A list is a dynamic array, so removing from the front moves everything left. A BFS over n nodes with list.pop(0) becomes O(n²).',
  },
];
