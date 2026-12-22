import { DsaQuestion } from '../types';

export const trees: DsaQuestion[] = [
  {
    id: 'tr-inorder',
    topic: 'trees',
    kind: 'output',
    difficulty: 1,
    prompt: 'What does this print?',
    code: `class T:
    def __init__(self, v, l=None, r=None):
        self.v, self.l, self.r = v, l, r

root = T(1, T(2, T(4), T(5)), T(3))

def inorder(n):
    return inorder(n.l) + [n.v] + inorder(n.r) if n else []

print(inorder(root))`,
    correct: '[4, 2, 5, 1, 3]',
    wrong: ['[1, 2, 4, 5, 3]', '[4, 5, 2, 3, 1]', '[1, 2, 3, 4, 5]'],
    explanation: 'In-order is left, node, right. The others are pre-order (1 2 4 5 3), post-order (4 5 2 3 1) and level order (1 2 3 4 5).',
  },
  {
    id: 'tr-depth',
    topic: 'trees',
    kind: 'fill',
    difficulty: 1,
    prompt: 'Maximum depth of a binary tree. What goes in the blank?',
    code: `class T:
    def __init__(self, v, l=None, r=None):
        self.v, self.l, self.r = v, l, r

def depth(n):
    if not n:
        return 0
    return ____`,
    test: `assert depth(None) == 0
assert depth(T(1)) == 1
assert depth(T(1, T(2, T(3)), T(4))) == 3`,
    correct: '1 + max(depth(n.l), depth(n.r))',
    wrong: ['max(depth(n.l), depth(n.r))', '1 + depth(n.l) + depth(n.r)', '1 + min(depth(n.l), depth(n.r))'],
    explanation: 'A node adds one level on top of its deeper subtree. Adding both subtrees counts nodes, and min gives the shortest path instead.',
  },
  {
    id: 'tr-validate-bst',
    topic: 'trees',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Validate a binary search tree. Which check is correct?',
    correct: 'Pass (low, high) bounds down the tree and check every node is strictly inside them',
    wrong: ['Check only that left child < node < right child at each node', 'Check that the tree is height-balanced', 'Check that the root holds the median value'],
    explanation: 'Checking only direct children misses deeper violations: 5 with left child 3, whose right child is 6. 6 > 3, but 6 is in the left subtree of 5. An in-order traversal that is strictly increasing also works.',
  },
  {
    id: 'tr-bst-lca',
    topic: 'trees',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Lowest common ancestor of two nodes in a binary search tree of height h. Time?',
    correct: 'O(h): walk down from the root, using the BST order to pick a side',
    wrong: ['O(n) always', 'O(n log n)', 'O(1)'],
    explanation: 'If both values are smaller, go left; if both are larger, go right; otherwise the current node is the LCA. That is O(log n) when balanced and O(n) when skewed.',
  },
  {
    id: 'tr-level-order',
    topic: 'trees',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Return the values of a binary tree level by level.',
    correct: 'BFS with a queue, processing len(queue) nodes per level',
    wrong: ['An in-order DFS', 'Binary search on the values', 'Sort the nodes by value'],
    explanation: 'At the start of each level, the queue holds exactly that level. Pop that many nodes, and push their children for the next level.',
  },
  {
    id: 'tr-bst-inorder',
    topic: 'trees',
    kind: 'concept',
    difficulty: 1,
    prompt: 'In a binary search tree, in which order does an in-order traversal visit the values?',
    correct: 'Sorted ascending',
    wrong: ['Insertion order', 'Level by level', 'Sorted descending'],
    explanation: 'Left subtree values are smaller and right subtree values are larger, so left, node, right visits them in ascending order. This is why "k-th smallest in a BST" is an in-order walk.',
  },
  {
    id: 'tr-diameter-bug',
    topic: 'trees',
    kind: 'spotBug',
    difficulty: 3,
    prompt: 'This should return the diameter (longest path between any two nodes, in edges). What is wrong?',
    code: `def diameter(root):
    def height(n):
        if not n:
            return 0
        return 1 + max(height(n.l), height(n.r))
    if not root:
        return 0
    return height(root.l) + height(root.r)`,
    correct: 'It only measures paths through the root; the longest path may be inside a subtree',
    wrong: ['height must return -1 for None', 'It must use min instead of max', 'It counts nodes instead of edges, so it is off by one'],
    explanation: 'height(l) + height(r) at the root is the right edge count for paths through the root. Compute that sum at every node during one DFS and keep the maximum.',
  },
  {
    id: 'tr-skewed-space',
    topic: 'trees',
    kind: 'complexity',
    difficulty: 2,
    prompt: 'Recursive DFS on a completely skewed tree (basically a linked list) of n nodes. Extra space?',
    correct: 'O(n) for the call stack',
    wrong: ['O(1)', 'O(log n)', 'O(n²)'],
    explanation: 'Recursion depth equals tree height, which is n here. On a balanced tree it would be O(log n). In Python, deep trees can hit the recursion limit (1000 by default).',
  },
];
