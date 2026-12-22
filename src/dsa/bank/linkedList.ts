import { DsaQuestion } from '../types';

export const linkedList: DsaQuestion[] = [
  {
    id: 'll-reverse',
    topic: 'linkedList',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Reverse a singly linked list in place. What goes in the blank?',
    code: `class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def reverse(head):
    prev = None
    cur = head
    while cur:
        nxt = cur.next
        ____
        prev = cur
        cur = nxt
    return prev`,
    test: `def build(xs):
    head = None
    for x in reversed(xs):
        head = Node(x, head)
    return head

def to_list(h):
    out = []
    while h and len(out) < 100:
        out.append(h.val)
        h = h.next
    return out

assert to_list(reverse(build([1, 2, 3]))) == [3, 2, 1]
assert to_list(reverse(build([7]))) == [7]
assert to_list(reverse(build([]))) == []`,
    correct: 'cur.next = prev',
    wrong: ['prev.next = cur', 'cur.next = nxt', 'head.next = prev'],
    explanation: 'Save the next node, point the current node back at prev, then step both forward. When cur runs off the end, prev is the new head.',
  },
  {
    id: 'll-floyd',
    topic: 'linkedList',
    kind: 'concept',
    difficulty: 2,
    prompt: "Floyd cycle detection: inside a cycle, why can't the fast pointer (2 steps) keep jumping over the slow pointer (1 step) without ever landing on it?",
    correct: 'The gap between them shrinks by exactly 1 each step, so it must reach 0',
    wrong: ['Cycles always have an even length', 'The fast pointer slows down inside the cycle', 'It only works if the list is sorted'],
    explanation: 'Once both are in the cycle, fast gains exactly one node per step. A gap that drops by 1 each step cannot jump over 0, so they meet within one lap.',
  },
  {
    id: 'll-nth-from-end',
    topic: 'linkedList',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Remove the n-th node from the end of a list in one pass.',
    correct: 'Move a fast pointer n steps ahead, then move both until fast reaches the end',
    wrong: ['Reverse the list, remove, reverse back', 'Store nodes in a hash map keyed by value', 'Binary search for the node'],
    explanation: 'The gap between the pointers stays n, so when fast hits the end, slow is just before the node to remove. A dummy head handles removing the first node.',
  },
  {
    id: 'll-merge-k',
    topic: 'linkedList',
    kind: 'complexity',
    difficulty: 3,
    prompt: 'Merge k sorted linked lists with a min-heap that holds the current head of each list. Time, with N nodes in total?',
    correct: 'O(N log k)',
    wrong: ['O(N · k)', 'O(k log N)', 'O(N + k)'],
    explanation: 'The heap never holds more than k nodes, and each of the N nodes is pushed and popped once, at O(log k) each.',
  },
  {
    id: 'll-merge-two',
    topic: 'linkedList',
    kind: 'output',
    difficulty: 2,
    prompt: 'Merging two sorted lists with a dummy node. What does this print?',
    code: `class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

a = Node(1, Node(4, Node(6)))
b = Node(2, Node(3))
dummy = tail = Node(0)
while a and b:
    if a.val <= b.val:
        tail.next, a = a, a.next
    else:
        tail.next, b = b, b.next
    tail = tail.next
tail.next = a or b
out = []
node = dummy.next
while node:
    out.append(node.val)
    node = node.next
print(out)`,
    correct: '[1, 2, 3, 4, 6]',
    wrong: ['[0, 1, 2, 3, 4, 6]', '[1, 2, 3]', '[1, 4, 6, 2, 3]'],
    explanation: 'The loop interleaves until b runs out, then "tail.next = a or b" attaches the rest of a (4 → 6). Starting from dummy.next skips the placeholder 0.',
  },
  {
    id: 'll-dummy',
    topic: 'linkedList',
    kind: 'concept',
    difficulty: 1,
    prompt: 'Why do many linked list solutions start with a dummy (sentinel) node?',
    correct: 'It removes the special case of changing or removing the head',
    wrong: ['It turns the list into a doubly linked list', 'It makes traversal O(log n)', 'Python requires it for linked lists'],
    explanation: 'With a node before the head, every real node has a predecessor, so insert and delete use the same code. Return dummy.next at the end.',
  },
  {
    id: 'll-middle',
    topic: 'linkedList',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Find the middle node of a linked list in one pass with O(1) extra space.',
    correct: 'Slow moves 1 step and fast moves 2; when fast reaches the end, slow is in the middle',
    wrong: ['Binary search on the list', 'Push every node on a stack, then pop half', 'Recursion that returns the length only'],
    explanation: 'Fast covers twice the distance, so when it finishes, slow has covered half. O(n) time, O(1) space.',
  },
  {
    id: 'll-cycle-bug',
    topic: 'linkedList',
    kind: 'spotBug',
    difficulty: 2,
    prompt: 'This should report whether the list has a cycle. What is wrong?',
    code: `def has_cycle(head):
    slow = fast = head
    while fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False`,
    correct: 'It crashes on an empty list or when fast becomes None; check "while fast and fast.next"',
    wrong: ['slow must start at head.next', 'It must compare slow.val == fast.val', 'fast must move 3 steps at a time'],
    explanation: 'If head is None, fast.next fails at once. On a list without a cycle, fast can jump to None, and fast.next fails on the next check.',
  },
];
