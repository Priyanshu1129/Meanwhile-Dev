// Messages between the extension and the sidebar webview. Types only, shared by both bundles.
import type { AgentState } from '../bridge/sessionTracker';

export interface PanelState {
  agentState: AgentState;
  /** Display name of the agent shown (e.g. "Claude"), or null when none has been seen. */
  agentName: string | null;
  /** Epoch ms when the current turn started. */
  since: number | null;
  /** Set right after an agent finishes, until dismissed or the next turn starts. */
  justFinished: string | null;
  connected: { claude: boolean };
  claudeInstalled: boolean;
}

export type ToWebview = { type: 'state'; state: PanelState };

export type FromWebview =
  | { type: 'ready' }
  | { type: 'connect'; agent: 'claude' }
  | { type: 'dismissDone' };
