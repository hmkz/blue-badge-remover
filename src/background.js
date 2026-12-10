/**
 * Blue Badge Remover - Background Service Worker / Event Script
 * Manages toolbar badge counts and right-click context menu for quick whitelisting on X links.
 */
'use strict';

const CONTEXT_MENU_ID = 'bbr-toggle-whitelist';

const RESERVED_PATHS = new Set([
  'home', 'explore', 'notifications', 'messages', 'bookmarks', 'lists',
  'communities', 'premium', 'verified-orgs', 'jobs', 'grok', 'search',
  'settings', 'compose', 'i', 'intent', 'hashtag', 'tos', 'privacy',
  'about', 'logout', 'login', 'signup', 'account'
]);

function extractHandleFromUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl);
    if (!/(?:^|\.)(?:x|twitter)\.com$/i.test(u.hostname)) return null;
    const first = (u.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
    if (!/^[a-z0-9_]{1,15}$/.test(first) || RESERVED_PATHS.has(first)) return null;
    return first;
  } catch (_) {
    return null;
  }
}

function setupContextMenu() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'このXユーザーをホワイトリストに追加 / 解除',
      contexts: ['link', 'page'],
      documentUrlPatterns: ['https://x.com/*', 'https://twitter.com/*']
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenu();
});

if (chrome.contextMenus?.onClicked) {
  chrome.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId !== CONTEXT_MENU_ID) return;
    const handle = extractHandleFromUrl(info.linkUrl) || extractHandleFromUrl(info.pageUrl);
    if (!handle) return;

    chrome.storage.local.get(['whitelist'], (res) => {
      const list = Array.isArray(res.whitelist) ? res.whitelist.slice() : [];
      const idx = list.indexOf(handle);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift(handle);
      }
      chrome.storage.local.set({ whitelist: list });
    });
  });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'BBR_UPDATE_BADGE') return;
  const tabId = sender?.tab?.id;
  if (typeof tabId !== 'number') return;

  if (!msg.enabled) {
    chrome.action.setBadgeText({ tabId, text: 'OFF' });
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#536471' });
    return;
  }

  const count = Number(msg.count) || 0;
  const text = count <= 0 ? '' : count > 999 ? '999+' : String(count);
  chrome.action.setBadgeText({ tabId, text });
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#1d9bf0' });
});
