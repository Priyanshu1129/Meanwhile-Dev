// Codebase quiz tab in the sidebar webview.
import type { CodebaseView, FromWebview } from '../ui/protocol';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Renders `code spans` written by the AI as <code>, everything else escaped. */
function inlineCode(s: string): string {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}

export class CodebaseUI {
  private view: CodebaseView | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly post: (m: FromWebview) => void,
    private readonly isActive: () => boolean,
  ) {}

  setView(v: CodebaseView): void {
    this.view = v;
    if (this.isActive()) this.render();
  }

  render(): void {
    const v = this.view;
    if (!v) {
      this.root.innerHTML = '<p class="muted">Loading…</p>';
      return;
    }
    if (!v.hasWorkspace) {
      this.root.innerHTML = `<section class="card"><p>Open a folder to get questions about your own code.</p></section>`;
      return;
    }
    const busy = v.status === 'generating';
    const status = busy
      ? `<div class="cb-status"><span class="dot pulse"></span>Writing questions about your latest changes…</div>`
      : v.message
        ? `<p class="${v.status === 'error' ? 'stuck' : 'muted'} small">${esc(v.message)}</p>`
        : '';

    let body: string;
    if (v.question) {
      const q = v.question;
      const r = v.result;
      const choices = q.choices
        .map((text, i) => {
          let cls = q.codeChoices ? 'choice mono' : 'choice';
          if (r) cls += i === r.correctIndex ? ' right' : i === r.chosen ? ' wrong' : ' dim';
          return `<button class="${cls}" data-cb-choice="${i}" ${r ? 'disabled' : ''}>
            <span class="key">${i + 1}</span><span class="text">${inlineCode(text)}</span></button>`;
        })
        .join('');
      const after = r
        ? `<div class="explain ${r.chosen === r.correctIndex ? 'ok' : 'bad'}">
             <strong>${r.chosen === r.correctIndex ? 'Correct.' : 'Not quite.'}</strong> ${inlineCode(r.explanation)}</div>
           <div class="actions"><button data-cb="next">Next question</button><span class="hint">Enter</span>
             <button class="link right-end" data-cb="report">Bad question?</button></div>`
        : `<div class="actions"><button class="link" data-cb="next">Skip</button><span class="hint">Keys 1–4 to answer</span>
             <button class="link right-end" data-cb="report">Bad question?</button></div>`;
      body = `
        <section class="quiz">
          <div class="q-meta">
            <button class="chip file" data-cb="open" title="Open in editor">${esc(q.file)}${q.line ? `:${q.line}` : ''}</button>
            <span class="muted">by ${esc(q.source)}</span>
          </div>
          <p class="prompt">${inlineCode(q.prompt)}</p>
          ${q.code ? `<pre class="code"><code>${esc(q.code)}</code></pre>` : ''}
          <div class="choices">${choices}</div>
          ${after}
        </section>`;
    } else {
      body = `
        <section class="card">
          <strong>No questions yet</strong>
          <p>When your agent edits files, Meanwhile writes a few questions about them, so you keep knowing your code as well as your agent does.</p>
          <button data-cb="generate" ${busy ? 'disabled' : ''}>Write questions for the current file</button>
        </section>`;
    }

    const t = v.today;
    const pct = t.answered ? ` · ${Math.round((100 * t.correct) / t.answered)}% right` : '';
    this.root.innerHTML = `${status}${body}
      <div class="footer"><span class="muted">${t.answered} answered today${pct} · ${v.queued} waiting</span>
        ${v.question ? `<button class="link" data-cb="generate" ${busy ? 'disabled' : ''}>Questions for current file</button>` : ''}</div>`;
  }

  /** Returns true if the click was handled. */
  handleClick(el: HTMLElement): boolean {
    const v = this.view;
    if (!v) return false;
    if (el.dataset.cbChoice !== undefined) {
      this.answer(Number(el.dataset.cbChoice));
      return true;
    }
    switch (el.dataset.cb) {
      case 'next':
        this.post({ type: 'codebaseNext' });
        return true;
      case 'generate':
        this.post({ type: 'codebaseGenerate' });
        return true;
      case 'report':
        if (v.question) this.post({ type: 'codebaseReport', id: v.question.id });
        return true;
      case 'open':
        if (v.question) this.post({ type: 'codebaseOpen', file: v.question.file, line: v.question.line });
        return true;
    }
    return false;
  }

  handleKey(e: KeyboardEvent): boolean {
    const v = this.view;
    if (!v?.question) return false;
    if (!v.result && /^[1-4]$/.test(e.key)) {
      this.answer(Number(e.key) - 1);
      return true;
    }
    if (v.result && (e.key === 'Enter' || e.key === 'n')) {
      this.post({ type: 'codebaseNext' });
      return true;
    }
    return false;
  }

  private answer(i: number): void {
    const v = this.view;
    if (!v?.question || v.result || i < 0 || i >= v.question.choices.length) return;
    this.post({ type: 'codebaseAnswer', id: v.question.id, choice: i });
  }
}
