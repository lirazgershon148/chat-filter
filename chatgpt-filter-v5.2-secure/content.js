// Chat Filter v5.2 - Security Hardened
(function() {
  'use strict';

  const DEBOUNCE_DELAY = 150;
  const STORAGE_KEY = 'filter-v5-hidden';
  const LANG_KEY = 'filter-v5-lang';

  const translations = {
    he: {
      showAll: '\u05D4\u05E6\u05D2 \u05D4\u05DB\u05DC',
      myMessages: '\u05D4\u05D4\u05D5\u05D3\u05E2\u05D5\u05EA \u05E9\u05DC\u05D9',
      aiResponses: '\u05EA\u05E9\u05D5\u05D1\u05D5\u05EA AI',
      selectToHide: '\u05D1\u05D7\u05E8 \u05DC\u05D4\u05E1\u05EA\u05E8\u05D4',
      restoreAll: '\u05E9\u05D7\u05D6\u05E8 \u05D4\u05DB\u05DC',
      selectMessages: '\u05D1\u05D7\u05E8 \u05D4\u05D5\u05D3\u05E2\u05D5\u05EA',
      selected: '\u05E0\u05D1\u05D7\u05E8\u05D5',
      hide: '\u05D4\u05E1\u05EA\u05E8',
      cancel: '\u05D1\u05D9\u05D8\u05D5\u05DC',
      langToggle: 'English'
    },
    en: {
      showAll: 'Show All',
      myMessages: 'My Messages',
      aiResponses: 'AI Responses',
      selectToHide: 'Select to Hide',
      restoreAll: 'Restore All',
      selectMessages: 'Select messages',
      selected: 'selected',
      hide: 'Hide',
      cancel: 'Cancel',
      langToggle: '\u05E2\u05D1\u05E8\u05D9\u05EA'
    }
  };

  let state = {
    filterMode: 'all',
    selectionMode: false,
    hiddenMessageIds: new Set(),
    selectedMessages: new Set(),
    currentLang: 'he'
  };

  let debounceTimer = null;

  // --- Security Helpers ---

  function sanitizeId(id) {
    // Strip anything that isn't alphanumeric, underscore, or hyphen
    return String(id).replace(/[^a-zA-Z0-9_-]/g, '');
  }

  function generateSecureId() {
    if (crypto && crypto.randomUUID) {
      return 'msg_' + crypto.randomUUID();
    }
    // Fallback for older browsers — still safer than Math.random
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return 'msg_' + Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
  }

  // --- Language Helpers ---

  function t(key) {
    return translations[state.currentLang][key] || key;
  }

  function setPosition(lang) {
    const container = document.getElementById('filter-v5');
    if (!container) return;
    if (lang === 'en') {
      container.classList.add('lang-en');
    } else {
      container.classList.remove('lang-en');
    }
  }

  function saveLang() {
    try {
      localStorage.setItem(LANG_KEY, state.currentLang);
    } catch(e) {
      console.warn('Filter v5.2: Failed to save lang', e);
    }
  }

  function loadLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'he') {
        state.currentLang = saved;
      }
    } catch(e) {
      console.warn('Filter v5.2: Failed to load lang', e);
    }
  }

  function toggleLang() {
    state.currentLang = state.currentLang === 'he' ? 'en' : 'he';
    saveLang();
    setPosition(state.currentLang);
    reRenderLabels();
  }

  function reRenderLabels() {
    // Update dropdown content
    updateDropdown();

    // Update side panel labels
    updateCount();

    const hideBtn = document.getElementById('hide-btn');
    if (hideBtn) hideBtn.textContent = t('hide');

    const cancelBtn = document.getElementById('cancel-btn');
    if (cancelBtn) cancelBtn.textContent = t('cancel');
  }

  // --- Init ---

  function init() {
    console.log('Filter v5.2: Starting...');

    setTimeout(() => {
      loadLang();
      injectUI();
      loadHidden();
      setPosition(state.currentLang);
      observeChanges();
    }, 1000);
  }

  // --- Safe DOM Builders ---

  function createIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M22 3H2l8 9.46V19l4 2v-8.54L22 3z');
    svg.appendChild(path);

    return svg;
  }

  function createBadge(count) {
    if (count <= 0) return null;
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = count;
    return badge;
  }

  function createDropdownItem(text, action, isActive) {
    const item = document.createElement('div');
    item.className = 'item' + (isActive ? ' active' : '') + (action === 'restore' ? ' restore' : '');
    item.dataset.action = action;
    item.textContent = text + (isActive ? ' \u2714' : '');
    return item;
  }

  function createDivider() {
    const div = document.createElement('div');
    div.className = 'divider';
    return div;
  }

  function buildDropdownContent(dropdown) {
    dropdown.textContent = '';

    const items = [
      { text: t('showAll'), action: 'all' },
      { text: t('myMessages'), action: 'user' },
      { text: t('aiResponses'), action: 'ai' }
    ];

    items.forEach(({ text, action }) => {
      dropdown.appendChild(createDropdownItem(text, action, state.filterMode === action));
    });

    dropdown.appendChild(createDivider());
    dropdown.appendChild(createDropdownItem(t('selectToHide'), 'select', false));

    if (state.hiddenMessageIds.size > 0) {
      dropdown.appendChild(createDropdownItem(t('restoreAll'), 'restore', false));
    }

    dropdown.appendChild(createDivider());
    dropdown.appendChild(createDropdownItem(t('langToggle'), 'lang', false));
  }

  // --- UI Injection (Safe DOM) ---

  function injectUI() {
    if (document.getElementById('filter-v5')) return;

    const container = document.createElement('div');
    container.id = 'filter-v5';

    // Filter button
    const btn = document.createElement('button');
    btn.className = 'filter-btn';
    btn.id = 'filter-btn';
    btn.appendChild(createIcon());
    const badge = createBadge(state.hiddenMessageIds.size);
    if (badge) btn.appendChild(badge);

    // Dropdown
    const dropdown = document.createElement('div');
    dropdown.className = 'dropdown';
    dropdown.id = 'dropdown';
    dropdown.style.display = 'none';
    buildDropdownContent(dropdown);

    // Side panel
    const sidePanel = document.createElement('div');
    sidePanel.className = 'side-panel';
    sidePanel.id = 'side-panel';
    sidePanel.style.display = 'none';

    const panelCount = document.createElement('div');
    panelCount.className = 'panel-count';
    panelCount.id = 'panel-count';
    panelCount.textContent = t('selectMessages');

    const hideBtn = document.createElement('button');
    hideBtn.className = 'panel-btn hide-btn';
    hideBtn.id = 'hide-btn';
    hideBtn.disabled = true;
    hideBtn.textContent = t('hide');

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'panel-btn cancel-btn';
    cancelBtn.id = 'cancel-btn';
    cancelBtn.textContent = t('cancel');

    sidePanel.appendChild(panelCount);
    sidePanel.appendChild(hideBtn);
    sidePanel.appendChild(cancelBtn);

    container.appendChild(btn);
    container.appendChild(dropdown);
    container.appendChild(sidePanel);

    document.body.appendChild(container);
    setupEvents();
  }

  // --- Events ---

  function setupEvents() {
    const btn = document.getElementById('filter-btn');
    const dropdown = document.getElementById('dropdown');
    
    btn.onclick = (e) => {
      e.stopPropagation();
      dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
      setTimeout(() => dropdown.classList.toggle('show'), 10);
    };

    document.onclick = () => {
      dropdown.classList.remove('show');
      setTimeout(() => dropdown.style.display = 'none', 200);
    };

    dropdown.onclick = (e) => {
      const item = e.target.closest('.item');
      if (!item) return;
      
      const action = item.dataset.action;
      handleAction(action);
      
      dropdown.classList.remove('show');
      setTimeout(() => dropdown.style.display = 'none', 200);
    };

    document.getElementById('hide-btn').onclick = hideSelected;
    document.getElementById('cancel-btn').onclick = exitSelection;
  }

  function handleAction(action) {
    const validActions = ['all', 'user', 'ai', 'select', 'restore', 'lang'];
    if (!validActions.includes(action)) return;

    switch(action) {
      case 'all':
      case 'user':
      case 'ai':
        state.filterMode = action;
        applyFilter();
        updateDropdown();
        break;
      case 'select':
        enterSelection();
        break;
      case 'restore':
        restoreAll();
        break;
      case 'lang':
        toggleLang();
        break;
    }
  }

  // --- Selection Mode ---

  function enterSelection() {
    state.selectionMode = true;
    state.selectedMessages.clear();
    document.getElementById('side-panel').style.display = 'flex';
    document.getElementById('filter-btn').style.opacity = '0.4';
    addCheckboxes();
    updateCount();
  }

  function exitSelection() {
    state.selectionMode = false;
    state.selectedMessages.clear();
    document.getElementById('side-panel').style.display = 'none';
    document.getElementById('filter-btn').style.opacity = '1';
    removeCheckboxes();
  }

  function addCheckboxes() {
    getMessages().forEach(msg => {
      if (state.hiddenMessageIds.has(msg.id)) return;
      if (msg.el.style.display === 'none') return;
      if (msg.el.querySelector('.msg-check')) return;

      const safeId = sanitizeId(msg.id);

      const check = document.createElement('div');
      check.className = 'msg-check';

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = 'c' + safeId;

      const label = document.createElement('label');
      label.setAttribute('for', 'c' + safeId);

      check.appendChild(input);
      check.appendChild(label);
      
      input.onchange = () => {
        if (input.checked) {
          state.selectedMessages.add(msg.id);
          msg.el.classList.add('selected');
        } else {
          state.selectedMessages.delete(msg.id);
          msg.el.classList.remove('selected');
        }
        updateCount();
      };

      msg.el.style.position = 'relative';
      msg.el.insertBefore(check, msg.el.firstChild);
    });
  }

  function removeCheckboxes() {
    document.querySelectorAll('.msg-check').forEach(c => c.remove());
    document.querySelectorAll('[data-testid^="conversation-turn"]').forEach(el => {
      el.classList.remove('selected');
    });
  }

  function updateCount() {
    const count = state.selectedMessages.size;
    const countEl = document.getElementById('panel-count');
    const hideBtn = document.getElementById('hide-btn');
    
    countEl.textContent = count === 0 ? t('selectMessages') : count + ' ' + t('selected');
    hideBtn.disabled = count === 0;
  }

  // --- Hide / Restore ---

  function hideSelected() {
    state.selectedMessages.forEach(id => {
      state.hiddenMessageIds.add(id);
      const msg = getMessages().find(m => m.id === id);
      if (msg) {
        msg.el.style.display = 'none';
        msg.el.classList.add('hidden-msg');
      }
    });
    
    saveHidden();
    exitSelection();
    updateBadge();
    applyFilter();
  }

  function restoreAll() {
    state.hiddenMessageIds.clear();
    saveHidden();
    
    document.querySelectorAll('.hidden-msg').forEach(el => {
      el.style.display = '';
      el.classList.remove('hidden-msg');
    });
    
    updateBadge();
    applyFilter();
  }

  // --- Filter Logic ---

  function applyFilter() {
    const isFiltering = state.filterMode !== 'all';
    
    getMessages().forEach(msg => {
      const isHidden = state.hiddenMessageIds.has(msg.id);
      let shouldShow = false;

      if (isHidden) {
        shouldShow = false;
      } else {
        if (state.filterMode === 'all') {
          shouldShow = true;
        } else if (state.filterMode === 'user') {
          shouldShow = msg.isUser;
        } else if (state.filterMode === 'ai') {
          shouldShow = !msg.isUser;
        }
      }

      msg.el.style.display = shouldShow ? '' : 'none';

      if (isFiltering && shouldShow && !state.selectionMode) {
        msg.el.classList.add('filtered');
      } else {
        msg.el.classList.remove('filtered');
      }
    });
  }

  // --- Message Discovery ---

  function getMessages() {
    const turns = document.querySelectorAll('[data-testid^="conversation-turn"]');
    return Array.from(turns).map(el => {
      let id = el.getAttribute('data-msg-id');
      if (!id) {
        id = generateSecureId();
        el.setAttribute('data-msg-id', id);
      }
      
      const isUser = el.getAttribute('data-testid')?.includes('user') || 
                     el.querySelector('[data-message-author-role="user"]') !== null;
      
      return { el, id, isUser };
    });
  }

  // --- UI Updates ---

  function updateBadge() {
    const btn = document.getElementById('filter-btn');
    if (!btn) return;
    
    const oldBadge = btn.querySelector('.badge');
    if (oldBadge) oldBadge.remove();
    
    const badge = createBadge(state.hiddenMessageIds.size);
    if (badge) btn.appendChild(badge);
    
    updateDropdown();
  }

  function updateDropdown() {
    const dropdown = document.getElementById('dropdown');
    if (!dropdown) return;
    buildDropdownContent(dropdown);
  }

  // --- Storage (Validated) ---

  function saveHidden() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.hiddenMessageIds]));
    } catch(e) {
      console.warn('Filter v5.2: Failed to save state', e);
    }
  }

  function loadHidden() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;

      const parsed = JSON.parse(saved);

      // Validate: must be array of strings
      if (!Array.isArray(parsed)) {
        console.warn('Filter v5.2: Invalid saved data (not array), ignoring');
        return;
      }

      if (!parsed.every(item => typeof item === 'string')) {
        console.warn('Filter v5.2: Invalid saved data (non-string items), ignoring');
        return;
      }

      // Validate: reasonable size limit (prevent DoS via huge localStorage)
      if (parsed.length > 10000) {
        console.warn('Filter v5.2: Saved data too large, ignoring');
        return;
      }

      state.hiddenMessageIds = new Set(parsed);
    } catch(e) {
      console.warn('Filter v5.2: Failed to load saved state', e);
    }
  }

  // --- Observer (Debounced) ---

  function observeChanges() {
    new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      
      debounceTimer = setTimeout(() => {
        if (!document.getElementById('filter-v5')) injectUI();
        if (state.filterMode !== 'all' || state.hiddenMessageIds.size > 0) applyFilter();
        if (state.selectionMode) addCheckboxes();
      }, DEBOUNCE_DELAY);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // --- Start ---

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
