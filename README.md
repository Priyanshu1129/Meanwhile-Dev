# Meanwhile Dev

Sharpen your mind while your AI codes. Meanwhile notices when your AI agent (Claude Code today; Cursor and Copilot next) is working and gives you something better than your phone: quick DSA questions, questions about your own codebase, and a daily puzzle.

## Status

Milestone 1: the agent bridge. The sidebar shows whether your agent is working, waiting on you, or done. Activities arrive in the next milestones.

## How it knows your agent is busy

Meanwhile adds a small hook to your agent's settings (for Claude Code, `~/.claude/settings.json`) after you agree. The hook appends one line per event to `~/.meanwhile/events.jsonl` on your computer: the event name, time, session id, folder and, for edits, the file path. It never records your prompts or code. "Meanwhile: Disconnect all agents" removes the hooks; a backup of your settings is saved before every change.

Hooks run `node`, so Node.js must be on your PATH.

## Develop

```
npm install
npm test
npm run build   # then press F5 in VS Code ("Run Meanwhile")
```
