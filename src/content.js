/**
 * Blue Badge Remover - Isolated World Content Script
 * Combines real-time GraphQL user metadata with synchronous MutationObserver DOM/SVG inspection
 * to hide targeted badge users immediately before paint with zero flicker and zero gaps.
 */
(function () {
  'use strict';

  const {
    DEFAULT_SETTINGS,
    RESERVED_PATHS,
    normalizeHandle,
    mergeSettings,
    MSG_SOURCE
  } = globalThis.BBRDefaults;

  let settings = mergeSettings(DEFAULT_SETTINGS);
  let whitelistSet = new Set(settings.whitelist);
  let stateVersion = 1;

  // handle -> { badge: 'blue'|'gold'|'grey'|'none', following: boolean|null, name: string }
  const userCache = new Map();

  // Stats for current page view
  const countedElements = new WeakSet();
  let pageHiddenCount = 0;
  // handle -> { handle, name, badge, count, lastSeen }
  const recentHiddenMap = new Map();
  let badgeUpdateTimer = null;

  function rebuildWhitelistSet() {
    whitelistSet = new Set(settings.whitelist);
  }

  // Parse rgb(...) / rgba(...) / #hex into [r, g, b] or null
  function parseColorToRgb(colorStr) {
    if (!colorStr || typeof colorStr !== 'string') return null;
    const s = colorStr.trim().toLowerCase();
    const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (rgbMatch) {
      return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    }
    const hexMatch = s.match(/^#([0-9a-f]{6})$/);
    if (hexMatch) {
      const hex = hexMatch[1];
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
      ];
    }
    return null;
  }

  function classifyRgb(rgb) {
    if (!rgb) return null;
    const [r, g, b] = rgb;
    // Gold / yellow fallback (e.g. #e2b719 / rgb(226, 183, 25))
    if (r > 180 && g > 130 && b < 95) return 'gold';
    // X Blue (e.g. rgb(29, 155, 240) / #1d9bf0)
    if (b > 165 && b - r > 70) return 'blue';
    // Government Grey (e.g. rgb(130, 154, 171) / #829aab) - low saturation mid-tone
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min < 65 && r >= 80 && b <= 210) return 'grey';
    return null;
  }

  /**
   * Classify an `<svg data-testid="icon-verified">` element into 'blue' | 'gold' | 'grey'.
   */
  function classifyVerifiedSvg(svg) {
    if (!svg) return 'none';

    // 1. Gold badges on X use <linearGradient> inside the SVG
    if (svg.querySelector('linearGradient')) {
      return 'gold';
    }
    const paths = svg.querySelectorAll('path');
    for (let i = 0; i < paths.length; i++) {
      const fillAttr = paths[i].getAttribute('fill') || '';
      if (fillAttr.startsWith('url(')) return 'gold';
      const byAttr = classifyRgb(parseColorToRgb(fillAttr));
      if (byAttr) return byAttr;
    }

    // 2. Inline color / fill check
    const inlineColor = svg.style?.color || svg.getAttribute('color') || svg.getAttribute('fill');
    const byInline = classifyRgb(parseColorToRgb(inlineColor));
    if (byInline) return byInline;

    // 3. Computed style check
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        const cs = window.getComputedStyle(svg);
        const byColor = classifyRgb(parseColorToRgb(cs.color));
        if (byColor) return byColor;
        if (paths.length > 0) {
          const pcs = window.getComputedStyle(paths[0]);
          const byFill = classifyRgb(parseColorToRgb(pcs.fill));
          if (byFill) return byFill;
        }
      } catch (_) {}
    }

    // Default verified checkmark on X is X Premium blue
    return 'blue';
  }

  /**
   * Extract handle (lowercase without '@') and display name from a user container
   * such as `[data-testid="User-Name"]`, `[data-testid="UserCell"]`, or `[data-testid="TypeaheadUser"]`.
   */
  function extractUserFromBlock(block) {
    if (!block) return { handle: null, name: '', domBadge: 'none' };

    let handle = null;
    let name = '';

    // 1. Try profile anchors (<a href="/username"> or <a href="/username/status/...">)
    const anchors = block.querySelectorAll('a[href^="/"]');
    for (let i = 0; i < anchors.length; i++) {
      const href = anchors[i].getAttribute('href') || '';
      const cleanPath = href.split(/[?#]/)[0];
      const parts = cleanPath.split('/').filter(Boolean);
      if (parts.length >= 1) {
        const candidate = parts[0].toLowerCase();
        if (/^[a-z0-9_]{1,15}$/.test(candidate) && !RESERVED_PATHS.has(candidate)) {
          if (parts.length === 1 || (parts.length >= 3 && parts[1] === 'status')) {
            handle = candidate;
            const txt = (anchors[i].textContent || '').trim();
            if (txt && !txt.startsWith('@') && !name) {
              name = txt;
            }
            if (parts.length === 1 && txt.startsWith('@')) {
              break;
            }
          }
        }
      }
    }

    // 2. Fallback for non-anchor blocks (e.g., Quoted Tweet cards use div[role="link"] with <span>@handle</span>)
    if (!handle) {
      const spans = block.querySelectorAll('span, div');
      for (let i = 0; i < spans.length; i++) {
        const el = spans[i];
        if (el.children.length > 0) continue;
        const txt = (el.textContent || '').trim();
        const m = txt.match(/^@([A-Za-z0-9_]{1,15})$/);
        if (m) {
          const candidate = m[1].toLowerCase();
          if (!RESERVED_PATHS.has(candidate)) {
            // Take the last leaf @handle match so display-name spoofing ("@fake") before real "@actual" loses
            handle = candidate;
          }
        } else if (!name && txt && txt !== '·' && !txt.startsWith('@')) {
          name = txt;
        }
      }
    }

    // 3. Detect verified SVG inside this specific block
    const verifiedSvg = block.querySelector('svg[data-testid="icon-verified"]');
    const domBadge = verifiedSvg ? classifyVerifiedSvg(verifiedSvg) : 'none';

    return { handle, name: name.slice(0, 60), domBadge };
  }

  /**
   * Resolve effective badge & following status by combining GraphQL cache and DOM inspection.
   */
  function resolveParticipantInfo(info, extraFollowingHint) {
    const cached = info.handle ? userCache.get(info.handle) : null;

    let badge = 'none';
    const cBadge = cached ? cached.badge : 'none';
    const dBadge = info.domBadge || 'none';

    if (cBadge === 'gold' || dBadge === 'gold') {
      badge = 'gold';
    } else if (cBadge === 'grey' || dBadge === 'grey') {
      badge = 'grey';
    } else if (cBadge === 'blue' || dBadge === 'blue') {
      badge = 'blue';
    }

    const following = Boolean(
      extraFollowingHint || (cached && cached.following === true)
    );
    const name = info.name || (cached && cached.name) || '';

    // Keep DOM-discovered badge in cache if GraphQL hasn't populated this handle yet
    if (info.handle && badge !== 'none' && !cached) {
      userCache.set(info.handle, {
        badge,
        following: extraFollowingHint ? true : null,
        name
      });
    }

    return {
      handle: info.handle,
      name,
      badge,
      following
    };
  }

  /**
   * Decide whether a participant with resolved info should be hidden under current settings.
   */
  function shouldHideUser(resolved) {
    if (!settings.enabled) return false;
    if (resolved.handle && whitelistSet.has(resolved.handle)) {
      return false;
    }
    if (resolved.badge === 'none') return false;

    if (settings.allowFollowing && resolved.following) {
      return false;
    }

    if (resolved.badge === 'blue') return Boolean(settings.hideBlue);
    if (resolved.badge === 'gold') return Boolean(settings.hideGold);
    if (resolved.badge === 'grey') return Boolean(settings.hideGrey);
    return false;
  }

  function recordHiddenEvent(targetEl, resolved) {
    if (!countedElements.has(targetEl)) {
      countedElements.add(targetEl);
      pageHiddenCount += 1;
      scheduleBadgeUpdate();
    }
    if (resolved && resolved.handle) {
      const prev = recentHiddenMap.get(resolved.handle);
      if (prev) {
        prev.count += 1;
        prev.lastSeen = Date.now();
        if (!prev.name && resolved.name) prev.name = resolved.name;
      } else {
        if (recentHiddenMap.size >= 80) {
          const oldestKey = recentHiddenMap.keys().next().value;
          recentHiddenMap.delete(oldestKey);
        }
        recentHiddenMap.set(resolved.handle, {
          handle: resolved.handle,
          name: resolved.name || '',
          badge: resolved.badge,
          count: 1,
          lastSeen: Date.now()
        });
      }
    }
  }

  function scheduleBadgeUpdate() {
    if (badgeUpdateTimer) return;
    badgeUpdateTimer = setTimeout(() => {
      badgeUpdateTimer = null;
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
          chrome.runtime.sendMessage({
            type: 'BBR_UPDATE_BADGE',
            count: settings.enabled && settings.showBadgeCount ? pageHiddenCount : 0,
            enabled: settings.enabled
          }).catch?.(() => {});
        }
      } catch (_) {}
    }, 180);
  }

  function setCellHidden(cell, hide, reasonUser) {
    if (!cell) return;
    if (hide) {
      if (cell.getAttribute('data-bbr-hidden') !== 'true') {
        cell.setAttribute('data-bbr-hidden', 'true');
      }
      recordHiddenEvent(cell, reasonUser);
    } else if (cell.hasAttribute('data-bbr-hidden')) {
      cell.removeAttribute('data-bbr-hidden');
    }
  }

  function setItemHidden(el, attrName, hide, reasonUser) {
    if (!el) return;
    if (hide) {
      if (el.getAttribute(attrName) !== 'true') {
        el.setAttribute(attrName, 'true');
      }
      recordHiddenEvent(el, reasonUser);
    } else if (el.hasAttribute(attrName)) {
      el.removeAttribute(attrName);
    }
  }

  /**
   * Locate the quote-tweet wrapper card inside `<article data-testid="tweet">`
   * that wraps `quoteUserNameEl` without wrapping `mainUserNameEl`.
   */
  function findQuoteCardContainer(article, mainUserNameEl, quoteUserNameEl) {
    const roleLink = quoteUserNameEl.closest('div[role="link"]');
    if (roleLink && article.contains(roleLink) && !roleLink.contains(mainUserNameEl)) {
      return roleLink;
    }
    let cur = quoteUserNameEl.parentElement;
    let best = quoteUserNameEl;
    while (cur && cur !== article && !cur.contains(mainUserNameEl)) {
      best = cur;
      cur = cur.parentElement;
    }
    return best;
  }

  /**
   * Evaluate a single `<article data-testid="tweet">` (inside `cellInnerDiv` or standalone).
   */
  function processTweetArticle(article, cell) {
    const container = cell || article;

    if (!settings.enabled || !settings.filterTweets) {
      setCellHidden(container, false);
      const prevQuotes = article.querySelectorAll('[data-bbr-quote-hidden]');
      for (let i = 0; i < prevQuotes.length; i++) {
        prevQuotes[i].removeAttribute('data-bbr-quote-hidden');
      }
      return;
    }

    const userNameBlocks = article.querySelectorAll('[data-testid="User-Name"]');
    const mainBlock = userNameBlocks[0] || null;
    const quoteBlock = userNameBlocks.length > 1 ? userNameBlocks[1] : null;

    // Signature check to skip redundant work unless content or settings/cache version changed
    const mainInfo = extractUserFromBlock(mainBlock);
    const quoteInfo = quoteBlock ? extractUserFromBlock(quoteBlock) : null;

    let retweeterInfo = null;
    if (settings.filterRetweets) {
      const socialCtx = article.querySelector('[data-testid="socialContext"]');
      if (socialCtx) {
        const rtAnchor = socialCtx.closest('a[href^="/"]') || socialCtx.parentElement?.closest('a[href^="/"]');
        if (rtAnchor) {
          const href = (rtAnchor.getAttribute('href') || '').split(/[?#]/)[0];
          const segs = href.split('/').filter(Boolean);
          if (segs.length === 1) {
            const rtHandle = segs[0].toLowerCase();
            if (/^[a-z0-9_]{1,15}$/.test(rtHandle) && !RESERVED_PATHS.has(rtHandle)) {
              const rtSvg = socialCtx.querySelector('svg[data-testid="icon-verified"]');
              retweeterInfo = {
                handle: rtHandle,
                name: (socialCtx.textContent || '').replace(/さんがリポストしました|reposted/i, '').trim(),
                domBadge: rtSvg ? classifyVerifiedSvg(rtSvg) : 'none'
              };
            }
          }
        }
      }
    }

    const sig = [
      stateVersion,
      mainInfo.handle || '',
      mainInfo.domBadge,
      quoteInfo ? quoteInfo.handle || '' : '',
      quoteInfo ? quoteInfo.domBadge : '',
      retweeterInfo ? retweeterInfo.handle : ''
    ].join('|');

    if (container.getAttribute('data-bbr-sig') === sig) {
      return;
    }
    container.setAttribute('data-bbr-sig', sig);

    // 1. Check main tweet author
    const mainResolved = resolveParticipantInfo(mainInfo, false);
    if (shouldHideUser(mainResolved)) {
      setCellHidden(container, true, mainResolved);
      return;
    }

    // 2. Check retweeter (if someone with a blue badge reposted onto timeline)
    if (retweeterInfo) {
      const rtResolved = resolveParticipantInfo(retweeterInfo, false);
      if (shouldHideUser(rtResolved)) {
        setCellHidden(container, true, rtResolved);
        return;
      }
    }

    // 3. Check quoted tweet author (引用元)
    const prevQuotes = article.querySelectorAll('[data-bbr-quote-hidden]');
    if (quoteBlock && quoteInfo && settings.quoteMode !== 'allow') {
      const quoteResolved = resolveParticipantInfo(quoteInfo, false);
      if (shouldHideUser(quoteResolved)) {
        if (settings.quoteMode === 'hide_tweet') {
          setCellHidden(container, true, quoteResolved);
          return;
        }
        if (settings.quoteMode === 'hide_quote') {
          setCellHidden(container, false);
          const quoteCard = findQuoteCardContainer(article, mainBlock, quoteBlock);
          setItemHidden(quoteCard, 'data-bbr-quote-hidden', true, quoteResolved);
          return;
        }
      }
    }

    for (let i = 0; i < prevQuotes.length; i++) {
      prevQuotes[i].removeAttribute('data-bbr-quote-hidden');
    }
    setCellHidden(container, false);
  }

  /**
   * Evaluate `[data-testid="UserCell"]` (Who to follow, sidebar recommendations, People search, Followers).
   */
  function processUserCell(userCell) {
    const cell = userCell.closest('div[data-testid="cellInnerDiv"]');
    // Only collapse cellInnerDiv if it's dedicated to a single UserCell; in sidebar <aside>, hide UserCell directly
    const useCellWrapper =
      cell && cell.querySelectorAll('[data-testid="UserCell"], article[data-testid="tweet"]').length === 1;

    if (!settings.enabled || !settings.filterUsers) {
      if (useCellWrapper) setCellHidden(cell, false);
      setItemHidden(userCell, 'data-bbr-item-hidden', false);
      return;
    }

    const info = extractUserFromBlock(userCell);
    const isFollowedInDom = Boolean(userCell.querySelector('[data-testid$="-unfollow"]'));
    const resolved = resolveParticipantInfo(info, isFollowedInDom);
    const hide = shouldHideUser(resolved);

    if (useCellWrapper) {
      setItemHidden(userCell, 'data-bbr-item-hidden', false);
      setCellHidden(cell, hide, resolved);
    } else {
      setItemHidden(userCell, 'data-bbr-item-hidden', hide, resolved);
    }
  }

  /**
   * Evaluate `[data-testid="TypeaheadUser"]` (search bar autocomplete & mention dropdown).
   */
  function processTypeaheadUser(typeaheadEl) {
    const wrapper =
      typeaheadEl.closest('[data-testid="typeaheadResult"], [role="option"], li') || typeaheadEl;

    if (!settings.enabled || !settings.filterUsers) {
      setItemHidden(wrapper, 'data-bbr-item-hidden', false);
      return;
    }

    const info = extractUserFromBlock(typeaheadEl);
    const resolved = resolveParticipantInfo(info, false);
    const hide = shouldHideUser(resolved);
    setItemHidden(wrapper, 'data-bbr-item-hidden', hide, resolved);
  }

  /**
   * Evaluate `<article data-testid="notification">` or notification cells in `/notifications`.
   */
  function processNotificationCell(notifEl, cell) {
    const container = cell || notifEl;
    if (!settings.enabled || !settings.filterNotifications) {
      setCellHidden(container, false);
      return;
    }

    const info = extractUserFromBlock(notifEl);
    const resolved = resolveParticipantInfo(info, false);
    const hide = shouldHideUser(resolved);
    setCellHidden(container, hide, resolved);
  }

  /**
   * Evaluate any `div[data-testid="cellInnerDiv"]`.
   */
  function processCellInnerDiv(cell) {
    const article = cell.querySelector('article[data-testid="tweet"]');
    if (article) {
      processTweetArticle(article, cell);
      return;
    }

    const notif = cell.querySelector('article[data-testid="notification"]');
    if (notif) {
      processNotificationCell(notif, cell);
      return;
    }

    const userCells = cell.querySelectorAll('[data-testid="UserCell"]');
    if (userCells.length > 0) {
      for (let i = 0; i < userCells.length; i++) {
        processUserCell(userCells[i]);
      }
      return;
    }

    // Fallback: notification rows without article[data-testid="notification"] on /notifications
    if (
      typeof location !== 'undefined' &&
      location.pathname.startsWith('/notifications') &&
      cell.querySelector('svg[data-testid="icon-verified"]')
    ) {
      processNotificationCell(cell, cell);
      return;
    }

    // If cell was recycled by React from a previously hidden tweet into a "Show more" / non-user cell, unhide it!
    if (cell.hasAttribute('data-bbr-hidden')) {
      cell.removeAttribute('data-bbr-hidden');
      cell.removeAttribute('data-bbr-sig');
    }
  }

  /**
   * Process an added or mutated DOM subtree synchronously (before browser paint!).
   */
  function scanSubtree(root) {
    if (!root || root.nodeType !== 1) return;

    // Check if root itself is inside or is a known unit
    const enclosingCell = root.closest?.('div[data-testid="cellInnerDiv"]');
    if (enclosingCell) {
      processCellInnerDiv(enclosingCell);
      return;
    }

    const enclosingTypeahead = root.closest?.('[data-testid="TypeaheadUser"]');
    if (enclosingTypeahead) {
      processTypeaheadUser(enclosingTypeahead);
      return;
    }

    const enclosingUserCell = root.closest?.('[data-testid="UserCell"]');
    if (enclosingUserCell) {
      processUserCell(enclosingUserCell);
      return;
    }

    // Otherwise scan descendants
    const cells = root.querySelectorAll('div[data-testid="cellInnerDiv"]');
    for (let i = 0; i < cells.length; i++) {
      processCellInnerDiv(cells[i]);
    }

    const standaloneUserCells = root.querySelectorAll('[data-testid="UserCell"]');
    for (let i = 0; i < standaloneUserCells.length; i++) {
      if (!standaloneUserCells[i].closest('div[data-testid="cellInnerDiv"]')) {
        processUserCell(standaloneUserCells[i]);
      }
    }

    const typeaheadUsers = root.querySelectorAll('[data-testid="TypeaheadUser"]');
    for (let i = 0; i < typeaheadUsers.length; i++) {
      processTypeaheadUser(typeaheadUsers[i]);
    }
  }

  let rescanScheduled = false;
  function scheduleFullRescan(bumpVersion) {
    if (bumpVersion) {
      stateVersion += 1;
    }
    if (rescanScheduled) return;
    rescanScheduled = true;
    queueMicrotask(() => {
      rescanScheduled = false;
      if (typeof document !== 'undefined' && document.body) {
        scanSubtree(document.body);
      }
      scheduleBadgeUpdate();
    });
  }

  // Listen for GraphQL metadata batches from MAIN-world page-interceptor.js
  function onWindowMessage(event) {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== MSG_SOURCE || data.type !== 'USERS_BATCH' || !Array.isArray(data.users)) {
      return;
    }

    let changed = false;
    for (let i = 0; i < data.users.length; i++) {
      const u = data.users[i];
      if (!u || !u.handle) continue;
      const prev = userCache.get(u.handle);
      if (!prev) {
        userCache.set(u.handle, {
          badge: u.badge || 'none',
          following: typeof u.following === 'boolean' ? u.following : null,
          name: u.name || ''
        });
        if (u.badge && u.badge !== 'none') changed = true;
      } else {
        const nextBadge =
          u.badge === 'gold' || u.badge === 'grey'
            ? u.badge
            : prev.badge !== 'none'
              ? prev.badge
              : u.badge || 'none';
        const nextFollowing =
          typeof u.following === 'boolean' ? u.following : prev.following;
        if (nextBadge !== prev.badge || nextFollowing !== prev.following) {
          prev.badge = nextBadge;
          prev.following = nextFollowing;
          changed = true;
        }
        if (!prev.name && u.name) prev.name = u.name;
      }
    }

    if (changed) {
      scheduleFullRescan(true);
    }
  }

  function initExtensionRuntime() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    window.addEventListener('message', onWindowMessage);

    // Load stored settings immediately
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(null, (stored) => {
        settings = mergeSettings(stored);
        rebuildWhitelistSet();
        scheduleFullRescan(true);
      });

      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        chrome.storage.local.get(null, (stored) => {
          settings = mergeSettings(stored);
          rebuildWhitelistSet();
          scheduleFullRescan(true);
        });
      });
    }

    // Respond to popup queries (stats, recent hidden users, current page user)
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false;
        if (msg.type === 'BBR_GET_PAGE_STATUS') {
          const currentHandle = normalizeHandle(location.href);
          const cached = currentHandle ? userCache.get(currentHandle) : null;
          const recent = Array.from(recentHiddenMap.values())
            .sort((a, b) => b.lastSeen - a.lastSeen)
            .slice(0, 30);
          sendResponse({
            pageHiddenCount,
            currentHandle,
            currentUserBadge: cached ? cached.badge : null,
            recentHidden: recent
          });
          return true;
        }
        return false;
      });
    }

    // Synchronous MutationObserver so nodes are hidden BEFORE browser paint (zero flicker!)
    const observer = new MutationObserver((mutations) => {
      const seenCells = new Set();
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'childList') {
          const added = m.addedNodes;
          for (let j = 0; j < added.length; j++) {
            const node = added[j];
            if (node.nodeType !== 1) continue;
            const cell = node.closest?.('div[data-testid="cellInnerDiv"]');
            if (cell) {
              if (!seenCells.has(cell)) {
                seenCells.add(cell);
                processCellInnerDiv(cell);
              }
            } else {
              scanSubtree(node);
            }
          }
          // If children were removed/replaced inside an existing recycled cellInnerDiv
          if (m.removedNodes.length > 0 && m.target && m.target.nodeType === 1) {
            const cell = m.target.closest?.('div[data-testid="cellInnerDiv"]');
            if (cell && !seenCells.has(cell)) {
              seenCells.add(cell);
              processCellInnerDiv(cell);
            }
          }
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    if (document.body) {
      scanSubtree(document.body);
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        if (document.body) scanSubtree(document.body);
      });
    }
  }

  // Export internals for automated unit/DOM testing while running automatically in browser
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      classifyVerifiedSvg,
      extractUserFromBlock,
      processCellInnerDiv,
      processTweetArticle,
      processUserCell,
      processTypeaheadUser,
      scanSubtree,
      onWindowMessage,
      _setSettingsForTest(next) {
        settings = mergeSettings(next);
        rebuildWhitelistSet();
        stateVersion += 1;
      },
      _getUserCacheForTest() {
        return userCache;
      },
      _getStatsForTest() {
        return {
          pageHiddenCount,
          recentHidden: Array.from(recentHiddenMap.values())
        };
      }
    };
  } else {
    initExtensionRuntime();
  }
})();
