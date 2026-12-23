// Reads code structure through VS Code's language features, for the no-AI questions.
import * as vscode from 'vscode';
import { FileSymbols, SymbolInfo } from './types';

export const SOURCE_GLOB = '**/*.{ts,tsx,js,jsx,mjs,cjs,py,go,rs,java,kt,cs,cpp,cc,c,h,hpp,rb,php,swift,scala,dart,vue,svelte}';
export const EXCLUDE_GLOB = '**/{node_modules,dist,build,out,.git,.next,target,vendor,__pycache__,.venv,venv,coverage}/**';

const MAX_OTHER_FILES = 40;
const MAX_CALLERS_PER_FILE = 8;

function kindOf(k: vscode.SymbolKind): SymbolInfo['kind'] {
  switch (k) {
    case vscode.SymbolKind.Function:
      return 'function';
    case vscode.SymbolKind.Method:
      return 'method';
    case vscode.SymbolKind.Class:
      return 'class';
    case vscode.SymbolKind.Interface:
      return 'interface';
    case vscode.SymbolKind.Variable:
    case vscode.SymbolKind.Constant:
      return 'variable';
    default:
      return 'other';
  }
}

interface Flat {
  info: SymbolInfo;
  position: vscode.Position;
}

function flatten(result: (vscode.DocumentSymbol | vscode.SymbolInformation)[] | undefined): Flat[] {
  const out: Flat[] = [];
  const walk = (s: vscode.DocumentSymbol, container: string | null) => {
    out.push({
      info: { name: s.name.replace(/\(.*$/, ''), kind: kindOf(s.kind), container, line: s.selectionRange.start.line + 1 },
      position: s.selectionRange.start,
    });
    for (const c of s.children ?? []) walk(c, s.kind === vscode.SymbolKind.Class ? s.name : container);
  };
  for (const s of result ?? []) {
    if ('children' in s) walk(s, null);
    else {
      out.push({
        info: { name: s.name.replace(/\(.*$/, ''), kind: kindOf(s.kind), container: s.containerName || null, line: s.location.range.start.line + 1 },
        position: s.location.range.start,
      });
    }
  }
  return out;
}

async function symbolsOf(uri: vscode.Uri): Promise<Flat[]> {
  try {
    return flatten(await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri));
  } catch {
    return [];
  }
}

async function outgoingCalls(uri: vscode.Uri, pos: vscode.Position): Promise<string[]> {
  try {
    const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>('vscode.prepareCallHierarchy', uri, pos);
    if (!items?.length) return [];
    const calls = await vscode.commands.executeCommand<vscode.CallHierarchyOutgoingCall[]>('vscode.provideOutgoingCalls', items[0]);
    return [
      ...new Set(
        (calls ?? [])
          .filter((c) => vscode.workspace.getWorkspaceFolder(c.to.uri) && !/[\\/]node_modules[\\/]/.test(c.to.uri.fsPath))
          .map((c) => c.to.name.replace(/\(.*$/, '')),
      ),
    ];
  } catch {
    return [];
  }
}

/** Symbols for the focus files (with their direct calls) plus other workspace files for wrong answers. */
export async function buildSymbolIndex(focus: vscode.Uri[], token: vscode.CancellationToken): Promise<FileSymbols[]> {
  const rel = (u: vscode.Uri) => vscode.workspace.asRelativePath(u, false).replace(/\\/g, '/');
  const focusKeys = new Set(focus.map((u) => u.toString()));
  const others = (await vscode.workspace.findFiles(SOURCE_GLOB, EXCLUDE_GLOB, MAX_OTHER_FILES * 2))
    .filter((u) => !focusKeys.has(u.toString()))
    .slice(0, MAX_OTHER_FILES);

  const index: FileSymbols[] = [];
  for (const uri of focus) {
    if (token.isCancellationRequested) break;
    const flat = await symbolsOf(uri);
    let callers = 0;
    for (const f of flat) {
      if ((f.info.kind === 'function' || f.info.kind === 'method') && callers < MAX_CALLERS_PER_FILE) {
        callers++;
        f.info.calls = (await outgoingCalls(uri, f.position)).filter((n) => n !== f.info.name);
      }
    }
    index.push({ file: rel(uri), symbols: flat.map((f) => f.info) });
  }
  for (const uri of others) {
    if (token.isCancellationRequested) break;
    index.push({ file: rel(uri), symbols: (await symbolsOf(uri)).map((f) => f.info) });
  }
  return index;
}
