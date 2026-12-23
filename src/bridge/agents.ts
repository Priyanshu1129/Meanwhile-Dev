// One place that knows how to connect each agent to Meanwhile, and how to undo it.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { claudeConfigDir, claudeSettingsPath, connectClaude, disconnectClaude, isClaudeConnected } from './claudeAdapter';
import { addCursorHooks, copilotHookFile, hasCursorHooks, removeCursorHooks } from './cursorSettings';
import { AgentId } from './events';
import { hookCommand } from './hookScript';
import { HOOK_SCRIPT_NAME } from './paths';

export interface AgentAdapter {
  id: AgentId;
  /** Product name for the UI, e.g. "Claude Code". */
  name: string;
  /** The file Meanwhile changes, shown before connecting. */
  configPath(): string;
  /** Whether the agent seems to be present on this computer. */
  detected(): boolean;
  isConnected(): boolean;
  connect(): void;
  /** Returns false if there was nothing to remove. */
  disconnect(): boolean;
}

export function cursorDir(): string {
  return path.join(os.homedir(), '.cursor');
}

export function cursorHooksPath(): string {
  return path.join(cursorDir(), 'hooks.json');
}

export function copilotHome(): string {
  return process.env.COPILOT_HOME || path.join(os.homedir(), '.copilot');
}

export function copilotHookPath(): string {
  return path.join(copilotHome(), 'hooks', 'meanwhile.json');
}

function readJson(file: string): { data: unknown; existed: boolean } {
  if (!fs.existsSync(file)) return { data: {}, existed: false };
  const text = fs.readFileSync(file, 'utf8');
  if (!text.trim()) return { data: {}, existed: true };
  try {
    return { data: JSON.parse(text), existed: true };
  } catch {
    throw new Error(`Could not parse ${file}, so Meanwhile left it unchanged. Fix the JSON and try again.`);
  }
}

function writeJson(file: string, data: unknown, backup: boolean): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (backup && fs.existsSync(file)) fs.copyFileSync(file, `${file}.meanwhile-backup`);
  const tmp = `${file}.meanwhile-tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

export const claudeAdapter: AgentAdapter = {
  id: 'claude',
  name: 'Claude Code',
  configPath: claudeSettingsPath,
  detected: () => fs.existsSync(claudeConfigDir()),
  isConnected: () => isClaudeConnected(),
  connect: () => connectClaude(hookCommand('claude')),
  disconnect: () => disconnectClaude(),
};

export const cursorAdapter: AgentAdapter = {
  id: 'cursor',
  name: 'Cursor',
  configPath: cursorHooksPath,
  detected: () => fs.existsSync(cursorDir()),
  isConnected: () => {
    try {
      return hasCursorHooks(readJson(cursorHooksPath()).data);
    } catch {
      return false;
    }
  },
  connect: () => {
    const { data } = readJson(cursorHooksPath());
    writeJson(cursorHooksPath(), addCursorHooks(data, hookCommand('cursor')), true);
  },
  disconnect: () => {
    const file = cursorHooksPath();
    const { data, existed } = readJson(file);
    if (!existed || !hasCursorHooks(data)) return false;
    writeJson(file, removeCursorHooks(data), true);
    return true;
  },
};

export const copilotAdapter: AgentAdapter = {
  id: 'copilot',
  name: 'GitHub Copilot',
  configPath: copilotHookPath,
  detected: () => fs.existsSync(copilotHome()),
  isConnected: () => {
    try {
      return fs.readFileSync(copilotHookPath(), 'utf8').includes(HOOK_SCRIPT_NAME);
    } catch {
      return false;
    }
  },
  // Meanwhile owns this file outright, so connecting writes it and disconnecting deletes it.
  connect: () => writeJson(copilotHookPath(), copilotHookFile((event) => `${hookCommand('copilot')} ${event}`), false),
  disconnect: () => {
    if (!copilotAdapter.isConnected()) return false;
    fs.rmSync(copilotHookPath());
    return true;
  },
};

export const ADAPTERS: AgentAdapter[] = [claudeAdapter, cursorAdapter, copilotAdapter];

export function adapterFor(id: AgentId): AgentAdapter {
  return ADAPTERS.find((a) => a.id === id)!;
}
