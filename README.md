# Meanwhile Dev

Sharpen your mind while your AI codes. Meanwhile notices when your AI agent (Claude Code, Cursor or GitHub Copilot) is working and gives you something better than your phone: quick DSA questions, questions about your own codebase, and a daily puzzle.

## Status

- **Agent bridge (Claude Code, Cursor, GitHub Copilot):** the sidebar and status bar show whether your agent is working, waiting on you, or done. Meanwhile offers to connect the agents it finds; **Meanwhile: Connect agents** picks them by hand.
- **DSA quiz:** 100 short questions across 12 topics (which approach, complexity, what does it print, fill in the blank, spot the bug, concepts). Spaced repetition brings back what you get wrong, and topic readiness shows where you are rusty. Keys 1–4 answer, Enter moves on. Progress syncs with Settings Sync.
- **Daily puzzle:** one puzzle a day, the same for everyone, alternating between two original games:
  - *Bit Shift*: reach the target bits using operations like `<< 1`, `^ 00110` and `~`.
  - *Sort Machine*: sort the bars by reversing segments.

  Each puzzle has an exact par (the fewest possible moves), so 3 stars means you matched it. Every move counts, including undone ones. There's a daily streak, a "Copy result" button to share, and unlimited practice puzzles that don't affect the streak.
- **Codebase quiz:** when your agent finishes, Meanwhile writes a few questions about the files it edited, ready for your next wait. Each question links to its file and line, questions about a file that has changed since are dropped, and "Bad question?" removes one.

  Questions are written by the AI you already have (setting `meanwhile.codebaseQuiz.source`):
  1. GitHub Copilot, through VS Code's built-in AI API
  2. Claude Code (`claude -p`, Haiku by default), using your Claude plan
  3. Any OpenAI-compatible endpoint: a local Ollama is found automatically, or use Groq, OpenRouter and others with your own key (**Meanwhile: Set API key for codebase questions**)
  4. No AI: questions built from your code's structure (definitions, methods, calls) using VS Code's language features

  Meanwhile never runs or pays for its own AI, and your code only goes to the source you choose.
- **Next:** polish from real-world testing, then the Marketplace launch.

Every "what does it print" and "fill in the blank" answer in the question bank is checked by running the Python in `npm test`.

## How it knows your agent is busy

Meanwhile adds a small hook to your agent's settings after you agree:

| Agent | File Meanwhile changes |
| --- | --- |
| Claude Code | `~/.claude/settings.json` (merged into your hooks, backed up first) |
| Cursor | `~/.cursor/hooks.json` (merged, backed up first) |
| GitHub Copilot (VS Code agent mode, Copilot CLI) | `~/.copilot/hooks/meanwhile.json` (Meanwhile's own file) |

 The hook appends one line per event to `~/.meanwhile/events.jsonl` on your computer: the event name, time, session id, folder and, for edits, the file path. It never records your prompts or code. "Meanwhile: Disconnect all agents" removes them again. New agent sessions pick up the hooks; restart sessions that were already running.

Hooks run `node`, so Node.js must be on your PATH.

## Develop

```
npm install
npm test
npm run build   # then press F5 in VS Code ("Run Meanwhile")
```
