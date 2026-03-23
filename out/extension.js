"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const crypto = __importStar(require("crypto"));
const sessionProvider_1 = require("./sessionProvider");
const webview_1 = require("./webview");
const activeTerminals = new Map();
function activate(context) {
    const store = new sessionProvider_1.SessionStore();
    const provider = new ClaudeSessionsViewProvider(store);
    context.subscriptions.push(vscode.window.registerWebviewViewProvider('claudeSessionsView', provider));
    // Clean up terminal map
    context.subscriptions.push(vscode.window.onDidCloseTerminal((terminal) => {
        for (const [id, t] of activeTerminals) {
            if (t === terminal) {
                activeTerminals.delete(id);
                break;
            }
        }
    }));
    // Auto-refresh every 30 seconds
    const interval = setInterval(() => provider.refreshSessions(), 30000);
    context.subscriptions.push({ dispose: () => clearInterval(interval) });
}
class ClaudeSessionsViewProvider {
    constructor(store) {
        this.store = store;
    }
    resolveWebviewView(view) {
        this._view = view;
        view.webview.options = { enableScripts: true };
        const sessions = this.store.loadAll();
        const nonce = crypto.randomBytes(16).toString('hex');
        view.webview.html = (0, webview_1.getWebviewHtml)(JSON.stringify(sessions), nonce);
        view.webview.onDidReceiveMessage((msg) => {
            switch (msg.type) {
                case 'resume':
                    this.resumeSession(msg.sessionId);
                    break;
                case 'rename':
                    this.renameSession(msg.sessionId, msg.currentName);
                    break;
                case 'delete':
                    this.deleteSession(msg.sessionId);
                    break;
                case 'refresh':
                    this.refreshSessions();
                    break;
                case 'newSession':
                    this.newSession();
                    break;
            }
        });
    }
    refreshSessions() {
        if (!this._view)
            return;
        const sessions = this.store.loadAll();
        this._view.webview.postMessage({ type: 'updateSessions', sessions });
    }
    resumeSession(sessionId) {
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
    async renameSession(sessionId, currentName) {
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
    async deleteSession(sessionId) {
        const confirm = await vscode.window.showWarningMessage('Delete this session? This cannot be undone.', { modal: true }, 'Delete');
        if (confirm === 'Delete') {
            this.store.deleteSession(sessionId);
            this.refreshSessions();
        }
    }
    newSession() {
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
function deactivate() { }
//# sourceMappingURL=extension.js.map