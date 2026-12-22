import { DsaQuestion } from '../types';

export const graphs: DsaQuestion[] = [
  {
    id: 'gr-unweighted-sp',
    topic: 'graphs',
    kind: 'pattern',
    difficulty: 1,
    prompt: 'Shortest path (fewest edges) in an unweighted graph.',
    correct: 'BFS from the source',
    wrong: ['DFS from the source', 'Dijkstra is required', 'Topological sort'],
    explanation: 'BFS visits nodes in order of distance, so the first time it reaches a node is the shortest way there. O(V + E). DFS does not give shortest paths, and Dijkstra works but adds a log factor for nothing.',
  },
  {
    id: 'gr-course-schedule',
    topic: 'graphs',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Course schedule: given prerequisite pairs, can you finish every course?',
    correct: "Look for a cycle with a topological sort (Kahn's algorithm or DFS with colors)",
    wrong: ['BFS shortest path between courses', 'A minimum spanning tree', 'Binary search on the number of courses'],
    explanation: "A cycle of prerequisites makes it impossible. In Kahn's algorithm, if fewer than all courses reach in-degree 0, there is a cycle.",
  },
  {
    id: 'gr-islands',
    topic: 'graphs',
    kind: 'output',
    difficulty: 2,
    prompt: 'Counting islands (4-directional). What does this print?',
    code: `grid = ["110",
        "010",
        "001"]
seen = set()

def dfs(r, c):
    if (r, c) in seen or not (0 <= r < 3 and 0 <= c < 3) or grid[r][c] == "0":
        return
    seen.add((r, c))
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        dfs(r + dr, c + dc)

islands = 0
for r in range(3):
    for c in range(3):
        if grid[r][c] == "1" and (r, c) not in seen:
            dfs(r, c)
            islands += 1
print(islands)`,
    correct: '2',
    wrong: ['1', '3', '4'],
    explanation: 'The three 1s in the top-left are connected. The bottom-right 1 only touches them diagonally, which does not count, so it is a second island.',
  },
  {
    id: 'gr-traversal-cost',
    topic: 'graphs',
    kind: 'complexity',
    difficulty: 1,
    prompt: 'BFS or DFS over a graph stored as adjacency lists. Time?',
    correct: 'O(V + E)',
    wrong: ['O(V²)', 'O(E log V)', 'O(V · E)'],
    explanation: 'Every vertex is visited once and every edge is looked at once (twice if undirected). With an adjacency matrix it becomes O(V²).',
  },
  {
    id: 'gr-dijkstra-negative',
    topic: 'graphs',
    kind: 'concept',
    difficulty: 2,
    prompt: "Why does Dijkstra's algorithm fail with negative edge weights?",
    correct: 'A node can be finalized before a cheaper path through a negative edge is found',
    wrong: ['Heaps cannot store negative numbers', 'It loops forever on any negative edge', 'It only works on trees'],
    explanation: 'Dijkstra assumes a path can only get longer as you add edges. Negative edges break that. Use Bellman-Ford, which also detects negative cycles.',
  },
  {
    id: 'gr-union-find',
    topic: 'graphs',
    kind: 'fill',
    difficulty: 2,
    prompt: 'Union-find with path compression. What goes in the blank?',
    code: `parent = list(range(6))

def find(x):
    if parent[x] != x:
        ____
    return parent[x]

def union(a, b):
    parent[find(a)] = find(b)

union(0, 1); union(1, 2); union(2, 5); union(3, 4)`,
    test: `assert find(0) == find(5)
assert find(1) == find(2)
assert find(3) == find(4)
assert find(0) != find(3)`,
    correct: 'parent[x] = find(parent[x])',
    wrong: ['parent[x] = parent[x]', 'x = parent[x]', 'parent[x] = find(x)'],
    explanation: 'Find the root of the parent recursively and point x straight at it. Later finds on this chain become almost O(1).',
  },
  {
    id: 'gr-rotting-oranges',
    topic: 'graphs',
    kind: 'pattern',
    difficulty: 2,
    prompt: 'Rotting oranges: each minute, rot spreads to neighbouring fresh oranges. How many minutes until all are rotten?',
    correct: 'Multi-source BFS that starts from every rotten orange at once',
    wrong: ['DFS from each fresh orange', 'Dijkstra from the top-left corner', 'Union-find over the grid'],
    explanation: 'Put all rotten oranges in the queue at time 0. Each BFS level is one minute. If fresh oranges remain at the end, the answer is -1.',
  },
  {
    id: 'gr-topo-exists',
    topic: 'graphs',
    kind: 'concept',
    difficulty: 1,
    prompt: 'A topological order of a directed graph exists exactly when…',
    correct: 'The graph has no directed cycle (it is a DAG)',
    wrong: ['The graph is connected', 'The graph is a tree', 'Every node has an incoming edge'],
    explanation: 'In a cycle, every node would have to come before the next one, which is impossible. Any DAG, connected or not, has at least one topological order.',
  },
];
