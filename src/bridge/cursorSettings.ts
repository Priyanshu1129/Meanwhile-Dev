// Pure edits of Cursor's hooks.json. Shape: { "version": 1, "hooks": { "<event>": [ { "command": "..." } ] } }
import { HOOK_SCRIPT_NAME } from './paths';

type Json = Record<string, unknown>;

/** Cursor events Meanwhile listens to. None of them can block the agent. */
export const CURSOR_EVENTS = ['beforeSubmitPrompt', 'afterFileEdit', 'afterShellExecution', 'afterMCPExecution', 'stop'];

function isOurs(entry: unknown): boolean {
  return !!entry && typeof entry === 'object' && typeof (entry as Json).command === 'string'
    && ((entry as Json).command as string).includes(HOOK_SCRIPT_NAME);
}

function asObject(x: unknown): Json {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('Cursor hooks.json is not a JSON object.');
  return x as Json;
}

export function hasCursorHooks(config: unknown): boolean {
  const hooks = (config as Json | undefined)?.hooks;
  if (!hooks || typeof hooks !== 'object') return false;
  return Object.values(hooks as Json).some((list) => Array.isArray(list) && list.some(isOurs));
}

export function removeCursorHooks(config: unknown): Json {
  const out = structuredClone(asObject(config));
  const hooks = out.hooks;
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return out;
  const h = hooks as Json;
  for (const event of Object.keys(h)) {
    const list = h[event];
    if (!Array.isArray(list) || !list.some(isOurs)) continue;
    const kept = list.filter((e) => !isOurs(e));
    if (kept.length) h[event] = kept;
    else delete h[event];
  }
  return out;
}

export function addCursorHooks(config: unknown, command: string): Json {
  const out = removeCursorHooks(config);
  if (out.version === undefined) out.version = 1;
  const hooks = (out.hooks && typeof out.hooks === 'object' && !Array.isArray(out.hooks) ? out.hooks : {}) as Json;
  for (const event of CURSOR_EVENTS) {
    const list = Array.isArray(hooks[event]) ? (hooks[event] as unknown[]) : [];
    hooks[event] = [...list, { command }];
  }
  out.hooks = hooks;
  return out;
}

/** Copilot events Meanwhile listens to (camelCase: the event name is passed as an argument because camelCase payloads omit it). */
export const COPILOT_EVENTS = ['userPromptSubmitted', 'postToolUse', 'agentStop', 'sessionEnd', 'notification'];

/** Meanwhile's own Copilot hook file (~/.copilot/hooks/meanwhile.json). */
export function copilotHookFile(commandFor: (event: string) => string): Json {
  const hooks: Json = {};
  for (const event of COPILOT_EVENTS) hooks[event] = [{ type: 'command', command: commandFor(event), timeoutSec: 5 }];
  return { version: 1, hooks };
}
