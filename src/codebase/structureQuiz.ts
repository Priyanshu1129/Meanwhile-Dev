// Questions built from code structure (symbols and calls), for users without any AI. Pure.
import { FileSymbols, SymbolInfo } from './types';

export interface StructureQuestion {
  file: string;
  line: number;
  prompt: string;
  correct: string;
  wrong: [string, string, string];
  explanation: string;
  codeChoices: boolean;
}

const MIN_NAME = 3;
const CALLABLE = new Set<SymbolInfo['kind']>(['function', 'method']);
const TOP_LEVEL = new Set<SymbolInfo['kind']>(['function', 'class', 'interface']);

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function takeDistinct(items: string[], n: number, rand: () => number, exclude: Set<string>): string[] | null {
  const pool = shuffle([...new Set(items)].filter((x) => !exclude.has(x)), rand);
  return pool.length >= n ? pool.slice(0, n) : null;
}

const goodName = (s: SymbolInfo) => s.name.length >= MIN_NAME && /^[A-Za-z_$][\w$]*$/.test(s.name);

/**
 * Builds up to `max` questions about the files in `focus`, using every file in `index` for wrong answers.
 * Wrong answers are checked to be really wrong (e.g. no other file defines the same name).
 */
export function structureQuestions(index: FileSymbols[], focus: string[], rand: () => number, max = 4): StructureQuestion[] {
  const out: StructureQuestion[] = [];
  const filesByName = new Map<string, Set<string>>();
  for (const f of index) {
    for (const s of f.symbols) {
      if (!filesByName.has(s.name)) filesByName.set(s.name, new Set());
      filesByName.get(s.name)!.add(f.file);
    }
  }
  const allFiles = index.map((f) => f.file);
  const allCallables = index.flatMap((f) => f.symbols.filter((s) => CALLABLE.has(s.kind) && goodName(s)).map((s) => s.name));

  for (const file of shuffle(focus, rand)) {
    const f = index.find((x) => x.file === file);
    if (!f) continue;
    const syms = shuffle(f.symbols.filter(goodName), rand);

    // 1) Which file defines X?
    const unique = syms.find((s) => TOP_LEVEL.has(s.kind) && filesByName.get(s.name)!.size === 1);
    if (unique) {
      const wrong = takeDistinct(allFiles, 3, rand, new Set([file]));
      if (wrong) {
        out.push({
          file,
          line: unique.line,
          prompt: `Which file defines \`${unique.name}\`?`,
          correct: file,
          wrong: wrong as [string, string, string],
          explanation: `\`${unique.name}\` is defined in ${file} at line ${unique.line}.`,
          codeChoices: true,
        });
      }
    }

    // 2) Which of these is a method of class C?
    const classes = syms.filter((s) => s.kind === 'class');
    for (const c of classes) {
      const own = f.symbols.filter((s) => s.container === c.name && s.kind === 'method' && goodName(s));
      if (!own.length) continue;
      const pickM = own[Math.floor(rand() * own.length)];
      const ownNames = new Set(own.map((s) => s.name));
      const others = index.flatMap((x) => x.symbols.filter((s) => s.kind === 'method' && s.container !== c.name && goodName(s)).map((s) => s.name));
      const wrong = takeDistinct(others, 3, rand, ownNames);
      if (wrong) {
        out.push({
          file,
          line: pickM.line,
          prompt: `Which of these is a method of \`${c.name}\`?`,
          correct: pickM.name,
          wrong: wrong as [string, string, string],
          explanation: `\`${c.name}.${pickM.name}\` is at line ${pickM.line} of ${file}. The others belong to other classes.`,
          codeChoices: true,
        });
        break;
      }
    }

    // 3) Which of these does f call directly?
    const caller = syms.find((s) => CALLABLE.has(s.kind) && s.calls && s.calls.length > 0);
    if (caller) {
      const called = new Set(caller.calls);
      const callee = caller.calls![Math.floor(rand() * caller.calls!.length)];
      const wrong = takeDistinct(allCallables, 3, rand, new Set([...called, caller.name]));
      if (wrong) {
        out.push({
          file,
          line: caller.line,
          prompt: `Which of these does \`${caller.name}\` call directly?`,
          correct: callee,
          wrong: wrong as [string, string, string],
          explanation: `\`${caller.name}\` (${file}, line ${caller.line}) calls \`${callee}\`. It calls none of the others directly.`,
          codeChoices: true,
        });
      }
    }

    // 4) Which of these is defined in this file?
    const here = syms.find((s) => TOP_LEVEL.has(s.kind));
    if (here) {
      const namesHere = new Set(f.symbols.map((s) => s.name));
      const others = index
        .filter((x) => x.file !== file)
        .flatMap((x) => x.symbols.filter((s) => TOP_LEVEL.has(s.kind) && goodName(s)).map((s) => s.name));
      const wrong = takeDistinct(others, 3, rand, namesHere);
      if (wrong) {
        out.push({
          file,
          line: here.line,
          prompt: `Which of these is defined in ${file}?`,
          correct: here.name,
          wrong: wrong as [string, string, string],
          explanation: `\`${here.name}\` is at line ${here.line} of ${file}. The others live in other files.`,
          codeChoices: true,
        });
      }
    }
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}
