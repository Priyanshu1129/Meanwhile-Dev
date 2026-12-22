import { AgentEvent, AgentId } from './events';

export type AgentState = 'idle' | 'working' | 'needsInput';

interface Session {
  agent: AgentId;
  state: AgentState;
  /** When the current turn started (or when the session went idle). */
  since: number;
  lastEventAt: number;
  editedFiles: string[];
}

export interface Summary {
  state: AgentState;
  agent: AgentId | null;
  since: number | null;
  /** Files the agent edited during the current/last turn of the shown session. */
  editedFiles: string[];
}

const MAX_FILES = 50;
const FORGET_IDLE_MS = 60 * 60 * 1000;

/**
 * Turns the stream of agent events into "is any agent busy right now?".
 * Several sessions (terminals, agents, windows) can run at once.
 */
export class SessionTracker {
  private sessions = new Map<string, Session>();

  constructor(private staleMs: number) {}

  setStaleMs(ms: number): void {
    this.staleMs = ms;
  }

  apply(e: AgentEvent): void {
    const key = `${e.agent}:${e.sessionId}`;
    let s = this.sessions.get(key);
    if (!s) {
      s = { agent: e.agent, state: 'idle', since: e.ts, lastEventAt: e.ts, editedFiles: [] };
      this.sessions.set(key, s);
    }
    s.lastEventAt = Math.max(s.lastEventAt, e.ts);

    switch (e.kind) {
      case 'started':
      case 'activity':
      case 'fileEdited':
        if (s.state === 'idle') {
          s.since = e.ts;
          s.editedFiles = [];
        }
        s.state = 'working';
        if (e.kind === 'fileEdited' && e.filePath && !s.editedFiles.includes(e.filePath)) {
          s.editedFiles.push(e.filePath);
          if (s.editedFiles.length > MAX_FILES) s.editedFiles.shift();
        }
        break;
      case 'needsInput':
        // Only meaningful mid-turn; a notification after the turn ended is noise.
        if (s.state === 'working') s.state = 'needsInput';
        break;
      case 'done':
        s.state = 'idle';
        s.since = e.ts;
        break;
    }
  }

  /** Marks silent sessions idle and forgets old idle ones. */
  expire(now: number): void {
    for (const [key, s] of this.sessions) {
      if (s.state !== 'idle' && now - s.lastEventAt > this.staleMs) {
        s.state = 'idle';
        s.since = now;
      } else if (s.state === 'idle' && now - s.lastEventAt > FORGET_IDLE_MS) {
        this.sessions.delete(key);
      }
    }
  }

  /** "Needs you" beats "working" beats "idle"; ties go to the most recently active session. */
  summary(): Summary {
    const rank: Record<AgentState, number> = { needsInput: 2, working: 1, idle: 0 };
    let best: Session | undefined;
    for (const s of this.sessions.values()) {
      if (!best || rank[s.state] > rank[best.state] || (rank[s.state] === rank[best.state] && s.lastEventAt > best.lastEventAt)) {
        best = s;
      }
    }
    if (!best) return { state: 'idle', agent: null, since: null, editedFiles: [] };
    return { state: best.state, agent: best.agent, since: best.since, editedFiles: [...best.editedFiles] };
  }
}
