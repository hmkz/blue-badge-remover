/**
 * Shared default settings and handle normalization helpers.
 */
(function (root) {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    // Badge rules
    hideBlue: true,          // 青バッジ（X Premium）を非表示（基本ON）
    hideGold: false,         // 金バッジ（公式企業）を非表示（デフォルトOFF＝表示）
    hideGrey: false,         // グレーバッジ（政府・公的機関）を非表示（デフォルトOFF＝表示）
    allowFollowing: false,   // フォロー中のアカウントを例外として表示する（デフォルトOFF＝青バッジはすべて除外）
    // Target surfaces
    filterTweets: true,      // タイムライン・リプライ欄・検索結果の投稿
    quoteMode: 'hide_tweet', // 引用ポスト: 'hide_tweet' (投稿ごと消す) | 'hide_quote' (引用枠のみ消す) | 'allow' (消さない)
    filterRetweets: true,    // 対象バッジユーザーによるリポストも非表示
    filterUsers: true,       // おすすめユーザー・ユーザー検索・候補を非表示
    filterNotifications: true, // 通知欄の対象バッジユーザーを非表示
    // UI preferences
    showBadgeCount: true,    // 拡張機能アイコンに非表示件数を表示
    // Whitelist of lowercase handles without '@'
    whitelist: []
  };

  const RESERVED_PATHS = new Set([
    'home',
    'explore',
    'notifications',
    'messages',
    'bookmarks',
    'lists',
    'communities',
    'premium',
    'verified-orgs',
    'jobs',
    'grok',
    'search',
    'settings',
    'compose',
    'i',
    'intent',
    'hashtag',
    'tos',
    'privacy',
    'about',
    'logout',
    'login',
    'signup',
    'account'
  ]);

  /**
   * Normalize user input ("@user", "user", "https://x.com/user/status/123") into a valid lowercase handle, or null.
   */
  function normalizeHandle(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let s = raw.trim();
    if (!s) return null;

    // Handle full X/Twitter URLs
    if (/^https?:\/\//i.test(s) || /^(?:www\.)?(?:x|twitter)\.com\//i.test(s)) {
      try {
        const url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
        if (!/(?:^|\.)(?:x|twitter)\.com$/i.test(url.hostname)) return null;
        const firstSeg = url.pathname.split('/').filter(Boolean)[0] || '';
        s = firstSeg;
      } catch (_) {
        return null;
      }
    }

    if (s.startsWith('@')) {
      s = s.slice(1);
    }
    // Strip trailing query/slash if pasted partially
    s = s.split(/[/?#]/)[0].trim().toLowerCase();

    if (!/^[a-z0-9_]{1,15}$/.test(s)) return null;
    if (RESERVED_PATHS.has(s)) return null;
    return s;
  }

  function mergeSettings(stored) {
    const merged = Object.assign({}, DEFAULT_SETTINGS, stored || {});
    if (!Array.isArray(merged.whitelist)) {
      merged.whitelist = [];
    } else {
      const clean = [];
      const seen = new Set();
      for (const item of merged.whitelist) {
        const h = normalizeHandle(item);
        if (h && !seen.has(h)) {
          seen.add(h);
          clean.push(h);
        }
      }
      merged.whitelist = clean;
    }
    if (!['hide_tweet', 'hide_quote', 'allow'].includes(merged.quoteMode)) {
      merged.quoteMode = DEFAULT_SETTINGS.quoteMode;
    }
    return merged;
  }

  const BBRDefaults = {
    DEFAULT_SETTINGS,
    RESERVED_PATHS,
    normalizeHandle,
    mergeSettings,
    MSG_SOURCE: 'BBR_GRAPHQL_BRIDGE_V1',
    SUPPORT_URL: 'https://buymeacoffee.com/hmkz',
    REPO_URL: 'https://github.com/hmkz/blue-badge-remover'
  };

  root.BBRDefaults = BBRDefaults;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BBRDefaults;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
