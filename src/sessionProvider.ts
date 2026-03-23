import * as fs from 'fs';
import * as path from 'path';

interface SessionMeta {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: number;
}

export interface SessionData {
  sessionId: string;
  cwd: string;
  project: string;
  startedAt: number;
  summary: string;
  pid: number;
  messageCount: number;
  lastActivityAt: number;
  customName?: string;
  jsonlPath?: string;
  conversationPreview: { role: string; text: string }[];
  isActive: boolean;
  duration: string;
  timeAgo: string;
}

export class SessionStore {
  private _customNames: Map<string, string> = new Map();
  private _activePids: Set<number> = new Set();

  constructor() {
    this.loadCustomNames();
  }

  loadAll(): SessionData[] {
    this.detectActiveSessions();
    const items: SessionData[] = [];
    const homedir = process.env.HOME || process.env.USERPROFILE || '';
    const claudeDir = path.join(homedir, '.claude');
    const knownIds = new Set<string>();

    const sessionsDir = path.join(claudeDir, 'sessions');
    if (fs.existsSync(sessionsDir)) {
      for (const file of fs.readdirSync(sessionsDir)) {
        if (!file.endsWith('.json')) continue;
        try {
          const content = fs.readFileSync(path.join(sessionsDir, file), 'utf-8');
          const meta: SessionMeta = JSON.parse(content);
          if (meta.sessionId && !knownIds.has(meta.sessionId)) {
            items.push(this.buildSessionData(claudeDir, meta));
            knownIds.add(meta.sessionId);
          }
        } catch { /* skip */ }
      }
    }

    const projectsDir = path.join(claudeDir, 'projects');
    if (fs.existsSync(projectsDir)) {
      for (const projectDir of fs.readdirSync(projectsDir)) {
        const fullProjectDir = path.join(projectsDir, projectDir);
        try { if (!fs.statSync(fullProjectDir).isDirectory()) continue; } catch { continue; }

        for (const file of fs.readdirSync(fullProjectDir)) {
          if (!file.endsWith('.jsonl')) continue;
          const sessionId = file.replace('.jsonl', '');
          if (knownIds.has(sessionId)) continue;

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
          } catch { /* skip */ }
        }
      }
    }

    items.sort((a, b) => b.startedAt - a.startedAt);
    return items;
  }

  private buildSessionData(claudeDir: string, meta: SessionMeta): SessionData {
    const projectKey = (meta.cwd || '').replace(/\//g, '-').replace(/^-/, '');
    const jsonlPath = path.join(claudeDir, 'projects', projectKey, `${meta.sessionId}.jsonl`);
    let parsed = { firstMessage: '', messageCount: 0, preview: [] as { role: string; text: string }[] };
    let lastActivityAt = meta.startedAt;

    if (fs.existsSync(jsonlPath)) {
      parsed = this.parseJsonl(jsonlPath);
      try { lastActivityAt = fs.statSync(jsonlPath).mtimeMs; } catch { /* */ }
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

  private parseJsonl(jsonlPath: string): { firstMessage: string; messageCount: number; preview: { role: string; text: string }[] } {
    let firstMessage = '';
    let messageCount = 0;
    const preview: { role: string; text: string }[] = [];

    try {
      const content = fs.readFileSync(jsonlPath, 'utf-8');
      for (const line of content.split('\n')) {
        if (!line.trim()) continue;
        try {
          const entry = JSON.parse(line);
          if (entry.type === 'user' || entry.type === 'assistant') {
            messageCount++;
            const text = this.extractText(entry);
            if (!text) continue;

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
        } catch { /* skip */ }
      }
    } catch { /* can't read */ }

    if (!firstMessage) firstMessage = path.basename(jsonlPath, '.jsonl').slice(0, 8);
    return { firstMessage, messageCount, preview };
  }

  private extractText(entry: any): string {
    const content = entry.message?.content;
    if (!content) return '';
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(' ');
    }
    return '';
  }

  // --- Custom names ---
  setCustomName(sessionId: string, name: string): void {
    this._customNames.set(sessionId, name);
    this.saveCustomNames();
  }

  private get namesFilePath(): string {
    const homedir = process.env.HOME || process.env.USERPROFILE || '';
    return path.join(homedir, '.claude', 'session-names.json');
  }

  private loadCustomNames(): void {
    try {
      if (fs.existsSync(this.namesFilePath)) {
        this._customNames = new Map(Object.entries(JSON.parse(fs.readFileSync(this.namesFilePath, 'utf-8'))));
      }
    } catch { /* */ }
  }

  private saveCustomNames(): void {
    try {
      fs.writeFileSync(this.namesFilePath, JSON.stringify(Object.fromEntries(this._customNames), null, 2));
    } catch { /* */ }
  }

  // --- Delete ---
  deleteSession(sessionId: string): boolean {
    const homedir = process.env.HOME || process.env.USERPROFILE || '';
    const claudeDir = path.join(homedir, '.claude');
    let deleted = false;

    const sessionsDir = path.join(claudeDir, 'sessions');
    if (fs.existsSync(sessionsDir)) {
      for (const file of fs.readdirSync(sessionsDir)) {
        if (!file.endsWith('.json')) continue;
        try {
          const content = JSON.parse(fs.readFileSync(path.join(sessionsDir, file), 'utf-8'));
          if (content.sessionId === sessionId) { fs.unlinkSync(path.join(sessionsDir, file)); deleted = true; }
        } catch { /* */ }
      }
    }

    const projectsDir = path.join(claudeDir, 'projects');
    if (fs.existsSync(projectsDir)) {
      for (const projectDir of fs.readdirSync(projectsDir)) {
        const jsonlPath = path.join(projectsDir, projectDir, `${sessionId}.jsonl`);
        if (fs.existsSync(jsonlPath)) { fs.unlinkSync(jsonlPath); deleted = true; }
        const companionDir = path.join(projectsDir, projectDir, sessionId);
        if (fs.existsSync(companionDir)) { fs.rmSync(companionDir, { recursive: true, force: true }); }
      }
    }

    this._customNames.delete(sessionId);
    this.saveCustomNames();
    return deleted;
  }

  // --- Active detection ---
  private detectActiveSessions(): void {
    this._activePids.clear();
    try {
      const { execSync } = require('child_process');
      const output = execSync('pgrep -f "claude" 2>/dev/null || true', { encoding: 'utf-8' });
      for (const line of output.split('\n')) {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid)) this._activePids.add(pid);
      }
    } catch { /* */ }
  }

  // --- Formatting ---
  private formatTimeAgo(ts: number): string {
    if (!ts) return '';
    const diffMs = Date.now() - ts;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(ts).toLocaleDateString();
  }

  private formatDuration(ms: number): string {
    if (ms <= 0) return '—';
    const secs = Math.floor(ms / 1000);
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const remainMins = mins % 60;
    if (hours < 24) return `${hours}h ${remainMins}m`;
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
}
