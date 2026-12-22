// Sidebar UI. Plain DOM for now; activities arrive in later milestones.
import type { FromWebview, PanelState, ToWebview } from '../ui/protocol';

declare function acquireVsCodeApi(): {
  postMessage(m: FromWebview): void;
  getState(): { tab?: Tab } | undefined;
  setState(s: { tab?: Tab }): void;
};

type Tab = 'dsa' | 'puzzle' | 'codebase';

const vscode = acquireVsCodeApi();
const app = document.getElementById('app')!;
let state: PanelState | null = null;
let tab: Tab = vscode.getState()?.tab ?? 'dsa';

const TABS: { id: Tab; label: string; blurb: string }[] = [
  { id: 'dsa', label: 'DSA', blurb: 'Quick questions to keep your data structures and algorithms sharp.' },
  { id: 'puzzle', label: 'Daily puzzle', blurb: "One short puzzle a day, with a streak and a result you can share." },
  { id: 'codebase', label: 'Codebase', blurb: 'Questions about the code your agent is working on right now.' },
];

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function elapsed(since: number | null): string {
  if (!since) return '';
  const sec = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const m = Math.floor(sec / 60);
  return `${m}:${String(sec % 60).padStart(2, '0')}`;
}

function statusHtml(s: PanelState): string {
  const name = esc(s.agentName ?? 'Your agent');
  if (s.agentState === 'working') {
    return `<div class="status working"><span class="dot"></span><div><strong>${name} is working</strong>
      <span class="timer" id="timer">${elapsed(s.since)}</span><p>Something to do meanwhile is below.</p></div></div>`;
  }
  if (s.agentState === 'needsInput') {
    return `<div class="status needs"><span class="dot"></span><div><strong>${name} needs you</strong>
      <p>Switch back to approve or answer. Your progress here is saved.</p></div></div>`;
  }
  return `<div class="status idle"><span class="dot"></span><div><strong>No agent working right now</strong>
    <p>Start a task in your AI agent and Meanwhile will be ready.</p></div></div>`;
}

function render(): void {
  if (!state) return;
  const s = state;
  const done = s.justFinished
    ? `<div class="banner"><span>${esc(s.justFinished)} finished. Review when you're ready.</span>
       <button class="link" data-action="dismiss">Dismiss</button></div>`
    : '';
  const setup = !s.connected.claude
    ? `<div class="card setup"><strong>Connect your agent</strong>
       <p>${s.claudeInstalled ? 'Claude Code was found on this computer.' : 'Claude Code was not found yet.'}
       Meanwhile adds a small hook so it knows when the agent is working. Cursor and Copilot are coming soon.</p>
       <button data-action="connect">Connect Claude Code</button></div>`
    : '';
  const current = TABS.find((t) => t.id === tab)!;
  app.innerHTML = `
    ${statusHtml(s)}
    ${done}
    ${setup}
    <nav class="tabs">${TABS.map((t) => `<button class="tab ${t.id === tab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}</nav>
    <section class="card"><p>${current.blurb}</p><p class="muted">Coming in the next milestone.</p></section>`;
}

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest('button');
  if (!el) return;
  if (el.dataset.tab) {
    tab = el.dataset.tab as Tab;
    vscode.setState({ tab });
    render();
  } else if (el.dataset.action === 'connect') {
    vscode.postMessage({ type: 'connect', agent: 'claude' });
  } else if (el.dataset.action === 'dismiss') {
    vscode.postMessage({ type: 'dismissDone' });
  }
});

window.addEventListener('message', (e: MessageEvent<ToWebview>) => {
  if (e.data?.type === 'state') {
    state = e.data.state;
    render();
  }
});

setInterval(() => {
  const t = document.getElementById('timer');
  if (t && state?.agentState === 'working') t.textContent = elapsed(state.since);
}, 1000);

vscode.postMessage({ type: 'ready' });
