# Chat Filter - Chrome Extension

**GitHub:** https://github.com/lirazgershon148/chat-filter

## What This Project Does

Chat Filter is a Chrome extension (Manifest V3) that adds filtering and message management to AI chat interfaces. Currently it works on ChatGPT (`chatgpt.com` / `chat.openai.com`). It injects a floating filter button into the page that lets users:

- **Filter messages by role** — show all messages, only user messages, or only AI responses
- **Selectively hide messages** — enter selection mode, checkbox individual messages, and hide them
- **Restore hidden messages** — bulk restore all previously hidden messages
- **Persist hidden state** — hidden message IDs are saved to `localStorage` and survive page reloads

The UI is in Hebrew (RTL layout).

## Long-Term Vision

The project is called "Chat Filter" (not "ChatGPT Filter") because the goal is to support **multiple AI chat platforms** — ChatGPT, Claude, and others. The current implementation targets ChatGPT only, but the architecture should evolve to be platform-agnostic.

## File Structure

```
chatgpt-filter-v5.2-secure/
├── manifest.json   — Extension manifest (MV3). Declares content scripts, matched URLs,
│                     icons, and CSP. No special permissions requested.
├── content.js      — All extension logic. Runs as a content script at document_end.
│                     Wrapped in an IIFE with 'use strict'. Handles:
│                       • UI injection (filter button, dropdown menu, side panel)
│                       • Filter modes (all / user / ai)
│                       • Selection mode with per-message checkboxes
│                       • Hide/restore logic
│                       • localStorage persistence with validation
│                       • MutationObserver to react to ChatGPT DOM changes
├── styles.css      — All styling for injected UI elements: filter button, dropdown,
│                     side panel, checkboxes, selection highlights, filtered-message
│                     separators, dark mode support via prefers-color-scheme.
├── icon16.png      — Extension icon (16x16)
├── icon48.png      — Extension icon (48x48)
└── icon128.png     — Extension icon (128x128)
```

## Rules and Conventions

### Code Style
- All JS is wrapped in a single IIFE — no globals leak
- `'use strict'` is enforced
- DOM is built programmatically with `document.createElement` / `createElementNS` — no `innerHTML`, no template literals injected as HTML
- IDs that come from data or storage are sanitized via `sanitizeId()` (alphanumeric, underscore, hyphen only)
- Secure random IDs are generated with `crypto.randomUUID()` / `crypto.getRandomValues()` — never `Math.random()`

### Security
- Content Security Policy is set in `manifest.json`: `script-src 'self'; object-src 'none'`
- No permissions are requested beyond content script injection
- `localStorage` data is validated on load: must be an array of strings, capped at 10,000 entries
- All user-facing DOM construction uses safe DOM APIs — no string-based HTML injection

### State Management
- All runtime state lives in a single `state` object with four fields: `filterMode`, `selectionMode`, `hiddenMessageIds`, `selectedMessages`
- Storage key: `filter-v5-hidden` in `localStorage`

### DOM Interaction
- Messages are discovered via `[data-testid^="conversation-turn"]` selectors
- User messages are identified by `data-testid` containing "user" or by `[data-message-author-role="user"]`
- Each message element gets a `data-msg-id` attribute assigned on first discovery
- A `MutationObserver` on `document.body` watches for DOM changes and re-applies filters (debounced at 150ms)

### UI / Styling
- The UI is RTL (Hebrew) — `direction: rtl` on the container
- The primary accent color is `#10a37f` (ChatGPT green)
- Dark mode is handled via `@media (prefers-color-scheme: dark)`
- CSS class names are short and unnamespaced (e.g., `.filter-btn`, `.dropdown`, `.item`) — scoped by the `#filter-v5` container in practice
- Animations use CSS transitions and a `slideIn` keyframe

### Naming
- CSS classes: kebab-case (e.g., `filter-btn`, `side-panel`, `panel-count`)
- JS functions: camelCase (e.g., `applyFilter`, `enterSelection`, `buildDropdownContent`)
- Constants: UPPER_SNAKE_CASE (e.g., `DEBOUNCE_DELAY`, `STORAGE_KEY`)

## Development Workflow

- **Use branches** for new features and fixes — don't commit directly to `main`
- **Commit often** with clear, descriptive messages
- **Use plan mode** (`Shift+Tab` twice) before starting new features — plan first, then implement
- **Test in Chrome** after every change — load the unpacked extension and verify behavior
- **Update this file** when adding new conventions, files, or architectural decisions

## Technologies Used

- **Chrome Extensions Manifest V3** — extension platform
- **Vanilla JavaScript** — no frameworks or libraries; single content script
- **CSS3** — transitions, keyframe animations, flexbox, dark mode media queries
- **Web Crypto API** — `crypto.randomUUID()` / `crypto.getRandomValues()` for secure ID generation
- **MutationObserver API** — watching ChatGPT's dynamic DOM for changes
- **localStorage** — client-side persistence of hidden message state

## Next Steps

_Planned improvements (not yet started):_

- Multi-platform support (Claude, other AI chats)
- Chrome Web Store publication
- Additional filter modes and UI improvements
