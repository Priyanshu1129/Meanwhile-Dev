// Prompt for AI-written codebase questions and strict parsing of the reply. Pure: no VS Code, no network.

export const MAX_FILE_CHARS = 16_000;
export const MAX_FILE_LINES = 400;
const MAX_SNIPPET_LINES = 15;

export interface ParsedQuestion {
  prompt: string;
  lines: [number, number] | null;
  showSnippet: boolean;
  correct: string;
  wrong: [string, string, string];
  explanation: string;
}

/** Keeps the start of a large file so the prompt stays small. */
export function trimForPrompt(content: string): { text: string; lineCount: number; truncated: boolean } {
  let lines = content.replace(/\r\n/g, '\n').split('\n');
  let truncated = false;
  if (lines.length > MAX_FILE_LINES) {
    lines = lines.slice(0, MAX_FILE_LINES);
    truncated = true;
  }
  let text = lines.map((l, i) => `${String(i + 1).padStart(4)}| ${l}`).join('\n');
  if (text.length > MAX_FILE_CHARS) {
    text = text.slice(0, MAX_FILE_CHARS);
    text = text.slice(0, text.lastIndexOf('\n'));
    truncated = true;
  }
  return { text, lineCount: text.split('\n').length, truncated };
}

export function buildPrompt(file: string, content: string, count = 3): string {
  const { text, truncated } = trimForPrompt(content);
  return `You write short quiz questions that help a developer understand their own codebase.

File: ${file}${truncated ? ' (only the first part is shown)' : ''}
Each line starts with its line number and "| ".

${text}

Write ${count} multiple-choice questions about what this specific code does: its behaviour, data flow, edge cases, or why something is done.
Rules:
- Each question must be answerable from this file alone and be specific to this code, not general programming trivia.
- Exactly one answer is correct. The three wrong answers must be plausible but clearly wrong to someone who reads the code carefully.
- "lines" is the [first, last] line range the question is about.
- "showSnippet" is true only if showing those lines with the question will not give the answer away.
- Question under 200 characters, each answer under 120, explanation under 300. Refer to code names in backticks.

Reply with JSON only, no prose, in exactly this shape:
{"questions":[{"question":"...","lines":[10,24],"showSnippet":true,"correct":"...","wrong":["...","...","..."],"explanation":"..."}]}`;
}

function clean(s: unknown, max: number): string | null {
  if (typeof s !== 'string') return null;
  const t = s.replace(/\s+/g, ' ').trim();
  return t && t.length <= max ? t : null;
}

/** Pulls the JSON object out of a model reply (with or without code fences or extra prose). */
function extractJson(reply: string): unknown {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(reply.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

/** Validates a model reply. Anything malformed is dropped rather than shown. */
export function parseQuestions(reply: string, fileLineCount: number): ParsedQuestion[] {
  const data = extractJson(reply) as { questions?: unknown } | undefined;
  const list = Array.isArray(data?.questions) ? data!.questions : [];
  const out: ParsedQuestion[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object') continue;
    const prompt = clean(raw.question, 300);
    const correct = clean(raw.correct, 200);
    const explanation = clean(raw.explanation, 500) ?? '';
    const wrong = Array.isArray(raw.wrong) ? raw.wrong.map((w) => clean(w, 200)) : [];
    if (!prompt || !correct || wrong.length !== 3 || wrong.some((w) => !w)) continue;
    const answers = [correct, ...(wrong as string[])].map((a) => a.toLowerCase());
    if (new Set(answers).size !== 4) continue;

    let lines: [number, number] | null = null;
    if (Array.isArray(raw.lines) && raw.lines.length === 2 && raw.lines.every((n) => Number.isInteger(n))) {
      const a = Math.max(1, Math.min(raw.lines[0] as number, raw.lines[1] as number));
      const b = Math.min(fileLineCount, Math.max(raw.lines[0] as number, raw.lines[1] as number));
      if (a <= b) lines = [a, b];
    }
    out.push({
      prompt,
      lines,
      showSnippet: raw.showSnippet === true && !!lines && lines[1] - lines[0] < MAX_SNIPPET_LINES,
      correct,
      wrong: wrong as [string, string, string],
      explanation,
    });
  }
  return out;
}

/** The given lines of a file, without trailing blank lines. */
export function snippet(content: string, lines: [number, number]): string {
  return content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .slice(lines[0] - 1, lines[1])
    .join('\n')
    .replace(/\s+$/, '');
}
