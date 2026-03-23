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
exports.SessionStore = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class SessionStore {
    constructor() {
        this._customNames = new Map();
        this._activePids = new Set();
        this.loadCustomNames();
    }
    loadAll() {
        this.detectActiveSessions();
        const items = [];
        const homedir = process.env.HOME || process.env.USERPROFILE || '';
        const claudeDir = path.join(homedir, '.claude');
        const knownIds = new Set();
        const sessionsDir = path.join(claudeDir, 'sessions');
        if (fs.existsSync(sessionsDir)) {
            for (const file of fs.readdirSync(sessionsDir)) {
                if (!file.endsWith('.json'))
                    continue;
                try {
                    const content = fs.readFileSync(path.join(sessionsDir, file), 'utf-8');
                    const meta = JSON.parse(content);
                    if (meta.sessionId && !knownIds.has(meta.sessionId)) {
                        items.push(this.buildSessionData(claudeDir, meta));
                        knownIds.add(meta.sessionId);
                    }
                }
                catch { /* skip */ }
            }
        }
        const projectsDir = path.join(claudeDir, 'projects');
        if (fs.existsSync(projectsDir)) {
            for (const projectDir of fs.readdirSync(projectsDir)) {
                const fullProjectDir = path.join(projectsDir, projectDir);
                try {
                    if (!fs.statSync(fullProjectDir).isDirectory())
                        continue;
                }
                catch {
                    continue;
                }
                for (const file of fs.readdirSync(fullProjectDir)) {
                    if (!file.endsWith('.jsonl'))
                        continue;
                    const sessionId = file.replace('.jsonl', '');
                    if (knownIds.has(sessionId))
                        continue;
                    try {
                        const jsonlPath = path.join(fullProjectDir, file);
                        const stat = fs.statSync(jsonlPath);
                        const cwd = '/' + projectDir.replace(/-/g, '/').replace(/^\//, '');
                        const parsed = this.parseJsonl(jsonlPath);
                        const startedAt = stat.birthtimeMs || stat.ctimeMs;
                        const lastActivityAt = stat.mtimeMs;
                        const isActive = (Date.now() - lastActivityAt) < 120000;
                        items.push({
                            sessionId, cwd,
                            project: path.basename(cwd),
                            startedAt, summary: parsed.firstMessage,
                            pid: 0, messageCount: parsed.messageCount,
                            lastActivityAt,
                            customName: this._customNames.get(sessionId),
                            jsonlPath,
                            conversationPreview: parsed.preview,
                            isActive,
                            duration: this.formatDuration(lastActivityAt - startedAt),
                            timeAgo: this.formatTimeAgo(startedAt),
                        });
                        knownIds.add(sessionId);
                    }
                    catch { /* skip */ }
                }
            }
        }
        items.sort((a, b) => b.startedAt - a.startedAt);
        return items;
    }
    buildSessionData(claudeDir, meta) {
        const projectKey = (meta.cwd || '').replace(/\//g, '-').replace(/^-/, '');
        const jsonlPath = path.join(claudeDir, 'projects', projectKey, `${meta.sessionId}.jsonl`);
        let parsed = { firstMessage: '', messageCount: 0, preview: [] };
        let lastActivityAt = meta.startedAt;
        if (fs.existsSync(jsonlPath)) {
            parsed = this.parseJsonl(jsonlPath);
            try {
                lastActivityAt = fs.statSync(jsonlPath).mtimeMs;
            }
            catch { /* */ }
        }
        const isActive = (meta.pid && this._activePids.has(meta.pid)) || (Date.now() - lastActivityAt) < 120000;
        return {
            sessionId: meta.sessionId,
            cwd: meta.cwd || '',
            project: path.basename(meta.cwd || '') || 'unknown',
            startedAt: meta.startedAt,
            summary: parsed.firstMessage || path.basename(meta.cwd || '') || meta.sessionId.slice(0, 8),
            pid: meta.pid,
            messageCount: parsed.messageCount,
            lastActivityAt,
            customName: this._customNames.get(meta.sessionId),
            jsonlPath: fs.existsSync(jsonlPath) ? jsonlPath : undefined,
            conversationPreview: parsed.preview,
            isActive,
            duration: this.formatDuration(lastActivityAt - meta.startedAt),
            timeAgo: this.formatTimeAgo(meta.startedAt),
        };
    }
    parseJsonl(jsonlPath) {
        let firstMessage = '';
        let messageCount = 0;
        const preview = [];
        try {
            const content = fs.readFileSync(jsonlPath, 'utf-8');
            for (const line of content.split('\n')) {
                if (!line.trim())
                    continue;
                try {
                    const entry = JSON.parse(line);
                    if (entry.type === 'user' || entry.type === 'assistant') {
                        messageCount++;
                        const text = this.extractText(entry);
                        if (!text)
                            continue;
                        if (!firstMessage && entry.type === 'user') {
                            const clean = text.replace(/\s+/g, ' ').trim();
                            firstMessage = clean.length > 80 ? clean.slice(0, 77) + '...' : clean;
                        }
                        if (preview.length < 8) {
                            const short = text.replace(/\s+/g, ' ').trim();
                            preview.push({
                                role: entry.type === 'user' ? 'You' : 'Claude',
                                text: short.length > 120 ? short.slice(0, 117) + '...' : short,
                            });
                        }
                    }
                }
                catch { /* skip */ }
            }
        }
        catch { /* can't read */ }
        if (!firstMessage)
            firstMessage = path.basename(jsonlPath, '.jsonl').slice(0, 8);
        return { firstMessage, messageCount, preview };
    }
    extractText(entry) {
        const content = entry.message?.content;
        if (!content)
            return '';
        if (typeof content === 'string')
            return content;
        if (Array.isArray(content)) {
            return content.filter((b) => b.type === 'text').map((b) => b.text).join(' ');
        }
        return '';
    }
    // --- Custom names ---
    setCustomName(sessionId, name) {
        this._customNames.set(sessionId, name);
        this.saveCustomNames();
    }
    get namesFilePath() {
        const homedir = process.env.HOME || process.env.USERPROFILE || '';
        return path.join(homedir, '.claude', 'session-names.json');
    }
    loadCustomNames() {
        try {
            if (fs.existsSync(this.namesFilePath)) {
                this._customNames = new Map(Object.entries(JSON.parse(fs.readFileSync(this.namesFilePath, 'utf-8'))));
            }
        }
        catch { /* */ }
    }
    saveCustomNames() {
        try {
            fs.writeFileSync(this.namesFilePath, JSON.stringify(Object.fromEntries(this._customNames), null, 2));
        }
        catch { /* */ }
    }
    // --- Delete ---
    deleteSession(sessionId) {
        const homedir = process.env.HOME || process.env.USERPROFILE || '';
        const claudeDir = path.join(homedir, '.claude');
        let deleted = false;
        const sessionsDir = path.join(claudeDir, 'sessions');
        if (fs.existsSync(sessionsDir)) {
            for (const file of fs.readdirSync(sessionsDir)) {
                if (!file.endsWith('.json'))
                    continue;
                try {
                    const content = JSON.parse(fs.readFileSync(path.join(sessionsDir, file), 'utf-8'));
                    if (content.sessionId === sessionId) {
                        fs.unlinkSync(path.join(sessionsDir, file));
                        deleted = true;
                    }
                }
                catch { /* */ }
            }
        }
        const projectsDir = path.join(claudeDir, 'projects');
        if (fs.existsSync(projectsDir)) {
            for (const projectDir of fs.readdirSync(projectsDir)) {
                const jsonlPath = path.join(projectsDir, projectDir, `${sessionId}.jsonl`);
                if (fs.existsSync(jsonlPath)) {
                    fs.unlinkSync(jsonlPath);
                    deleted = true;
                }
                const companionDir = path.join(projectsDir, projectDir, sessionId);
                if (fs.existsSync(companionDir)) {
                    fs.rmSync(companionDir, { recursive: true, force: true });
                }
            }
        }
        this._customNames.delete(sessionId);
        this.saveCustomNames();
        return deleted;
    }
    // --- Active detection ---
    detectActiveSessions() {
        this._activePids.clear();
        try {
            const { execSync } = require('child_process');
            const output = execSync('pgrep -f "claude" 2>/dev/null || true', { encoding: 'utf-8' });
            for (const line of output.split('\n')) {
                const pid = parseInt(line.trim(), 10);
                if (!isNaN(pid))
                    this._activePids.add(pid);
            }
        }
        catch { /* */ }
    }
    // --- Formatting ---
    formatTimeAgo(ts) {
        if (!ts)
            return '';
        const diffMs = Date.now() - ts;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        if (diffMins < 1)
            return 'just now';
        if (diffMins < 60)
            return `${diffMins}m ago`;
        if (diffHours < 24)
            return `${diffHours}h ago`;
        if (diffDays < 7)
            return `${diffDays}d ago`;
        return new Date(ts).toLocaleDateString();
    }
    formatDuration(ms) {
        if (ms <= 0)
            return '—';
        const secs = Math.floor(ms / 1000);
        if (secs < 60)
            return `${secs}s`;
        const mins = Math.floor(secs / 60);
        if (mins < 60)
            return `${mins}m`;
        const hours = Math.floor(mins / 60);
        const remainMins = mins % 60;
        if (hours < 24)
            return `${hours}h ${remainMins}m`;
        const days = Math.floor(hours / 24);
        return `${days}d ${hours % 24}h`;
    }
}
exports.SessionStore = SessionStore;
//# sourceMappingURL=sessionProvider.js.map