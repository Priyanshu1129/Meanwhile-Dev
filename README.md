# Meanwhile Dev

Sharpen your mind while your AI codes. Meanwhile notices when your AI agent (Claude Code today; Cursor and Copilot next) is working and gives you something better than your phone: quick DSA questions, questions about your own codebase, and a daily puzzle.

## Status

- **Agent bridge (Claude Code):** the sidebar and status bar show whether your agent is working, waiting on you, or done.
- **DSA quiz:** 100 short questions across 12 topics (which approach, complexity, what does it print, fill in the blank, spot the bug, concepts). Spaced repetition brings back what you get wrong, and topic readiness shows where you are rusty. Keys 1–4 answer, Enter moves on. Progress syncs with Settings Sync.
- **Daily puzzle:** one puzzle a day, the same for everyone, alternating between two original games:
  - *Bit Shift*: reach the target bits using operations like `<< 1`, `^ 00110` and `~`.
  - *Sort Machine*: sort the bars by reversing segments.

  Each puzzle has an exact par (the fewest possible moves), so 3 stars means you matched it. Every move counts, including undone ones. There's a daily streak, a "Copy result" button to share, and unlimited practice puzzles that don't affect the streak.
- **Next:** codebase quiz, Cursor and Copilot.

Every "what does it print" and "fill in the blank" answer in the question bank is checked by running the Python in `npm test`.

## How it knows your agent is busy

Meanwhile adds a small hook to your agent's settings (for Claude Code, `~/.claude/settings.json`) after you agree. The hook appends one line per event to `~/.meanwhile/events.jsonl` on your computer: the event name, time, session id, folder and, for edits, the file path. It never records your prompts or code. "Meanwhile: Disconnect all agents" removes the hooks; a backup of your settings is saved before every change.

Hooks run `node`, so Node.js must be on your PATH.

## Develop

```
npm install
npm test
npm run build   # then press F5 in VS Code ("Run Meanwhile")
```
