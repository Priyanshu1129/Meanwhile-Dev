import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { installedHookPath } from './paths';

/** Copies the bundled hook script to ~/.meanwhile so agent configs keep working across extension updates. */
export function installHookScript(bundledPath: string): string {
  const target = installedHookPath();
  const src = fs.readFileSync(bundledPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target) || !fs.readFileSync(target).equals(src)) {
    fs.writeFileSync(target, src);
  }
  return target;
}

/** Shell command an agent runs for each hook event. Forward slashes work in cmd, PowerShell and bash. */
export function hookCommand(agent: string, scriptPath: string = installedHookPath()): string {
  return `node "${scriptPath.replace(/\\/g, '/')}" ${agent}`;
}

/** Hooks run `node`, so Node.js must be on the PATH the agent sees. */
export function isNodeOnPath(): boolean {
  try {
    return spawnSync('node', ['--version'], { timeout: 5000, windowsHide: true }).status === 0;
  } catch {
    return false;
  }
}
