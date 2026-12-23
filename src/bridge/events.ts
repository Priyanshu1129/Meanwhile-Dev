/** Agents Meanwhile knows how to listen to. */
export type AgentId = 'claude' | 'cursor' | 'copilot';

export const AGENT_NAMES: Record<AgentId, string> = {
  claude: 'Claude',
  cursor: 'Cursor',
  copilot: 'Copilot',
};

export function isAgentId(x: unknown): x is AgentId {
  return x === 'claude' || x === 'cursor' || x === 'copilot';
}

/** One line of ~/.meanwhile/events.jsonl, as written by hooks/meanwhile-hook.js. */
export interface RawEvent {
  v: number;
  ts: number;
  agent: string;
  event: string;
  sessionId: string | null;
  cwd: string | null;
  tool: string | null;
  filePath: string | null;
  detail: string | null;
}

export type EventKind = 'started' | 'activity' | 'fileEdited' | 'needsInput' | 'done';

/** Agent-independent event the rest of the extension works with. */
export interface AgentEvent {
  ts: number;
  agent: AgentId;
  kind: EventKind;
  sessionId: string;
  cwd: string | null;
  filePath: string | null;
}

const KIND_BY_EVENT: Record<string, EventKind> = {
  // Claude Code (VS Code agent hooks use the same PascalCase names)
  UserPromptSubmit: 'started',
  PreToolUse: 'activity',
  PostToolUse: 'activity',
  Notification: 'needsInput',
  Stop: 'done',
  SessionEnd: 'done',
  // Cursor
  beforeSubmitPrompt: 'started',
  afterFileEdit: 'fileEdited',
  afterShellExecution: 'activity',
  afterMCPExecution: 'activity',
  stop: 'done',
  // Copilot (VS Code agent hooks and Copilot CLI, camelCase names)
  sessionStart: 'activity',
  userPromptSubmitted: 'started',
  preToolUse: 'activity',
  postToolUse: 'activity',
  agentStop: 'done',
  sessionEnd: 'done',
  notification: 'needsInput',
};

/** Tools whose file path means the agent changed that file. */
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
/** Copilot's file-changing tools: edit, create, str_replace_editor, replace_string_in_file, create_file, … */
const COPILOT_EDIT_TOOL = /(edit|create|write|replace|insert|patch)/i;

/** Claude Code sends this notification when it has been idle a while: not a request for input. */
const IDLE_NOTIFICATIONS = new Set(['idle_prompt']);

function str(x: unknown): string | null {
  return typeof x === 'string' && x.length > 0 ? x : null;
}

export function parseLine(line: string): RawEvent | undefined {
  const text = line.trim();
  if (!text) return undefined;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!o || typeof o !== 'object' || typeof o.ts !== 'number') return undefined;
  const agent = str(o.agent);
  const event = str(o.event);
  if (!agent || !event) return undefined;
  return {
    v: typeof o.v === 'number' ? o.v : 1,
    ts: o.ts,
    agent,
    event,
    sessionId: str(o.sessionId),
    cwd: str(o.cwd),
    tool: str(o.tool),
    filePath: str(o.filePath),
    detail: str(o.detail),
  };
}

export function normalize(raw: RawEvent): AgentEvent | undefined {
  if (!isAgentId(raw.agent)) return undefined;
  let kind = KIND_BY_EVENT[raw.event];
  if (!kind) return undefined;

  if ((raw.event === 'Notification' || raw.event === 'notification') && raw.detail && IDLE_NOTIFICATIONS.has(raw.detail)) {
    kind = 'done';
  }
  const afterTool = raw.event === 'PostToolUse' || raw.event === 'postToolUse';
  const editTool =
    !!raw.tool && (EDIT_TOOLS.has(raw.tool) || (raw.agent === 'copilot' && COPILOT_EDIT_TOOL.test(raw.tool)));
  const edited = kind === 'fileEdited' || (afterTool && editTool && !!raw.filePath);
  if (edited) kind = 'fileEdited';

  return {
    ts: raw.ts,
    agent: raw.agent,
    kind,
    sessionId: raw.sessionId ?? raw.cwd ?? 'default',
    cwd: raw.cwd,
    filePath: edited ? raw.filePath : null,
  };
}
