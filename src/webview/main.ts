// Sidebar UI. Plain DOM: the top area shows agent status, the bottom area the selected activity.
import type { DsaView, FromWebview, PanelState, ToWebview } from '../ui/protocol';
import { CodebaseUI } from './codebase';
import { PuzzleUI } from './puzzle';

type Tab = 'dsa' | 'puzzle' | 'codebase';
interface UiState {
  tab: Tab;
  showTopics: boolean;
}

declare function acquireVsCodeApi(): {
  postMessage(m: FromWebview): void;
  getState(): Partial<UiState> | undefined;
  setState(s: UiState): void;
};

const vscode = acquireVsCodeApi();
const saved = vscode.getState() ?? {};
const ui: UiState = { tab: saved.tab ?? 'dsa', showTopics: saved.showTopics ?? false };

let state: PanelState | null = null;
let dsa: DsaView | null = null;

const TABS: { id: Tab; label: string }[] = [
  { id: 'dsa', label: 'DSA' },
  { id: 'puzzle', label: 'Daily puzzle' },
  { id: 'codebase', label: 'Codebase' },
];

document.getElementById('app')!.innerHTML = `
  <div id="top"></div>
  <nav class="tabs" id="tabs"></nav>
  <div id="content"></div>`;
const top = document.getElementById('top')!;
const tabs = document.getElementById('tabs')!;
const content = document.getElementById('content')!;
const puzzleUi = new PuzzleUI(content, (m) => vscode.postMessage(m), () => ui.tab === 'puzzle');
const codebaseUi = new CodebaseUI(content, (m) => vscode.postMessage(m), () => ui.tab === 'codebase');

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function saveUi(): void {
  vscode.setState(ui);
}

function elapsed(since: number | null): string {
  if (!since) return '';
  const sec = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

// ---------- top: agent status ----------

function renderTop(): void {
  if (!state) return;
  const s = state;
  const name = esc(s.agentName ?? 'Your agent');
  let status: string;
  if (s.agentState === 'working') {
    status = `<div class="status working"><span class="dot"></span><div><strong>${name} is working</strong>
      <span class="timer" id="timer">${elapsed(s.since)}</span></div></div>`;
  } else if (s.agentState === 'needsInput') {
    status = `<div class="status needs"><span class="dot"></span><div><strong>${name} needs you</strong>
      <p>Switch back to approve or answer. Your progress here is saved.</p></div></div>`;
  } else {
    status = `<div class="status idle"><span class="dot"></span><div><strong>No agent working right now</strong>
      <p>Practice anytime. Meanwhile opens by itself when your agent starts.</p></div></div>`;
  }
  const done = s.justFinished
    ? `<div class="banner"><span>${esc(s.justFinished)} finished. Review when you're ready.</span>
       <button class="link" data-action="dismiss">Dismiss</button></div>`
    : '';
  // Ask to connect when nothing is connected yet, or when a detected agent is still unconnected.
  const anyConnected = s.agents.some((a) => a.connected);
  const offer = s.agents.filter((a) => !a.connected && (a.detected || !anyConnected));
  const setup = offer.length
    ? `<div class="card setup"><strong>${anyConnected ? 'Connect another agent' : 'Connect your agent'}</strong>
       <p>Meanwhile adds a small hook so it knows when your agent is working.</p>
       <div class="agent-list">${offer
         .map(
           (a) => `<div class="agent-row"><span>${esc(a.name)}${a.detected ? '' : ' <span class="muted">(not found)</span>'}</span>
             <button class="${a.detected ? '' : 'secondary'}" data-action="connect" data-agent="${a.id}">Connect</button></div>`,
         )
         .join('')}</div></div>`
    : '';
  top.innerHTML = status + done + setup;
}

function renderTabs(): void {
  tabs.innerHTML = TABS.map(
    (t) => `<button class="tab ${t.id === ui.tab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`,
  ).join('');
}

// ---------- content: activities ----------

function dots(n: number): string {
  return `<span class="diff" title="Difficulty ${n} of 3">${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>`;
}

function renderDsa(): string {
  if (!dsa) return '<p class="muted">Loading…</p>';
  const { question: q, result: r } = dsa;
  const choices = q.choices
    .map((text, i) => {
      let cls = q.codeChoices ? 'choice mono' : 'choice';
      if (r) {
        if (i === r.correctIndex) cls += ' right';
        else if (i === r.chosen) cls += ' wrong';
        else cls += ' dim';
      }
      return `<button class="${cls}" data-choice="${i}" ${r ? 'disabled' : ''}>
        <span class="key">${i + 1}</span><span class="text">${esc(text)}</span></button>`;
    })
    .join('');
  const explain = r
    ? `<div class="explain ${r.chosen === r.correctIndex ? 'ok' : 'bad'}">
         <strong>${r.chosen === r.correctIndex ? 'Correct.' : 'Not quite.'}</strong> ${esc(r.explanation)}</div>
       <div class="actions"><button data-action="next">Next question</button><span class="hint">Enter</span></div>`
    : `<div class="actions"><button class="link" data-action="skip">Skip</button><span class="hint">Keys 1–4 to answer</span></div>`;

  const t = dsa.today;
  const pct = t.answered ? Math.round((100 * t.correct) / t.answered) : 0;
  const stats = [
    `${t.answered} answered today${t.answered ? ` · ${pct}% right` : ''}`,
    dsa.streak ? `${dsa.streak}-day streak` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const topics = ui.showTopics
    ? `<div class="topics">${dsa.topics
        .map(
          (tp) => `<div class="topic">
            <div class="topic-head"><span>${esc(tp.name)}</span><span class="muted">${tp.mastered}/${tp.total} mastered</span></div>
            <div class="bar"><div class="fill" data-w="${Math.round(tp.readiness * 100)}"></div></div></div>`,
        )
        .join('')}
        <p class="muted small">A question counts as mastered after 3 correct answers in a row, spread over days.
        ${dsa.seen} of ${dsa.total} questions seen.</p></div>`
    : '';

  return `<section class="quiz">
      <div class="q-meta"><span class="chip">${esc(q.topicName)}</span><span class="muted">${esc(q.kindLabel)}</span>${dots(q.difficulty)}</div>
      <p class="prompt">${esc(q.prompt)}</p>
      ${q.code ? `<pre class="code"><code>${esc(q.code)}</code></pre>` : ''}
      <div class="choices">${choices}</div>
      ${explain}
    </section>
    <div class="footer"><span class="muted">${esc(stats)}</span>
      <button class="link" data-action="topics">${ui.showTopics ? 'Hide topics' : 'Topic readiness'}</button></div>
    ${topics}`;
}

function renderContent(): void {
  if (ui.tab === 'dsa') {
    content.innerHTML = renderDsa();
    // Inline style attributes are blocked by the CSP; setting styles from script is allowed.
    content.querySelectorAll<HTMLElement>('.fill[data-w]').forEach((el) => {
      el.style.width = `${el.dataset.w}%`;
    });
  } else if (ui.tab === 'puzzle') {
    puzzleUi.render();
  } else {
    codebaseUi.render();
  }
}

// ---------- events ----------

function answer(i: number): void {
  if (!dsa || dsa.result || i < 0 || i >= dsa.question.choices.length) return;
  vscode.postMessage({ type: 'dsaAnswer', id: dsa.question.id, choice: i });
}

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest('button');
  if (!el || el.disabled) return;
  if (el.dataset.tab) {
    ui.tab = el.dataset.tab as Tab;
    saveUi();
    renderTabs();
    renderContent();
    return;
  }
  if (ui.tab === 'puzzle' && puzzleUi.handleClick(el)) return;
  if (ui.tab === 'codebase' && codebaseUi.handleClick(el)) return;
  if (el.dataset.choice !== undefined) {
    answer(Number(el.dataset.choice));
    return;
  }
  switch (el.dataset.action) {
    case 'connect':
      if (el.dataset.agent === 'claude' || el.dataset.agent === 'cursor' || el.dataset.agent === 'copilot') {
        vscode.postMessage({ type: 'connect', agent: el.dataset.agent });
      }
      break;
    case 'dismiss':
      vscode.postMessage({ type: 'dismissDone' });
      break;
    case 'next':
    case 'skip':
      vscode.postMessage({ type: 'dsaNext' });
      break;
    case 'topics':
      ui.showTopics = !ui.showTopics;
      saveUi();
      renderContent();
      break;
  }
});

document.addEventListener('mouseover', (e) => {
  if (ui.tab === 'puzzle') puzzleUi.handleHover((e.target as HTMLElement).closest<HTMLElement>('[data-bar]'));
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (ui.tab === 'puzzle') {
    if (puzzleUi.handleKey(e)) e.preventDefault();
    return;
  }
  if (ui.tab === 'codebase') {
    if (codebaseUi.handleKey(e)) e.preventDefault();
    return;
  }
  if (ui.tab !== 'dsa' || !dsa) return;
  if (!dsa.result && /^[1-4]$/.test(e.key)) {
    answer(Number(e.key) - 1);
    e.preventDefault();
  } else if (dsa.result && (e.key === 'Enter' || e.key === 'n')) {
    vscode.postMessage({ type: 'dsaNext' });
    e.preventDefault();
  }
});

window.addEventListener('message', (e: MessageEvent<ToWebview>) => {
  const m = e.data;
  if (m?.type === 'state') {
    state = m.state;
    renderTop();
  } else if (m?.type === 'dsa') {
    const isNewQuestion = !dsa || dsa.question.id !== m.view.question.id;
    dsa = m.view;
    if (ui.tab === 'dsa') {
      renderContent();
      if (isNewQuestion) content.scrollIntoView({ block: 'nearest' });
    }
  } else if (m?.type === 'puzzle') {
    puzzleUi.setView(m.view);
  } else if (m?.type === 'codebase') {
    codebaseUi.setView(m.view);
  }
});

setInterval(() => {
  const t = document.getElementById('timer');
  if (t && state?.agentState === 'working') t.textContent = elapsed(state.since);
}, 1000);

renderTabs();
renderContent();
vscode.postMessage({ type: 'ready' });
