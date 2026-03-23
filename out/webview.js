"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getWebviewHtml = getWebviewHtml;
function getWebviewHtml(sessionsJson, nonce) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<style nonce="${nonce}">
  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
    font-size: var(--vscode-font-size, 13px);
    color: var(--vscode-foreground);
    background: var(--vscode-sideBar-background);
    overflow-x: hidden;
  }

  /* ---- TOOLBAR ---- */
  .toolbar {
    position: sticky; top: 0; z-index: 10;
    display: flex; align-items: center; gap: 6px;
    padding: 8px 12px;
    background: var(--vscode-sideBar-background);
    border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(255,255,255,0.08));
  }
  .toolbar .search-wrap {
    flex: 1; position: relative;
  }
  .toolbar input {
    width: 100%; padding: 5px 8px 5px 28px;
    border: 1px solid var(--vscode-input-border, rgba(255,255,255,0.12));
    border-radius: 6px;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-size: 12px; outline: none;
    transition: border-color 0.15s;
  }
  .toolbar input:focus {
    border-color: var(--vscode-focusBorder);
  }
  .toolbar .search-icon {
    position: absolute; left: 8px; top: 50%; transform: translateY(-50%);
    opacity: 0.5; font-size: 13px; pointer-events: none;
  }
  .toolbar .btn {
    display: flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; border: none; border-radius: 6px;
    background: transparent; color: var(--vscode-foreground);
    cursor: pointer; font-size: 15px; opacity: 0.7;
    transition: all 0.15s;
  }
  .toolbar .btn:hover { opacity: 1; background: var(--vscode-toolbar-hoverBackground, rgba(255,255,255,0.1)); }
  .toolbar .btn.primary {
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
    opacity: 1;
  }
  .toolbar .btn.primary:hover { background: var(--vscode-button-hoverBackground); }

  /* ---- VIEW TOGGLE ---- */
  .view-toggle {
    display: flex; padding: 4px 12px; gap: 2px;
  }
  .view-toggle button {
    flex: 1; padding: 4px 0; border: none; border-radius: 4px;
    background: transparent; color: var(--vscode-foreground);
    font-size: 11px; cursor: pointer; opacity: 0.5;
    transition: all 0.15s;
  }
  .view-toggle button.active {
    background: var(--vscode-toolbar-hoverBackground, rgba(255,255,255,0.1));
    opacity: 1;
  }
  .view-toggle button:hover { opacity: 0.8; }

  /* ---- SESSION LIST ---- */
  .session-list {
    padding: 4px 8px 16px;
  }

  /* ---- PROJECT GROUP ---- */
  .project-group {
    margin-top: 8px;
  }
  .project-header {
    display: flex; align-items: center; gap: 6px;
    padding: 6px 8px; cursor: pointer; border-radius: 6px;
    font-size: 11px; font-weight: 600; text-transform: uppercase;
    letter-spacing: 0.5px; opacity: 0.6;
    transition: opacity 0.15s;
  }
  .project-header:hover { opacity: 1; }
  .project-header .chevron {
    font-size: 10px; transition: transform 0.2s;
  }
  .project-header.collapsed .chevron { transform: rotate(-90deg); }
  .project-group-sessions { overflow: hidden; }
  .project-group-sessions.hidden { display: none; }

  /* ---- SESSION CARD ---- */
  .session-card {
    position: relative;
    padding: 10px 12px;
    margin: 3px 0;
    border-radius: 8px;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all 0.15s ease;
    overflow: hidden;
  }
  .session-card:hover {
    background: var(--vscode-list-hoverBackground, rgba(255,255,255,0.04));
  }
  .session-card.selected {
    background: var(--vscode-list-activeSelectionBackground, rgba(255,255,255,0.08));
    border-color: var(--vscode-focusBorder, rgba(255,255,255,0.15));
  }
  .session-card.active {
    border-left: 3px solid #4ade80;
  }

  .card-top {
    display: flex; align-items: flex-start; gap: 8px;
  }
  .card-avatar {
    width: 32px; height: 32px; min-width: 32px; border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px;
    background: var(--vscode-badge-background, rgba(255,255,255,0.1));
  }
  .card-avatar.active-avatar {
    background: rgba(74, 222, 128, 0.15);
    position: relative;
  }
  .card-avatar.active-avatar::after {
    content: ''; position: absolute; bottom: -1px; right: -1px;
    width: 10px; height: 10px; border-radius: 50%;
    background: #4ade80;
    border: 2px solid var(--vscode-sideBar-background);
    animation: pulse 2s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(74, 222, 128, 0.4); }
    50% { box-shadow: 0 0 0 4px rgba(74, 222, 128, 0); }
  }

  .card-content { flex: 1; min-width: 0; }
  .card-title {
    font-size: 12.5px; font-weight: 500;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    line-height: 1.3;
  }
  .card-meta {
    display: flex; align-items: center; gap: 8px;
    margin-top: 3px; font-size: 11px; opacity: 0.55;
  }
  .card-meta span { white-space: nowrap; }
  .card-meta .dot { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: 0.5; }

  /* ---- CARD ACTIONS (show on hover) ---- */
  .card-actions {
    position: absolute; right: 8px; top: 8px;
    display: flex; gap: 2px;
    opacity: 0; transition: opacity 0.15s;
  }
  .session-card:hover .card-actions,
  .session-card.selected .card-actions { opacity: 1; }
  .card-actions button {
    width: 24px; height: 24px; border: none; border-radius: 5px;
    background: var(--vscode-toolbar-hoverBackground, rgba(255,255,255,0.12));
    color: var(--vscode-foreground);
    cursor: pointer; font-size: 12px;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.12s;
  }
  .card-actions button:hover {
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
  }
  .card-actions button.danger:hover {
    background: #e53e3e;
    color: #fff;
  }

  /* ---- PREVIEW PANEL ---- */
  .preview-panel {
    position: fixed; bottom: 0; left: 0; right: 0;
    max-height: 45%; overflow-y: auto;
    background: var(--vscode-editorWidget-background, var(--vscode-sideBar-background));
    border-top: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(255,255,255,0.1));
    padding: 12px;
    transform: translateY(100%);
    transition: transform 0.25s ease;
    z-index: 20;
  }
  .preview-panel.open { transform: translateY(0); }
  .preview-header {
    display: flex; align-items: center; justify-content: space-between;
    margin-bottom: 10px;
  }
  .preview-header h3 { font-size: 12px; font-weight: 600; opacity: 0.7; text-transform: uppercase; letter-spacing: 0.5px; }
  .preview-close {
    width: 22px; height: 22px; border: none; border-radius: 4px;
    background: transparent; color: var(--vscode-foreground);
    cursor: pointer; font-size: 14px; opacity: 0.5;
  }
  .preview-close:hover { opacity: 1; }

  .preview-messages { display: flex; flex-direction: column; gap: 6px; }
  .preview-msg {
    padding: 8px 10px; border-radius: 8px; font-size: 12px; line-height: 1.5;
  }
  .preview-msg.user {
    background: rgba(124, 172, 248, 0.08);
    border-left: 2px solid rgba(124, 172, 248, 0.4);
  }
  .preview-msg.assistant {
    background: rgba(111, 207, 151, 0.08);
    border-left: 2px solid rgba(111, 207, 151, 0.4);
  }
  .preview-msg .msg-role {
    font-size: 10px; font-weight: 600; text-transform: uppercase;
    letter-spacing: 0.5px; margin-bottom: 2px; opacity: 0.6;
  }
  .preview-msg.user .msg-role { color: #7cacf8; }
  .preview-msg.assistant .msg-role { color: #6fcf97; }

  .preview-info {
    display: flex; flex-wrap: wrap; gap: 12px;
    margin-bottom: 10px; padding: 8px 10px;
    background: rgba(255,255,255,0.03); border-radius: 6px;
    font-size: 11px;
  }
  .preview-info-item { display: flex; flex-direction: column; gap: 1px; }
  .preview-info-label { opacity: 0.4; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }

  /* ---- EMPTY STATE ---- */
  .empty-state {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 40px 20px; text-align: center; opacity: 0.5;
  }
  .empty-state .icon { font-size: 36px; margin-bottom: 12px; }
  .empty-state p { font-size: 12px; line-height: 1.6; }

  /* ---- STATS BAR ---- */
  .stats-bar {
    display: flex; gap: 12px; padding: 6px 14px;
    font-size: 11px; opacity: 0.45;
  }
</style>
</head>
<body>
<div class="toolbar">
  <div class="search-wrap">
    <span class="search-icon">&#128269;</span>
    <input type="text" id="search" placeholder="Search sessions..." autocomplete="off" spellcheck="false" />
  </div>
  <button class="btn" id="btn-group" title="Toggle group by project">&#128193;</button>
  <button class="btn" id="btn-refresh" title="Refresh">&#8635;</button>
  <button class="btn primary" id="btn-new" title="New session">&#43;</button>
</div>

<div class="stats-bar" id="stats-bar"></div>
<div class="session-list" id="session-list"></div>

<div class="preview-panel" id="preview-panel">
  <div class="preview-header">
    <h3>Conversation Preview</h3>
    <button class="preview-close" id="preview-close">&times;</button>
  </div>
  <div class="preview-info" id="preview-info"></div>
  <div class="preview-messages" id="preview-messages"></div>
</div>

<script nonce="${nonce}">
(function() {
  const vscode = acquireVsCodeApi();
  let sessions = ${sessionsJson};
  let selectedId = null;
  let groupByProject = false;
  let searchQuery = '';

  function esc(s) {
    if (!s) return '';
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function getFiltered() {
    if (!searchQuery) return sessions;
    const q = searchQuery.toLowerCase();
    return sessions.filter(function(s) {
      return (s.customName || '').toLowerCase().indexOf(q) >= 0 ||
        s.summary.toLowerCase().indexOf(q) >= 0 ||
        s.cwd.toLowerCase().indexOf(q) >= 0 ||
        s.project.toLowerCase().indexOf(q) >= 0 ||
        s.sessionId.toLowerCase().indexOf(q) >= 0;
    });
  }

  function render() {
    var list = document.getElementById('session-list');
    var stats = document.getElementById('stats-bar');
    var filtered = getFiltered();

    var activeCount = filtered.filter(function(s) { return s.isActive; }).length;
    stats.innerHTML = filtered.length + ' session' + (filtered.length !== 1 ? 's' : '')
      + (activeCount ? ' &middot; <span style="color:#4ade80">' + activeCount + ' active</span>' : '');

    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state">'
        + '<div class="icon">&#128172;</div>'
        + '<p>' + (searchQuery ? 'No sessions match your search.' : 'No sessions found.<br>Start a new session with the + button.') + '</p>'
        + '</div>';
      return;
    }

    if (groupByProject) {
      var groups = {};
      filtered.forEach(function(s) {
        var key = s.project || 'unknown';
        if (!groups[key]) groups[key] = [];
        groups[key].push(s);
      });

      var html = '';
      Object.keys(groups).forEach(function(proj) {
        var items = groups[proj];
        html += '<div class="project-group">'
          + '<div class="project-header" data-action="toggle-group">'
          + '<span class="chevron">&#9660;</span>'
          + '<span>' + esc(proj) + '</span>'
          + '<span style="opacity:0.4;margin-left:auto">' + items.length + '</span>'
          + '</div>'
          + '<div class="project-group-sessions">';
        items.forEach(function(s) { html += renderCard(s); });
        html += '</div></div>';
      });
      list.innerHTML = html;
    } else {
      list.innerHTML = filtered.map(renderCard).join('');
    }
  }

  function renderCard(s) {
    var isSelected = s.sessionId === selectedId;
    var cls = 'session-card';
    if (isSelected) cls += ' selected';
    if (s.isActive) cls += ' active';
    var name = esc(s.customName || s.summary);

    return '<div class="' + cls + '" data-id="' + esc(s.sessionId) + '">'
      + '<div class="card-actions">'
      +   '<button data-action="resume" data-id="' + esc(s.sessionId) + '" title="Resume in terminal">&#9654;</button>'
      +   '<button data-action="rename" data-id="' + esc(s.sessionId) + '" title="Rename">&#9998;</button>'
      +   '<button data-action="delete" data-id="' + esc(s.sessionId) + '" title="Delete" class="danger">&#128465;</button>'
      + '</div>'
      + '<div class="card-top">'
      +   '<div class="card-avatar' + (s.isActive ? ' active-avatar' : '') + '">&#9672;</div>'
      +   '<div class="card-content">'
      +     '<div class="card-title">' + name + '</div>'
      +     '<div class="card-meta">'
      +       '<span>' + esc(s.timeAgo) + '</span>'
      +       '<span class="dot"></span>'
      +       '<span>' + s.messageCount + ' msgs</span>'
      +       '<span class="dot"></span>'
      +       '<span>' + esc(s.duration) + '</span>'
      +     '</div>'
      +   '</div>'
      + '</div>'
    + '</div>';
  }

  function showPreview(id) {
    var s = sessions.find(function(s) { return s.sessionId === id; });
    if (!s) return;

    var panel = document.getElementById('preview-panel');
    var info = document.getElementById('preview-info');
    var msgs = document.getElementById('preview-messages');

    info.innerHTML =
      '<div class="preview-info-item"><span class="preview-info-label">Project</span><span>' + esc(s.project) + '</span></div>'
      + '<div class="preview-info-item"><span class="preview-info-label">Directory</span><span>' + esc(s.cwd) + '</span></div>'
      + '<div class="preview-info-item"><span class="preview-info-label">Messages</span><span>' + s.messageCount + '</span></div>'
      + '<div class="preview-info-item"><span class="preview-info-label">Duration</span><span>' + esc(s.duration) + '</span></div>';

    if (s.conversationPreview && s.conversationPreview.length) {
      msgs.innerHTML = s.conversationPreview.map(function(m) {
        var cls = m.role === 'You' ? 'user' : 'assistant';
        return '<div class="preview-msg ' + cls + '">'
          + '<div class="msg-role">' + m.role + '</div>'
          + '<div>' + esc(m.text) + '</div>'
          + '</div>';
      }).join('');
    } else {
      msgs.innerHTML = '<div style="opacity:0.4;font-size:12px;padding:8px">No preview available</div>';
    }

    panel.classList.add('open');
  }

  // Event delegation - handle all clicks from one listener
  document.addEventListener('click', function(e) {
    var target = e.target;

    // Action buttons
    var actionBtn = target.closest('[data-action]');
    if (actionBtn) {
      var action = actionBtn.getAttribute('data-action');
      var id = actionBtn.getAttribute('data-id');

      if (action === 'resume') {
        e.stopPropagation();
        vscode.postMessage({ type: 'resume', sessionId: id });
        return;
      }
      if (action === 'rename') {
        e.stopPropagation();
        var s = sessions.find(function(s) { return s.sessionId === id; });
        vscode.postMessage({ type: 'rename', sessionId: id, currentName: (s && s.customName) || (s && s.summary) || '' });
        return;
      }
      if (action === 'delete') {
        e.stopPropagation();
        vscode.postMessage({ type: 'delete', sessionId: id });
        return;
      }
      if (action === 'toggle-group') {
        actionBtn.classList.toggle('collapsed');
        var next = actionBtn.nextElementSibling;
        if (next) next.classList.toggle('hidden');
        return;
      }
    }

    // Session card click = select + preview
    var card = target.closest('.session-card');
    if (card) {
      var cardId = card.getAttribute('data-id');
      selectedId = cardId;
      render();
      showPreview(cardId);
      return;
    }
  });

  document.getElementById('search').addEventListener('input', function(e) {
    searchQuery = e.target.value;
    render();
  });

  document.getElementById('btn-group').addEventListener('click', function() {
    groupByProject = !groupByProject;
    render();
  });

  document.getElementById('btn-refresh').addEventListener('click', function() {
    vscode.postMessage({ type: 'refresh' });
  });

  document.getElementById('btn-new').addEventListener('click', function() {
    vscode.postMessage({ type: 'newSession' });
  });

  document.getElementById('preview-close').addEventListener('click', function() {
    document.getElementById('preview-panel').classList.remove('open');
    selectedId = null;
    render();
  });

  window.addEventListener('message', function(event) {
    var msg = event.data;
    if (msg.type === 'updateSessions') {
      sessions = msg.sessions;
      render();
    }
  });

  render();
})();
</script>
</body>
</html>`;
}
//# sourceMappingURL=webview.js.map