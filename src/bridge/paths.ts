import * as os from 'os';
import * as path from 'path';

/** Folder where Meanwhile keeps its hook script and event log. */
export function meanwhileHome(): string {
  return process.env.MEANWHILE_HOME || path.join(os.homedir(), '.meanwhile');
}

export function eventsFilePath(): string {
  return path.join(meanwhileHome(), 'events.jsonl');
}

/** Stable copy of the hook script that agent configs point at (survives extension updates). */
export function installedHookPath(): string {
  return path.join(meanwhileHome(), 'meanwhile-hook.js');
}

/** Name used to recognise our own entries inside agent hook configs. */
export const HOOK_SCRIPT_NAME = 'meanwhile-hook.js';

/** Normalises a path for comparison: forward slashes, git-bash drive form, case-folded on Windows. */
export function comparablePath(p: string, platform: NodeJS.Platform = process.platform): string {
  let s = p.replace(/\\/g, '/');
  // git-bash style "/c/Users/..." -> "c:/Users/..."
  const m = /^\/([a-zA-Z])\/(.*)$/.exec(s);
  if (platform === 'win32' && m) s = `${m[1]}:/${m[2]}`;
  s = s.replace(/\/+$/, '');
  return platform === 'win32' ? s.toLowerCase() : s;
}

/** True when `child` is `parent` or lies inside it. */
export function isInside(child: string, parent: string, platform: NodeJS.Platform = process.platform): boolean {
  const c = comparablePath(child, platform);
  const p = comparablePath(parent, platform);
  return c === p || c.startsWith(p + '/');
}
