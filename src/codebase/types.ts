/** A multiple-choice question about the user's own code. */
export interface CodeQuestion {
  id: string;
  /** Workspace-relative path with forward slashes. */
  file: string;
  /** 1-based inclusive line range the question is about, if known. */
  lines: [number, number] | null;
  prompt: string;
  /** Code shown with the question (a few lines of the file), if any. */
  code: string | null;
  correct: string;
  wrong: [string, string, string];
  explanation: string;
  /** Who wrote it, e.g. "Copilot (gpt-4.1)" or "code structure". */
  source: string;
  /** Hash of the file when the question was made; a changed file makes the question stale. */
  fileHash: string;
  createdAt: number;
}

/** What one source file looks like to the no-AI question builder. */
export interface FileSymbols {
  file: string;
  symbols: SymbolInfo[];
}

export interface SymbolInfo {
  name: string;
  kind: 'function' | 'method' | 'class' | 'interface' | 'variable' | 'other';
  /** Class (or other container) this symbol belongs to. */
  container: string | null;
  /** 1-based line. */
  line: number;
  /** Names of workspace functions this one calls directly, when known. */
  calls?: string[];
}
