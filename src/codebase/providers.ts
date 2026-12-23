// Where AI-written codebase questions come from. Meanwhile never pays for AI: it uses what the user already has.
import { spawn, spawnSync } from 'child_process';
import * as os from 'os';
import * as vscode from 'vscode';

export interface QuestionProvider {
  id: 'copilot' | 'claudeCli' | 'openai';
  /** Shown to the user, e.g. "Copilot (gpt-4.1)". */
  label(): string;
  available(): Promise<boolean>;
  complete(prompt: string, token: vscode.CancellationToken): Promise<string>;
}

const cfg = () => vscode.workspace.getConfiguration('meanwhile.codebaseQuiz');

/** Copilot (or any model VS Code exposes) through the built-in Language Model API. VS Code asks the user once for consent. */
export class VsCodeLmProvider implements QuestionProvider {
  readonly id = 'copilot';
  private model: vscode.LanguageModelChat | undefined;

  label(): string {
    return this.model ? `Copilot (${this.model.family})` : 'Copilot';
  }

  async available(): Promise<boolean> {
    if (!(vscode as { lm?: unknown }).lm) return false; // editors without the API, e.g. some forks
    try {
      const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
      // Prefer models that do not use premium requests on Copilot plans.
      const preferred = ['gpt-4.1', 'gpt-4o', 'gpt-4o-mini'];
      this.model = preferred.map((f) => models.find((m) => m.family === f)).find(Boolean) ?? models[0];
      return !!this.model;
    } catch {
      return false;
    }
  }

  async complete(prompt: string, token: vscode.CancellationToken): Promise<string> {
    if (!this.model && !(await this.available())) throw new Error('No Copilot model available.');
    const res = await this.model!.sendRequest(
      [vscode.LanguageModelChatMessage.User(prompt)],
      { justification: 'Meanwhile writes quiz questions about the files your AI agent just edited.' },
      token,
    );
    let text = '';
    for await (const part of res.text) text += part;
    return text;
  }
}

/** Claude Code's headless mode (`claude -p`), using the user's own Claude plan. */
export class ClaudeCliProvider implements QuestionProvider {
  readonly id = 'claudeCli';

  label(): string {
    return `Claude Code (${cfg().get<string>('claudeModel', 'haiku')})`;
  }

  async available(): Promise<boolean> {
    try {
      const r = spawnSync('claude', ['--version'], { timeout: 8000, windowsHide: true, shell: process.platform === 'win32' });
      return r.status === 0;
    } catch {
      return false;
    }
  }

  complete(prompt: string, token: vscode.CancellationToken): Promise<string> {
    const model = cfg().get<string>('claudeModel', 'haiku');
    if (!/^[\w.-]+$/.test(model)) return Promise.reject(new Error(`Invalid Claude model name: ${model}`));
    return new Promise((resolve, reject) => {
      // Run outside the workspace (no project context needed: the file is in the prompt) and mark the run
      // as internal so Meanwhile's own hook ignores it.
      // --no-session-persistence keeps these runs out of the user's session history;
      // --strict-mcp-config skips starting the user's MCP servers, which the quiz does not need.
      const args = ['-p', '--output-format', 'text', '--model', model, '--no-session-persistence', '--strict-mcp-config'];
      const child = spawn('claude', args, {
        cwd: os.tmpdir(),
        env: { ...process.env, MEANWHILE_INTERNAL: '1' },
        windowsHide: true,
        shell: process.platform === 'win32',
      });
      let out = '';
      let err = '';
      const timer = setTimeout(() => child.kill(), 120_000);
      const sub = token.onCancellationRequested(() => child.kill());
      child.stdout.on('data', (d) => (out += d));
      child.stderr.on('data', (d) => (err += d));
      child.on('error', (e) => {
        clearTimeout(timer);
        sub.dispose();
        reject(e);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        sub.dispose();
        if (code === 0 && out.trim()) resolve(out);
        else reject(new Error(`claude exited with code ${code}: ${err.trim().slice(0, 300)}`));
      });
      child.stdin.end(prompt);
    });
  }
}

/**
 * Any OpenAI-compatible chat endpoint: Ollama (found automatically on this computer), or a free tier
 * such as Groq, OpenRouter or Gemini with the user's own key (stored in VS Code's secret storage).
 */
export class OpenAiCompatibleProvider implements QuestionProvider {
  readonly id = 'openai';
  static readonly SECRET_KEY = 'meanwhile.codebaseQuiz.apiKey';
  private resolved: { baseUrl: string; model: string } | undefined;

  constructor(private readonly secrets: vscode.SecretStorage) {}

  label(): string {
    if (!this.resolved) return 'OpenAI-compatible endpoint';
    const host = this.resolved.baseUrl.includes('127.0.0.1:11434') ? 'Ollama' : new URL(this.resolved.baseUrl).host;
    return `${host} (${this.resolved.model})`;
  }

  async available(): Promise<boolean> {
    const baseUrl = cfg().get<string>('openaiBaseUrl', '').replace(/\/+$/, '');
    const model = cfg().get<string>('openaiModel', '');
    if (baseUrl && model) {
      this.resolved = { baseUrl, model };
      return true;
    }
    if (baseUrl) return false;
    // Nothing configured: look for a local Ollama with at least one model.
    try {
      const res = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(800) });
      const data = (await res.json()) as { models?: { name: string }[] };
      const name = model || data.models?.[0]?.name;
      if (!res.ok || !name) return false;
      this.resolved = { baseUrl: 'http://127.0.0.1:11434/v1', model: name };
      return true;
    } catch {
      return false;
    }
  }

  async complete(prompt: string, token: vscode.CancellationToken): Promise<string> {
    if (!this.resolved && !(await this.available())) throw new Error('No OpenAI-compatible endpoint configured.');
    const { baseUrl, model } = this.resolved!;
    const key = await this.secrets.get(OpenAiCompatibleProvider.SECRET_KEY);
    const abort = new AbortController();
    const sub = token.onCancellationRequested(() => abort.abort());
    const timer = setTimeout(() => abort.abort(), 120_000);
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.3 }),
        signal: abort.signal,
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content;
      if (!text) throw new Error('Empty reply.');
      return text;
    } finally {
      clearTimeout(timer);
      sub.dispose();
    }
  }
}
