import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { FromWebview, PanelState, ToWebview } from './protocol';

/** The Meanwhile sidebar. Renders dist/webview.js and relays messages. */
export class PanelProvider implements vscode.WebviewViewProvider {
  static readonly viewId = 'meanwhile.panel';
  private view?: vscode.WebviewView;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private state: PanelState,
    private readonly onMessage: (m: FromWebview) => void,
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.extensionUri, 'dist'),
        vscode.Uri.joinPath(this.extensionUri, 'media'),
      ],
    };
    view.webview.html = this.html(view.webview);
    view.webview.onDidReceiveMessage((m: FromWebview) => {
      if (m?.type === 'ready') this.post();
      this.onMessage(m);
    });
    view.onDidDispose(() => {
      this.view = undefined;
    });
  }

  update(state: PanelState): void {
    this.state = state;
    this.post();
  }

  /** Shows the panel if it has been opened before, without taking keyboard focus. */
  revealWithoutFocus(): void {
    if (this.view && !this.view.visible) this.view.show(true);
  }

  /** Sends a message to the webview if it is open; dropped otherwise (the webview asks again on "ready"). */
  send(msg: ToWebview): void {
    void this.view?.webview.postMessage(msg);
  }

  private post(): void {
    this.send({ type: 'state', state: this.state });
  }

  private html(webview: vscode.Webview): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const script = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview.js'));
    const style = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'panel.css'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; img-src ${webview.cspSource} data:; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
<title>Meanwhile</title>
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
  }
}
