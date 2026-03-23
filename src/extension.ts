import * as vscode from 'vscode';
import * as crypto from 'crypto';
import { SessionStore } from './sessionProvider';
import { getWebviewHtml } from './webview';

const activeTerminals = new Map<string, vscode.Terminal>();

export function activate(context: vscode.ExtensionContext) {
  const store = new SessionStore();

  const provider = new ClaudeSessionsViewProvider(store);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('claudeSessionsView', provider)
  );

  // Clean up terminal map
  context.subscriptions.push(
    vscode.window.onDidCloseTerminal((terminal) => {
      for (const [id, t] of activeTerminals) {
        if (t === terminal) { activeTerminals.delete(id); break; }
      }
    })
  );

  // Auto-refresh every 30 seconds
  const interval = setInterval(() => provider.refreshSessions(), 30000);
  context.subscriptions.push({ dispose: () => clearInterval(interval) });
}

class ClaudeSessionsViewProvider implements vscode.WebviewViewProvider {
  private _view?: vscode.WebviewView;

  constructor(private store: SessionStore) {}

  resolveWebviewView(view: vscode.WebviewView) {
    this._view = view;

    view.webview.options = { enableScripts: true };

    const sessions = this.store.loadAll();
    const nonce = crypto.randomBytes(16).toString('hex');
    view.webview.html = getWebviewHtml(JSON.stringify(sessions), nonce);

    view.webview.onDidReceiveMessage((msg) => {
      switch (msg.type) {
        case 'resume': this.resumeSession(msg.sessionId); break;
        case 'rename': this.renameSession(msg.sessionId, msg.currentName); break;
        case 'delete': this.deleteSession(msg.sessionId); break;
        case 'refresh': this.refreshSessions(); break;
        case 'newSession': this.newSession(); break;
      }
    });
  }

  refreshSessions() {
    if (!this._view) return;
    const sessions = this.store.loadAll();
    this._view.webview.postMessage({ type: 'updateSessions', sessions });
  }

  private resumeSession(sessionId: string) {
    const existing = activeTerminals.get(sessionId);
    if (existing && !existing.exitStatus) {
      existing.show();
      return;
    }

    const sessions = this.store.loadAll();
    const session = sessions.find(s => s.sessionId === sessionId);

    const terminal = vscode.window.createTerminal({
      name: `Claude: ${session?.customName || session?.project || sessionId.slice(0, 8)}`,
      iconPath: new vscode.ThemeIcon('comment-discussion'),
      cwd: session?.cwd || undefined,
    });

    activeTerminals.set(sessionId, terminal);
    terminal.show();
    terminal.sendText(`claude -r ${sessionId}`);
  }

  private async renameSession(sessionId: string, currentName: string) {
    const newName = await vscode.window.showInputBox({
      prompt: 'Enter a name for this session',
      value: currentName,
      placeHolder: 'e.g. "Auth refactor" or "Bug #123 fix"',
    });
    if (newName !== undefined) {
      this.store.setCustomName(sessionId, newName);
      this.refreshSessions();
    }
  }

  private async deleteSession(sessionId: string) {
    const confirm = await vscode.window.showWarningMessage(
      'Delete this session? This cannot be undone.',
      { modal: true },
      'Delete'
    );
    if (confirm === 'Delete') {
      this.store.deleteSession(sessionId);
      this.refreshSessions();
    }
  }

  private newSession() {
    const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const terminal = vscode.window.createTerminal({
      name: 'Claude: New Session',
      iconPath: new vscode.ThemeIcon('comment-discussion'),
      cwd: cwd || undefined,
    });
    terminal.show();
    terminal.sendText('claude');
  }
}

export function deactivate() {}
