// Pure edits of Claude Code's settings.json "hooks" section. No file access here.
import { HOOK_SCRIPT_NAME } from './paths';

type Json = Record<string, unknown>;

interface HookCommand {
  type: string;
  command?: string;
  timeout?: number;
  [k: string]: unknown;
}

interface HookGroup {
  matcher?: string;
  hooks: HookCommand[];
  [k: string]: unknown;
}

/** Claude Code events we listen to. PostToolUse covers every tool so "needs you" clears after approval. */
export const CLAUDE_EVENTS: { event: string; matcher?: string }[] = [
  { event: 'UserPromptSubmit' },
  { event: 'PostToolUse', matcher: '*' },
  { event: 'Notification' },
  { event: 'Stop' },
  { event: 'SessionEnd' },
];

function isOurs(h: unknown): boolean {
  return !!h && typeof h === 'object' && typeof (h as HookCommand).command === 'string'
    && (h as HookCommand).command!.includes(HOOK_SCRIPT_NAME);
}

function assertObject(settings: unknown): Json {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('Claude Code settings.json is not a JSON object.');
  }
  return settings as Json;
}

export function hasMeanwhileHooks(settings: unknown): boolean {
  const hooks = (settings as Json | undefined)?.hooks;
  if (!hooks || typeof hooks !== 'object') return false;
  return Object.values(hooks as Json).some(
    (groups) => Array.isArray(groups) && groups.some((g) => Array.isArray((g as HookGroup)?.hooks) && (g as HookGroup).hooks.some(isOurs)),
  );
}

/** Returns a copy of `settings` without any Meanwhile hook; everything else is left untouched. */
export function removeMeanwhileHooks(settings: unknown): Json {
  const out = structuredClone(assertObject(settings));
  const hooks = out.hooks;
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return out;
  const h = hooks as Json;
  let anyChanged = false;
  for (const event of Object.keys(h)) {
    const groups = h[event];
    if (!Array.isArray(groups)) continue;
    let changed = false;
    const kept: unknown[] = [];
    for (const g of groups) {
      const group = g as HookGroup;
      if (!group || !Array.isArray(group.hooks) || !group.hooks.some(isOurs)) {
        kept.push(g);
        continue;
      }
      changed = true;
      const rest = group.hooks.filter((x) => !isOurs(x));
      if (rest.length) kept.push({ ...group, hooks: rest });
    }
    if (!changed) continue;
    anyChanged = true;
    if (kept.length) h[event] = kept;
    else delete h[event];
  }
  if (anyChanged && Object.keys(h).length === 0) delete out.hooks;
  return out;
}

/** Returns a copy of `settings` with Meanwhile's hooks added (replacing any older Meanwhile entries). */
export function addMeanwhileHooks(settings: unknown, command: string): Json {
  const out = removeMeanwhileHooks(settings);
  const hooks = (out.hooks && typeof out.hooks === 'object' && !Array.isArray(out.hooks) ? out.hooks : {}) as Json;
  for (const { event, matcher } of CLAUDE_EVENTS) {
    const groups = Array.isArray(hooks[event]) ? (hooks[event] as unknown[]) : [];
    const group: HookGroup = { hooks: [{ type: 'command', command, timeout: 5 }] };
    if (matcher) group.matcher = matcher;
    hooks[event] = [...groups, group];
  }
  out.hooks = hooks;
  return out;
}
