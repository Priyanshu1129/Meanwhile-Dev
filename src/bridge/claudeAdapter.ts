import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { addMeanwhileHooks, hasMeanwhileHooks, removeMeanwhileHooks } from './claudeSettings';

/** Claude Code's user config folder (honours CLAUDE_CONFIG_DIR like Claude Code does). */
export function claudeConfigDir(): string {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

export function claudeSettingsPath(): string {
  return path.join(claudeConfigDir(), 'settings.json');
}

export function isClaudeInstalled(): boolean {
  return fs.existsSync(claudeConfigDir());
}

function readSettings(file: string): { data: unknown; existed: boolean } {
  if (!fs.existsSync(file)) return { data: {}, existed: false };
  const text = fs.readFileSync(file, 'utf8');
  if (!text.trim()) return { data: {}, existed: true };
  try {
    return { data: JSON.parse(text), existed: true };
  } catch {
    throw new Error(`Could not parse ${file}, so Meanwhile left it unchanged. Fix the JSON and try again.`);
  }
}

function writeSettings(file: string, data: unknown, existed: boolean): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (existed) fs.copyFileSync(file, `${file}.meanwhile-backup`);
  const tmp = `${file}.meanwhile-tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

export function isClaudeConnected(file: string = claudeSettingsPath()): boolean {
  try {
    return hasMeanwhileHooks(readSettings(file).data);
  } catch {
    return false;
  }
}

/** Adds Meanwhile's hooks to Claude Code's user settings. Backs the old file up first. */
export function connectClaude(command: string, file: string = claudeSettingsPath()): void {
  const { data, existed } = readSettings(file);
  writeSettings(file, addMeanwhileHooks(data, command), existed);
}

/** Removes only Meanwhile's hooks; returns false if there was nothing to remove. */
export function disconnectClaude(file: string = claudeSettingsPath()): boolean {
  const { data, existed } = readSettings(file);
  if (!existed || !hasMeanwhileHooks(data)) return false;
  writeSettings(file, removeMeanwhileHooks(data), existed);
  return true;
}
