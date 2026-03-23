# Claude Dock

**Visual Session Manager for Claude Code**

Browse, search, and resume your Claude Code conversations from a sleek sidebar. Click to preview session history, hit play to jump back in. Group by project, rename sessions for easy recall, and spot active conversations at a glance — all without leaving VS Code.

## Features

### Session Browser
A beautiful card-based sidebar that lists all your Claude Code sessions. Each card shows the first message, time ago, message count, and session duration at a glance.

### Click to Preview
Click any session to see a conversation preview slide up from the bottom — session metadata, directory, duration, and the first few message exchanges. No terminal needed just to remember what a session was about.

### Play to Resume
Hit the play button on any session to open it in an embedded VS Code terminal. The terminal opens in the correct working directory and runs `claude -r <session_id>` automatically.

### Active Session Indicator
Running sessions get a green left border and a pulsing green dot so you always know what's live.

### Search & Filter
Type in the search bar to instantly filter sessions by name, project, directory, or content. No more scrolling through dozens of old sessions.

### Group by Project
Toggle the folder icon to organize sessions by project directory. Collapse groups you don't need.

### Rename Sessions
Give sessions meaningful names like "Auth refactor" or "Bug #123 fix" so you can find them later. Names persist across VS Code restarts.

### Delete Sessions
Right-click the trash icon to permanently remove old sessions you no longer need. Confirmation dialog included.

### New Session
Hit the + button to launch a fresh Claude Code session in a new terminal, right from the sidebar.

## Installation

```bash
# From the extension directory
npm install
npm run compile
vsce package --allow-missing-repository
code --install-extension claude-dock-0.4.0.vsix
```

Then reload VS Code (`Ctrl+Shift+P` → "Developer: Reload Window").

## Requirements

- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) installed and available in your PATH
- VS Code 1.85.0 or later

## How It Works

Claude Dock reads session data directly from `~/.claude/sessions/` and `~/.claude/projects/`. It parses the JSONL conversation files to extract message previews, counts, and timestamps. No API calls, no network requests — everything runs locally.

## License

MIT
