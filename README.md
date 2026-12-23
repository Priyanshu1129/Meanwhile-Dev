# Meanwhile Dev

**Put the phone down while your AI codes.**

Your AI agent works for a minute; you reach for your phone; ten minutes later you're still scrolling. Meanwhile Dev notices when **Claude Code**, **Cursor** or **GitHub Copilot** is working and gives you something better to do in that minute, right in VS Code:

- **DSA practice** to keep interview skills fresh after you've landed the job
- **Questions about your own codebase**, about the files your agent just changed
- **A daily puzzle** with a streak and a result you can share

When the agent finishes, a small banner tells you, and you go back to reviewing its work with your head still in the code.

> Preview: this is an early release. Feedback and bug reports are very welcome on [GitHub](https://github.com/Priyanshu1129/Meanwhile-Dev/issues).

## Features

### DSA quiz

![DSA quiz](media/screenshots/dsa-quiz.png)

100 short questions across 12 topics: arrays and hashing, two pointers, sliding window, stacks, binary search, linked lists, trees, heaps, graphs, backtracking, dynamic programming, greedy. Each one takes 15–60 seconds:

- **Which approach?** Recognise the pattern, which is the skill that fades first.
- **Complexity**, **What does it print?**, **Fill in the blank**, **Spot the bug** and **Concept** questions, in Python.
- **Spaced repetition**: what you get wrong comes back in minutes, what you know comes back days later.
- **Topic readiness** shows where you are rusty.

![Topic readiness](media/screenshots/dsa-topics.png)

Keys **1–4** answer, **Enter** moves on. Every "what does it print" and "fill in the blank" answer is checked by actually running the code.

### Daily puzzle

![Bit Shift](media/screenshots/bit-shift.png) ![Sort Machine](media/screenshots/sort-machine-solved.png)

One puzzle a day, the same for everyone, alternating between two original games:

- **Bit Shift**: turn the bits into the target using operations like `<< 1`, `^ 00110` and `~`.
- **Sort Machine**: sort the bars by reversing segments.

Every puzzle has an exact **par** (the fewest possible moves). Match it for three stars, keep your streak, and copy your result to share. Want more? Practice puzzles are unlimited and don't touch your streak.

### Codebase quiz

![Codebase quiz](media/screenshots/codebase-quiz.png)

When your agent finishes, Meanwhile writes a few questions about the files it edited, so you keep understanding your code as well as your agent does. Each question links to its file and line. Questions about a file that changed since are dropped, and **Bad question?** removes one.

Questions are written by **the AI you already have**, never by a service of ours:

1. **GitHub Copilot**, through VS Code's built-in AI API (VS Code asks for your consent once)
2. **Claude Code** in headless mode (`claude -p`, Haiku by default), using your Claude plan
3. **Ollama** on your computer (found automatically), or any OpenAI-compatible endpoint such as Groq or OpenRouter with your own key
4. **No AI at all**: questions built from your code's structure (definitions, methods, calls) using VS Code's language features

Your code only goes to the source you choose in `meanwhile.codebaseQuiz.source`.

## Getting started

1. Install the extension and open the **Meanwhile** view (hourglass icon in the activity bar).
2. Click **Connect** for your agent (Meanwhile also offers this on first start).
3. Start a new agent session. The panel opens by itself while the agent works, without taking keyboard focus.

Node.js must be on your PATH, because the hooks run `node`.

## How it knows your agent is busy, and your privacy

Meanwhile adds a small hook to your agent's settings, only after you agree:

| Agent | File Meanwhile changes |
| --- | --- |
| Claude Code | `~/.claude/settings.json` (merged into your hooks, backed up first) |
| Cursor | `~/.cursor/hooks.json` (merged, backed up first) |
| GitHub Copilot (VS Code agent mode, Copilot CLI) | `~/.copilot/hooks/meanwhile.json` (Meanwhile's own file) |

The hook appends one line per event to `~/.meanwhile/events.jsonl` on your computer: the event name, time, session id, folder and, for edits, the file path. **It never records your prompts or your code**, never blocks your agent, and nothing is sent anywhere. **Meanwhile: Disconnect all agents** removes the hooks again.

Progress (quiz answers, streaks) is stored by VS Code and follows you through Settings Sync. There is no telemetry.

## Commands

| Command | What it does |
| --- | --- |
| Meanwhile: Connect agents (Claude Code, Cursor, Copilot) | Pick which agents to connect |
| Meanwhile: Disconnect all agents (remove hooks) | Remove every hook Meanwhile added |
| Meanwhile: Write codebase questions for the current file | Get codebase questions now |
| Meanwhile: Set API key for codebase questions | Key for an OpenAI-compatible endpoint, kept in VS Code's secret storage |
| Meanwhile: Reset DSA quiz progress | Start the DSA quiz over |

## Settings

| Setting | Default | |
| --- | --- | --- |
| `meanwhile.revealOnAgentStart` | `true` | Show the panel when your agent starts working |
| `meanwhile.onlyThisWorkspace` | `true` | Only react to agents running in this window's folders |
| `meanwhile.codebaseQuiz.source` | `auto` | Who writes codebase questions: `auto`, `copilot`, `claudeCli`, `openai` or `none` |
| `meanwhile.codebaseQuiz.claudeModel` | `haiku` | Claude model for Claude Code |
| `meanwhile.codebaseQuiz.openaiBaseUrl` / `openaiModel` | empty | OpenAI-compatible endpoint and model (empty: use a local Ollama) |
| `meanwhile.codebaseQuiz.maxAutoRunsPerHour` | `6` | Limit on automatic question writing (0 turns it off) |

## Known limitations

- "Needs you" (waiting for your approval) is shown for Claude Code and Copilot CLI. Cursor and Copilot in VS Code don't report it yet.
- Agent sessions that were already running when you connected need a restart to pick up the hooks.
- If you have your own Claude Code hooks (for example a "done" sound), they also run when Meanwhile uses `claude -p` to write questions.

## Develop

```
npm install
npm test        # 64 tests, including running every Python quiz answer
npm run build   # then press F5 in VS Code ("Run Meanwhile")
npm run package # builds the .vsix
```

MIT licensed.
