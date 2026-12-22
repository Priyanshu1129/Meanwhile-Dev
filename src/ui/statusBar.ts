import * as vscode from 'vscode';
import { PanelState } from './protocol';

/** Small status bar entry: always tells you whether your agent is working, done or waiting on you. */
export class AgentStatusBar implements vscode.Disposable {
  private readonly item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);

  constructor() {
    this.item.command = 'meanwhile.showPanel';
    this.item.show();
  }

  update(s: PanelState): void {
    const name = s.agentName ?? 'Agent';
    this.item.backgroundColor = undefined;
    if (s.agentState === 'working') {
      this.item.text = `$(sync~spin) ${name} working`;
      this.item.tooltip = `${name} is working. Click for something to do meanwhile.`;
    } else if (s.agentState === 'needsInput') {
      this.item.text = `$(bell) ${name} needs you`;
      this.item.tooltip = `${name} is waiting for your approval or answer.`;
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    } else if (s.justFinished) {
      this.item.text = `$(check) ${s.justFinished} done`;
      this.item.tooltip = `${s.justFinished} finished. Review when ready.`;
    } else {
      this.item.text = '$(watch) Meanwhile';
      this.item.tooltip = 'Meanwhile: no agent working right now.';
    }
  }

  dispose(): void {
    this.item.dispose();
  }
}
