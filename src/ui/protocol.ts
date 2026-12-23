// Messages between the extension and the sidebar webview. Types only, shared by both bundles.
import type { AgentId } from '../bridge/events';
import type { AgentState } from '../bridge/sessionTracker';

export interface AgentInfo {
  id: AgentId;
  name: string;
  /** Seems to be present on this computer (or is the editor we run in). */
  detected: boolean;
  connected: boolean;
}

export interface PanelState {
  agentState: AgentState;
  /** Display name of the agent shown (e.g. "Claude"), or null when none has been seen. */
  agentName: string | null;
  /** Epoch ms when the current turn started. */
  since: number | null;
  /** Set right after an agent finishes, until dismissed or the next turn starts. */
  justFinished: string | null;
  agents: AgentInfo[];
}

export interface DsaQuestionView {
  id: string;
  topicName: string;
  kindLabel: string;
  difficulty: 1 | 2 | 3;
  prompt: string;
  code?: string;
  /** Answer texts in display order. */
  choices: string[];
  /** Answers are code (fill-in and output questions) and should use the editor font. */
  codeChoices: boolean;
}

export interface DsaView {
  question: DsaQuestionView;
  /** Present once the question has been answered. */
  result: { chosen: number; correctIndex: number; explanation: string } | null;
  today: { answered: number; correct: number };
  streak: number;
  topics: { name: string; total: number; seen: number; mastered: number; readiness: number }[];
  seen: number;
  total: number;
}

export interface PuzzleView {
  /** Local day, e.g. "2026-12-22"; the webview generates the puzzle from it. */
  day: string;
  number: number;
  kind: 'bitshift' | 'sort';
  /** Moves already made on today's puzzle (restored after a reload). */
  savedMoves: number[];
  solved: { moves: number; par: number } | null;
  streak: number;
  solvedTotal: number;
}

export interface CodebaseView {
  question: {
    id: string;
    file: string;
    line: number | null;
    prompt: string;
    code: string | null;
    choices: string[];
    codeChoices: boolean;
    source: string;
  } | null;
  result: { chosen: number; correctIndex: number; explanation: string } | null;
  status: 'idle' | 'generating' | 'error';
  message: string | null;
  queued: number;
  today: { answered: number; correct: number };
  hasWorkspace: boolean;
}

export type ToWebview =
  | { type: 'state'; state: PanelState }
  | { type: 'dsa'; view: DsaView }
  | { type: 'puzzle'; view: PuzzleView }
  | { type: 'codebase'; view: CodebaseView };

export type FromWebview =
  | { type: 'ready' }
  | { type: 'connect'; agent: AgentId }
  | { type: 'dismissDone' }
  | { type: 'dsaAnswer'; id: string; choice: number }
  | { type: 'dsaNext' }
  | { type: 'puzzleMoves'; day: string; moves: number[] }
  | { type: 'puzzleSolved'; day: string; moves: number }
  | { type: 'copy'; text: string }
  | { type: 'codebaseAnswer'; id: string; choice: number }
  | { type: 'codebaseNext' }
  | { type: 'codebaseGenerate' }
  | { type: 'codebaseReport'; id: string }
  | { type: 'codebaseOpen'; file: string; line: number | null };
