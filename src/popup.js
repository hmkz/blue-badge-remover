/**
 * Blue Badge Remover - Settings Popup Controller
 */
(function () {
  'use strict';

  const { DEFAULT_SETTINGS, normalizeHandle, mergeSettings, SUPPORT_URL } = globalThis.BBRDefaults;

  let currentSettings = mergeSettings(DEFAULT_SETTINGS);
  let activePageHandle = null;
  let recentHiddenUsers = [];

  const els = {
    enabledToggle: document.getElementById('enabledToggle'),
    hiddenCount: document.getElementById('hiddenCount'),
    statsText: document.getElementById('statsText'),
    currentUserBar: document.getElementById('currentUserBar'),
    currentUserHandle: document.getElementById('currentUserHandle'),
    currentUserBtn: document.getElementById('currentUserBtn'),
    whitelistCount: document.getElementById('whitelistCount'),
    hideBlue: document.getElementById('hideBlue'),
    hideGold: document.getElementById('hideGold'),
    hideGrey: document.getElementById('hideGrey'),
    pillBlue: document.getElementById('pill-hideBlue'),
    pillGold: document.getElementById('pill-hideGold'),
    pillGrey: document.getElementById('pill-hideGrey'),
    allowFollowing: document.getElementById('allowFollowing'),
    quoteMode: document.getElementById('quoteMode'),
    filterRetweets: document.getElementById('filterRetweets'),
    filterUsers: document.getElementById('filterUsers'),
    filterNotifications: document.getElementById('filterNotifications'),
    showBadgeCount: document.getElementById('showBadgeCount'),
    whitelistForm: document.getElementById('whitelistForm'),
    whitelistInput: document.getElementById('whitelistInput'),
    whitelistFeedback: document.getElementById('whitelistFeedback'),
    whitelistContainer: document.getElementById('whitelistContainer'),
    exportWhitelistBtn: document.getElementById('exportWhitelistBtn'),
    importWhitelistBtn: document.getElementById('importWhitelistBtn'),
    importFileInput: document.getElementById('importFileInput'),
    recentListContainer: document.getElementById('recentListContainer'),
    openManualBtn: document.getElementById('openManualBtn'),
    bmcLink: document.getElementById('bmcLink')
  };

  function updateStatePill(pillEl, isHidden) {
    if (!pillEl) return;
    pillEl.textContent = isHidden ? '非表示' : '表示';
    pillEl.className = 'state-pill ' + (isHidden ? 'hidden-state' : 'shown-state');
  }

  function savePatch(patch) {
    currentSettings = mergeSettings(Object.assign({}, currentSettings, patch));
    chrome.storage.local.set(currentSettings, () => {
      renderAll();
    });
  }

  function isWhitelisted(handle) {
    return Boolean(handle && currentSettings.whitelist.includes(handle));
  }

  function toggleWhitelistHandle(handle) {
    const h = normalizeHandle(handle);
    if (!h) return;
    const list = currentSettings.whitelist.slice();
    const idx = list.indexOf(h);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift(h);
    }
    savePatch({ whitelist: list });
  }

  function renderCurrentUserBar() {
    if (!activePageHandle) {
      els.currentUserBar.classList.add('hidden');
      return;
    }
    els.currentUserBar.classList.remove('hidden');
    els.currentUserHandle.textContent = '@' + activePageHandle;
    const allowed = isWhitelisted(activePageHandle);
    els.currentUserBtn.textContent = allowed ? '✓ 許可済（解除）' : '+ ホワイトリスト許可';
    els.currentUserBtn.classList.toggle('allowed', allowed);
  }

  function renderWhitelist() {
    const list = currentSettings.whitelist;
    els.whitelistCount.textContent = String(list.length);
    els.whitelistContainer.textContent = '';

    if (list.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = '登録されているアカウントはありません';
      els.whitelistContainer.appendChild(empty);
      return;
    }

    for (const handle of list) {
      const li = document.createElement('li');
      li.className = 'user-item';

      const left = document.createElement('div');
      left.className = 'user-item-left';

      const link = document.createElement('a');
      link.className = 'user-link';
      link.href = 'https://x.com/' + encodeURIComponent(handle);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '@' + handle;
      left.appendChild(link);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove';
      removeBtn.textContent = '解除';
      removeBtn.addEventListener('click', () => {
        toggleWhitelistHandle(handle);
      });

      li.appendChild(left);
      li.appendChild(removeBtn);
      els.whitelistContainer.appendChild(li);
    }
  }

  function renderRecentList() {
    els.recentListContainer.textContent = '';

    if (!recentHiddenUsers || recentHiddenUsers.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = 'このタブで非表示にしたアカウントはまだありません';
      els.recentListContainer.appendChild(empty);
      return;
    }

    for (const item of recentHiddenUsers) {
      const li = document.createElement('li');
      li.className = 'user-item';

      const left = document.createElement('div');
      left.className = 'user-item-left';

      const dot = document.createElement('span');
      dot.className = 'badge-dot ' + (item.badge === 'gold' ? 'gold' : item.badge === 'grey' ? 'grey' : 'blue');
      left.appendChild(dot);

      const textCol = document.createElement('div');
      textCol.style.minWidth = '0';

      const link = document.createElement('a');
      link.className = 'user-link';
      link.href = 'https://x.com/' + encodeURIComponent(item.handle);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '@' + item.handle;
      textCol.appendChild(link);

      if (item.name || item.count) {
        const sub = document.createElement('div');
        sub.className = 'user-sub';
        sub.textContent = (item.name ? item.name + ' · ' : '') + item.count + '件';
        textCol.appendChild(sub);
      }

      left.appendChild(textCol);

      const allowed = isWhitelisted(item.handle);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-chip' + (allowed ? ' allowed' : '');
      btn.textContent = allowed ? '✓ 許可済' : '+ 許可';
      btn.addEventListener('click', () => {
        toggleWhitelistHandle(item.handle);
      });

      li.appendChild(left);
      li.appendChild(btn);
      els.recentListContainer.appendChild(li);
    }
  }

  function renderAll() {
    document.body.classList.toggle('is-disabled', !currentSettings.enabled);
    els.enabledToggle.checked = Boolean(currentSettings.enabled);

    els.hideBlue.checked = Boolean(currentSettings.hideBlue);
    els.hideGold.checked = Boolean(currentSettings.hideGold);
    els.hideGrey.checked = Boolean(currentSettings.hideGrey);
    updateStatePill(els.pillBlue, Boolean(currentSettings.hideBlue));
    updateStatePill(els.pillGold, Boolean(currentSettings.hideGold));
    updateStatePill(els.pillGrey, Boolean(currentSettings.hideGrey));

    els.allowFollowing.checked = Boolean(currentSettings.allowFollowing);
    els.quoteMode.value = currentSettings.quoteMode;
    els.filterRetweets.checked = Boolean(currentSettings.filterRetweets);
    els.filterUsers.checked = Boolean(currentSettings.filterUsers);
    els.filterNotifications.checked = Boolean(currentSettings.filterNotifications);
    els.showBadgeCount.checked = Boolean(currentSettings.showBadgeCount);

    renderCurrentUserBar();
    renderWhitelist();
    renderRecentList();
  }

  // Tab navigation
  document.querySelectorAll('.tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.getAttribute('data-tab');
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
      document.querySelectorAll('.tab-panel').forEach((p) => {
        p.classList.toggle('active', p.id === 'panel-' + target);
      });
    });
  });

  // Rule toggles
  els.enabledToggle.addEventListener('change', () => savePatch({ enabled: els.enabledToggle.checked }));
  els.hideBlue.addEventListener('change', () => savePatch({ hideBlue: els.hideBlue.checked }));
  els.hideGold.addEventListener('change', () => savePatch({ hideGold: els.hideGold.checked }));
  els.hideGrey.addEventListener('change', () => savePatch({ hideGrey: els.hideGrey.checked }));
  els.allowFollowing.addEventListener('change', () => savePatch({ allowFollowing: els.allowFollowing.checked }));
  els.quoteMode.addEventListener('change', () => savePatch({ quoteMode: els.quoteMode.value }));
  els.filterRetweets.addEventListener('change', () => savePatch({ filterRetweets: els.filterRetweets.checked }));
  els.filterUsers.addEventListener('change', () => savePatch({ filterUsers: els.filterUsers.checked }));
  els.filterNotifications.addEventListener('change', () => savePatch({ filterNotifications: els.filterNotifications.checked }));
  els.showBadgeCount.addEventListener('change', () => savePatch({ showBadgeCount: els.showBadgeCount.checked }));

  els.currentUserBtn.addEventListener('click', () => {
    if (activePageHandle) toggleWhitelistHandle(activePageHandle);
  });

  if (els.bmcLink && SUPPORT_URL) {
    els.bmcLink.href = SUPPORT_URL;
  }

  if (els.openManualBtn) {
    els.openManualBtn.addEventListener('click', () => {
      const manualUrl = chrome.runtime?.getURL ? chrome.runtime.getURL('src/manual.html') : 'manual.html';
      if (chrome.tabs?.create) {
        chrome.tabs.create({ url: manualUrl });
      } else {
        window.open(manualUrl, '_blank', 'noopener');
      }
    });
  }

  // Whitelist addition (supports comma/space/newline separated handles or URLs)
  els.whitelistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = els.whitelistInput.value.trim();
    if (!raw) return;

    const tokens = raw.split(/[\s,、;]+/).filter(Boolean);
    const added = [];
    const invalid = [];
    const nextList = currentSettings.whitelist.slice();

    for (const tok of tokens) {
      const h = normalizeHandle(tok);
      if (!h) {
        invalid.push(tok);
      } else if (!nextList.includes(h)) {
        nextList.unshift(h);
        added.push('@' + h);
      }
    }

    if (added.length > 0) {
      els.whitelistInput.value = '';
      els.whitelistFeedback.textContent = added.join(', ') + ' をホワイトリストに追加しました。';
      savePatch({ whitelist: nextList });
    } else if (invalid.length > 0) {
      els.whitelistFeedback.textContent = '無効なユーザー名です: ' + invalid.join(', ');
    } else {
      els.whitelistInput.value = '';
      els.whitelistFeedback.textContent = 'すでにホワイトリストに登録されています。';
    }
  });

  // Export whitelist
  els.exportWhitelistBtn.addEventListener('click', () => {
    const payload = JSON.stringify({ whitelist: currentSettings.whitelist }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blue-badge-remover-whitelist.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Import whitelist
  els.importWhitelistBtn.addEventListener('click', () => {
    els.importFileInput.click();
  });

  els.importFileInput.addEventListener('change', () => {
    const file = els.importFileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        let candidates = [];
        if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
          const parsed = JSON.parse(text);
          candidates = Array.isArray(parsed) ? parsed : Array.isArray(parsed.whitelist) ? parsed.whitelist : [];
        } else {
          candidates = text.split(/[\s,、;]+/);
        }
        const merged = currentSettings.whitelist.slice();
        let count = 0;
        for (const item of candidates) {
          const h = normalizeHandle(String(item));
          if (h && !merged.includes(h)) {
            merged.push(h);
            count += 1;
          }
        }
        els.whitelistFeedback.textContent = count + ' 件のアカウントをインポートしました。';
        savePatch({ whitelist: merged });
      } catch (_) {
        els.whitelistFeedback.textContent = 'ファイルの読み込みに失敗しました。';
      }
      els.importFileInput.value = '';
    };
    reader.readAsText(file);
  });

  // Initialize from storage & query active X tab
  chrome.storage.local.get(null, (stored) => {
    currentSettings = mergeSettings(stored);
    renderAll();
  });

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area !== 'local') return;
    chrome.storage.local.get(null, (stored) => {
      currentSettings = mergeSettings(stored);
      renderAll();
    });
  });

  if (chrome.tabs?.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs?.[0];
      if (!tab) return;
      if (tab.url) {
        activePageHandle = normalizeHandle(tab.url);
        renderCurrentUserBar();
      }
      if (typeof tab.id === 'number') {
        chrome.tabs.sendMessage(tab.id, { type: 'BBR_GET_PAGE_STATUS' }, (resp) => {
          if (chrome.runtime.lastError || !resp) return;
          els.hiddenCount.textContent = String(resp.pageHiddenCount || 0);
          if (resp.currentHandle) {
            activePageHandle = resp.currentHandle;
          }
          if (Array.isArray(resp.recentHidden)) {
            recentHiddenUsers = resp.recentHidden;
          }
          renderCurrentUserBar();
          renderRecentList();
        });
      }
    });
  }
})();
