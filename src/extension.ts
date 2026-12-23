import * as vscode from 'vscode';
import { ADAPTERS, AgentAdapter, adapterFor } from './bridge/agents';
import { EventLog } from './bridge/eventLog';
import { AGENT_NAMES, AgentEvent, AgentId, normalize, parseLine } from './bridge/events';
import { installHookScript, isNodeOnPath } from './bridge/hookScript';
import { eventsFilePath, isInside } from './bridge/paths';
import { AgentState, SessionTracker } from './bridge/sessionTracker';
import { DSA_STORE_KEY, DsaService } from './dsa/dsaService';
import { PUZZLE_STORE_KEY, PuzzleService } from './puzzle/puzzleService';
import { OpenAiCompatibleProvider } from './codebase/providers';
import { createCodebase } from './codebase/vscodeCodebase';
import { PanelProvider } from './ui/panelProvider';
import { AgentInfo, CodebaseView, FromWebview, PanelState } from './ui/protocol';
import { AgentStatusBar } from './ui/statusBar';

const PROMPT_KEY = 'meanwhile.connectPrompt';
const STATUS_DONE_MS = 15_000;

export function activate(ctx: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('Meanwhile', { log: true });
  ctx.subscriptions.push(log);

  const bundledHook = ctx.asAbsolutePath('dist/meanwhile-hook.js');
  try {
    installHookScript(bundledHook);
  } catch (e) {
    log.error(`Could not install hook script: ${String(e)}`);
  }

  const cfg = () => vscode.workspace.getConfiguration('meanwhile');
  const staleMs = () => Math.max(1, cfg().get<number>('staleAfterMinutes', 30)) * 60_000;

  // Quiz progress lives in globalState and follows the user through Settings Sync.
  const dsa = new DsaService(ctx.globalState);
  const puzzle = new PuzzleService(ctx.globalState);
  ctx.globalState.setKeysForSync([DSA_STORE_KEY, PUZZLE_STORE_KEY]);
  let puzzleDay = puzzle.today();

  const tracker = new SessionTracker(staleMs());
  /** Detection also uses editor hints: running inside Cursor, or with Copilot Chat installed. */
  const detected = (a: AgentAdapter): boolean =>
    a.detected() ||
    (a.id === 'cursor' && /cursor/i.test(vscode.env.appName)) ||
    (a.id === 'copilot' && !!vscode.extensions.getExtension('GitHub.copilot-chat'));
  const readAgents = (): AgentInfo[] =>
    ADAPTERS.map((a) => ({ id: a.id, name: a.name, detected: detected(a), connected: a.isConnected() }));
  let agents = readAgents();
  let justFinished: string | null = null;
  let lastState: AgentState = 'idle';
  let lastAgent: AgentId | null = null;
  let replaying = false;
  let statusDoneTimer: NodeJS.Timeout | undefined;
  let statusShowsDone = false;

  const buildState = (): PanelState => {
    const s = tracker.summary();
    return {
      agentState: s.state,
      agentName: s.agent ? AGENT_NAMES[s.agent] : null,
      since: s.since,
      justFinished,
      agents,
    };
  };

  const panel = new PanelProvider(ctx.extensionUri, buildState(), (m) => onPanelMessage(m));
  let lastEdited: string[] = [];
  const sendCodebase = (v: Promise<CodebaseView>) =>
    void v.then((view) => panel.send({ type: 'codebase', view }), (e) => log.error(`Codebase quiz: ${String(e)}`));
  const codebase = createCodebase(ctx, log, () => sendCodebase(codebase.service.view()));
  const statusBar = new AgentStatusBar();
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider(PanelProvider.viewId, panel, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    statusBar,
  );

  const refresh = () => {
    const s = tracker.summary();
    if (!replaying) {
      if (lastState !== 'idle' && s.state === 'idle') {
        justFinished = lastAgent ? AGENT_NAMES[lastAgent] : 'Agent';
        // The panel keeps its banner; the status bar only shows "done" for a moment.
        statusShowsDone = true;
        clearTimeout(statusDoneTimer);
        statusDoneTimer = setTimeout(() => {
          statusShowsDone = false;
          refresh();
        }, STATUS_DONE_MS);
        // Write codebase questions about what the agent just changed, ready for the next wait.
        if (s.editedFiles.length) codebase.onAgentDone(s.editedFiles);
      }
      if (lastState === 'idle' && s.state === 'working' && cfg().get<boolean>('revealOnAgentStart', true)) {
        panel.revealWithoutFocus();
      }
    }
    if (s.state !== 'idle') justFinished = null;
    if (s.editedFiles.length) lastEdited = s.editedFiles;
    lastState = s.state;
    lastAgent = s.agent;
    const state = buildState();
    panel.update(state);
    statusBar.update({ ...state, justFinished: statusShowsDone ? justFinished : null });
  };

  const inScope = (e: AgentEvent): boolean => {
    if (!cfg().get<boolean>('onlyThisWorkspace', true) || !e.cwd) return true;
    const folders = vscode.workspace.workspaceFolders;
    if (!folders?.length) return true;
    return folders.some((f) => isInside(e.cwd!, f.uri.fsPath));
  };

  const events = new EventLog(eventsFilePath(), (lines) => {
    for (const line of lines) {
      const raw = parseLine(line);
      const ev = raw && normalize(raw);
      if (ev && inScope(ev)) {
        tracker.apply(ev);
        log.trace(`${ev.agent} ${ev.kind}${ev.filePath ? ` ${ev.filePath}` : ''}`);
      }
    }
    refresh();
  });

  // Replay the existing log quietly so a reloaded window knows an agent is already busy.
  replaying = true;
  try {
    events.start(true);
  } catch (e) {
    log.error(`Could not watch ${eventsFilePath()}: ${String(e)}`);
  }
  tracker.expire(Date.now());
  refresh();
  replaying = false;

  const tick = setInterval(() => {
    tracker.expire(Date.now());
    agents = readAgents();
    refresh();
    // A new day brings a new puzzle, even if the panel stayed open past midnight.
    if (puzzle.today() !== puzzleDay) {
      puzzleDay = puzzle.today();
      panel.send({ type: 'puzzle', view: puzzle.view() });
    }
  }, 15_000);

  ctx.subscriptions.push(
    { dispose: () => events.stop() },
    { dispose: () => clearInterval(tick) },
    { dispose: () => clearTimeout(statusDoneTimer) },
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('meanwhile.staleAfterMinutes')) tracker.setStaleMs(staleMs());
    }),
  );

  /** Connects the given agents after one confirmation that names every file Meanwhile will change. */
  async function connectFlow(ids: AgentId[]): Promise<void> {
    const targets = ids.map(adapterFor);
    if (!targets.length) return;
    if (!isNodeOnPath()) {
      void vscode.window.showErrorMessage(
        'Meanwhile needs Node.js on your PATH to receive events from your agent. Install Node.js (nodejs.org) and try again.',
      );
      return;
    }
    const names = targets.map((a) => a.name).join(' and ');
    const ok = await vscode.window.showInformationMessage(
      `Connect ${names}?`,
      {
        modal: true,
        detail:
          `Meanwhile will add small hooks so it knows when your agent is working:\n${targets.map((a) => `• ${a.configPath()}`).join('\n')}\n\n` +
          'Only event names, times and edited file paths are recorded, on this computer. Existing files are backed up first, ' +
          'and "Meanwhile: Disconnect all agents" removes the hooks again.',
      },
      'Connect',
    );
    if (ok !== 'Connect') return;
    installHookScript(bundledHook);
    const done: string[] = [];
    for (const a of targets) {
      try {
        a.connect();
        done.push(a.name);
      } catch (e) {
        void vscode.window.showErrorMessage(`Meanwhile could not connect ${a.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    agents = readAgents();
    refresh();
    if (done.length) {
      void vscode.window.showInformationMessage(
        `Connected ${done.join(' and ')}. Start a new agent session (or reload the window) so it picks up the hooks.`,
      );
    }
  }

  /** Lets the user pick which detected, unconnected agents to connect. */
  async function chooseAndConnect(): Promise<void> {
    const items = readAgents()
      .filter((a) => !a.connected)
      .map((a) => ({ label: a.name, description: a.detected ? 'found on this computer' : '', picked: a.detected, id: a.id }));
    if (!items.length) {
      void vscode.window.showInformationMessage('All supported agents are already connected.');
      return;
    }
    const picked = await vscode.window.showQuickPick(items, { canPickMany: true, title: 'Connect agents to Meanwhile' });
    if (picked?.length) await connectFlow(picked.map((p) => p.id));
  }

  function onPanelMessage(m: FromWebview): void {
    switch (m.type) {
      case 'ready':
        panel.send({ type: 'dsa', view: dsa.view() });
        panel.send({ type: 'puzzle', view: puzzle.view() });
        sendCodebase(codebase.service.view());
        break;
      case 'codebaseAnswer':
        sendCodebase(codebase.service.answer(m.id, m.choice));
        break;
      case 'codebaseNext':
        sendCodebase(codebase.service.next());
        break;
      case 'codebaseReport':
        sendCodebase(codebase.service.report(m.id));
        break;
      case 'codebaseGenerate':
        void codebase.generateNow(lastEdited);
        break;
      case 'codebaseOpen':
        void codebase.open(m.file, m.line);
        break;
      case 'puzzleMoves':
        puzzle.saveMoves(m.day, m.moves);
        break;
      case 'puzzleSolved':
        panel.send({ type: 'puzzle', view: puzzle.markSolved(m.day, m.moves) });
        break;
      case 'copy':
        void vscode.env.clipboard.writeText(m.text).then(() =>
          vscode.window.showInformationMessage('Result copied. Paste it anywhere to share.'),
        );
        break;
      case 'connect':
        void connectFlow([m.agent]);
        break;
      case 'dismissDone':
        justFinished = null;
        refresh();
        break;
      case 'dsaAnswer':
        panel.send({ type: 'dsa', view: dsa.answer(m.id, m.choice) });
        break;
      case 'dsaNext':
        panel.send({ type: 'dsa', view: dsa.next() });
        break;
    }
  }

  ctx.subscriptions.push(
    vscode.commands.registerCommand('meanwhile.connectAgents', () => chooseAndConnect()),
    vscode.commands.registerCommand('meanwhile.disconnectAll', () => {
      const removed: string[] = [];
      for (const a of ADAPTERS) {
        try {
          if (a.disconnect()) removed.push(a.name);
        } catch (e) {
          void vscode.window.showErrorMessage(`Meanwhile could not remove its hooks from ${a.name}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      agents = readAgents();
      refresh();
      void vscode.window.showInformationMessage(
        removed.length ? `Meanwhile hooks removed from ${removed.join(', ')}.` : 'No Meanwhile hooks were installed.',
      );
    }),
    vscode.commands.registerCommand('meanwhile.showPanel', () =>
      vscode.commands.executeCommand(`${PanelProvider.viewId}.focus`),
    ),
    vscode.commands.registerCommand('meanwhile.resetDsaProgress', async () => {
      const ok = await vscode.window.showWarningMessage(
        'Reset all DSA quiz progress?',
        { modal: true, detail: 'Your answers, streak and topic readiness will be cleared. This cannot be undone.' },
        'Reset',
      );
      if (ok === 'Reset') panel.send({ type: 'dsa', view: dsa.reset() });
    }),
    vscode.commands.registerCommand('meanwhile.generateCodebaseQuestions', () => codebase.generateNow(lastEdited)),
    vscode.commands.registerCommand('meanwhile.setApiKey', async () => {
      const key = await vscode.window.showInputBox({
        title: 'API key for codebase questions',
        prompt: 'Used with the OpenAI-compatible endpoint in settings (e.g. Groq, OpenRouter). Stored in VS Code secret storage. Leave empty to remove.',
        password: true,
        ignoreFocusOut: true,
      });
      if (key === undefined) return;
      if (key) await ctx.secrets.store(OpenAiCompatibleProvider.SECRET_KEY, key.trim());
      else await ctx.secrets.delete(OpenAiCompatibleProvider.SECRET_KEY);
      void vscode.window.showInformationMessage(key ? 'API key saved.' : 'API key removed.');
    }),
  );

  // Offer once to connect the agents found on this computer.
  const offer = agents.filter((a) => a.detected && !a.connected);
  if (offer.length && !ctx.globalState.get<boolean>(PROMPT_KEY)) {
    const names = offer.map((a) => a.name).join(' and ');
    void vscode.window
      .showInformationMessage(
        `Meanwhile can give you quick quizzes and puzzles while ${names} ${offer.length > 1 ? 'work' : 'works'}. Connect?`,
        'Connect',
        ...(offer.length > 1 ? ['Choose…'] : []),
        'Not now',
        "Don't ask again",
      )
      .then((choice) => {
        if (choice === 'Connect') void connectFlow(offer.map((a) => a.id));
        else if (choice === 'Choose…') void chooseAndConnect();
        else if (choice === "Don't ask again") void ctx.globalState.update(PROMPT_KEY, true);
      });
  }
}

export function deactivate(): void {
  // Everything is disposed through ctx.subscriptions.
}
