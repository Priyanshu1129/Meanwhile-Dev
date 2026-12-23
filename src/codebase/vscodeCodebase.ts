// Connects the codebase quiz to VS Code: settings, AI providers, workspace files and language features.
import * as vscode from 'vscode';
import { isInside } from '../bridge/paths';
import { AiSource, CodebaseService } from './codebaseService';
import { ClaudeCliProvider, OpenAiCompatibleProvider, QuestionProvider, VsCodeLmProvider } from './providers';
import { buildSymbolIndex } from './symbolIndex';

const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|cs|cpp|cc|c|h|hpp|rb|php|swift|scala|dart|vue|svelte)$/i;
const SKIP_DIR = /(^|\/)(node_modules|dist|build|out|\.git|\.next|target|vendor|__pycache__|\.venv|venv|coverage)\//;
const MAX_BYTES = 300_000;
const AVAILABILITY_TTL = 10 * 60 * 1000;
const CLI_NOTICE_KEY = 'meanwhile.claudeCliNotice';

type SourceSetting = 'auto' | 'copilot' | 'claudeCli' | 'openai' | 'none';

export interface CodebaseController {
  service: CodebaseService;
  /** Called with the absolute paths the agent edited when a turn ends. */
  onAgentDone(files: string[]): void;
  /** User asked for questions now: the active file, else the files the agent edited last. */
  generateNow(lastEdited: string[]): Promise<void>;
  open(file: string, line: number | null): Promise<void>;
}

export function createCodebase(
  ctx: vscode.ExtensionContext,
  log: vscode.LogOutputChannel,
  onChange: () => void,
): CodebaseController {
  const cfg = () => vscode.workspace.getConfiguration('meanwhile.codebaseQuiz');
  const providers: QuestionProvider[] = [
    new VsCodeLmProvider(),
    new ClaudeCliProvider(),
    new OpenAiCompatibleProvider(ctx.secrets),
  ];
  const checked = new Map<string, { ok: boolean; at: number }>();

  async function isAvailable(p: QuestionProvider): Promise<boolean> {
    const hit = checked.get(p.id);
    if (hit && Date.now() - hit.at < AVAILABILITY_TTL) return hit.ok;
    const ok = await p.available();
    checked.set(p.id, { ok, at: Date.now() });
    return ok;
  }

  function cliNotice(p: QuestionProvider): void {
    if (p.id !== 'claudeCli' || ctx.globalState.get<boolean>(CLI_NOTICE_KEY)) return;
    void ctx.globalState.update(CLI_NOTICE_KEY, true);
    void vscode.window
      .showInformationMessage(
        `Meanwhile writes codebase questions with ${p.label()} after your agent finishes. This uses a small part of your Claude plan.`,
        'OK',
        'Use no-AI questions instead',
      )
      .then((c) => {
        if (c === 'Use no-AI questions instead') void cfg().update('source', 'none', vscode.ConfigurationTarget.Global);
      });
  }

  async function pickAi(): Promise<AiSource | undefined> {
    const setting = cfg().get<SourceSetting>('source', 'auto');
    if (setting === 'none') return undefined;
    const candidates = setting === 'auto' ? providers : providers.filter((p) => p.id === setting);
    for (const p of candidates) {
      if (await isAvailable(p)) {
        cliNotice(p);
        const cts = new vscode.CancellationTokenSource();
        return {
          label: p.label(),
          complete: (prompt) => p.complete(prompt, cts.token).finally(() => cts.dispose()),
        };
      }
    }
    if (setting !== 'auto') log.warn(`Codebase quiz: "${setting}" is not available; using no-AI questions.`);
    return undefined;
  }

  /** Resolves a workspace-relative path in any workspace folder. */
  async function resolve(rel: string): Promise<vscode.Uri | undefined> {
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
      const uri = vscode.Uri.joinPath(folder.uri, rel);
      try {
        const st = await vscode.workspace.fs.stat(uri);
        if (st.type === vscode.FileType.File) return uri;
      } catch {
        // not in this folder
      }
    }
    return undefined;
  }

  async function readFile(rel: string): Promise<string | undefined> {
    const uri = await resolve(rel);
    if (!uri) return undefined;
    try {
      // Prefer the open editor's text so unsaved edits count.
      const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
      if (open) return open.getText();
      const bytes = await vscode.workspace.fs.readFile(uri);
      if (bytes.byteLength > MAX_BYTES || bytes.includes(0)) return undefined;
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      return undefined;
    }
  }

  /** Workspace-relative source file paths for absolute paths inside this workspace. */
  function toQuizFiles(absPaths: string[]): string[] {
    const folders = vscode.workspace.workspaceFolders ?? [];
    return absPaths
      .filter((p) => folders.some((f) => isInside(p, f.uri.fsPath)))
      .map((p) => vscode.workspace.asRelativePath(vscode.Uri.file(p), false).replace(/\\/g, '/'))
      .filter((rel) => SOURCE_FILE.test(rel) && !SKIP_DIR.test(`${rel}`));
  }

  const service = new CodebaseService(
    {
      store: ctx.workspaceState,
      readFile,
      pickAi,
      structureIndex: async (focus) => {
        const uris = (await Promise.all(focus.map(resolve))).filter((u): u is vscode.Uri => !!u);
        const cts = new vscode.CancellationTokenSource();
        try {
          return await buildSymbolIndex(uris, cts.token);
        } finally {
          cts.dispose();
        }
      },
      maxAutoRunsPerHour: () => Math.max(0, cfg().get<number>('maxAutoRunsPerHour', 6)),
      log: (m) => log.info(m),
    },
    onChange,
    () => !!vscode.workspace.workspaceFolders?.length,
  );

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('meanwhile.codebaseQuiz')) checked.clear();
    }),
  );

  return {
    service,
    onAgentDone(files) {
      const rel = toQuizFiles(files);
      if (rel.length) void service.generate(rel, true);
    },
    async generateNow(lastEdited) {
      const active = vscode.window.activeTextEditor?.document;
      const fromEditor = active && active.uri.scheme === 'file' ? toQuizFiles([active.uri.fsPath]) : [];
      const files = fromEditor.length ? fromEditor : toQuizFiles(lastEdited);
      if (!files.length) {
        void vscode.window.showInformationMessage(
          'Open a source file (or let your agent edit one) and Meanwhile will write questions about it.',
        );
        return;
      }
      await service.generate(files, false);
    },
    async open(file, line) {
      const uri = await resolve(file);
      if (!uri) return;
      const pos = new vscode.Position(Math.max(0, (line ?? 1) - 1), 0);
      await vscode.window.showTextDocument(uri, { selection: new vscode.Range(pos, pos), preview: true });
    },
  };
}
